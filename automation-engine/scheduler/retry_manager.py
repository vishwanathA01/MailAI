"""Retry policy shared with the executor so the backend knows how to retry failed actions."""

from dataclasses import dataclass

NON_RETRYABLE_HINTS = ("invalid", "not found", "required", "unsupported", "permission", "forbidden")


@dataclass(frozen=True)
class RetryPolicy:
    max_attempts: int = 3
    base_seconds: float = 1.0
    factor: float = 2.0
    max_seconds: float = 30.0

    def backoff_seconds(self) -> list[float]:
        delays, delay = [], self.base_seconds
        for _ in range(max(0, self.max_attempts - 1)):
            delays.append(min(delay, self.max_seconds))
            delay *= self.factor
        return delays

    def to_dict(self) -> dict:
        return {"max_attempts": self.max_attempts, "backoff_seconds": self.backoff_seconds()}


def should_retry(error: str, attempt: int, policy: RetryPolicy) -> bool:
    if attempt >= policy.max_attempts:
        return False
    return not any(hint in (error or "").lower() for hint in NON_RETRYABLE_HINTS)


def policy_for(action_types: list[str]) -> RetryPolicy:
    # Outbound email is retried less aggressively to avoid duplicate sends on ambiguous failures.
    if any(t in ("send_email", "schedule_email") for t in action_types):
        return RetryPolicy(max_attempts=2, base_seconds=2.0)
    return RetryPolicy()
