from ..orchestration.agent_graph import PIPELINES
from ..orchestration.execution_manager import execute
from ..orchestration.state_manager import AgentState
from ..orchestration.task_router import route
from ..services.llm_service import get_llm
from .base import AgentInputError
from .classifier_agent import ClassifierAgent
from .followup_agent import FollowUpAgent
from .lead_agent import LeadAgent
from .reply_agent import ReplyAgent
from .scheduler_agent import SchedulerAgent
from .security_agent import SecurityAgent
from .summarizer_agent import SummarizerAgent
from .workflow_agent import WorkflowAgent
from .writer_agent import WriterAgent

AGENTS = {a.name: a for a in (SecurityAgent(), ClassifierAgent(), SummarizerAgent(), ReplyAgent(), WriterAgent(), LeadAgent(), FollowUpAgent(), SchedulerAgent(), WorkflowAgent())}


def list_agents() -> list[dict]:
    return [a.describe() for a in AGENTS.values()] + [{"name": f"pipeline:{p}", "description": " → ".join(steps)} for p, steps in PIPELINES.items()]


def run_agent(name: str, payload: dict) -> dict:
    target = route(name) or name
    if target.startswith("pipeline:"):
        return run_pipeline(target.split(":", 1)[1], payload)
    agent = AGENTS.get(target)
    if agent is None:
        raise AgentInputError(f"Unknown agent '{name}'")
    state = AgentState(input=payload)
    output = execute(agent, payload, state)
    if output is None:
        raise RuntimeError(state.errors.get(agent.name, "agent failed"))
    return {"agent": agent.name, "output": output, "duration_ms": state.timings_ms.get(agent.name), "run_id": state.run_id}


def run_pipeline(name: str, payload: dict) -> dict:
    steps = PIPELINES.get(name)
    if steps is None:
        raise AgentInputError(f"Unknown pipeline '{name}'")
    state = AgentState(input=payload)
    for step in steps:
        execute(AGENTS[step], payload, state, raise_input_errors=(step == steps[0]))
    return {
        "pipeline": name,
        "run_id": state.run_id,
        "outputs": state.outputs,
        "errors": state.errors,
        "timings_ms": state.timings_ms,
        "duration_ms": state.elapsed_ms(),
        "heuristic_only": bool(state.flags.get("heuristic_only")),
        "provider": get_llm().provider if not state.flags.get("heuristic_only") else "heuristic",
    }


def triage(email: dict) -> dict:
    """Shape consumed by the backend's Email.ai mapping."""
    result = run_pipeline("triage", {"email": email})
    out = result["outputs"]
    return {
        "classification": out.get("classifier", {}),
        "summary": out.get("summarizer", {}),
        "lead": out.get("lead", {}),
        "security": out.get("security", {}),
        "followup": out.get("followup", {}),
        "meeting": out.get("scheduler", {}),
        "errors": result["errors"],
        "timings_ms": result["timings_ms"],
        "provider": out.get("classifier", {}).get("source") or result["provider"],
    }
