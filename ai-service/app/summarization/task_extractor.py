import re

SENTENCE = re.compile(r"(?<=[.!?])\s+|\n+")
REQUEST = re.compile(
    r"\b(please|could you|can you|would you|kindly|need you to|let me know|send (me|us|over)|confirm|review|approve|sign|schedule|"
    r"provide|share|update|reply|respond|get back to)\b",
    re.I,
)
DEADLINE = re.compile(
    r"\b(by|before|until|due|no later than)\s+((end of (day|week|month))|eod|eow|today|tonight|tomorrow|"
    r"(next )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)|"
    r"(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.? \d{1,2}(st|nd|rd|th)?|\d{1,2}/\d{1,2}(/\d{2,4})?)",
    re.I,
)
QUOTE_OR_SIGNATURE = re.compile(r"^(>|on .+ wrote:|--\s*$|sent from my|best,?$|regards,?$|thanks,?$|cheers,?$)", re.I)


def sentences(text: str) -> list[str]:
    lines = []
    for line in (text or "").splitlines():
        if QUOTE_OR_SIGNATURE.match(line.strip()):
            break
        lines.append(line)
    return [s.strip() for s in SENTENCE.split("\n".join(lines)) if len(s.strip()) > 3]


def extract_tasks(text: str, limit: int = 5) -> list[str]:
    tasks = []
    for s in sentences(text):
        if REQUEST.search(s) or s.endswith("?"):
            task = re.sub(r"^(hi|hello|hey|dear)\b[^,]*,\s*", "", s, flags=re.I).strip()
            task = task[0].upper() + task[1:] if task else task
            if task and task not in tasks:
                tasks.append(task[:200])
        if len(tasks) >= limit:
            break
    return tasks


def extract_deadlines(text: str) -> list[str]:
    return list(dict.fromkeys(m.group(0) for m in DEADLINE.finditer(text or "")))[:5]
