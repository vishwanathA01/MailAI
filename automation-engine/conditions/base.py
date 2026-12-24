import re
from dataclasses import dataclass
from typing import Any, Callable


@dataclass(frozen=True)
class ConditionSpec:
    field: str
    operators: tuple[str, ...]
    resolve: Callable[[Any], Any]  # ExecutionContext -> actual value
    compare: Callable[[str, Any, Any], bool]  # (operator, actual, expected) -> bool


def text_compare(operator: str, actual: Any, expected: Any) -> bool:
    a = str(actual or "").lower()
    e = str(expected or "").lower().strip()
    if operator == "contains":
        return e in a
    if operator == "not_contains":
        return e not in a
    if operator == "equals":
        return a.strip() == e
    if operator == "not_equals":
        return a.strip() != e
    if operator == "starts_with":
        return a.startswith(e)
    if operator == "ends_with":
        return a.endswith(e)
    if operator == "regex":
        try:
            return re.search(str(expected), str(actual or ""), re.IGNORECASE) is not None
        except re.error:
            return False
    if operator == "in":
        values = expected if isinstance(expected, list) else [v.strip() for v in str(expected).split(",")]
        return a.strip() in [str(v).lower() for v in values]
    raise ValueError(f"Unsupported operator: {operator}")


def enum_compare(operator: str, actual: Any, expected: Any) -> bool:
    a = str(actual or "").lower()
    if operator == "equals":
        return a == str(expected).lower()
    if operator == "not_equals":
        return a != str(expected).lower()
    if operator == "in":
        values = expected if isinstance(expected, list) else str(expected).split(",")
        return a in [str(v).strip().lower() for v in values]
    raise ValueError(f"Unsupported operator: {operator}")
