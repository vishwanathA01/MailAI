TYPE = "lead_created"


def matches(trigger: dict, ctx) -> tuple[bool, str]:
    if ctx.event.get("type") != TYPE:
        return False, f"event type {ctx.event.get('type')} is not {TYPE}"
    if not ctx.lead:
        return False, "event has no lead"
    min_score = (trigger.get("config") or {}).get("min_score")
    if min_score is not None and (ctx.lead.get("score") or 0) < float(min_score):
        return False, f"lead score {ctx.lead.get('score')} below {min_score}"
    return True, "new lead"


def validate(config: dict) -> list[str]:
    min_score = config.get("min_score")
    if min_score is not None:
        try:
            if not 0 <= float(min_score) <= 100:
                return ["min_score must be between 0 and 100"]
        except (TypeError, ValueError):
            return ["min_score must be a number"]
    return []
