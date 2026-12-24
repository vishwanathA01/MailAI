"""Minimal {{variable.path}} templating for action parameters."""

import re
from typing import Any

_PATTERN = re.compile(r"\{\{\s*([\w.]+)\s*\}\}")


def lookup(variables: dict, path: str) -> Any:
    value: Any = variables
    for part in path.split("."):
        if isinstance(value, dict) and part in value:
            value = value[part]
        else:
            return ""
    return "" if value is None else value


def render(value: Any, variables: dict) -> Any:
    """Renders strings recursively inside dicts/lists. Unknown variables render as empty strings."""
    if isinstance(value, str):
        return _PATTERN.sub(lambda m: str(lookup(variables, m.group(1))), value)
    if isinstance(value, list):
        return [render(v, variables) for v in value]
    if isinstance(value, dict):
        return {k: render(v, variables) for k, v in value.items()}
    return value


def build_variables(event: dict) -> dict:
    email = event.get("email") or {}
    lead = event.get("lead") or {}
    sender_name = email.get("sender_name") or (email.get("sender") or "").split("@")[0]
    return {
        "sender": {"name": sender_name, "first_name": sender_name.split(" ")[0] if sender_name else "", "email": email.get("sender", "")},
        "subject": email.get("subject", ""),
        "email": email,
        "lead": lead,
        "ai": email.get("ai") or {},
        "now": event.get("now", ""),
    }
