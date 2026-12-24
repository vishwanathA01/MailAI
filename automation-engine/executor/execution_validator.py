from ..conditions import CONDITIONS
from ..registry.action_registry import ACTIONS
from ..registry.trigger_registry import EMAIL_TRIGGERS, TRIGGERS

MAX_CONDITIONS = 20
MAX_ACTIONS = 10


def validate_workflow(workflow: dict) -> list[str]:
    """Static validation of a workflow definition. Returns a list of human-readable errors."""
    errors: list[str] = []
    if not str(workflow.get("name") or "").strip():
        errors.append("Workflow name is required")

    trigger = workflow.get("trigger") or {}
    trigger_type = trigger.get("type")
    trigger_module = TRIGGERS.get(trigger_type)
    if trigger_module is None:
        errors.append(f"Unknown trigger type '{trigger_type}'")
    else:
        errors.extend(trigger_module.validate(trigger.get("config") or {}))

    conditions = workflow.get("conditions") or []
    if len(conditions) > MAX_CONDITIONS:
        errors.append(f"At most {MAX_CONDITIONS} conditions are allowed")
    if workflow.get("condition_logic", "all") not in ("all", "any"):
        errors.append("condition_logic must be 'all' or 'any'")
    for i, cond in enumerate(conditions, 1):
        spec = CONDITIONS.get(cond.get("field"))
        if spec is None:
            errors.append(f"Condition {i}: unknown field '{cond.get('field')}'")
        elif cond.get("operator") not in spec.operators:
            errors.append(f"Condition {i}: operator '{cond.get('operator')}' is not valid for {spec.field} (use {', '.join(spec.operators)})")
        elif cond.get("value") in (None, "") and cond.get("field") != "is_lead":
            errors.append(f"Condition {i}: value is required")
        if trigger_type in ("time", "lead_created") and cond.get("field") in CONDITIONS:
            errors.append(f"Condition {i}: email conditions cannot be used with the '{trigger_type}' trigger")

    actions = workflow.get("actions") or []
    if not actions:
        errors.append("Add at least one action")
    if len(actions) > MAX_ACTIONS:
        errors.append(f"At most {MAX_ACTIONS} actions are allowed")
    for i, action in enumerate(actions, 1):
        module = ACTIONS.get(action.get("type"))
        if module is None:
            errors.append(f"Action {i}: unknown type '{action.get('type')}'")
            continue
        if module.REQUIRES_EMAIL and trigger_type not in EMAIL_TRIGGERS:
            errors.append(f"Action {i}: {module.TYPE} needs an email trigger (email_received or email_replied)")
        errors.extend(f"Action {i}: {e}" for e in module.validate(action.get("params") or {}))
    return errors
