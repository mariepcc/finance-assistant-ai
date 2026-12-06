import uuid
from datetime import date

from sqlalchemy import CheckConstraint, Date, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UUIDPk


class ReportSummary(UUIDPk, Timestamps, Base):
    __tablename__ = "report_summaries"
    __table_args__ = (
        CheckConstraint("period_type IN ('week', 'month')", name="period_type_valid"),
        UniqueConstraint(
            "user_id", "period_type", "period_start", name="uq_report_summaries_user_period"
        ),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE")
    )
    period_type: Mapped[str] = mapped_column(String(5))
    period_start: Mapped[date] = mapped_column(Date)
    fingerprint: Mapped[str] = mapped_column(String(64))
    text: Mapped[str | None] = mapped_column(Text)
    model: Mapped[str] = mapped_column(Text)
