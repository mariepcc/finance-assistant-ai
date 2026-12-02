from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any, Literal

from langfuse import Langfuse, is_langfuse_span, propagate_attributes
from opentelemetry import context as otel_context

from app.config import Settings

ObservationType = Literal["span", "agent", "tool", "chain", "generation", "guardrail"]
CONTENT_KEYS = ("input", "output")


class Observation:
    def __init__(self, inner: Any = None, capture_content: bool = True) -> None:
        self._inner = inner
        self._capture = capture_content

    def update(self, **fields: Any) -> None:
        if self._inner is None:
            return
        if not self._capture:
            for key in CONTENT_KEYS:
                fields.pop(key, None)
        self._inner.update(**fields)


class Tracer:
    def __init__(self, client: Langfuse | None = None, capture_content: bool = True) -> None:
        self._client = client
        self._capture = capture_content

    @property
    def enabled(self) -> bool:
        return self._client is not None

    @contextmanager
    def trace(
        self,
        *,
        name: str,
        user_id: str | None = None,
        session_id: str | None = None,
        tags: list[str] | None = None,
    ) -> Iterator[None]:
        if self._client is None:
            yield
            return
        token = otel_context.attach(otel_context.Context())
        try:
            with propagate_attributes(
                trace_name=name, user_id=user_id, session_id=session_id, tags=tags
            ):
                yield
        finally:
            otel_context.detach(token)

    @contextmanager
    def observe(
        self, name: str, as_type: ObservationType = "span", **fields: Any
    ) -> Iterator[Observation]:
        if self._client is None:
            yield Observation()
            return
        if not self._capture:
            for key in CONTENT_KEYS:
                fields.pop(key, None)
        with self._client.start_as_current_observation(
            name=name, as_type=as_type, **fields
        ) as inner:
            yield Observation(inner, self._capture)

    def score(self, name: str, value: float, comment: str | None = None) -> None:
        if self._client is None:
            return
        self._client.score_current_trace(
            name=name, value=value, data_type="BOOLEAN", comment=comment
        )

    def shutdown(self) -> None:
        if self._client is not None:
            self._client.shutdown()


NOOP_TRACER = Tracer()
_TRACERS: dict[tuple[str, str, str, str, bool], Tracer] = {}


def get_tracer(settings: Settings) -> Tracer:
    public_key = settings.langfuse_public_key
    secret = settings.langfuse_secret_key.get_secret_value() if settings.langfuse_secret_key else ""
    if not public_key or not secret:
        return NOOP_TRACER
    key = (
        public_key,
        secret,
        settings.langfuse_base_url,
        settings.langfuse_environment,
        settings.langfuse_capture_content,
    )
    tracer = _TRACERS.get(key)
    if tracer is None:
        client = Langfuse(
            public_key=public_key,
            secret_key=secret,
            base_url=settings.langfuse_base_url,
            environment=settings.langfuse_environment,
            should_export_span=is_langfuse_span,
        )
        tracer = _TRACERS[key] = Tracer(client, settings.langfuse_capture_content)
    return tracer


def shutdown_tracers() -> None:
    for tracer in _TRACERS.values():
        tracer.shutdown()
    _TRACERS.clear()
