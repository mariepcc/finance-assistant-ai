from typing import Literal

from pydantic import BaseModel, Field


class ChatTurnIn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    history: list[ChatTurnIn] = Field(default_factory=list, max_length=20)
    previous_categories: list[str] = Field(default_factory=list, max_length=3)
    session_id: str | None = Field(default=None, max_length=64, pattern=r"^[A-Za-z0-9-]+$")
