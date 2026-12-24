from . import category_condition, priority_condition, sender_condition, sentiment_condition, subject_condition
from .base import ConditionSpec

CONDITIONS: dict[str, ConditionSpec] = {
    spec.field: spec
    for spec in (
        sender_condition.SPEC,
        subject_condition.SPEC,
        subject_condition.BODY_SPEC,
        sentiment_condition.SPEC,
        priority_condition.SPEC,
        category_condition.SPEC,
        category_condition.LEAD_SPEC,
    )
}


def evaluate_condition(condition: dict, ctx) -> dict:
    """Returns {field, operator, value, actual, passed, error?}."""
    field, operator, expected = condition.get("field"), condition.get("operator"), condition.get("value")
    spec = CONDITIONS.get(field)
    result = {"field": field, "operator": operator, "value": expected, "passed": False}
    if spec is None:
        return {**result, "error": f"Unknown condition field '{field}'"}
    if operator not in spec.operators:
        return {**result, "error": f"Operator '{operator}' is not valid for '{field}'"}
    actual = spec.resolve(ctx)
    result["actual"] = actual if not isinstance(actual, dict) else actual.get("email")
    try:
        result["passed"] = bool(spec.compare(operator, actual, expected))
    except ValueError as exc:
        result["error"] = str(exc)
    return result
