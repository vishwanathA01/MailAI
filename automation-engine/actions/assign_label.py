TYPE = "assign_label"
REQUIRES_EMAIL = True


def validate(params: dict) -> list[str]:
    label = str(params.get("label") or "").strip()
    if not label:
        return ["assign_label: label is required"]
    if len(label) > 60:
        return ["assign_label: label must be 60 characters or fewer"]
    return []


def plan(params: dict, ctx) -> dict:
    return {"label": str(params.get("label")).strip()}
