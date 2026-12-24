"""Detects and redacts personally identifiable information."""

import re

PATTERNS = {
    "email": re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    "phone": re.compile(r"(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}(?!\w)"),
    "credit_card": re.compile(r"\b(?:\d[ -]?){13,19}\b"),
    "ssn": re.compile(r"\b\d{3}-\d{2}-\d{4}\b"),
    "iban": re.compile(r"\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b"),
    "ip_address": re.compile(r"\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b"),
}


def _luhn(number: str) -> bool:
    digits = [int(d) for d in re.sub(r"\D", "", number)]
    if not 13 <= len(digits) <= 19:
        return False
    checksum = 0
    for i, d in enumerate(reversed(digits)):
        if i % 2:
            d *= 2
            if d > 9:
                d -= 9
        checksum += d
    return checksum % 10 == 0


def _mask(value: str) -> str:
    return value[:2] + "*" * max(0, len(value) - 4) + value[-2:] if len(value) > 4 else "****"


def detect(text: str, include: tuple[str, ...] = tuple(PATTERNS)) -> list[dict]:
    findings = []
    for kind in include:
        for m in PATTERNS[kind].finditer(text or ""):
            value = m.group(0)
            if kind == "credit_card" and not _luhn(value):
                continue
            if kind == "phone" and len(re.sub(r"\D", "", value)) < 9:
                continue
            findings.append({"type": kind, "masked": _mask(value), "start": m.start(), "end": m.end()})
    return findings


def redact(text: str, include: tuple[str, ...] = ("credit_card", "ssn", "iban")) -> str:
    result = text or ""
    for finding in sorted(detect(result, include), key=lambda f: f["start"], reverse=True):
        result = result[: finding["start"]] + f"[{finding['type'].upper()} REDACTED]" + result[finding["end"] :]
    return result
