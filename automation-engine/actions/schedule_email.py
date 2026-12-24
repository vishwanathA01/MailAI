from .base import as_bool, as_number
from .send_email import validate_recipients

TYPE = "schedule_email"
REQUIRES_EMAIL = False
MAX_DELAY_MINUTES = 60 * 24 * 90


def validate(params: dict) -> list[str]:
    errors = validate_recipients(str(params.get("to") or ""), TYPE)
    delay = as_number(params.get("delay_minutes"))
    if delay is None or delay < 1 or delay > MAX_DELAY_MINUTES:
        errors.append("schedule_email: delay_minutes must be between 1 and 129600")
    if not as_bool(params.get("use_ai")) and not str(params.get("body") or "").strip():
        errors.append("schedule_email: body is required")
    return errors


def plan(params: dict, ctx) -> dict:
    return {
        "to": params.get("to") or "",
        "subject": params.get("subject") or "",
        "body": params.get("body") or "",
        "use_ai": as_bool(params.get("use_ai")),
        "delay_minutes": int(as_number(params.get("delay_minutes"), 60)),
        "requires_approval": ctx.require_approval,
    }
