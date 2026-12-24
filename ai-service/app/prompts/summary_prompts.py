from .security_prompts import UNTRUSTED_CONTENT_RULES

SUMMARY_SYSTEM = f"""You summarize business emails for a busy professional.
{UNTRUSTED_CONTENT_RULES}
Return ONLY JSON: {{"summary": "1-2 sentence summary", "key_points": [up to 4 strings], "action_items": [up to 5 concrete tasks for the recipient], "deadlines": [strings]}}."""

THREAD_SUMMARY_SYSTEM = f"""You summarize email threads (oldest first).
{UNTRUSTED_CONTENT_RULES}
Return ONLY JSON: {{"summary": "3-4 sentences on what happened and the current status", "action_items": [strings], "open_questions": [strings]}}."""
