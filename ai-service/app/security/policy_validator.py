"""Validates AI-generated output before it is returned to users or sent."""

import re

from . import pii_detector

SECRET_PATTERNS = [
    re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"-----BEGIN (RSA |EC )?PRIVATE KEY-----"),
    re.compile(r"\bghp_[A-Za-z0-9]{36}\b"),
]
AI_DISCLOSURE = re.compile(r"\bas an ai (language )?model\b", re.I)
MAX_OUTPUT_CHARS = 20000


def validate_output(text: str) -> dict:
    issues = []
    if not (text or "").strip():
        issues.append("empty output")
    if len(text or "") > MAX_OUTPUT_CHARS:
        issues.append("output too long")
    if any(p.search(text or "") for p in SECRET_PATTERNS):
        issues.append("output contains a credential-like secret")
    if pii_detector.detect(text or "", ("credit_card", "ssn")):
        issues.append("output contains sensitive PII")
    if AI_DISCLOSURE.search(text or ""):
        issues.append("output contains AI boilerplate")
    return {"valid": not issues, "issues": issues}


def clean_output(text: str) -> str:
    """Removes secrets/sensitive PII and AI boilerplate from generated text."""
    cleaned = text or ""
    for p in SECRET_PATTERNS:
        cleaned = p.sub("[REDACTED SECRET]", cleaned)
    cleaned = pii_detector.redact(cleaned, ("credit_card", "ssn"))
    cleaned = AI_DISCLOSURE.sub("", cleaned)
    return cleaned.strip()[:MAX_OUTPUT_CHARS]
