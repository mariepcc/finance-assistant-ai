import hashlib
import json
import re
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent.editor import fix_numbers
from app.agent.llm import LLM
from app.agent.prompts import REPORT_SYSTEM
from app.agent.tracing import NOOP_TRACER, Tracer
from app.agent.verify import allowed_numbers, unverified_numbers
from app.errors import ConflictError
from app.models import ReportSummary
from app.schemas.report import Report

OPEN_PERIOD = "Podsumowanie powstaje po zakończeniu okresu."
DECIMAL_POINT = re.compile(r"(?<=\d)\.(?=\d{1,2}\b)")


@dataclass(frozen=True, slots=True)
class SummaryWriter:
    llm: LLM
    model: str
    effort: str
    tracer: Tracer = NOOP_TRACER


def report_data(report: Report) -> dict[str, Any]:
    return report.model_dump(mode="json")


def fingerprint(report: Report, writer: SummaryWriter) -> str:
    source = {"report": report_data(report), "model": writer.model, "prompt": REPORT_SYSTEM}
    payload = json.dumps(source, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(payload.encode()).hexdigest()


async def write(report: Report, writer: SummaryWriter, user_id: UUID) -> str | None:
    data = report_data(report)
    content = (
        f"Raport {'tygodniowy' if report.type == 'week' else 'miesięczny'}: {report.label}.\n"
        f"Dane raportu:\n<dane>\n{json.dumps(data, ensure_ascii=False)}\n</dane>"
    )
    allowed = allowed_numbers([data], [], report.date_to)
    with (
        writer.tracer.trace(name="report", user_id=str(user_id)),
        writer.tracer.observe(
            "report_summary",
            as_type="chain",
            input=content,
            metadata={"type": report.type, "key": report.key},
        ) as span,
    ):
        text, _ = await writer.llm.complete(
            model=writer.model,
            system=REPORT_SYSTEM,
            messages=[{"role": "user", "content": content}],
            effort=writer.effort,
        )
        unverified = unverified_numbers(text, allowed)
        if unverified:
            fixed, _ = await fix_numbers(
                writer.llm,
                model=writer.model,
                effort=writer.effort,
                answer=text,
                unverified=unverified,
                tool_data=[data],
            )
            still = unverified_numbers(fixed, allowed) if fixed else unverified
            text = fixed if fixed and not still else ""
            span.update(metadata={"unverified": unverified, "still_unverified": still})
        writer.tracer.score("numbers_verified", 1 if text else 0)
        span.update(output=text or None)
    return DECIMAL_POINT.sub(",", text).strip() or None


async def get_or_create(
    session: AsyncSession, user_id: UUID, report: Report, writer: SummaryWriter
) -> ReportSummary:
    if not report.closed:
        raise ConflictError(OPEN_PERIOD)
    current = fingerprint(report, writer)
    summary = await session.scalar(
        select(ReportSummary).where(
            ReportSummary.user_id == user_id,
            ReportSummary.period_type == report.type,
            ReportSummary.period_start == report.date_from,
        )
    )
    if summary is not None and summary.fingerprint == current:
        return summary
    text = await write(report, writer, user_id)
    if summary is None:
        summary = ReportSummary(
            user_id=user_id,
            period_type=report.type,
            period_start=report.date_from,
            fingerprint=current,
            text=text,
            model=writer.model,
        )
        session.add(summary)
    else:
        summary.fingerprint = current
        summary.text = text
        summary.model = writer.model
    await session.commit()
    await session.refresh(summary)
    return summary
