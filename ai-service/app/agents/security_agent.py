from ..security import pii_detector, prompt_injection
from ..services.moderation_service import moderate
from .base import Agent, AgentInputError


class SecurityAgent(Agent):
    name = "security"
    description = "Scans untrusted text for prompt injection, PII and abusive content."

    def run(self, payload, state=None):
        email = payload.get("email")
        text = payload.get("text") or (f"{email.get('subject', '')}\n{email.get('body', '')}" if isinstance(email, dict) else "")
        if not text:
            raise AgentInputError("payload.text or payload.email is required")
        injection = prompt_injection.detect(text)
        pii = pii_detector.detect(text)
        mod = moderate(text)
        if state is not None and injection["injection_risk"] == "high":
            state.flags["heuristic_only"] = True
        return {
            **injection,
            "pii": [{"type": p["type"], "masked": p["masked"]} for p in pii][:20],
            "moderation": mod,
            "safe": injection["injection_risk"] in ("none", "low") and not mod["flagged"],
        }
