TASK_ROUTES = {
    "classify_email": "classifier",
    "summarize_email": "summarizer",
    "summarize_thread": "summarizer",
    "generate_reply": "reply",
    "compose_email": "writer",
    "transform_tone": "writer",
    "correct_grammar": "writer",
    "analyze_lead": "lead",
    "suggest_followup": "followup",
    "detect_meeting": "scheduler",
    "scan_security": "security",
    "plan_workflow": "workflow",
    "suggest_workflow": "workflow",
    "triage_email": "pipeline:triage",
}


def route(task: str) -> str | None:
    return TASK_ROUTES.get(task)
