from ..conditions import evaluate_condition
from ..registry.action_registry import ACTIONS, OUTBOUND_ACTIONS
from ..registry.trigger_registry import TRIGGERS
from ..scheduler.retry_manager import policy_for
from .execution_context import ExecutionContext
from .execution_validator import validate_workflow
from ..actions.base import resolve_params


class WorkflowExecutor:
    """Evaluates trigger and conditions, then produces a resolved action plan (no side effects)."""

    def plan(self, workflow: dict, event: dict, settings: dict | None = None) -> dict:
        ctx = ExecutionContext(workflow=workflow, event=event, settings=settings or {})
        result = {"matched": False, "trigger_matched": False, "condition_results": [], "actions": [], "log": ctx.log, "errors": []}

        errors = validate_workflow(workflow)
        if errors:
            result["errors"] = errors
            ctx.info(f"Workflow is invalid: {errors[0]}")
            return result

        trigger = workflow.get("trigger") or {}
        matched, reason = TRIGGERS[trigger["type"]].matches(trigger, ctx)
        ctx.info(f"Trigger {trigger['type']}: {'matched' if matched else 'not matched'} ({reason})")
        if not matched:
            return result
        result["trigger_matched"] = True

        conditions = workflow.get("conditions") or []
        outcomes = [evaluate_condition(c, ctx) for c in conditions]
        result["condition_results"] = outcomes
        for o in outcomes:
            ctx.info(f"Condition {o['field']} {o['operator']} {o['value']!r}: {'pass' if o['passed'] else 'fail'}" + (f" ({o['error']})" if o.get("error") else ""))
        logic = workflow.get("condition_logic", "all")
        passed = True if not outcomes else (all(o["passed"] for o in outcomes) if logic == "all" else any(o["passed"] for o in outcomes))
        if not passed:
            ctx.info(f"Conditions not satisfied (logic: {logic})")
            return result

        planned = []
        for action in workflow.get("actions") or []:
            module = ACTIONS[action["type"]]
            params = module.plan(resolve_params(action.get("params") or {}, ctx), ctx)
            planned.append({"type": action["type"], "params": params, "outbound": action["type"] in OUTBOUND_ACTIONS})
            ctx.info(f"Planned action {action['type']}" + (" (requires approval)" if params.get("requires_approval") else ""))

        result.update(matched=True, actions=planned, retry_policy=policy_for([a["type"] for a in planned]).to_dict())
        return result


def plan_workflow(workflow: dict, event: dict, settings: dict | None = None) -> dict:
    return WorkflowExecutor().plan(workflow, event, settings)
