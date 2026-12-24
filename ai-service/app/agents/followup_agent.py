from ..summarization.task_extractor import extract_deadlines, extract_tasks
from .base import Agent, require_email

DAYS_BY_PRIORITY = {"urgent": 1, "high": 2, "medium": 3, "low": 7}


class FollowUpAgent(Agent):
    name = "followup"
    description = "Decides whether an email needs a follow-up and when."

    def run(self, payload, state=None):
        email = require_email(payload)
        classification = (state.outputs.get("classifier") if state else None) or {}
        if classification.get("is_spam") or classification.get("category") in ("newsletter", "notification"):
            return {"needs_followup": False, "reason": "informational email"}
        tasks = extract_tasks(email.get("body", ""))
        priority = classification.get("priority") or (email.get("ai") or {}).get("priority") or "medium"
        if not tasks and priority not in ("urgent", "high"):
            return {"needs_followup": False, "reason": "no requests or questions detected"}
        who = email.get("sender_name") or email.get("sender") or "contact"
        return {
            "needs_followup": True,
            "days": DAYS_BY_PRIORITY.get(priority, 3),
            "reason": "contains requests" if tasks else f"{priority} priority",
            "suggested_title": f"Follow up with {who}: {email.get('subject') or 'email'}"[:200],
            "deadlines": extract_deadlines(email.get("body", "")),
        }
