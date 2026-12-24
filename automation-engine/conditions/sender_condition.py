from .base import ConditionSpec, text_compare

OPERATORS = ("contains", "not_contains", "equals", "not_equals", "ends_with", "domain", "in")


def resolve(ctx) -> dict:
    return {"email": (ctx.email.get("sender") or "").lower(), "name": ctx.email.get("sender_name") or ""}


def compare(operator: str, actual: dict, expected) -> bool:
    address = actual["email"]
    if operator == "domain":
        domain = address.rsplit("@", 1)[-1] if "@" in address else ""
        return domain == str(expected or "").lower().lstrip("@").strip()
    if operator in ("equals", "not_equals", "ends_with", "in"):
        return text_compare(operator, address, expected)
    # contains / not_contains match the display name or the address
    combined = f"{actual['name']} <{address}>"
    return text_compare(operator, combined, expected)


SPEC = ConditionSpec("sender", OPERATORS, resolve, compare)
