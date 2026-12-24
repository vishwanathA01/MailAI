from .base import ConditionSpec, enum_compare

SENTIMENTS = ("positive", "neutral", "negative")

SPEC = ConditionSpec("sentiment", ("equals", "not_equals", "in"), lambda ctx: (ctx.email.get("ai") or {}).get("sentiment"), enum_compare)
