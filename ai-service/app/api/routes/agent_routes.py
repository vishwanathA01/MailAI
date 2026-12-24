from fastapi import APIRouter, HTTPException

from ...agents.base import AgentInputError
from ...agents.orchestrator import AGENTS, list_agents, run_agent, triage
from ...schemas.agent_schema import AgentRunRequest
from ...schemas.email_schema import EmailRequest, TextRequest

router = APIRouter(tags=["agents"])


@router.get("/agents")
def agents():
    return {"agents": list_agents()}


@router.post("/agents/run")
def run(req: AgentRunRequest):
    try:
        return run_agent(req.agent, req.input)
    except AgentInputError as exc:
        raise HTTPException(400, str(exc)) from exc


@router.post("/agents/triage")
def triage_route(req: EmailRequest):
    return triage(req.email.model_dump())


@router.post("/security/scan")
def security_scan(req: TextRequest):
    return AGENTS["security"].run({"text": req.text})
