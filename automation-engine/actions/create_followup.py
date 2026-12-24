from .base import as_number

TYPE = "create_followup"
REQUIRES_EMAIL = False


def validate(params: dict) -> list[str]:
    days = as_number(params.get("days"), 3)
    if days is None or days < 0 or days > 365:
        return ["create_followup: days must be between 0 and 365"]
    return []


def plan(params: dict, ctx) -> dict:
    default_title = f"Follow up: {ctx.email.get('subject')}" if ctx.email else f"Follow up ({ctx.workflow.get('name', 'workflow')})"
    return {"days": as_number(params.get("days"), 3), "title": params.get("title") or default_title}
