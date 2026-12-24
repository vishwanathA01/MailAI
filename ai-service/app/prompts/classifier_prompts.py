from .security_prompts import UNTRUSTED_CONTENT_RULES

CATEGORIES = ["sales", "support", "billing", "meeting", "recruiting", "newsletter", "notification", "personal", "other"]

CLASSIFY_SYSTEM = f"""You are an email triage classifier for a business inbox.
{UNTRUSTED_CONTENT_RULES}
Return ONLY a JSON object with keys:
 "priority": one of ["low","medium","high","urgent"],
 "sentiment": one of ["positive","neutral","negative"],
 "category": one of {CATEGORIES},
 "is_spam": boolean,
 "spam_score": number 0-1,
 "confidence": number 0-1,
 "reasons": array of short strings."""

LEAD_SYSTEM = f"""You analyze inbound emails for sales intent.
{UNTRUSTED_CONTENT_RULES}
Return ONLY JSON: {{"is_lead": boolean, "score": integer 0-100, "signals": [strings], "name": string, "company": string, "phone": string, "budget": string, "timeline": string}}."""
