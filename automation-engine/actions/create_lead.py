TYPE = "create_lead"
REQUIRES_EMAIL = True
STAGES = ("new", "contacted", "qualified", "proposal", "won", "lost")


def validate(params: dict) -> list[str]:
    stage = params.get("stage") or "new"
    return [] if stage in STAGES else [f"create_lead: stage must be one of {', '.join(STAGES)}"]


def plan(params: dict, ctx) -> dict:
    ai = ctx.email.get("ai") or {}
    return {"stage": params.get("stage") or "new", "tags": params.get("tags") or "", "score": ai.get("lead_score")}
