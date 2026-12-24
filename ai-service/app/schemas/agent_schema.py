from typing import Any

from pydantic import BaseModel, Field


class AgentRunRequest(BaseModel):
    agent: str = Field(min_length=1, max_length=40)
    input: dict[str, Any] = Field(default_factory=dict)


class ChatContext(BaseModel):
    emails: list[dict[str, Any]] = Field(default_factory=list, max_length=50)
    stats: dict[str, Any] = Field(default_factory=dict)
    followups: list[dict[str, Any]] = Field(default_factory=list)
    leads: list[dict[str, Any]] = Field(default_factory=list)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: str | None = Field(default=None, max_length=80)
    user_name: str = ""
    context: ChatContext = Field(default_factory=ChatContext)
