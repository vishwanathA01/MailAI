"""Static agent pipelines. Agents run in order; later agents read earlier outputs from AgentState."""

PIPELINES: dict[str, list[str]] = {
    # Security first so injection-heavy emails are processed with heuristics only.
    "triage": ["security", "classifier", "summarizer", "lead", "followup", "scheduler"],
    "reply_assist": ["security", "classifier", "reply"],
}
