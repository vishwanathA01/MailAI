from fastapi import APIRouter, HTTPException

from ...agents.base import AgentInputError
from ...agents.orchestrator import AGENTS
from ...schemas.workflow_schema import PlanRequest, SuggestRequest, ValidateRequest
from ...tools import workflow_tools

router = APIRouter(prefix="/workflows", tags=["workflows"])


@router.get("/catalog")
def catalog():
    return workflow_tools.catalog()


@router.post("/validate")
def validate(req: ValidateRequest):
    errors = workflow_tools.validate(req.workflow.model_dump())
    return {"valid": not errors, "errors": errors}


@router.post("/plan")
def plan(req: PlanRequest):
    return workflow_tools.plan(req.workflow.model_dump(), req.event.model_dump(), req.settings)


@router.post("/suggest")
def suggest(req: SuggestRequest):
    try:
        return AGENTS["workflow"].run({"mode": "suggest", "description": req.description})
    except AgentInputError as exc:
        raise HTTPException(400, str(exc)) from exc
