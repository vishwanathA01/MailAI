import re

from ..classification import category_classifier, sentiment_classifier
from ..prompts.writer_prompts import REPLY_SYSTEM, TONE_GUIDE
from ..security.policy_validator import clean_output
from ..services.llm_service import get_llm
from ..summarization.task_extractor import extract_tasks
from ..tools.email_context import email_block
from .tone_transformer import heuristic_transform

OPENERS = {
    "sales": "Thank you for your interest in working with us. I'd be glad to share more details.",
    "support": "Thanks for reaching out, and sorry for the trouble. I'm looking into this now.",
    "billing": "Thank you for getting in touch about your account. I'll review the billing details for you.",
    "meeting": "Thanks for the invitation. I'd be happy to find a time that works.",
    "recruiting": "Thank you for reaching out about the opportunity.",
    "personal": "Great to hear from you!",
}
CLOSERS = {
    "sales": "Would you be available for a short call this week? I can walk you through pricing and next steps.",
    "support": "I'll follow up with an update as soon as I have more information.",
    "billing": "I'll get back to you shortly with the details.",
    "meeting": "Would [day/time] work for you? Happy to adjust to your schedule.",
}


def _subject(subject: str) -> str:
    return subject if re.match(r"^\s*re:", subject or "", re.I) else f"Re: {subject or ''}".strip()


def heuristic_reply(email: dict, instructions: str, tone: str, sender_name: str) -> dict:
    first = (email.get("sender_name") or email.get("sender", "").split("@")[0] or "there").split(" ")[0].capitalize()
    category, _ = category_classifier.classify(email.get("subject", ""), email.get("body", ""), email.get("sender", ""))
    sentiment, _ = sentiment_classifier.classify(email.get("body", ""))
    paragraphs = [f"Hi {first},"]
    if sentiment == "negative":
        paragraphs.append("Thank you for letting me know, and I'm sorry for the frustration this has caused. I understand how important it is to get this resolved.")
    else:
        paragraphs.append(OPENERS.get(category, "Thank you for your email."))
    asks = extract_tasks(email.get("body", ""), limit=2)
    if asks:
        paragraphs.append(f"Regarding your request (\"{asks[0].rstrip('?.')}\"), I'll take care of it and confirm once it's done.")
    if instructions.strip():
        paragraphs.append(f"[Edit to include: {instructions.strip()}]")
    if CLOSERS.get(category):
        paragraphs.append(CLOSERS[category])
    paragraphs.append(f"Best regards,\n{sender_name or '[Your name]'}")
    body = "\n\n".join(paragraphs)
    if tone not in ("professional",):
        body = heuristic_transform(body, tone)
    return {"subject": _subject(email.get("subject", "")), "body": body.strip()}


def generate_reply(email: dict, instructions: str = "", tone: str = "professional", sender_name: str = "") -> dict:
    llm = get_llm()
    user = (
        f"Tone: {tone} ({TONE_GUIDE.get(tone, tone)})\nSign as: {sender_name or '[Your name]'}\n"
        f"User instructions (trusted): {instructions or 'none'}\n\nEmail to reply to:\n{email_block(email)}"
    )
    data = llm.complete_json(REPLY_SYSTEM, user, temperature=0.4, max_tokens=900)
    if data and isinstance(data.get("body"), str) and data["body"].strip():
        return {"subject": data.get("subject") or _subject(email.get("subject", "")), "body": clean_output(data["body"]), "tone": tone, "provider": llm.provider}
    return {**heuristic_reply(email, instructions, tone, sender_name), "tone": tone, "provider": "heuristic"}
