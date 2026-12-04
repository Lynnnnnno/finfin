import os
from typing import Protocol

import httpx


class LLMError(Exception):
    """The AI provider could not be reached or answered badly."""


class LLM(Protocol):
    async def complete(self, messages: list[dict]) -> str: ...


class GroqLLM:
    URL = "https://api.groq.com/openai/v1/chat/completions"

    def __init__(self, api_key: str | None = None, model: str | None = None, timeout: float = 20.0):
        self.api_key = api_key or os.environ.get("GROQ_API_KEY", "")
        self.model = model or os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")
        self.timeout = timeout

    def _body(self, messages: list[dict]) -> dict:
        body = {
            "model": self.model,
            "messages": messages,
            "temperature": 0.2,
            # Room for a reasoning model to think AND answer. Too small and the answer comes back empty.
            "max_tokens": 1500,
            "response_format": {"type": "json_object"},
        }
        if "gpt-oss" in self.model:
            body["reasoning_effort"] = "low"  # only these models take this setting
        return body

    async def complete(self, messages: list[dict]) -> str:
        if not self.api_key:
            raise LLMError("GROQ_API_KEY is not set")
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                r = await client.post(
                    self.URL,
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json=self._body(messages),
                )
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"]
        except httpx.HTTPStatusError as e:
            # Only the status code is kept (e.g. 429 = rate limited). Never the body: it holds the user's numbers.
            raise LLMError(f"HTTP {e.response.status_code}") from e
        except (httpx.HTTPError, KeyError, IndexError, ValueError) as e:
            raise LLMError(type(e).__name__) from e
