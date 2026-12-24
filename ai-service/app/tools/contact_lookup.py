import re


def lookup(name_or_email: str, emails: list[dict], leads: list[dict] | None = None) -> dict | None:
    needle = name_or_email.strip().lower()
    if not needle:
        return None
    for lead in leads or []:
        if needle in (lead.get("email") or "").lower() or needle in (lead.get("name") or "").lower():
            return {"name": lead.get("name"), "email": lead.get("email"), "company": lead.get("company"), "source": "lead", "stage": lead.get("stage")}
    matches = [e for e in emails if needle in f"{e.get('sender_name', '')} {e.get('sender', '')}".lower()]
    if not matches:
        return None
    first = matches[0]
    return {"name": first.get("sender_name"), "email": first.get("sender"), "email_count": len(matches), "source": "inbox", "last_subject": first.get("subject")}


def extract_person(message: str) -> str | None:
    m = re.search(r"\bfrom\s+([A-Za-z][\w.@+-]*(?:\s+[A-Z][a-z]+)?)", message)
    return m.group(1) if m else None
