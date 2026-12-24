from ..lead_intelligence.lead_classifier import analyze_lead
from .base import Agent, require_email


class LeadAgent(Agent):
    name = "lead"
    description = "Detects sales intent, scores the lead and extracts contact details."

    def run(self, payload, state=None):
        classification = state.outputs.get("classifier") if state else None
        allow_llm = not (state and state.flags.get("heuristic_only"))
        return analyze_lead(require_email(payload), classification, allow_llm=allow_llm)
