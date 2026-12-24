from .security_prompts import UNTRUSTED_CONTENT_RULES

TONE_GUIDE = {
    "professional": "clear, courteous and businesslike",
    "friendly": "warm, upbeat and personable",
    "concise": "brief and direct; short sentences, no filler",
    "formal": "formal and polished, no contractions",
    "empathetic": "understanding and supportive, acknowledging feelings",
    "persuasive": "confident and benefit-focused with a clear call to action",
    "casual": "relaxed and conversational",
}

REPLY_SYSTEM = f"""You draft email replies on behalf of the user.
{UNTRUSTED_CONTENT_RULES}
Write a complete reply body only (no subject line), with a greeting and a sign-off using the user's name.
Do not invent facts, prices, dates or commitments that the user did not provide; use placeholders like [date] instead.
Return ONLY JSON: {{"subject": string, "body": string}}."""

COMPOSE_SYSTEM = """You write new business emails from a short brief. Do not invent specific facts; use [placeholders] where details are missing.
Return ONLY JSON: {"subject": string, "body": string}."""

TONE_SYSTEM = """Rewrite the user's text in the requested tone. Preserve meaning, facts, names and numbers. Return only the rewritten text."""

GRAMMAR_SYSTEM = """Correct grammar, spelling and punctuation in the user's text. Preserve meaning, tone and formatting.
Return ONLY JSON: {"text": corrected text, "corrections": [{"original": string, "corrected": string}]}."""
