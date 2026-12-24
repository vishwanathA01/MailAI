import re

SPAM_PHRASES = re.compile(
    r"\b(you('ve| have)? won|winner|lottery|claim your (prize|reward)|free money|100% free|risk[- ]free|act now|limited time offer|"
    r"click here|crypto (investment|opportunity)|bitcoin|double your|wire transfer|western union|gift cards?|nigerian prince|"
    r"viagra|casino|make \$?\d+ (a|per) (day|week)|work from home and earn|congratulations,? you|urgent response needed|"
    r"verify your account (now|immediately)|your account (will be|has been) suspended)\b",
    re.I,
)
SUSPICIOUS_TLDS = re.compile(r"@[^>]+\.(xyz|top|click|loan|work|gq|tk|ml|cf)\b", re.I)
URL = re.compile(r"https?://", re.I)


def detect(subject: str, body: str, sender: str = "") -> tuple[bool, float, list[str]]:
    text = f"{subject}\n{body}"
    reasons, score = [], 0.0
    phrases = {m.group(0).lower() for m in SPAM_PHRASES.finditer(text)}
    if phrases:
        score += min(0.6, 0.25 * len(phrases))
        reasons.append(f"spam phrases: {', '.join(sorted(phrases)[:3])}")
    letters = [c for c in subject if c.isalpha()]
    if len(letters) > 8 and sum(c.isupper() for c in letters) / len(letters) > 0.7:
        score += 0.15
        reasons.append("subject in all caps")
    if text.count("!") >= 4:
        score += 0.1
        reasons.append("excessive exclamation marks")
    if len(URL.findall(text)) >= 5:
        score += 0.15
        reasons.append("many links")
    if SUSPICIOUS_TLDS.search(sender or ""):
        score += 0.25
        reasons.append("suspicious sender domain")
    score = round(min(1.0, score), 2)
    return score >= 0.5, score, reasons
