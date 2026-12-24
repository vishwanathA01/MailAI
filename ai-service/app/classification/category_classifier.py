import re

from ..prompts.classifier_prompts import CATEGORIES

KEYWORDS = {
    "sales": r"pricing|price|quote|demo|trial|purchase|buy|seats?|license|proposal|interested in|enterprise plan|discount|budget",
    "support": r"help|issue|problem|bug|error|not working|broken|support|ticket|crash|can't log ?in|cannot|troubleshoot",
    "billing": r"invoice|payment|charge|charged|billing|receipt|refund|subscription|card|overdue|past due",
    "meeting": r"meeting|call|schedule|calendar|availability|available|zoom|teams|reschedule|agenda|sync up",
    "recruiting": r"resume|cv|candidate|interview|position|job|hiring|role|application|recruit",
    "newsletter": r"newsletter|unsubscribe|digest|weekly|this week in|edition|webinar",
    "notification": r"no-?reply|notification|alert|password reset|verify your|your account|automated|do not reply",
    "personal": r"birthday|family|weekend|dinner|vacation|congrats|lunch",
}
PATTERNS = {k: re.compile(rf"\b({v})\b", re.I) for k, v in KEYWORDS.items()}


def classify(subject: str, body: str, sender: str = "") -> tuple[str, float]:
    text = f"{subject} {subject} {body}"  # subject weighted double
    scores = {k: len(p.findall(text)) for k, p in PATTERNS.items()}
    if re.search(r"no-?reply|notifications?@|alerts?@", sender or "", re.I):
        scores["notification"] += 2
    best = max(scores, key=scores.get)
    if scores[best] == 0:
        return "other", 0.4
    total = sum(scores.values())
    return (best if best in CATEGORIES else "other"), round(min(0.95, 0.45 + scores[best] / (total + 1)), 2)
