"""Inbox assistant: answers questions about the user's mailbox using backend-supplied context."""

import re

from ..prompts.security_prompts import UNTRUSTED_CONTENT_RULES
from ..security.policy_validator import clean_output
from ..services.llm_service import get_llm
from ..summarization.email_summarizer import heuristic_summary
from ..tools.contact_lookup import extract_person, lookup
from ..tools.email_context import email_block
from ..tools.email_search import filter_emails
from .context_retriever import retrieve
from .conversation_manager import conversations

SYSTEM = f"""You are MailPilot, an assistant for the user's business inbox.
Answer using ONLY the provided context (emails, stats, follow-ups, leads). If the answer is not in the context, say so.
Be concise, use short bullet lists for multiple items, and refer to emails by sender and subject.
{UNTRUSTED_CONTENT_RULES}"""


def _line(e: dict) -> str:
    ai = e.get("ai") or {}
    tag = f" [{ai.get('priority')}]" if ai.get("priority") in ("urgent", "high") else ""
    who = e.get("sender_name") or e.get("sender")
    return f"• {who} — \"{e.get('subject') or '(no subject)'}\"{tag}"


def _heuristic_answer(message: str, ctx: dict) -> tuple[str, list[dict]]:
    q = message.lower()
    emails, stats = ctx.get("emails", []), ctx.get("stats", {})

    if re.search(r"\b(urgent|important|priority|critical)\b", q):
        hits = [e for e in emails if (e.get("ai") or {}).get("priority") in ("urgent", "high")]
        if not hits:
            return "You have no urgent or high-priority emails right now. 🎉", []
        return f"You have {len(hits)} high-priority email(s):\n" + "\n".join(_line(e) for e in hits[:8]), hits[:8]

    if re.search(r"\bunread\b", q):
        hits = filter_emails(emails, unread=True)
        head = f"You have {stats.get('unread', len(hits))} unread email(s)."
        return (head + ("\nMost recent:\n" + "\n".join(_line(e) for e in hits[:6]) if hits else "")), hits[:6]

    if re.search(r"follow[- ]?ups?|remind", q):
        items = ctx.get("followups", [])
        if not items:
            return "You have no pending follow-ups.", []
        return "Pending follow-ups:\n" + "\n".join(f"• {f.get('title')} (due {str(f.get('due_at'))[:10]})" for f in items), []

    if re.search(r"\bleads?\b|pipeline|prospects?", q):
        leads = ctx.get("leads", [])
        if not leads:
            return "There are no open leads in your pipeline yet.", []
        return "Top open leads:\n" + "\n".join(f"• {l.get('name') or l.get('email')} ({l.get('company') or 'unknown company'}) — score {l.get('score')}, {l.get('stage')}" for l in leads), []

    person = extract_person(message)
    if person:
        hits = filter_emails(emails, sender=person)
        if hits:
            latest = hits[0]
            summary = latest.get("summary") or heuristic_summary(latest)["summary"]
            return f"Found {len(hits)} email(s) from {person}. Latest: \"{latest.get('subject')}\" — {summary}", hits[:5]
        contact = lookup(person, emails, ctx.get("leads"))
        if contact:
            return f"{contact.get('name') or person} ({contact.get('email')}) is in your contacts, but no matching recent emails were found.", []
        return f"I couldn't find recent emails from {person}.", []

    if re.search(r"summar|overview|what('s| is) (new|happening)|catch me up|today", q):
        top = emails[:6]
        if not top:
            return "Your inbox is empty.", []
        lines = [f"• {e.get('sender_name') or e.get('sender')}: {e.get('summary') or heuristic_summary(e)['summary']}" for e in top]
        return f"Here's a quick overview ({stats.get('unread', 0)} unread, {stats.get('urgent', 0)} urgent):\n" + "\n".join(lines), top

    hits = retrieve(message, emails, top_k=5)
    if hits:
        return "Here are the most relevant emails I found:\n" + "\n".join(_line(e) for e in hits), hits
    return "I couldn't find anything relevant in your recent emails. Try asking about unread, urgent, follow-ups, leads, or emails from someone.", []


def answer(message: str, context: dict, conversation_id: str | None = None, user_name: str = "") -> dict:
    cid = conversations.get_or_create(conversation_id)
    history = conversations.history(cid)
    relevant = retrieve(message, context.get("emails", []), top_k=8)
    llm = get_llm()
    reply, sources, provider = None, relevant, "heuristic"

    if llm.available:
        ctx_text = "\n\n".join(email_block(e, 1200) for e in relevant)
        extras = f"Stats: {context.get('stats')}\nFollow-ups: {context.get('followups')}\nLeads: {context.get('leads')}"
        convo = "\n".join(f"{t['role']}: {t['content']}" for t in history[-8:])
        user = f"User: {user_name or 'the user'}\n{extras}\n\nRelevant emails:\n{ctx_text}\n\nConversation so far:\n{convo}\n\nQuestion: {message}"
        reply = llm.complete_text(SYSTEM, user, temperature=0.3, max_tokens=700)
        provider = llm.provider if reply else "heuristic"

    if not reply:
        reply, sources = _heuristic_answer(message, context)
    reply = clean_output(reply)
    conversations.append(cid, "user", message)
    conversations.append(cid, "assistant", reply)
    return {
        "reply": reply,
        "conversation_id": cid,
        "sources": [{"id": e.get("id"), "subject": e.get("subject"), "sender": e.get("sender")} for e in sources[:8]],
        "provider": provider,
    }
