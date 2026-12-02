import json
import uuid
from collections.abc import Iterator
from datetime import date
from typing import Any

import pytest
from anthropic.types import Message as AnthropicMessage
from langfuse import Langfuse, is_langfuse_span
from langfuse import LangfuseOtelSpanAttributes as A
from opentelemetry.sdk.trace import ReadableSpan, TracerProvider
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

from app.agent.llm import AnthropicLLM
from app.agent.orchestrator import ChatInput, Orchestrator
from app.agent.router import RouteDecision
from app.agent.tracing import NOOP_TRACER, Tracer, get_tracer
from app.config import Settings
from tests.fakes import FakeGateway, FakeLLM, text_step, tool_step

TODAY = date(2026, 11, 9)
SUMMARY_CALL = ("get_summary", {"date_from": "2026-10-01", "date_to": "2026-10-31"})


class Recorded:
    def __init__(self, client: Langfuse, exporter: InMemorySpanExporter) -> None:
        self.client = client
        self.exporter = exporter
        self.scores: dict[str, float] = {}

    def spans(self) -> dict[str, ReadableSpan]:
        self.client.flush()
        return {s.name: s for s in self.exporter.get_finished_spans()}


def make_tracer(monkeypatch: pytest.MonkeyPatch, capture: bool) -> tuple[Tracer, Recorded]:
    exporter = InMemorySpanExporter()
    client = Langfuse(
        public_key=f"pk-lf-{uuid.uuid4()}",
        secret_key="sk-lf-test",
        base_url="http://127.0.0.1:9",
        span_exporter=exporter,
        should_export_span=is_langfuse_span,
    )
    recorded = Recorded(client, exporter)

    def score(*, name: str, value: float, **_: Any) -> None:
        recorded.scores[name] = value

    monkeypatch.setattr(client, "score_current_trace", score)
    return Tracer(client, capture), recorded


@pytest.fixture
def traced(monkeypatch: pytest.MonkeyPatch) -> Iterator[tuple[Tracer, Recorded]]:
    tracer, recorded = make_tracer(monkeypatch, capture=True)
    yield tracer, recorded
    tracer.shutdown()


def attr(span: ReadableSpan, key: str) -> Any:
    return (span.attributes or {}).get(key)


async def run_chat(tracer: Tracer, llm: FakeLLM) -> None:
    settings = Settings.model_validate({"anthropic_api_key": None})
    orchestrator = Orchestrator(llm, FakeGateway(), settings, tracer)
    chat = ChatInput(
        message="Ile wydałam w październiku?",
        today=TODAY,
        user_id="user-1",
        session_id="sesja-1",
    )
    [_ async for _ in orchestrator.answer(chat)]


def analysis_llm(answer: str) -> FakeLLM:
    return FakeLLM(
        routes=[RouteDecision.model_validate({"categories": ["analysis"]})],
        steps={"analysis": [tool_step(SUMMARY_CALL), text_step(answer)]},
    )


async def test_chat_trace_has_router_worker_and_tool_spans(
    traced: tuple[Tracer, Recorded],
) -> None:
    tracer, recorded = traced
    library = TracerProvider().get_tracer("fastmcp")
    with library.start_as_current_span("mcp client session"):
        await run_chat(tracer, analysis_llm("Wydałaś 7937,79 zł."))
    spans = recorded.spans()

    assert {"chat", "router", "worker:analysis", "get_summary"} <= spans.keys()
    assert "mcp client session" not in spans
    root = spans["chat"]
    assert root.parent is None
    assert attr(root, A.TRACE_USER_ID) == "user-1"
    assert attr(root, A.TRACE_SESSION_ID) == "sesja-1"
    assert attr(root, A.TRACE_NAME) == "chat"
    assert attr(root, A.OBSERVATION_OUTPUT) == "Wydałaś 7937,79 zł."
    assert json.loads(attr(root, A.OBSERVATION_METADATA + ".categories")) == ["analysis"]
    assert attr(spans["get_summary"], A.OBSERVATION_TYPE) == "tool"
    assert spans["worker:analysis"].parent is not None
    assert spans["worker:analysis"].parent.span_id == root.context.span_id
    assert spans["get_summary"].parent is not None
    assert spans["get_summary"].parent.span_id == spans["worker:analysis"].context.span_id
    assert recorded.scores == {"numbers_verified": 1, "step_limit_hit": 0}


async def test_unverified_numbers_are_scored_and_flagged(
    traced: tuple[Tracer, Recorded],
) -> None:
    tracer, recorded = traced
    llm = analysis_llm("Wydałaś 9999 zł.")
    llm.completions = ["Nadal 9999 zł."]
    await run_chat(tracer, llm)
    spans = recorded.spans()

    assert attr(spans["fix_numbers"], A.OBSERVATION_LEVEL) == "WARNING"
    assert recorded.scores["numbers_verified"] == 0


async def test_content_capture_can_be_disabled(monkeypatch: pytest.MonkeyPatch) -> None:
    tracer, recorded = make_tracer(monkeypatch, capture=False)
    await run_chat(tracer, analysis_llm("Wydałaś 7937,79 zł."))
    spans = recorded.spans()
    tracer.shutdown()

    for span in spans.values():
        assert attr(span, A.OBSERVATION_INPUT) is None
        assert attr(span, A.OBSERVATION_OUTPUT) is None
    assert json.loads(attr(spans["chat"], A.OBSERVATION_METADATA + ".steps")) == 3


async def test_llm_call_is_recorded_as_generation_with_usage(
    traced: tuple[Tracer, Recorded], monkeypatch: pytest.MonkeyPatch
) -> None:
    tracer, recorded = traced
    llm = AnthropicLLM("sk-test", timeout=5, tracer=tracer)
    response = AnthropicMessage.model_validate(
        {
            "id": "msg_1",
            "type": "message",
            "role": "assistant",
            "model": "claude-haiku-5-5",
            "content": [{"type": "text", "text": "Cześć!"}],
            "stop_reason": "end_turn",
            "stop_sequence": None,
            "usage": {"input_tokens": 12, "output_tokens": 3},
        }
    )

    async def create(**_: Any) -> AnthropicMessage:
        return response

    monkeypatch.setattr(llm._client.messages, "create", create)
    text, usage = await llm.complete(
        model="claude-haiku-5-5",
        system="system",
        messages=[{"role": "user", "content": "hej"}],
        effort="low",
    )

    assert text == "Cześć!"
    assert usage.output_tokens == 3
    span = recorded.spans()["completion"]
    assert attr(span, A.OBSERVATION_TYPE) == "generation"
    assert attr(span, A.OBSERVATION_MODEL) == "claude-haiku-5-5"
    assert json.loads(attr(span, A.OBSERVATION_USAGE_DETAILS)) == {"input": 12, "output": 3}


def test_tracing_is_disabled_without_keys() -> None:
    settings = Settings.model_validate({"langfuse_public_key": None, "langfuse_secret_key": None})
    assert get_tracer(settings) is NOOP_TRACER
    assert not NOOP_TRACER.enabled
