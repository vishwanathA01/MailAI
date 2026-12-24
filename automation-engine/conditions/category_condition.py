from .base import ConditionSpec, enum_compare


def _is_lead_compare(operator: str, actual, expected) -> bool:
    if operator != "equals":
        raise ValueError(f"Unsupported operator: {operator}")
    return bool(actual) == (str(expected).lower() in ("true", "1", "yes"))


SPEC = ConditionSpec("category", ("equals", "not_equals", "in"), lambda ctx: (ctx.email.get("ai") or {}).get("category"), enum_compare)
LEAD_SPEC = ConditionSpec("is_lead", ("equals",), lambda ctx: (ctx.email.get("ai") or {}).get("is_lead"), _is_lead_compare)
