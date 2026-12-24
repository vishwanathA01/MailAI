from ..summarization.email_summarizer import summarize_email
from ..summarization.thread_summarizer import summarize_thread
from .base import Agent, AgentInputError


class SummarizerAgent(Agent):
    name = "summarizer"
    description = "Summarizes single emails or whole threads and extracts action items."

    def run(self, payload, state=None):
        if isinstance(payload.get("emails"), list) and payload["emails"]:
            return summarize_thread(payload["emails"])
        if isinstance(payload.get("email"), dict):
            return summarize_email(payload["email"], allow_llm=not (state and state.flags.get("heuristic_only")))
        raise AgentInputError("payload.email or payload.emails is required")
