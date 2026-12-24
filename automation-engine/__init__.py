"""MailPilot automation engine: trigger -> conditions -> actions.

The engine is pure and side-effect free: given a workflow definition and an event it
decides whether the workflow matches and returns a fully-resolved action plan. The Node
backend executes that plan against the database and mail providers.
"""

from .executor.workflow_executor import WorkflowExecutor, plan_workflow
from .executor.execution_validator import validate_workflow
from .registry.action_registry import ACTIONS
from .registry.trigger_registry import TRIGGERS
from .conditions import CONDITIONS

__all__ = ["WorkflowExecutor", "plan_workflow", "validate_workflow", "catalog", "ACTIONS", "TRIGGERS", "CONDITIONS"]


def catalog() -> dict:
    return {
        "triggers": sorted(TRIGGERS),
        "conditions": {field: sorted(spec.operators) for field, spec in CONDITIONS.items()},
        "actions": sorted(ACTIONS),
    }
