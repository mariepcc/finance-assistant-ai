import io
import wave

import numpy as np
import pytest

from app.services.transcription import (
    SAMPLE_RATE,
    MlxWhisperTranscriber,
    TranscriptionError,
    speech_only,
)


def wav(samples: np.ndarray) -> bytes:
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(SAMPLE_RATE)
        out.writeframes((samples * 32767).astype(np.int16).tobytes())
    return buffer.getvalue()


def test_silence_has_no_speech() -> None:
    assert speech_only(wav(np.zeros(SAMPLE_RATE * 2, dtype=np.float32))) is None


def test_silence_is_not_sent_to_the_model(monkeypatch: pytest.MonkeyPatch) -> None:
    transcriber = MlxWhisperTranscriber("mlx-community/whisper-large-v3-turbo")

    def fail(_: np.ndarray) -> str:
        raise AssertionError("model should not run on silence")

    monkeypatch.setattr(transcriber, "_run", fail)
    assert transcriber.transcribe(wav(np.zeros(SAMPLE_RATE, dtype=np.float32))) == ""
    assert transcriber.name == "mlx-whisper/whisper-large-v3-turbo"


def test_unreadable_audio_raises_transcription_error() -> None:
    with pytest.raises(TranscriptionError):
        speech_only(b"to nie jest plik audio")
