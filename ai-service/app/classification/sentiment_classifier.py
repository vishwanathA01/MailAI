import re

POSITIVE = {
    "thanks", "thank", "great", "excellent", "love", "happy", "pleased", "appreciate", "awesome", "fantastic", "glad", "excited",
    "wonderful", "perfect", "impressed", "helpful", "congratulations", "delighted", "interested", "amazing", "good",
}
NEGATIVE = {
    "disappointed", "unhappy", "angry", "frustrated", "terrible", "awful", "bad", "poor", "unacceptable", "complaint", "broken",
    "refund", "cancel", "issue", "problem", "failed", "failure", "worst", "annoyed", "upset", "error", "bug", "delay", "delayed", "wrong",
}
NEGATIONS = {"not", "no", "never", "isn't", "wasn't", "don't", "didn't", "can't", "won't", "hardly"}
WORD = re.compile(r"[a-z']+")


def classify(text: str) -> tuple[str, float]:
    words = WORD.findall((text or "").lower())
    score = 0
    for i, w in enumerate(words):
        polarity = 1 if w in POSITIVE else -1 if w in NEGATIVE else 0
        if polarity and any(n in NEGATIONS for n in words[max(0, i - 3) : i]):
            polarity = -polarity
        score += polarity
    normalized = max(-1.0, min(1.0, score / 4))
    if normalized >= 0.25:
        return "positive", round(normalized, 2)
    if normalized <= -0.25:
        return "negative", round(normalized, 2)
    return "neutral", round(normalized, 2)
