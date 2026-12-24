import re
from datetime import datetime, timedelta, timezone

from .base import Agent, require_email

MEETING = re.compile(r"\b(meet|meeting|call|chat|sync|catch up|demo|zoom|teams|google meet|availability|available|calendar invite|book a time)\b", re.I)
TIME_MENTION = re.compile(
    r"\b((mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|next week|this week|\d{1,2}(:\d{2})?\s?(am|pm)|\d{1,2}/\d{1,2})\b", re.I
)


def suggest_slots(now: datetime, count: int = 3) -> list[str]:
    slots, day = [], now
    while len(slots) < count:
        day += timedelta(days=1)
        if day.weekday() >= 5:
            continue
        for hour in (10, 15):
            if len(slots) < count:
                slots.append(day.replace(hour=hour, minute=0, second=0, microsecond=0).isoformat())
    return slots


class SchedulerAgent(Agent):
    name = "scheduler"
    description = "Detects meeting requests, extracts proposed times and suggests slots."

    def run(self, payload, state=None):
        email = require_email(payload)
        text = f"{email.get('subject', '')}\n{email.get('body', '')}"
        is_meeting = bool(MEETING.search(text))
        return {
            "is_meeting_request": is_meeting,
            "proposed_times": list(dict.fromkeys(m.group(0) for m in TIME_MENTION.finditer(text)))[:6] if is_meeting else [],
            "suggested_slots_utc": suggest_slots(datetime.now(timezone.utc)) if is_meeting else [],
        }
