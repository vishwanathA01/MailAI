import re

from ..prompts.writer_prompts import COMPOSE_SYSTEM, TONE_GUIDE
from ..security.policy_validator import clean_output
from ..services.llm_service import get_llm
from .tone_transformer import heuristic_transform

LEAD_INS = re.compile(r"^(please\s+)?(write|draft|compose|create|send)\s+(an?\s+)?(short\s+|quick\s+|brief\s+)?(email|message|note)\s+(to\s+(the\s+|my\s+|our\s+)?[\w.@-]+\s+)?(about|regarding|on|for|asking|telling|to)?\s*", re.I)


def heuristic_compose(prompt: str, tone: str, recipient_name: str | None, sender_name: str) -> dict:
    topic = LEAD_INS.sub("", prompt.strip()).rstrip(".")
    topic = topic[0].upper() + topic[1:] if topic else "Quick note"
    subject = topic if len(topic) <= 60 else topic[:57].rsplit(" ", 1)[0] + "…"
    sentence = topic[0].lower() + topic[1:] if topic else topic
    body = (
        f"Hi {recipient_name or '[Name]'},\n\n"
        f"I hope you're doing well. I'm reaching out regarding {sentence}.\n\n"
        "[Add the key details here: context, what you need, and any dates.]\n\n"
        "Please let me know if you have any questions — I'm happy to help.\n\n"
        f"Best regards,\n{sender_name or '[Your name]'}"
    )
    if tone != "professional":
        body = heuristic_transform(body, tone)
    return {"subject": subject, "body": body}


def compose_email(prompt: str, tone: str = "professional", recipient_name: str | None = None, sender_name: str = "") -> dict:
    llm = get_llm()
    user = f"Tone: {tone} ({TONE_GUIDE.get(tone, tone)})\nRecipient: {recipient_name or 'unknown'}\nSign as: {sender_name or '[Your name]'}\nBrief: {prompt}"
    data = llm.complete_json(COMPOSE_SYSTEM, user, temperature=0.5, max_tokens=900)
    if data and isinstance(data.get("body"), str) and data["body"].strip():
        return {"subject": data.get("subject") or "", "body": clean_output(data["body"]), "tone": tone, "provider": llm.provider}
    return {**heuristic_compose(prompt, tone, recipient_name, sender_name), "tone": tone, "provider": "heuristic"}
