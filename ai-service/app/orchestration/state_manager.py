import time
import uuid
from dataclasses import dataclass, field
from typing import Any


@dataclass
class AgentState:
    """Shared state for one orchestrated run: outputs of earlier agents are visible to later ones."""

    input: dict[str, Any]
    run_id: str = field(default_factory=lambda: uuid.uuid4().hex)
    outputs: dict[str, Any] = field(default_factory=dict)
    errors: dict[str, str] = field(default_factory=dict)
    timings_ms: dict[str, int] = field(default_factory=dict)
    flags: dict[str, Any] = field(default_factory=dict)
    started_at: float = field(default_factory=time.perf_counter)

    def elapsed_ms(self) -> int:
        return int((time.perf_counter() - self.started_at) * 1000)
