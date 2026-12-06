from enum import StrEnum


class ToolCategory(StrEnum):
    TRANSACTIONS = "transactions"
    ANALYSIS = "analysis"
    BUDGETS = "budgets"
    CATEGORIES = "categories"
    RECURRING = "recurring"
    REPORTS = "reports"


TOOL_CATEGORIES: dict[str, ToolCategory] = {
    "propose_transaction": ToolCategory.TRANSACTIONS,
    "search_transactions": ToolCategory.TRANSACTIONS,
    "get_summary": ToolCategory.ANALYSIS,
    "get_breakdown_by_category": ToolCategory.ANALYSIS,
    "compare_periods": ToolCategory.ANALYSIS,
    "simulate_purchase": ToolCategory.ANALYSIS,
    "forecast_month_end": ToolCategory.ANALYSIS,
    "detect_anomalies": ToolCategory.ANALYSIS,
    "get_budget_status": ToolCategory.BUDGETS,
    "propose_budget": ToolCategory.BUDGETS,
    "list_categories": ToolCategory.CATEGORIES,
    "list_recurring": ToolCategory.RECURRING,
    "propose_recurring": ToolCategory.RECURRING,
    "generate_weekly_report": ToolCategory.REPORTS,
    "generate_monthly_report": ToolCategory.REPORTS,
}
