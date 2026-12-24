from .base import ConditionSpec, enum_compare

RANK = {"low": 1, "medium": 2, "high": 3, "urgent": 4}


def compare(operator: str, actual, expected) -> bool:
    if operator in ("gte", "lte"):
        a, e = RANK.get(str(actual or "").lower()), RANK.get(str(expected or "").lower())
        if a is None or e is None:
            return False
        return a >= e if operator == "gte" else a <= e
    return enum_compare(operator, actual, expected)


SPEC = ConditionSpec("priority", ("equals", "not_equals", "gte", "lte", "in"), lambda ctx: (ctx.email.get("ai") or {}).get("priority"), compare)
