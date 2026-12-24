import time

from ..agents.base import AgentInputError
from ..config.logging import get_logger
from .state_manager import AgentState

log = get_logger("orchestration")


def execute(agent, payload: dict, state: AgentState, *, raise_input_errors: bool = True) -> dict | None:
    start = time.perf_counter()
    try:
        output = agent.run(payload, state)
        state.outputs[agent.name] = output
        return output
    except AgentInputError:
        if raise_input_errors:
            raise
        state.errors[agent.name] = "invalid input"
        return None
    except Exception as exc:  # one failing agent must not break a pipeline
        log.exception("Agent %s failed", agent.name)
        state.errors[agent.name] = f"{exc.__class__.__name__}: {exc}"
        return None
    finally:
        state.timings_ms[agent.name] = int((time.perf_counter() - start) * 1000)
