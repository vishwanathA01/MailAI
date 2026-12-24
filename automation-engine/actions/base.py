from ..executor.templating import render

TONES = ("professional", "friendly", "concise", "formal", "empathetic", "persuasive", "casual")


def as_bool(value, default=False) -> bool:
    if value is None or value == "":
        return default
    if isinstance(value, bool):
        return value
    return str(value).lower() in ("true", "1", "yes", "on")


def as_number(value, default=None):
    if value is None or value == "":
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def resolve_params(params: dict, ctx) -> dict:
    return render(dict(params or {}), ctx.variables)
