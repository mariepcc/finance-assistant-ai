import importlib.util
import io
import logging
import threading
from functools import lru_cache
from typing import TYPE_CHECKING, Protocol

import numpy as np

from app.config import Settings

if TYPE_CHECKING:
    from faster_whisper import WhisperModel

logger = logging.getLogger(__name__)

LANGUAGE = "pl"
BEAM_SIZE = 5
SAMPLE_RATE = 16000
VOCABULARY_PROMPT = (
    "Kawa 14 zł i bilet 4,40 zł. Biedronka 87,30 zł, Żabka, Lidl, Rossmann, Orlen. "
    "Stałe płatności i subskrypcje: Spotify, Netflix, czynsz, rachunki. "
    "Przelew, wypłata, budżet na transport 300 zł. Ile wydałam w październiku na jedzenie?"
)


class TranscriptionError(Exception):
    pass


class Transcriber(Protocol):
    @property
    def name(self) -> str: ...

    def transcribe(self, audio: bytes) -> str: ...


def _clean(text: str) -> str:
    return " ".join(text.split())


class FasterWhisperTranscriber:
    def __init__(self, model_size: str, compute_type: str) -> None:
        self.name = f"faster-whisper/{model_size}"
        self._model_size = model_size
        self._compute_type = compute_type
        self._model: WhisperModel | None = None
        self._load_lock = threading.Lock()
        self._run_lock = threading.Lock()

    def load(self) -> "WhisperModel":
        with self._load_lock:
            if self._model is None:
                from faster_whisper import WhisperModel

                self._model = WhisperModel(
                    self._model_size, device="cpu", compute_type=self._compute_type
                )
            return self._model

    def transcribe(self, audio: bytes) -> str:
        model = self.load()
        with self._run_lock:
            try:
                segments, _ = model.transcribe(
                    io.BytesIO(audio),
                    language=LANGUAGE,
                    beam_size=BEAM_SIZE,
                    vad_filter=True,
                    initial_prompt=VOCABULARY_PROMPT,
                    condition_on_previous_text=False,
                )
                return _clean(" ".join(s.text.strip() for s in segments))
            except Exception as exc:
                raise TranscriptionError(str(exc)) from exc


def speech_only(audio: bytes) -> np.ndarray | None:
    from faster_whisper.audio import decode_audio
    from faster_whisper.vad import VadOptions, collect_chunks, get_speech_timestamps

    try:
        samples = decode_audio(io.BytesIO(audio), sampling_rate=SAMPLE_RATE)
    except Exception as exc:
        raise TranscriptionError(str(exc)) from exc
    chunks = get_speech_timestamps(samples, VadOptions(), sampling_rate=SAMPLE_RATE)
    if not chunks:
        return None
    parts, _ = collect_chunks(samples, chunks, sampling_rate=SAMPLE_RATE)
    return np.concatenate(parts)


class MlxWhisperTranscriber:
    def __init__(self, repo: str) -> None:
        self.name = f"mlx-whisper/{repo.rsplit('/', 1)[-1]}"
        self._repo = repo
        self._lock = threading.Lock()

    def _run(self, samples: np.ndarray) -> str:
        import mlx_whisper

        result = mlx_whisper.transcribe(
            samples,
            path_or_hf_repo=self._repo,
            language=LANGUAGE,
            initial_prompt=VOCABULARY_PROMPT,
            condition_on_previous_text=False,
        )
        return str(result.get("text", ""))

    def load(self) -> None:
        with self._lock:
            self._run(np.zeros(SAMPLE_RATE, dtype=np.float32))

    def transcribe(self, audio: bytes) -> str:
        samples = speech_only(audio)
        if samples is None:
            return ""
        with self._lock:
            try:
                return _clean(self._run(samples))
            except Exception as exc:
                raise TranscriptionError(str(exc)) from exc


def mlx_available() -> bool:
    return importlib.util.find_spec("mlx_whisper") is not None


@lru_cache
def _faster(model_size: str, compute_type: str) -> FasterWhisperTranscriber:
    return FasterWhisperTranscriber(model_size, compute_type)


@lru_cache
def _mlx(repo: str) -> MlxWhisperTranscriber:
    return MlxWhisperTranscriber(repo)


def _build(settings: Settings) -> FasterWhisperTranscriber | MlxWhisperTranscriber:
    if settings.whisper_engine == "mlx":
        if mlx_available():
            return _mlx(settings.whisper_mlx_model)
        logger.warning("mlx-whisper is not installed, falling back to faster-whisper")
    return _faster(settings.whisper_model, settings.whisper_compute_type)


def get_transcriber(settings: Settings) -> Transcriber:
    return _build(settings)


def preload(settings: Settings) -> None:
    try:
        _build(settings).load()
    except Exception:
        logger.exception("whisper preload failed")


def preload_in_background(settings: Settings) -> None:
    threading.Thread(target=preload, args=(settings,), name="whisper-preload", daemon=True).start()
