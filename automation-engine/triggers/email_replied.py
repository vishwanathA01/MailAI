TYPE = "email_replied"


def matches(trigger: dict, ctx) -> tuple[bool, str]:
    if ctx.event.get("type") != TYPE:
        return False, f"event type {ctx.event.get('type')} is not {TYPE}"
    if not ctx.email:
        return False, "event has no email"
    return True, "contact replied to a thread"


def validate(config: dict) -> list[str]:
    return []
