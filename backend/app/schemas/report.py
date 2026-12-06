from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

from app.schemas.dashboard import BudgetLine

ReportType = Literal["week", "month"]


class PeriodTotals(BaseModel):
    key: str
    label: str
    date_from: date
    date_to: date
    income: Decimal
    expense: Decimal
    balance: Decimal


class ReportPeriod(PeriodTotals):
    closed: bool
    expense_change_pct: Decimal | None


class ReportList(BaseModel):
    type: ReportType
    currency: str
    items: list[ReportPeriod]


class CategoryChange(BaseModel):
    category_id: UUID
    name: str
    color: str | None
    amount: Decimal
    previous_amount: Decimal
    change_pct: Decimal | None


class DayAmount(BaseModel):
    day: date
    amount: Decimal


class TrendPoint(BaseModel):
    key: str
    label: str
    income: Decimal
    expense: Decimal


class TopExpense(BaseModel):
    occurred_on: date
    amount: Decimal
    category: str
    subcategory: str | None
    note: str | None


class UnusualExpense(BaseModel):
    occurred_on: date
    amount: Decimal
    category: str
    note: str | None
    median_amount: Decimal
    times_median: Decimal


class UnusualCategory(BaseModel):
    category: str
    total: Decimal
    expected: Decimal
    times_median: Decimal


class BudgetSummary(BaseModel):
    items: list[BudgetLine]
    within_limit: int
    exceeded: int


class Report(BaseModel):
    type: ReportType
    key: str
    label: str
    date_from: date
    date_to: date
    closed: bool
    currency: str
    income: Decimal
    expense: Decimal
    balance: Decimal
    savings_rate_pct: Decimal | None
    previous: PeriodTotals
    expense_change_pct: Decimal | None
    income_change_pct: Decimal | None
    categories: list[CategoryChange]
    daily: list[DayAmount]
    previous_daily: list[DayAmount]
    trend: list[TrendPoint]
    top_expenses: list[TopExpense]
    biggest_increase: CategoryChange | None
    biggest_decrease: CategoryChange | None
    unusual_expenses: list[UnusualExpense]
    unusual_categories: list[UnusualCategory]
    budgets: BudgetSummary | None
    recurring_total: Decimal


class ReportSummaryOut(BaseModel):
    text: str | None
    generated_at: datetime | None
