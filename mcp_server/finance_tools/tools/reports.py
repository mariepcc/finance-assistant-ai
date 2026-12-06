from datetime import date
from typing import Annotated

from app.schemas.report import Report
from app.services import reports as reports_service
from pydantic import Field

from finance_tools.context import tool_context


async def generate_weekly_report(
    week_start: Annotated[
        date | None,
        Field(
            description="Dowolny dzień tygodnia (pon–nd), którego dotyczy raport; "
            "domyślnie ostatni zakończony tydzień"
        ),
    ] = None,
) -> Report:
    today = date.today()
    period = (
        reports_service.week_of(week_start)
        if week_start
        else reports_service.last_closed("week", today)
    )
    async with tool_context() as ctx:
        return await reports_service.build(ctx.session, ctx.user_id, "week", period.key, today)


async def generate_monthly_report(
    month: Annotated[
        str | None,
        Field(
            description="Miesiąc RRRR-MM; domyślnie ostatni zakończony miesiąc",
            pattern=r"^\d{4}-\d{2}$",
        ),
    ] = None,
) -> Report:
    today = date.today()
    key = month or reports_service.last_closed("month", today).key
    async with tool_context() as ctx:
        return await reports_service.build(ctx.session, ctx.user_id, "month", key, today)
