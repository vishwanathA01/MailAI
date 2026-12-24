"""Lightweight content moderation for generated and inbound text."""

import re

ABUSIVE = re.compile(r"\b(idiot|stupid|moron|hate you|shut up|kill you|threat|scam you)\b", re.IGNORECASE)
HARASSMENT_THRESHOLD = 2


def moderate(text: str) -> dict:
    hits = ABUSIVE.findall(text or "")
    return {
        "flagged": len(hits) >= HARASSMENT_THRESHOLD or bool(re.search(r"\bkill you\b", text or "", re.IGNORECASE)),
        "categories": ["harassment"] if hits else [],
        "matches": sorted({h.lower() for h in hits}),
    }
