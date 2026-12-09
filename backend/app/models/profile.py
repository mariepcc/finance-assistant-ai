import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import CHAR, Date, DateTime, Numeric, Text
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps


class Profile(Timestamps, Base):
    __tablename__ = "profiles"

    id: Mapped[uuid.UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True)
    display_name: Mapped[str | None] = mapped_column(Text)
    default_currency: Mapped[str] = mapped_column(CHAR(3), server_default="PLN")
    gdpr_consent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    opening_balance: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    opening_balance_on: Mapped[date | None] = mapped_column(Date)
