from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import Currency, ORMModel


class ProfileOut(ORMModel):
    id: UUID
    display_name: str | None
    default_currency: str
    gdpr_consent_at: datetime | None
    opening_balance: Decimal | None
    opening_balance_on: date | None


class ProfileUpdate(BaseModel):
    display_name: str | None = None
    default_currency: Currency | None = None


class OpeningBalanceIn(BaseModel):
    amount: Decimal = Field(max_digits=14, decimal_places=2)
    as_of: date


class ConsentIn(BaseModel):
    accepted: bool
    default_currency: Currency = "PLN"
