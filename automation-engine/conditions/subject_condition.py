from .base import ConditionSpec, text_compare

SUBJECT_OPERATORS = ("contains", "not_contains", "equals", "not_equals", "starts_with", "ends_with", "regex")
BODY_OPERATORS = ("contains", "not_contains", "regex")

SPEC = ConditionSpec("subject", SUBJECT_OPERATORS, lambda ctx: ctx.email.get("subject", ""), text_compare)
BODY_SPEC = ConditionSpec("body", BODY_OPERATORS, lambda ctx: ctx.email.get("body", ""), text_compare)
