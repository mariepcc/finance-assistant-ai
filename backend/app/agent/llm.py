from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any, Protocol, cast

import anthropic
from anthropic import AsyncAnthropic
from pydantic import BaseModel

from app.agent.tracing import NOOP_TRACER, Observation, Tracer
from app.agent.types import AgentError, Message, StepResult, ToolCall, Usage

ROUTER_MAX_TOKENS = 2048
WORKER_MAX_TOKENS = 8000
TEXT_MAX_TOKENS = 4000


class LLM(Protocol):
    async def parse[T: BaseModel](
        self, *, model: str, system: str, messages: list[Message], output: type[T], effort: str
    ) -> tuple[T | None, Usage]: ...

    async def step(
        self,
        *,
        model: str,
        system: str,
        messages: list[Message],
        tools: list[dict[str, Any]],
        effort: str,
    ) -> StepResult: ...

    async def complete(
        self, *, model: str, system: str, messages: list[Message], effort: str
    ) -> tuple[str, Usage]: ...


def _usage(raw: Any) -> Usage:
    return Usage(input_tokens=raw.input_tokens or 0, output_tokens=raw.output_tokens or 0)


def _text(content: list[Any]) -> str:
    return "".join(b.text for b in content if getattr(b, "type", None) == "text").strip()


def _check_stop(stop_reason: str | None) -> None:
    if stop_reason == "refusal":
        raise AgentError("Model odmówił odpowiedzi na to pytanie.")
    if stop_reason == "max_tokens":
        raise AgentError("Odpowiedź modelu okazała się za długa. Spróbuj zadać węższe pytanie.")


def _api_error(exc: anthropic.AnthropicError) -> AgentError:
    if isinstance(exc, anthropic.AuthenticationError | anthropic.PermissionDeniedError):
        return AgentError("Asystent jest niedostępny: nieprawidłowy klucz API.")
    if isinstance(exc, anthropic.RateLimitError):
        return AgentError("Za dużo zapytań do modelu. Spróbuj za chwilę.")
    if isinstance(exc, anthropic.APITimeoutError | anthropic.APIConnectionError):
        return AgentError("Brak połączenia z modelem językowym. Spróbuj ponownie.")
    return AgentError("Model językowy jest chwilowo niedostępny. Spróbuj ponownie.")


def _usage_details(usage: Usage) -> dict[str, int]:
    return {"input": usage.input_tokens, "output": usage.output_tokens}


class AnthropicLLM:
    def __init__(self, api_key: str, timeout: float, tracer: Tracer = NOOP_TRACER) -> None:
        self._client = AsyncAnthropic(api_key=api_key, timeout=timeout, max_retries=2)
        self._tracer = tracer

    @contextmanager
    def _generation(
        self,
        name: str,
        *,
        model: str,
        system: str,
        messages: list[Message],
        effort: str,
        max_tokens: int,
        metadata: dict[str, Any] | None = None,
    ) -> Iterator[Observation]:
        with self._tracer.observe(
            name,
            as_type="generation",
            model=model,
            input={"system": system, "messages": messages},
            model_parameters={"effort": effort, "max_tokens": max_tokens},
            metadata=metadata,
        ) as generation:
            try:
                yield generation
            except AgentError as exc:
                generation.update(level="ERROR", status_message=exc.message)
                raise

    async def parse[T: BaseModel](
        self, *, model: str, system: str, messages: list[Message], output: type[T], effort: str
    ) -> tuple[T | None, Usage]:
        with self._generation(
            "structured_output",
            model=model,
            system=system,
            messages=messages,
            effort=effort,
            max_tokens=ROUTER_MAX_TOKENS,
            metadata={"output_schema": output.__name__},
        ) as generation:
            try:
                response = await self._client.messages.parse(
                    model=model,
                    max_tokens=ROUTER_MAX_TOKENS,
                    system=system,
                    messages=cast(Any, messages),
                    output_format=output,
                    output_config=cast(Any, {"effort": effort}),
                )
            except anthropic.AnthropicError as exc:
                raise _api_error(exc) from exc
            except ValueError:
                generation.update(level="WARNING", status_message="niepoprawne wyjście")
                return None, Usage()
            usage = _usage(response.usage)
            parsed = response.parsed_output
            generation.update(
                output=parsed.model_dump() if parsed is not None else None,
                usage_details=_usage_details(usage),
                metadata={"stop_reason": response.stop_reason},
            )
            _check_stop(response.stop_reason)
            return parsed, usage

    async def step(
        self,
        *,
        model: str,
        system: str,
        messages: list[Message],
        tools: list[dict[str, Any]],
        effort: str,
    ) -> StepResult:
        with self._generation(
            "tool_step",
            model=model,
            system=system,
            messages=messages,
            effort=effort,
            max_tokens=WORKER_MAX_TOKENS,
            metadata={"tools": [t["name"] for t in tools]},
        ) as generation:
            try:
                response = await self._client.messages.create(
                    model=model,
                    max_tokens=WORKER_MAX_TOKENS,
                    system=system,
                    messages=cast(Any, messages),
                    tools=cast(Any, tools),
                    output_config=cast(Any, {"effort": effort}),
                )
            except anthropic.AnthropicError as exc:
                raise _api_error(exc) from exc
            usage = _usage(response.usage)
            generation.update(
                output=[b.model_dump() for b in response.content],
                usage_details=_usage_details(usage),
                metadata={"stop_reason": response.stop_reason},
            )
            _check_stop(response.stop_reason)
            calls = [
                ToolCall(id=b.id, name=b.name, input=dict(b.input))
                for b in response.content
                if b.type == "tool_use"
            ]
            return StepResult(
                content=list(response.content),
                text=_text(list(response.content)),
                tool_calls=calls,
                usage=usage,
            )

    async def complete(
        self, *, model: str, system: str, messages: list[Message], effort: str
    ) -> tuple[str, Usage]:
        with self._generation(
            "completion",
            model=model,
            system=system,
            messages=messages,
            effort=effort,
            max_tokens=TEXT_MAX_TOKENS,
        ) as generation:
            try:
                response = await self._client.messages.create(
                    model=model,
                    max_tokens=TEXT_MAX_TOKENS,
                    system=system,
                    messages=cast(Any, messages),
                    output_config=cast(Any, {"effort": effort}),
                )
            except anthropic.AnthropicError as exc:
                raise _api_error(exc) from exc
            text = _text(list(response.content))
            usage = _usage(response.usage)
            generation.update(
                output=text,
                usage_details=_usage_details(usage),
                metadata={"stop_reason": response.stop_reason},
            )
            _check_stop(response.stop_reason)
            return text, usage
