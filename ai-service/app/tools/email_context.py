"""Formats untrusted email content for prompts, fenced and sanitized."""

from ..security.prompt_injection import sanitize


def email_block(email: dict, max_body: int = 6000) -> str:
    return (
        "<email>\n"
        f"From: {email.get('sender_name') or ''} <{email.get('sender') or ''}>\n"
        f"Subject: {sanitize(email.get('subject') or '', 500)}\n"
        f"Date: {email.get('received_at') or ''}\n\n"
        f"{sanitize(email.get('body') or '', max_body)}\n"
        "</email>"
    )


def thread_block(emails: list[dict], max_body: int = 1500) -> str:
    return "\n\n".join(email_block(e, max_body) for e in emails)


def full_text(email: dict) -> str:
    return f"{email.get('subject') or ''}\n{email.get('body') or ''}"
