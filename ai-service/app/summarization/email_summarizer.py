import re
from collections import Counter

from ..prompts.summary_prompts import SUMMARY_SYSTEM
from ..services.embedding_service import tokenize
from ..services.llm_service import get_llm
from ..tools.email_context import email_block
from .task_extractor import extract_deadlines, extract_tasks, sentences

GREETING = re.compile(r"^(hi|hello|hey|dear|good (morning|afternoon|evening))\b[^.!?]*[,!.]?\s*$", re.I)
LEADING_GREETING = re.compile(r"^(hi|hello|hey|dear)( [A-Za-z]+)?\s*[,!]\s*", re.I)


def _content_sentences(body: str) -> list[str]:
    """Drops greetings and signature-like fragments (short lines without punctuation)."""
    out = []
    for s in sentences(body):
        if GREETING.match(s):
            continue
        s = LEADING_GREETING.sub("", s).strip()
        if s and (s.endswith((".", "?", "!")) or len(s.split()) >= 6):
            out.append(s[0].upper() + s[1:])
    return out


def heuristic_summary(email: dict) -> dict:
    sents = _content_sentences(email.get("body", ""))
    if not sents:
        subject = email.get("subject") or "(no subject)"
        return {"summary": f"Email about \"{subject}\".", "key_points": [], "action_items": [], "deadlines": []}
    freq = Counter(tokenize(" ".join(sents) + " " + (email.get("subject") or "") * 2))
    scored = sorted(((sum(freq[t] for t in tokenize(s)) / (len(tokenize(s)) or 1) + (0.5 if i == 0 else 0), i, s) for i, s in enumerate(sents)), reverse=True)
    top = sorted(scored[:2], key=lambda x: x[1])
    sender = email.get("sender_name") or email.get("sender") or "The sender"
    summary = " ".join(s for _, _, s in top)
    if len(summary) > 280:
        summary = summary[:277].rsplit(" ", 1)[0] + "…"
    return {
        "summary": f"{sender.split(' ')[0]}: {summary}",
        "key_points": [s[:160] for _, _, s in scored[:4]],
        "action_items": extract_tasks(email.get("body", "")),
        "deadlines": extract_deadlines(email.get("body", "")),
    }


def summarize_email(email: dict, allow_llm: bool = True) -> dict:
    llm = get_llm()
    data = llm.complete_json(SUMMARY_SYSTEM, email_block(email)) if allow_llm else None
    if data and isinstance(data.get("summary"), str):
        return {
            "summary": data["summary"].strip(),
            "key_points": [str(p) for p in data.get("key_points", [])][:4],
            "action_items": [str(a) for a in data.get("action_items", [])][:5],
            "deadlines": [str(d) for d in data.get("deadlines", [])][:5],
            "provider": llm.provider,
        }
    return {**heuristic_summary(email), "provider": "heuristic"}
