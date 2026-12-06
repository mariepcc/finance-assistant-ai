from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.agent.tracing import shutdown_tracers
from app.api import (
    budgets,
    categories,
    chat,
    dashboard,
    me,
    proposals,
    recurring,
    reports,
    transactions,
    transcription,
)
from app.config import get_settings
from app.errors import (
    ConflictError,
    ConsentRequiredError,
    DomainError,
    GoneError,
    InvalidInputError,
    NotFoundError,
)
from app.services.transcription import preload_in_background

_STATUS: dict[type[DomainError], int] = {
    NotFoundError: 404,
    InvalidInputError: 422,
    ConsentRequiredError: 403,
    ConflictError: 409,
    GoneError: 410,
}


async def _domain_error_handler(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, DomainError)
    return JSONResponse(status_code=_STATUS.get(type(exc), 400), content={"detail": exc.message})


@asynccontextmanager
async def _lifespan(_: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    if settings.whisper_preload:
        preload_in_background(settings)
    yield
    shutdown_tracers()


def create_app() -> FastAPI:
    app = FastAPI(title="Asystent finansowy AI", version="0.1.0", lifespan=_lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_settings().cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_exception_handler(DomainError, _domain_error_handler)
    app.include_router(me.router)
    app.include_router(categories.router)
    app.include_router(transactions.router)
    app.include_router(proposals.router)
    app.include_router(recurring.router)
    app.include_router(dashboard.router)
    app.include_router(budgets.router)
    app.include_router(reports.router)
    app.include_router(chat.router)
    app.include_router(transcription.router)

    @app.get("/health", tags=["system"])
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
