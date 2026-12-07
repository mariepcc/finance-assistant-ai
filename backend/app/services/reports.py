from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.errors import InvalidInputError
from app.models import TransactionType
from app.repositories import analytics
from app.repositories import categories as categories_repo
from app.repositories import profiles as profiles_repo
from app.schemas.dashboard import UnusualExpense
from app.schemas.report import (
    BudgetSummary,
    CategoryChange,
    DayAmount,
    PeriodTotals,
    Report,
    ReportList,
    ReportPeriod,
    ReportType,
    TopExpense,
    TrendPoint,
    UnusualCategory,
)
from app.services import insights
from app.services.dashboard import budget_lines, month_end, parse_month, previous_month

ZERO = Decimal("0.00")
LIST_LIMIT = 12
TREND_MONTHS = 6
TOP_EXPENSES = 3

MONTHS = [
    "styczeń",
    "luty",
    "marzec",
    "kwiecień",
    "maj",
    "czerwiec",
    "lipiec",
    "sierpień",
    "wrzesień",
    "październik",
    "listopad",
    "grudzień",
]
MONTHS_GENITIVE = [
    "stycznia",
    "lutego",
    "marca",
    "kwietnia",
    "maja",
    "czerwca",
    "lipca",
    "sierpnia",
    "września",
    "października",
    "listopada",
    "grudnia",
]
MONTHS_SHORT = [
    "sty",
    "lut",
    "mar",
    "kwi",
    "maj",
    "cze",
    "lip",
    "sie",
    "wrz",
    "paź",
    "lis",
    "gru",
]


@dataclass(frozen=True, slots=True)
class Period:
    type: ReportType
    start: date
    end: date

    @property
    def key(self) -> str:
        if self.type == "month":
            return f"{self.start.year:04d}-{self.start.month:02d}"
        year, week, _ = self.start.isocalendar()
        return f"{year:04d}-W{week:02d}"

    @property
    def label(self) -> str:
        if self.type == "month":
            return f"{MONTHS[self.start.month - 1]} {self.start.year}"
        if self.start.month == self.end.month:
            return f"{self.start.day}–{self.end.day} {MONTHS_GENITIVE[self.end.month - 1]}"
        return (
            f"{self.start.day} {MONTHS_SHORT[self.start.month - 1]} – "
            f"{self.end.day} {MONTHS_SHORT[self.end.month - 1]}"
        )

    @property
    def days(self) -> int:
        return (self.end - self.start).days + 1

    def closed(self, today: date) -> bool:
        return self.end < today

    def previous(self) -> "Period":
        if self.type == "month":
            start = previous_month(self.start)
            return Period("month", start, month_end(start))
        return week_of(self.start - timedelta(days=7))


def week_of(day: date) -> Period:
    start = day - timedelta(days=day.weekday())
    return Period("week", start, start + timedelta(days=6))


def month_of(day: date) -> Period:
    start = day.replace(day=1)
    return Period("month", start, month_end(start))


def current_period(type: ReportType, today: date) -> Period:
    return week_of(today) if type == "week" else month_of(today)


def last_closed(type: ReportType, today: date) -> Period:
    return current_period(type, today).previous()


def parse_period(type: ReportType, key: str, today: date) -> Period:
    if type == "month":
        return month_of(parse_month(key, today))
    try:
        year_part, week_part = key.split("-W")
        start = date.fromisocalendar(int(year_part), int(week_part), 1)
    except ValueError as exc:
        raise InvalidInputError("Tydzień w formacie RRRR-Wtt, np. 2026-W48") from exc
    if start > today:
        raise InvalidInputError("Nie można pokazać przyszłego tygodnia")
    return week_of(start)


def change_pct(current: Decimal, previous: Decimal) -> Decimal | None:
    if previous <= 0:
        return None
    return ((current - previous) / previous * 100).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)


def savings_rate(income: Decimal, balance: Decimal) -> Decimal | None:
    if income <= 0:
        return None
    return (balance / income * 100).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)


def daily(rows: Sequence[analytics.ExpenseRow], period: Period) -> list[DayAmount]:
    sums: dict[date, Decimal] = defaultdict(lambda: ZERO)
    for row in rows:
        sums[row.occurred_on] += row.amount
    return [
        DayAmount(day=day, amount=sums[day])
        for day in (period.start + timedelta(days=i) for i in range(period.days))
    ]


def top_expenses(rows: Sequence[analytics.ExpenseRow]) -> list[TopExpense]:
    biggest = sorted(rows, key=lambda r: (-r.amount, r.occurred_on))[:TOP_EXPENSES]
    return [
        TopExpense(
            occurred_on=r.occurred_on,
            amount=r.amount,
            category=r.main,
            subcategory=r.category if r.category_id != r.main_id else None,
            note=r.note,
        )
        for r in biggest
    ]


def category_changes(
    current: Sequence[analytics.CategoryTotal],
    previous: Sequence[analytics.CategoryTotal],
    colors: dict[UUID, str | None],
) -> list[CategoryChange]:
    names = {c.category_id: c.name for c in [*previous, *current]}
    now = {c.category_id: c.total for c in current}
    before = {c.category_id: c.total for c in previous}
    result = [
        CategoryChange(
            category_id=cid,
            name=name,
            color=colors.get(cid),
            amount=now.get(cid, ZERO),
            previous_amount=before.get(cid, ZERO),
            change_pct=change_pct(now.get(cid, ZERO), before.get(cid, ZERO)),
        )
        for cid, name in names.items()
    ]
    result.sort(key=lambda c: (-c.amount, -c.previous_amount, c.name))
    return result


def movers(
    changes: Sequence[CategoryChange],
) -> tuple[CategoryChange | None, CategoryChange | None]:
    diffs = [(c.amount - c.previous_amount, c) for c in changes]
    up = max(diffs, key=lambda d: d[0], default=None)
    down = min(diffs, key=lambda d: d[0], default=None)
    return (
        up[1] if up is not None and up[0] > 0 else None,
        down[1] if down is not None and down[0] < 0 else None,
    )


async def period_totals(session: AsyncSession, user_id: UUID, period: Period) -> PeriodTotals:
    t = await analytics.totals(session, user_id, period.start, period.end)
    return PeriodTotals(
        key=period.key,
        label=period.label,
        date_from=period.start,
        date_to=period.end,
        income=t.income,
        expense=t.expense,
        balance=t.balance,
    )


async def trend(session: AsyncSession, user_id: UUID, period: Period) -> list[TrendPoint]:
    months = [period]
    while len(months) < TREND_MONTHS:
        months.insert(0, months[0].previous())
    points = []
    for month in months:
        t = await analytics.totals(session, user_id, month.start, month.end)
        points.append(
            TrendPoint(
                key=month.key,
                label=MONTHS_SHORT[month.start.month - 1],
                income=t.income,
                expense=t.expense,
            )
        )
    return points


async def build(
    session: AsyncSession, user_id: UUID, type: ReportType, key: str, today: date
) -> Report:
    period = parse_period(type, key, today)
    previous = period.previous()
    profile = await profiles_repo.get_or_create(session, user_id)
    colors = {c.id: c.color for c in await categories_repo.list_for_user(session, user_id)}

    totals = await period_totals(session, user_id, period)
    before = await period_totals(session, user_id, previous)
    rows = await analytics.expense_rows(session, user_id, period.start, period.end)
    prev_rows = await analytics.expense_rows(session, user_id, previous.start, previous.end)
    expense = TransactionType.EXPENSE
    changes = category_changes(
        await analytics.breakdown_by_category(session, user_id, period.start, period.end, expense),
        await analytics.breakdown_by_category(
            session, user_id, previous.start, previous.end, expense
        ),
        colors,
    )
    increase, decrease = movers(changes)

    anomalies = await insights.detect_anomalies(session, user_id, period.start, period.end, today)
    unusual_categories = (
        [
            UnusualCategory(
                category=c.category, total=c.total, expected=c.expected, times_median=c.ratio
            )
            for c in anomalies.categories
        ]
        if type == "month"
        else []
    )

    budgets = None
    if type == "month":
        lines = await budget_lines(session, user_id, period.start, period.end, colors)
        if lines:
            exceeded = sum(1 for b in lines if b.status == "exceeded")
            budgets = BudgetSummary(
                items=lines, within_limit=len(lines) - exceeded, exceeded=exceeded
            )

    return Report(
        type=type,
        key=period.key,
        label=period.label,
        date_from=period.start,
        date_to=period.end,
        closed=period.closed(today),
        currency=profile.default_currency,
        income=totals.income,
        expense=totals.expense,
        balance=totals.balance,
        savings_rate_pct=savings_rate(totals.income, totals.balance),
        previous=before,
        expense_change_pct=change_pct(totals.expense, before.expense),
        income_change_pct=change_pct(totals.income, before.income),
        categories=changes,
        daily=daily(rows, period),
        previous_daily=daily(prev_rows, previous) if type == "week" else [],
        trend=await trend(session, user_id, period) if type == "month" else [],
        top_expenses=top_expenses(rows),
        biggest_increase=increase,
        biggest_decrease=decrease,
        unusual_expenses=[
            UnusualExpense(
                occurred_on=a.occurred_on,
                amount=a.amount,
                category=a.subcategory or a.category,
                note=a.note,
                median_amount=a.median,
                times_median=a.ratio,
            )
            for a in anomalies.transactions
        ],
        unusual_categories=unusual_categories,
        budgets=budgets,
        recurring_total=sum((r.amount for r in rows if r.recurring), ZERO),
    )


async def list_periods(
    session: AsyncSession, user_id: UUID, type: ReportType, today: date
) -> ReportList:
    profile = await profiles_repo.get_or_create(session, user_id)
    first = await analytics.first_transaction_on(session, user_id)
    items: list[ReportPeriod] = []
    if first is not None:
        period = current_period(type, today)
        periods = [period]
        while len(periods) < LIST_LIMIT and periods[-1].start > first:
            periods.append(periods[-1].previous())
        if periods[-1].end < first:
            periods.pop()
        older = await period_totals(session, user_id, periods[-1].previous())
        for p in reversed(periods):
            totals = await period_totals(session, user_id, p)
            items.append(
                ReportPeriod(
                    **totals.model_dump(),
                    closed=p.closed(today),
                    expense_change_pct=change_pct(totals.expense, older.expense),
                )
            )
            older = totals
        items.reverse()
    return ReportList(type=type, currency=profile.default_currency, items=items)
