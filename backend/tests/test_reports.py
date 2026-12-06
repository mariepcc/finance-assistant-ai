from datetime import date, timedelta
from decimal import Decimal
from uuid import UUID

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api.reports import get_summary_writer
from app.errors import InvalidInputError
from app.models import Budget, RecurringFrequency, RecurringRule
from app.services import reports as svc
from app.services.report_summary import SummaryWriter
from tests.conftest import MakeUser
from tests.fakes import FakeLLM

Factory = async_sessionmaker[AsyncSession]
TODAY = date.today()
THIS_MONTH = TODAY.replace(day=1)
LAST_MONTH = (THIS_MONTH - timedelta(days=1)).replace(day=1)
BEFORE_LAST = (LAST_MONTH - timedelta(days=1)).replace(day=1)
LAST_WEEK = TODAY - timedelta(days=TODAY.weekday() + 7)


def month_key(day: date) -> str:
    return f"{day.year:04d}-{day.month:02d}"


def week_key(day: date) -> str:
    year, week, _ = day.isocalendar()
    return f"{year:04d}-W{week:02d}"


async def add(
    client: AsyncClient,
    headers: dict[str, str],
    category_id: str,
    amount: str,
    day: date,
    type: str = "expense",
    note: str | None = None,
) -> None:
    r = await client.post(
        "/transactions",
        json={
            "type": type,
            "amount": amount,
            "category_id": category_id,
            "occurred_on": day.isoformat(),
            "note": note,
        },
        headers=headers,
    )
    assert r.status_code == 201, r.text


@pytest.fixture
def llm(app: FastAPI) -> FakeLLM:
    fake = FakeLLM()
    app.dependency_overrides[get_summary_writer] = lambda: SummaryWriter(
        llm=fake, model="fake-haiku", effort="low"
    )
    return fake


def test_week_keys_labels_and_year_boundary() -> None:
    today = date(2027, 1, 20)
    week = svc.parse_period("week", "2026-W53", today)
    assert (week.start, week.end) == (date(2026, 12, 28), date(2027, 1, 3))
    assert week.key == "2026-W53"
    assert week.label == "28 gru – 3 sty"
    assert week.previous().key == "2026-W52"
    assert svc.week_of(date(2026, 11, 26)).label == "23–29 listopada"
    assert svc.last_closed("week", date(2026, 12, 6)).key == "2026-W48"
    assert svc.last_closed("week", date(2026, 12, 7)).key == "2026-W49"
    with pytest.raises(InvalidInputError):
        svc.parse_period("week", "2026-W60", today)
    with pytest.raises(InvalidInputError):
        svc.parse_period("week", "2027-W10", today)


def test_month_keys_labels_and_closed() -> None:
    today = date(2026, 12, 6)
    month = svc.parse_period("month", "2026-11", today)
    assert (month.start, month.end, month.label) == (
        date(2026, 11, 1),
        date(2026, 11, 30),
        "listopad 2026",
    )
    assert month.closed(today)
    assert not svc.current_period("month", today).closed(today)
    assert svc.last_closed("month", date(2027, 1, 1)).key == "2026-12"
    assert svc.month_of(date(2026, 3, 15)).previous().key == "2026-02"


def test_change_pct_and_savings_rate_handle_zero() -> None:
    assert svc.change_pct(Decimal("150"), Decimal("100")) == Decimal("50.0")
    assert svc.change_pct(Decimal("50"), Decimal("0")) is None
    assert svc.savings_rate(Decimal("0"), Decimal("-20")) is None
    assert svc.savings_rate(Decimal("4000"), Decimal("1000")) == Decimal("25.0")


async def test_monthly_report_compares_with_previous_month(
    client: AsyncClient, make_user: MakeUser, session_factory: Factory
) -> None:
    uid, headers, cats = await make_user()
    await add(client, headers, cats["Wynagrodzenie"], "4000.00", LAST_MONTH, "income")
    await add(client, headers, cats["Spożywcze"], "300.00", LAST_MONTH, note="zakupy")
    await add(client, headers, cats["Restauracje"], "120.00", LAST_MONTH + timedelta(days=1))
    await add(client, headers, cats["Paliwo"], "80.00", LAST_MONTH + timedelta(days=2))
    await add(client, headers, cats["Kino"], "40.00", LAST_MONTH + timedelta(days=3))
    await add(client, headers, cats["Spożywcze"], "200.00", BEFORE_LAST)
    await add(client, headers, cats["Paliwo"], "300.00", BEFORE_LAST)
    async with session_factory() as s:
        s.add(Budget(user_id=uid, category_id=UUID(cats["Jedzenie"]), amount=Decimal("400.00")))
        s.add(Budget(user_id=uid, category_id=UUID(cats["Transport"]), amount=Decimal("100.00")))
        s.add(
            RecurringRule(
                user_id=uid,
                type="expense",
                amount=Decimal("23.99"),
                currency="PLN",
                category_id=UUID(cats["Streaming"]),
                name="Spotify",
                frequency=RecurringFrequency.MONTHLY,
                day_of_month=LAST_MONTH.day + 4,
                month=None,
                next_due_on=LAST_MONTH + timedelta(days=4),
                active=True,
            )
        )
        await s.commit()

    r = await client.get(f"/reports/month/{month_key(LAST_MONTH)}", headers=headers)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["closed"] is True
    assert (d["income"], d["expense"], d["balance"]) == ("4000.00", "563.99", "3436.01")
    assert d["savings_rate_pct"] == "85.9"
    assert d["previous"]["expense"] == "500.00"
    assert d["expense_change_pct"] == "12.8"
    assert d["income_change_pct"] is None
    assert d["recurring_total"] == "23.99"
    assert len(d["daily"]) == (svc.month_of(LAST_MONTH).days)
    assert len(d["trend"]) == 6 and d["trend"][-1]["key"] == month_key(LAST_MONTH)
    assert d["previous_daily"] == []

    assert [t["amount"] for t in d["top_expenses"]] == ["300.00", "120.00", "80.00"]
    assert d["top_expenses"][0]["category"] == "Jedzenie"
    assert d["top_expenses"][0]["subcategory"] == "Spożywcze"
    assert d["top_expenses"][0]["note"] == "zakupy"

    categories = {c["name"]: c for c in d["categories"]}
    assert categories["Jedzenie"]["amount"] == "420.00"
    assert categories["Jedzenie"]["change_pct"] == "110.0"
    assert categories["Transport"]["previous_amount"] == "300.00"
    assert d["categories"][0]["name"] == "Jedzenie"
    assert d["biggest_increase"]["name"] == "Jedzenie"
    assert d["biggest_decrease"]["name"] == "Transport"

    budgets = d["budgets"]
    assert (budgets["within_limit"], budgets["exceeded"]) == (1, 1)


async def test_weekly_report_has_seven_days_and_previous_week(
    client: AsyncClient, make_user: MakeUser
) -> None:
    _, headers, cats = await make_user()
    await add(client, headers, cats["Kawiarnie"], "15.00", LAST_WEEK)
    await add(client, headers, cats["Kawiarnie"], "25.00", LAST_WEEK + timedelta(days=6))
    await add(client, headers, cats["Kawiarnie"], "10.00", LAST_WEEK - timedelta(days=3))

    r = await client.get(f"/reports/week/{week_key(LAST_WEEK)}", headers=headers)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["key"] == week_key(LAST_WEEK)
    assert [x["amount"] for x in d["daily"]] == [
        "15.00",
        "0.00",
        "0.00",
        "0.00",
        "0.00",
        "0.00",
        "25.00",
    ]
    assert len(d["previous_daily"]) == 7
    assert d["previous"]["expense"] == "10.00"
    assert d["expense_change_pct"] == "300.0"
    assert d["budgets"] is None and d["trend"] == [] and d["unusual_categories"] == []


async def test_report_validates_keys(client: AsyncClient, make_user: MakeUser) -> None:
    _, headers, _ = await make_user()
    assert (await client.get("/reports/month/listopad", headers=headers)).status_code == 422
    assert (await client.get("/reports/year/2026-11", headers=headers)).status_code == 422
    assert (await client.get("/reports/week/2026-W60", headers=headers)).status_code == 422


async def test_list_starts_at_first_transaction(client: AsyncClient, make_user: MakeUser) -> None:
    _, headers, cats = await make_user()
    empty = (await client.get("/reports?type=month", headers=headers)).json()
    assert empty["items"] == []

    await add(client, headers, cats["Spożywcze"], "100.00", BEFORE_LAST)
    await add(client, headers, cats["Spożywcze"], "150.00", LAST_MONTH)
    d = (await client.get("/reports?type=month", headers=headers)).json()
    assert [i["key"] for i in d["items"]] == [
        month_key(THIS_MONTH),
        month_key(LAST_MONTH),
        month_key(BEFORE_LAST),
    ]
    assert [i["closed"] for i in d["items"]] == [False, True, True]
    assert d["items"][1]["expense_change_pct"] == "50.0"
    assert d["items"][2]["expense_change_pct"] is None

    weeks = (await client.get("/reports?type=week", headers=headers)).json()["items"]
    assert weeks[0]["key"] == week_key(TODAY)
    assert len(weeks) <= svc.LIST_LIMIT


async def test_summary_is_generated_once_and_refreshed_after_changes(
    client: AsyncClient, make_user: MakeUser, llm: FakeLLM
) -> None:
    _, headers, cats = await make_user()
    await add(client, headers, cats["Spożywcze"], "300.00", LAST_MONTH)
    url = f"/reports/month/{month_key(LAST_MONTH)}/summary"

    llm.completions = ["Wydałaś 300 zł, głównie na jedzenie."]
    first = await client.get(url, headers=headers)
    assert first.status_code == 200, first.text
    assert first.json()["text"] == "Wydałaś 300 zł, głównie na jedzenie."
    assert first.json()["generated_at"] is not None
    second = await client.get(url, headers=headers)
    assert second.json()["text"] == first.json()["text"]
    assert len(llm.complete_calls) == 1

    await add(client, headers, cats["Spożywcze"], "50.00", LAST_MONTH)
    llm.completions = ["Wydałaś 350 zł."]
    third = await client.get(url, headers=headers)
    assert third.json()["text"] == "Wydałaś 350 zł."
    assert len(llm.complete_calls) == 2


async def test_unverified_summary_is_not_shown_and_not_regenerated(
    client: AsyncClient, make_user: MakeUser, llm: FakeLLM
) -> None:
    _, headers, cats = await make_user()
    await add(client, headers, cats["Spożywcze"], "300.00", LAST_MONTH)
    url = f"/reports/month/{month_key(LAST_MONTH)}/summary"

    llm.completions = ["Wydałaś 999 zł.", "Wydałaś 888 zł."]
    r = await client.get(url, headers=headers)
    assert r.status_code == 200, r.text
    assert r.json() == {"text": None, "generated_at": None}
    assert len(llm.complete_calls) == 2

    again = await client.get(url, headers=headers)
    assert again.json()["text"] is None
    assert len(llm.complete_calls) == 2


async def test_summary_fixes_numbers_once(
    client: AsyncClient, make_user: MakeUser, llm: FakeLLM
) -> None:
    _, headers, cats = await make_user()
    await add(client, headers, cats["Spożywcze"], "300.00", LAST_MONTH)
    llm.completions = ["Wydałaś 310 zł.", "Saldo -300.00 zł, wydatki 300,00 zł."]
    r = await client.get(f"/reports/month/{month_key(LAST_MONTH)}/summary", headers=headers)
    assert r.json()["text"] == "Saldo -300,00 zł, wydatki 300,00 zł."


async def test_summary_for_open_period_conflicts(
    client: AsyncClient, make_user: MakeUser, llm: FakeLLM
) -> None:
    _, headers, _ = await make_user()
    r = await client.get(f"/reports/month/{month_key(THIS_MONTH)}/summary", headers=headers)
    assert r.status_code == 409
    assert llm.complete_calls == []


async def test_summary_without_api_key_is_unavailable(
    client: AsyncClient, make_user: MakeUser
) -> None:
    _, headers, _ = await make_user()
    r = await client.get(f"/reports/month/{month_key(LAST_MONTH)}/summary", headers=headers)
    assert r.status_code == 503


async def test_reports_are_isolated_between_users(
    client: AsyncClient, make_user: MakeUser, llm: FakeLLM
) -> None:
    _, alice, cats = await make_user()
    _, bob, _ = await make_user()
    await add(client, alice, cats["Spożywcze"], "300.00", LAST_MONTH)
    llm.completions = ["Wydałaś 300 zł.", "Nic się nie działo."]
    await client.get(f"/reports/month/{month_key(LAST_MONTH)}/summary", headers=alice)

    report = (await client.get(f"/reports/month/{month_key(LAST_MONTH)}", headers=bob)).json()
    assert report["expense"] == "0.00" and report["top_expenses"] == []
    assert (await client.get("/reports?type=month", headers=bob)).json()["items"] == []
    summary = await client.get(f"/reports/month/{month_key(LAST_MONTH)}/summary", headers=bob)
    assert summary.json()["text"] == "Nic się nie działo."
