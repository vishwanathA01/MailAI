from ..email_generation.email_writer import compose_email
from ..email_generation.grammar_corrector import correct_grammar
from ..email_generation.tone_transformer import transform_tone
from .base import Agent, AgentInputError


class WriterAgent(Agent):
    name = "writer"
    description = "Composes new emails, rewrites tone and fixes grammar."

    def run(self, payload, state=None):
        mode = payload.get("mode", "compose")
        if mode == "compose":
            if not payload.get("prompt"):
                raise AgentInputError("payload.prompt is required")
            return compose_email(payload["prompt"], payload.get("tone", "professional"), payload.get("recipient_name"), payload.get("sender_name", ""))
        if not payload.get("text"):
            raise AgentInputError("payload.text is required")
        if mode == "tone":
            return transform_tone(payload["text"], payload.get("tone", "professional"))
        if mode == "grammar":
            return correct_grammar(payload["text"])
        raise AgentInputError("mode must be compose, tone or grammar")
