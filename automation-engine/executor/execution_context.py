from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

from .templating import build_variables


def parse_time(value: Any) -> datetime | None:
    if not value:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


@dataclass
class ExecutionContext:
    """Everything a trigger, condition or action may read while planning one workflow run."""

    workflow: dict
    event: dict
    settings: dict = field(default_factory=dict)
    log: list[str] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.variables = build_variables(self.event)
        self.now = parse_time(self.event.get("now")) or datetime.now(timezone.utc)

    @property
    def email(self) -> dict:
        return self.event.get("email") or {}

    @property
    def lead(self) -> dict:
        return self.event.get("lead") or {}

    @property
    def require_approval(self) -> bool:
        return bool(self.workflow.get("require_approval", True)) or bool(self.settings.get("require_approval_for_outbound", True))

    def info(self, message: str) -> None:
        self.log.append(message)
