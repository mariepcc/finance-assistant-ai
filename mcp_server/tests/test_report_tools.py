from datetime import date, timedelta

from tests.conftest import ClientAs, MakeUser, call

TODAY = date.today()
THIS_MONTH = TODAY.replace(day=1)
LAST_MONTH = (THIS_MONTH - timedelta(days=1)).replace(day=1)
LAST_WEEK = TODAY - timedelta(days=TODAY.weekday() + 7)


def month_key(day: date) -> str:
    return f"{day.year:04d}-{day.month:02d}"


async def test_monthly_report_defaults_to_last_closed_month(
    client_as: ClientAs, make_user: MakeUser
) -> None:
    user = await make_user()
    await user.budget("Jedzenie", "100.00")
    await user.add("150.00", "Jedzenie", LAST_MONTH.isoformat(), note="zakupy")
    await user.add("50.00", "Jedzenie", (LAST_MONTH - timedelta(days=1)).isoformat())

    async with client_as(user.id) as c:
        default = await call(c, "generate_monthly_report")
        explicit = await call(c, "generate_monthly_report", month=month_key(LAST_MONTH))
        bad = await c.call_tool("generate_monthly_report", {"month": "lis"}, raise_on_error=False)

    assert default == explicit
    assert (default["key"], default["closed"], default["currency"]) == (
        month_key(LAST_MONTH),
        True,
        "PLN",
    )
    assert (default["expense"], default["previous"]["expense"]) == ("150.00", "50.00")
    assert default["expense_change_pct"] == "200.0"
    assert default["top_expenses"][0]["note"] == "zakupy"
    assert default["budgets"]["exceeded"] == 1
    assert bad.is_error


async def test_weekly_report_accepts_any_day_of_week(
    client_as: ClientAs, make_user: MakeUser
) -> None:
    user = await make_user()
    await user.add("30.00", "Transport", (LAST_WEEK + timedelta(days=2)).isoformat())

    async with client_as(user.id) as c:
        default = await call(c, "generate_weekly_report")
        by_day = await call(
            c, "generate_weekly_report", week_start=(LAST_WEEK + timedelta(days=5)).isoformat()
        )
        future = await c.call_tool(
            "generate_weekly_report",
            {"week_start": (TODAY + timedelta(days=14)).isoformat()},
            raise_on_error=False,
        )

    assert default == by_day
    assert default["date_from"] == LAST_WEEK.isoformat()
    assert default["expense"] == "30.00"
    assert [d["amount"] for d in default["daily"]][2] == "30.00"
    assert future.is_error


async def test_reports_only_see_own_data(client_as: ClientAs, make_user: MakeUser) -> None:
    alice = await make_user()
    bob = await make_user()
    await alice.add("150.00", "Jedzenie", LAST_MONTH.isoformat())
    async with client_as(bob.id) as c:
        data = await call(c, "generate_monthly_report")
    assert data["expense"] == "0.00" and data["top_expenses"] == []
