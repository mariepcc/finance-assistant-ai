import asyncio
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel

from app.agent.tracing import get_tracer
from app.api.deps import SessionDep
from app.auth import CurrentUserDep
from app.config import Settings, get_settings
from app.errors import ConsentRequiredError
from app.repositories import profiles as profiles_repo
from app.services.transcription import Transcriber, TranscriptionError, get_transcriber

router = APIRouter(tags=["czat"])

MAX_AUDIO_BYTES = 10 * 1024 * 1024
TOO_LARGE = "Nagranie jest za długie. Powiedz to krócej (do minuty)."
EMPTY_AUDIO = "Nagranie jest puste."
UNREADABLE = "Nie udało się odczytać nagrania. Spróbuj nagrać jeszcze raz."
NO_SPEECH = "Nie rozpoznano mowy. Spróbuj powiedzieć to wyraźniej."


class TranscriptionOut(BaseModel):
    text: str


def transcriber_dep(settings: Annotated[Settings, Depends(get_settings)]) -> Transcriber:
    return get_transcriber(settings)


@router.post("/chat/transcribe")
async def transcribe(
    audio: UploadFile,
    user: CurrentUserDep,
    session: SessionDep,
    settings: Annotated[Settings, Depends(get_settings)],
    transcriber: Annotated[Transcriber, Depends(transcriber_dep)],
) -> TranscriptionOut:
    profile = await profiles_repo.get_or_create(session, user.id)
    await session.commit()
    if profile.gdpr_consent_at is None:
        raise ConsentRequiredError("Wymagana zgoda na przetwarzanie danych")
    data = await audio.read(MAX_AUDIO_BYTES + 1)
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(413, TOO_LARGE)
    if not data:
        raise HTTPException(422, EMPTY_AUDIO)

    tracer = get_tracer(settings)
    with (
        tracer.trace(name="transcription", user_id=str(user.id)),
        tracer.observe(
            "whisper",
            metadata={"model": transcriber.name, "audio_bytes": len(data)},
        ) as span,
    ):
        started = time.perf_counter()
        try:
            text = await asyncio.to_thread(transcriber.transcribe, data)
        except TranscriptionError as exc:
            span.update(level="ERROR", status_message=str(exc)[:200])
            raise HTTPException(422, UNREADABLE) from exc
        span.update(
            output=text,
            metadata={"seconds": round(time.perf_counter() - started, 2), "chars": len(text)},
        )
    if not text:
        raise HTTPException(422, NO_SPEECH)
    return TranscriptionOut(text=text)
