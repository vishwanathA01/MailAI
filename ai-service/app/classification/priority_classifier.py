import re

URGENT = re.compile(r"\b(urgent|asap|immediately|emergency|critical|outage|down for|is down|production issue|right away|security breach|legal action)\b", re.I)
HIGH = re.compile(r"\b(important|deadline|by (today|tomorrow|eod|end of day|monday|tuesday|wednesday|thursday|friday)|time[- ]sensitive|escalat\w*|overdue|final notice|contract|invoice due|quote|proposal|cancel(l?ation)?)\b", re.I)
MEDIUM = re.compile(r"\b(question|request|meeting|schedule|follow[- ]?up|review|feedback|could you|can you|please)\b", re.I)
LOW = re.compile(r"\b(newsletter|unsubscribe|digest|no[- ]?reply|promotion|webinar|fyi|weekly update|announcement)\b", re.I)


def classify(subject: str, body: str, sender: str = "") -> tuple[str, float, list[str]]:
    text = f"{subject}\n{body}"
    reasons = []
    if URGENT.search(text):
        reasons.append(f"urgent language: '{URGENT.search(text).group(0)}'")
        return "urgent", 0.85, reasons
    high_hits = HIGH.findall(text)
    if high_hits or text.count("!") >= 3:
        reasons.append("deadline or business-critical terms" if high_hits else "emphatic punctuation")
        return "high", 0.7, reasons
    if LOW.search(text) or re.search(r"no-?reply|newsletter|notifications?@", sender, re.I):
        reasons.append("bulk / informational email")
        return "low", 0.75, reasons
    if MEDIUM.search(text):
        reasons.append("contains a request or question")
        return "medium", 0.6, reasons
    return "medium" if "?" in text else "low", 0.5, ["no strong priority signals"]
