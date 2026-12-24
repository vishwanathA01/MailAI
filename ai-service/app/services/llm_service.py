"""Thin wrapper around the OpenAI client.

Every call returns None on failure so callers can fall back to deterministic heuristics:
the AI service stays fully usable without an API key (provider = "heuristic").
"""

import json
from functools import lru_cache

from ..config.logging import get_logger
from ..config.settings import get_settings

log = get_logger("llm")


class LLMService:
    def __init__(self) -> None:
        self.settings = get_settings()
        self._client = None
        if self.settings.llm_enabled:
            try:
                from openai import OpenAI

                self._client = OpenAI(
                    api_key=self.settings.openai_api_key,
                    base_url=self.settings.openai_base_url or None,
                    timeout=self.settings.llm_timeout_seconds,
                    max_retries=1,
                )
            except Exception as exc:  # pragma: no cover - import/config failure
                log.warning("OpenAI client unavailable: %s", exc)

    @property
    def available(self) -> bool:
        return self._client is not None

    @property
    def provider(self) -> str:
        return f"openai:{self.settings.openai_model}" if self.available else "heuristic"

    def _chat(self, system: str, user: str, *, temperature: float, max_tokens: int, json_mode: bool) -> str | None:
        if not self._client:
            return None
        try:
            kwargs = {
                "model": self.settings.openai_model,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                "temperature": temperature,
                "max_tokens": max_tokens,
            }
            if json_mode:
                kwargs["response_format"] = {"type": "json_object"}
            response = self._client.chat.completions.create(**kwargs)
            return (response.choices[0].message.content or "").strip()
        except Exception as exc:
            log.warning("LLM call failed, falling back to heuristics: %s", exc.__class__.__name__)
            return None

    def complete_json(self, system: str, user: str, *, temperature: float = 0.1, max_tokens: int = 700) -> dict | None:
        raw = self._chat(system, user, temperature=temperature, max_tokens=max_tokens, json_mode=True)
        if not raw:
            return None
        try:
            data = json.loads(raw)
            return data if isinstance(data, dict) else None
        except json.JSONDecodeError:
            log.warning("LLM returned invalid JSON")
            return None

    def complete_text(self, system: str, user: str, *, temperature: float = 0.4, max_tokens: int = 900) -> str | None:
        return self._chat(system, user, temperature=temperature, max_tokens=max_tokens, json_mode=False)

    def embed(self, texts: list[str]) -> list[list[float]] | None:
        if not self._client or not texts:
            return None
        try:
            response = self._client.embeddings.create(model=self.settings.openai_embedding_model, input=[t[:8000] for t in texts])
            return [item.embedding for item in response.data]
        except Exception as exc:
            log.warning("Embedding call failed: %s", exc.__class__.__name__)
            return None


@lru_cache
def get_llm() -> LLMService:
    return LLMService()
