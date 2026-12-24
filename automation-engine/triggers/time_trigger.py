from ..executor.execution_context import parse_time
from ..scheduler.scheduler import is_due, validate_schedule

TYPE = "time"


def matches(trigger: dict, ctx) -> tuple[bool, str]:
    if ctx.event.get("type") != TYPE:
        return False, f"event type {ctx.event.get('type')} is not {TYPE}"
    config = trigger.get("config") or {}
    last_run = parse_time(ctx.workflow.get("last_run_at"))
    if is_due(config, last_run, ctx.now):
        return True, "schedule is due"
    return False, "schedule not due yet"


def validate(config: dict) -> list[str]:
    return validate_schedule(config)
