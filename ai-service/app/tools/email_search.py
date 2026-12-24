"""Search over the emails the backend supplied as context (the AI service never queries the database)."""

import re

from ..services.vector_search import rank


def search(emails: list[dict], query: str, *, top_k: int = 5) -> list[dict]:
    return [e for _, e in rank(query, emails, lambda e: f"{e.get('sender_name', '')} {e.get('sender', '')} {e.get('subject', '')} {e.get('summary') or ''} {e.get('body', '')[:800]}", top_k=top_k)]


def filter_emails(emails: list[dict], *, sender: str | None = None, unread: bool | None = None, priority: str | None = None, category: str | None = None) -> list[dict]:
    out = []
    for e in emails:
        ai = e.get("ai") or {}
        if sender and not re.search(re.escape(sender), f"{e.get('sender_name', '')} {e.get('sender', '')}", re.I):
            continue
        if unread is not None and bool(e.get("is_read")) == unread:
            continue
        if priority and ai.get("priority") != priority:
            continue
        if category and ai.get("category") != category:
            continue
        out.append(e)
    return out
