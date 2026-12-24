"""Decides whether an AI- or workflow-initiated action may run automatically."""

OUTBOUND = {"send_email", "schedule_email"}
MAX_AUTO_RECIPIENTS = 20


def evaluate(action_type: str, params: dict, *, injection_risk: str = "none", require_approval: bool = True) -> dict:
    recipients = [r for r in str(params.get("to") or "").split(",") if r.strip()]
    if action_type in OUTBOUND and injection_risk == "high":
        return {"allowed": False, "requires_approval": True, "reason": "Blocked: source email shows a high prompt-injection risk"}
    if action_type in OUTBOUND and len(recipients) > MAX_AUTO_RECIPIENTS:
        return {"allowed": True, "requires_approval": True, "reason": f"More than {MAX_AUTO_RECIPIENTS} recipients"}
    if action_type in OUTBOUND and (require_approval or injection_risk == "medium"):
        return {"allowed": True, "requires_approval": True, "reason": "Outbound email requires human approval"}
    return {"allowed": True, "requires_approval": False, "reason": "ok"}
