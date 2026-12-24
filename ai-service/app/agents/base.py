from abc import ABC, abstractmethod
from typing import Any


class Agent(ABC):
    name: str = "agent"
    description: str = ""

    @abstractmethod
    def run(self, payload: dict[str, Any], state: "AgentState | None" = None) -> dict[str, Any]:  # noqa: F821
        ...

    def describe(self) -> dict:
        return {"name": self.name, "description": self.description}


class AgentInputError(ValueError):
    """Raised when an agent receives an invalid payload (mapped to HTTP 400)."""


def require_email(payload: dict) -> dict:
    email = payload.get("email")
    if not isinstance(email, dict):
        raise AgentInputError("payload.email is required")
    return email
