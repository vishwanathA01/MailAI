import json
import re

from ..services.llm_service import get_llm
from ..tools import workflow_tools
from .base import Agent, AgentInputError

SUGGEST_SYSTEM = """You convert a plain-language automation request into a MailPilot workflow JSON.
Triggers: email_received, email_replied, lead_created, time (config: schedule_type interval|daily, interval_minutes, time HH:MM).
Condition fields/operators: sender(contains,not_contains,equals,not_equals,ends_with,domain), subject(contains,not_contains,equals,starts_with,ends_with,regex),
body(contains,not_contains,regex), priority(equals,not_equals,gte,lte; values low|medium|high|urgent), sentiment(equals,not_equals; positive|neutral|negative),
category(equals,not_equals; sales|support|billing|meeting|recruiting|newsletter|notification|personal|other), is_lead(equals; true|false).
Actions: assign_label{label}, create_draft{use_ai,tone,instructions}, send_email{to,subject,body,use_ai}, schedule_email{delay_minutes,subject,body},
create_lead{stage}, create_followup{days,title}.
Return ONLY JSON: {"name": str, "trigger": {"type": str, "config": {}}, "conditions": [{"field","operator","value"}], "condition_logic": "all"|"any", "actions": [{"type","params"}]}."""

KEYWORD_RULES = [
    (r"\burgent\b", {"field": "priority", "operator": "equals", "value": "urgent"}),
    (r"\bhigh[- ]priority\b|\bimportant\b", {"field": "priority", "operator": "gte", "value": "high"}),
    (r"\b(angry|unhappy|negative|complain\w*)\b", {"field": "sentiment", "operator": "equals", "value": "negative"}),
    (r"\b(sales|pricing|quote)\b", {"field": "category", "operator": "equals", "value": "sales"}),
    (r"\b(support|bug|issue)\b", {"field": "category", "operator": "equals", "value": "support"}),
    (r"\b(invoice|billing|payment)\b", {"field": "category", "operator": "equals", "value": "billing"}),
    (r"\bleads?\b", {"field": "is_lead", "operator": "equals", "value": "true"}),
]


def heuristic_suggest(description: str) -> dict:
    d = description.lower()
    trigger = {"type": "email_received", "config": {}}
    # "replies"/"replied" signal the reply trigger; "draft a reply" is an action, not a trigger.
    if re.search(r"\b(replies|replied|responds|responded|gets back|writes back)\b", d):
        trigger = {"type": "email_replied", "config": {}}
    elif re.search(r"\bnew lead\b|\blead (is )?created\b", d):
        trigger = {"type": "lead_created", "config": {}}
    elif re.search(r"\bevery (day|morning|hour)|\bdaily\b|\bhourly\b", d):
        trigger = {"type": "time", "config": {"schedule_type": "daily" if re.search(r"day|daily|morning", d) else "interval", "interval_minutes": 60, "time": "09:00"}}

    conditions = []
    if trigger["type"] in ("email_received", "email_replied"):
        conditions = [c for pattern, c in KEYWORD_RULES if re.search(pattern, d)]
        domain = re.search(r"@([\w-]+\.[\w.]+)", d) or re.search(r"\bfrom ([\w-]+\.(?:com|io|org|net|co|ai))\b", d)
        if domain:
            conditions.append({"field": "sender", "operator": "domain", "value": domain.group(1)})
        subject = re.search(r"subject (?:contains|with|has) ['\"]?([^'\"]+?)['\"]?(?:[,.]| and |$)", d)
        if subject:
            conditions.append({"field": "subject", "operator": "contains", "value": subject.group(1).strip()})

    actions = []
    label = re.search(r"label (?:it |them )?(?:as )?['\"]?([\w -]{2,30}?)['\"]?(?:[,.]| and |$)", d)
    if label:
        actions.append({"type": "assign_label", "params": {"label": label.group(1).strip().title()}})
    if re.search(r"\bdraft\b|\bsuggest a reply\b", d):
        actions.append({"type": "create_draft", "params": {"use_ai": True, "tone": "professional"}})
    elif re.search(r"\b(auto[- ]?reply|send (a |an )?(reply|response|email))\b", d):
        actions.append({"type": "send_email", "params": {"use_ai": True, "tone": "professional"}})
    if re.search(r"\b(create|add)\b.{0,15}\blead\b", d) and trigger["type"] in ("email_received", "email_replied"):
        actions.append({"type": "create_lead", "params": {"stage": "new"}})
    days = re.search(r"follow[- ]?up.{0,20}?(\d+)\s*days?", d) or re.search(r"(\d+)\s*days?.{0,20}follow[- ]?up", d)
    if days or "follow" in d:
        actions.append({"type": "create_followup", "params": {"days": int(days.group(1)) if days else 3, "title": "Follow up with {{sender.name}}"}})
    if not actions:
        actions.append({"type": "assign_label", "params": {"label": "Needs review"}} if trigger["type"] != "time" else {"type": "create_followup", "params": {"days": 0, "title": "Scheduled review"}})
    name = description.strip().rstrip(".")
    return {"name": (name[:1].upper() + name[1:])[:80], "trigger": trigger, "conditions": conditions, "condition_logic": "all", "actions": actions}


class WorkflowAgent(Agent):
    name = "workflow"
    description = "Plans, validates and suggests automation workflows."

    def run(self, payload, state=None):
        mode = payload.get("mode", "suggest")
        if mode == "plan":
            return workflow_tools.plan(payload["workflow"], payload["event"], payload.get("settings", {}))
        if mode == "validate":
            errors = workflow_tools.validate(payload["workflow"])
            return {"valid": not errors, "errors": errors}
        description = str(payload.get("description") or "").strip()
        if len(description) < 5:
            raise AgentInputError("payload.description is required")
        llm = get_llm()
        suggestion, provider = None, "heuristic"
        data = llm.complete_json(SUGGEST_SYSTEM, description, max_tokens=800) if llm.available else None
        if data and isinstance(data.get("trigger"), dict) and isinstance(data.get("actions"), list):
            candidate = {"name": data.get("name") or description[:80], "trigger": data["trigger"], "conditions": data.get("conditions") or [], "condition_logic": data.get("condition_logic", "all"), "actions": data["actions"]}
            if not workflow_tools.validate(candidate):
                suggestion, provider = candidate, llm.provider
        suggestion = suggestion or heuristic_suggest(description)
        errors = workflow_tools.validate(suggestion)
        return {"workflow": json.loads(json.dumps(suggestion)), "valid": not errors, "errors": errors, "provider": provider}
