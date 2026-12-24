import re

SIGNALS = {
    r"\b(pricing|price list|how much|cost)\b": 15,
    r"\b(quote|quotation|proposal)\b": 15,
    r"\b(demo|trial|pilot|poc|proof of concept)\b": 12,
    r"\b(purchase|buy|order|sign up|subscribe)\b": 10,
    r"\b(seats|licen[cs]es?|users|team of \d+|enterprise)\b": 10,
    r"\b(interested in|looking for|evaluating|considering|need a solution)\b": 10,
    r"\b(contract|procurement|vendor|rfp|rfq)\b": 10,
    r"\b(decision|decide|approve|stakeholders)\b": 5,
}
COMPILED = [(re.compile(p, re.I), w) for p, w in SIGNALS.items()]


def score(email: dict, extracted: dict, *, sentiment: str = "neutral", is_spam: bool = False) -> tuple[int, list[str]]:
    if is_spam:
        return 0, ["spam"]
    text = f"{email.get('subject', '')}\n{email.get('body', '')}"
    total, signals = 0, []
    for pattern, weight in COMPILED:
        m = pattern.search(text)
        if m:
            total += weight
            signals.append(m.group(0).lower())
    if extracted.get("business_domain"):
        total += 10
        signals.append("business email domain")
    if extracted.get("budget"):
        total += 12
        signals.append("budget mentioned")
    if extracted.get("timeline"):
        total += 8
        signals.append("timeline mentioned")
    if extracted.get("phone"):
        total += 4
    if extracted.get("title"):
        total += 5
        signals.append(f"title: {extracted['title']}")
    if sentiment == "positive":
        total += 5
    elif sentiment == "negative":
        total -= 10
    return max(0, min(100, total)), signals
