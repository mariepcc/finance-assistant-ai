from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.agent.llm import AnthropicLLM
from app.agent.tracing import get_tracer
from app.api.chat import NO_API_KEY
from app.api.deps import SessionDep, SyncRecurring
from app.auth import CurrentUserDep
from app.config import Settings, get_settings
from app.schemas.report import Report, ReportList, ReportSummaryOut, ReportType
from app.services import report_summary
from app.services import reports as reports_service
from app.services.report_summary import SummaryWriter

router = APIRouter(prefix="/reports", tags=["raporty"])

KEY_PATTERN = r"^\d{4}-(W\d{2}|\d{2})$"


def get_summary_writer(settings: Annotated[Settings, Depends(get_settings)]) -> SummaryWriter:
    key = settings.anthropic_api_key.get_secret_value() if settings.anthropic_api_key else ""
    if not key:
        raise HTTPException(503, NO_API_KEY)
    tracer = get_tracer(settings)
    return SummaryWriter(
        llm=AnthropicLLM(key, timeout=settings.agent_timeout_s, tracer=tracer),
        model=settings.editor_model,
        effort=settings.router_effort,
        tracer=tracer,
    )


@router.get("", response_model=ReportList, dependencies=[SyncRecurring])
async def list_reports(
    user: CurrentUserDep,
    session: SessionDep,
    type: Annotated[ReportType, Query()] = "month",
) -> ReportList:
    return await reports_service.list_periods(session, user.id, type, date.today())


@router.get("/{type}/{key}", response_model=Report, dependencies=[SyncRecurring])
async def get_report(
    type: ReportType,
    key: Annotated[str, Path(pattern=KEY_PATTERN)],
    user: CurrentUserDep,
    session: SessionDep,
) -> Report:
    return await reports_service.build(session, user.id, type, key, date.today())


@router.get("/{type}/{key}/summary", response_model=ReportSummaryOut)
async def get_summary(
    type: ReportType,
    key: Annotated[str, Path(pattern=KEY_PATTERN)],
    user: CurrentUserDep,
    session: SessionDep,
    writer: Annotated[SummaryWriter, Depends(get_summary_writer)],
) -> ReportSummaryOut:
    report = await reports_service.build(session, user.id, type, key, date.today())
    summary = await report_summary.get_or_create(session, user.id, report, writer)
    return ReportSummaryOut(
        text=summary.text, generated_at=summary.updated_at if summary.text else None
    )
