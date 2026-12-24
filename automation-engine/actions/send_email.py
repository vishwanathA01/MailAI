import re

from .base import TONES, as_bool

TYPE = "send_email"
REQUIRES_EMAIL = False
EMAIL_RE = re.compile(r"^[^@\s,]+@[^@\s,]+\.[^@\s,]+$")


def validate_recipients(value: str, action: str) -> list[str]:
    if not value or "{{" in value:
        return []
    bad = [r.strip() for r in value.split(",") if r.strip() and not EMAIL_RE.match(re.sub(r".*<([^>]+)>.*", r"\1", r.strip()))]
    return [f"{action}: invalid recipient(s): {', '.join(bad)}"] if bad else []


def validate(params: dict) -> list[str]:
    errors = validate_recipients(str(params.get("to") or ""), TYPE)
    if not as_bool(params.get("use_ai")) and not str(params.get("body") or "").strip():
        errors.append("send_email: body is required when use_ai is false")
    if params.get("tone") and params["tone"] not in TONES:
        errors.append(f"send_email: tone must be one of {', '.join(TONES)}")
    return errors


def plan(params: dict, ctx) -> dict:
    return {
        "to": params.get("to") or "",
        "subject": params.get("subject") or "",
        "body": params.get("body") or "",
        "use_ai": as_bool(params.get("use_ai")),
        "tone": params.get("tone") or "professional",
        "instructions": params.get("instructions") or "",
        # Outbound email requires human approval unless both the workflow and org policy disable it.
        "requires_approval": ctx.require_approval,
    }
