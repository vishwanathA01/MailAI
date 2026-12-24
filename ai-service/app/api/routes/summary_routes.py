from fastapi import APIRouter

from ...schemas.email_schema import EmailRequest, TextRequest, ThreadRequest
from ...summarization.email_summarizer import summarize_email
from ...summarization.task_extractor import extract_deadlines, extract_tasks
from ...summarization.thread_summarizer import summarize_thread

router = APIRouter(prefix="/summarize", tags=["summarization"])


@router.post("")
def summarize(req: EmailRequest):
    return summarize_email(req.email.model_dump())


@router.post("/thread")
def summarize_thread_route(req: ThreadRequest):
    return summarize_thread([e.model_dump() for e in req.emails])


@router.post("/tasks")
def tasks(req: TextRequest):
    return {"action_items": extract_tasks(req.text), "deadlines": extract_deadlines(req.text)}
