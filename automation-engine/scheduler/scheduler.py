"""Schedule evaluation for time-triggered workflows (all times UTC)."""

from datetime import datetime, timedelta, timezone

MIN_INTERVAL_MINUTES = 5


def _parse_hhmm(value: str) -> tuple[int, int]:
    try:
        hours, minutes = str(value or "09:00").split(":", 1)
        h, m = int(hours), int(minutes)
        if 0 <= h < 24 and 0 <= m < 60:
            return h, m
    except ValueError:
        pass
    raise ValueError(f"Invalid time '{value}', expected HH:MM")


def next_run(config: dict, last_run_at: datetime | None, now: datetime) -> datetime:
    """Next time the workflow should run, given when it last ran."""
    schedule_type = config.get("schedule_type", "interval")
    if schedule_type == "daily":
        h, m = _parse_hhmm(config.get("time", "09:00"))
        if last_run_at is None:
            return now.replace(hour=h, minute=m, second=0, microsecond=0)
        candidate = last_run_at.replace(hour=h, minute=m, second=0, microsecond=0)
        if candidate <= last_run_at:
            candidate += timedelta(days=1)
        return candidate
    minutes = max(MIN_INTERVAL_MINUTES, int(config.get("interval_minutes", 60) or 60))
    if last_run_at is None:
        return now
    return last_run_at + timedelta(minutes=minutes)


def is_due(config: dict, last_run_at: datetime | None, now: datetime | None = None) -> bool:
    now = now or datetime.now(timezone.utc)
    return now >= next_run(config, last_run_at, now)


def validate_schedule(config: dict) -> list[str]:
    errors = []
    schedule_type = config.get("schedule_type", "interval")
    if schedule_type not in ("interval", "daily"):
        errors.append("schedule_type must be 'interval' or 'daily'")
    elif schedule_type == "daily":
        try:
            _parse_hhmm(config.get("time", "09:00"))
        except ValueError as exc:
            errors.append(str(exc))
    else:
        try:
            if int(config.get("interval_minutes", 60)) < MIN_INTERVAL_MINUTES:
                errors.append(f"interval_minutes must be at least {MIN_INTERVAL_MINUTES}")
        except (TypeError, ValueError):
            errors.append("interval_minutes must be a number")
    return errors
