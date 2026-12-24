from .base import TONES, as_bool

TYPE = "create_draft"
REQUIRES_EMAIL = False


def validate(params: dict) -> list[str]:
    errors = []
    use_ai = as_bool(params.get("use_ai"), True)
    if not use_ai and not str(params.get("body") or "").strip():
        errors.append("create_draft: body is required when use_ai is false")
    if params.get("tone") and params["tone"] not in TONES:
        errors.append(f"create_draft: tone must be one of {', '.join(TONES)}")
    return errors


def plan(params: dict, ctx) -> dict:
    return {
        "use_ai": as_bool(params.get("use_ai"), True),
        "tone": params.get("tone") or "professional",
        "instructions": params.get("instructions") or "",
        "subject": params.get("subject") or "",
        "body": params.get("body") or "",
        "to": params.get("to") or "",
    }
