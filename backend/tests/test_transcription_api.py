import uuid
from dataclasses import dataclass, field

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from app.api.transcription import (
    EMPTY_AUDIO,
    MAX_AUDIO_BYTES,
    NO_SPEECH,
    TOO_LARGE,
    UNREADABLE,
    transcriber_dep,
)
from app.services.transcription import TranscriptionError
from tests.conftest import AuthHeaders, Onboarded

AUDIO = b"\x00\x00\x00\x18ftypM4A fake audio"


@dataclass
class FakeTranscriber:
    name: str = "fake"
    text: str = "Kawa 14 zł i bilet 4,40"
    fail: bool = False
    received: list[bytes] = field(default_factory=list)

    def transcribe(self, audio: bytes) -> str:
        self.received.append(audio)
        if self.fail:
            raise TranscriptionError("Invalid data found when processing input")
        return self.text


@pytest.fixture
def transcriber(app: FastAPI) -> FakeTranscriber:
    fake = FakeTranscriber()
    app.dependency_overrides[transcriber_dep] = lambda: fake
    return fake


def upload(data: bytes = AUDIO) -> dict[str, tuple[str, bytes, str]]:
    return {"audio": ("nagranie.m4a", data, "audio/m4a")}


async def test_transcribe_requires_token(client: AsyncClient, transcriber: FakeTranscriber) -> None:
    r = await client.post("/chat/transcribe", files=upload())
    assert r.status_code == 401
    assert transcriber.received == []


async def test_transcribe_requires_consent(
    client: AsyncClient, auth: AuthHeaders, transcriber: FakeTranscriber
) -> None:
    r = await client.post("/chat/transcribe", files=upload(), headers=auth(uuid.uuid4()))
    assert r.status_code == 403
    assert transcriber.received == []


async def test_transcribe_returns_text(
    client: AsyncClient, onboarded: Onboarded, transcriber: FakeTranscriber
) -> None:
    headers, _ = await onboarded()
    r = await client.post("/chat/transcribe", files=upload(), headers=headers)
    assert r.status_code == 200
    assert r.json() == {"text": "Kawa 14 zł i bilet 4,40"}
    assert transcriber.received == [AUDIO]


async def test_transcribe_rejects_empty_and_too_large_files(
    client: AsyncClient, onboarded: Onboarded, transcriber: FakeTranscriber
) -> None:
    headers, _ = await onboarded()
    empty = await client.post("/chat/transcribe", files=upload(b""), headers=headers)
    assert empty.status_code == 422
    assert empty.json()["detail"] == EMPTY_AUDIO

    big = b"\x00" * (MAX_AUDIO_BYTES + 1)
    large = await client.post("/chat/transcribe", files=upload(big), headers=headers)
    assert large.status_code == 413
    assert large.json()["detail"] == TOO_LARGE
    assert transcriber.received == []


async def test_transcribe_reports_silence_and_unreadable_audio(
    client: AsyncClient, onboarded: Onboarded, transcriber: FakeTranscriber
) -> None:
    headers, _ = await onboarded()
    transcriber.text = ""
    silent = await client.post("/chat/transcribe", files=upload(), headers=headers)
    assert silent.status_code == 422
    assert silent.json()["detail"] == NO_SPEECH

    transcriber.fail = True
    broken = await client.post("/chat/transcribe", files=upload(), headers=headers)
    assert broken.status_code == 422
    assert broken.json()["detail"] == UNREADABLE
