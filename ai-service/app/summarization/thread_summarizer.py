from ..prompts.summary_prompts import THREAD_SUMMARY_SYSTEM
from ..services.llm_service import get_llm
from ..tools.email_context import thread_block
from .email_summarizer import heuristic_summary
from .task_extractor import extract_tasks


def summarize_thread(emails: list[dict]) -> dict:
    participants = sorted({e.get("sender") for e in emails if e.get("sender")})
    llm = get_llm()
    data = llm.complete_json(THREAD_SUMMARY_SYSTEM, thread_block(emails))
    if data and isinstance(data.get("summary"), str):
        return {
            "summary": data["summary"],
            "action_items": [str(a) for a in data.get("action_items", [])][:6],
            "open_questions": [str(q) for q in data.get("open_questions", [])][:5],
            "participants": participants,
            "message_count": len(emails),
            "provider": llm.provider,
        }
    first, last = emails[0], emails[-1]
    latest = heuristic_summary(last)["summary"]
    summary = f"Thread \"{first.get('subject') or '(no subject)'}\" with {len(emails)} message(s) between {', '.join(participants[:4]) or 'participants'}. Latest — {latest}"
    open_questions = [s for e in emails[-3:] for s in extract_tasks(e.get("body", "")) if s.endswith("?")][:5]
    return {
        "summary": summary,
        "action_items": extract_tasks(last.get("body", "")),
        "open_questions": open_questions,
        "participants": participants,
        "message_count": len(emails),
        "provider": "heuristic",
    }
