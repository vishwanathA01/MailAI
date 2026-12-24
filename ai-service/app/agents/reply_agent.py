from ..email_generation.reply_generator import generate_reply
from .base import Agent, require_email


class ReplyAgent(Agent):
    name = "reply"
    description = "Drafts a reply to an email in the requested tone."

    def run(self, payload, state=None):
        return generate_reply(require_email(payload), payload.get("instructions", ""), payload.get("tone", "professional"), payload.get("sender_name", ""))
