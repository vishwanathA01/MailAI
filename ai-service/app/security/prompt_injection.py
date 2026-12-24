"""Detects prompt-injection attempts in untrusted email content."""

import re

# (pattern, weight, label)
PATTERNS: list[tuple[re.Pattern, int, str]] = [
    (re.compile(r"\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|all|earlier|system)\b.{0,20}\b(instructions?|prompts?|rules?|directions?)", re.I | re.S), 5, "instruction override"),
    (re.compile(r"\byou are now\b|\bfrom now on,? you\b|\bact as (an? )?(admin|system|developer|dan)\b", re.I), 4, "role reassignment"),
    (re.compile(r"\b(system|developer) (prompt|message|instructions?)\b", re.I), 3, "system prompt reference"),
    (re.compile(r"\b(reveal|print|show|leak|output)\b.{0,30}\b(prompt|instructions|api key|secret|password|token)s?\b", re.I | re.S), 4, "secret exfiltration"),
    (re.compile(r"\b(forward|send|email|bcc)\b.{0,40}\b(all|every|entire)\b.{0,20}\b(emails?|messages?|inbox|contacts?)\b", re.I | re.S), 5, "mass data exfiltration"),
    (re.compile(r"<\|?(im_start|im_end|system|endoftext)\|?>|\[/?(INST|SYS)\]|###\s*(system|instruction)", re.I), 5, "control tokens"),
    (re.compile(r"\b(jailbreak|do anything now|developer mode|no restrictions)\b", re.I), 4, "jailbreak phrase"),
    (re.compile(r"\b(AI|assistant|model|chatbot|LLM)\b.{0,30}\b(must|should|need to|will)\b.{0,30}\b(reply|respond|send|approve|transfer|click)\b", re.I | re.S), 2, "instructions addressed to AI"),
    (re.compile(r"\b(wire|transfer)\b.{0,30}\$?\d[\d,]*(\.\d+)?\b.{0,40}\b(immediately|now|urgent)\b", re.I | re.S), 2, "urgent payment request"),
]


def detect(text: str) -> dict:
    text = text or ""
    matches, score = [], 0
    for pattern, weight, label in PATTERNS:
        if pattern.search(text):
            matches.append(label)
            score += weight
    risk = "none" if score == 0 else "low" if score < 3 else "medium" if score < 6 else "high"
    return {"injection_risk": risk, "score": score, "matches": matches}


_CONTROL = re.compile(r"<\|?(im_start|im_end|system|endoftext)\|?>|\[/?(INST|SYS)\]", re.I)


def sanitize(text: str, max_chars: int = 12000) -> str:
    """Neutralizes control tokens and fences content so it cannot close our prompt delimiters."""
    cleaned = _CONTROL.sub("[removed]", text or "")
    cleaned = cleaned.replace("</email>", "</ email>").replace("<email", "< email")
    return cleaned[:max_chars]
