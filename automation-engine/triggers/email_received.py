TYPE = "email_received"


def matches(trigger: dict, ctx) -> tuple[bool, str]:
    if ctx.event.get("type") != TYPE:
        return False, f"event type {ctx.event.get('type')} is not {TYPE}"
    if not ctx.email:
        return False, "event has no email"
    return True, "new inbound email"


def validate(config: dict) -> list[str]:
    return []
