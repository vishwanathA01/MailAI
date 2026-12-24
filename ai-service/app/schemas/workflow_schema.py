from typing import Any

from pydantic import BaseModel, Field


class WorkflowDefinition(BaseModel):
    id: str = "draft"
    name: str = ""
    trigger: dict[str, Any]
    conditions: list[dict[str, Any]] = Field(default_factory=list)
    condition_logic: str = "all"
    actions: list[dict[str, Any]] = Field(default_factory=list)
    require_approval: bool = True
    last_run_at: str | None = None


class WorkflowEvent(BaseModel):
    type: str
    now: str | None = None
    email: dict[str, Any] | None = None
    lead: dict[str, Any] | None = None


class PlanRequest(BaseModel):
    workflow: WorkflowDefinition
    event: WorkflowEvent
    settings: dict[str, Any] = Field(default_factory=dict)


class ValidateRequest(BaseModel):
    workflow: WorkflowDefinition


class SuggestRequest(BaseModel):
    description: str = Field(min_length=5, max_length=2000)
