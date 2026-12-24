from datetime import datetime, timedelta, timezone

from automation_engine import catalog, plan_workflow, validate_workflow
from automation_engine.scheduler.retry_manager import RetryPolicy, should_retry
from automation_engine.scheduler.scheduler import is_due

NOW = "2026-11-26T10:00:00+00:00"


def email_event(**overrides):
    email = {
        "id": "e1",
        "sender": "jane@acme.io",
        "sender_name": "Jane Doe",
        "subject": "Pricing for 50 seats",
        "body": "Hi, can you send a quote? We need this urgently.",
        "ai": {"priority": "high", "sentiment": "positive", "category": "sales", "is_lead": True, "lead_score": 82},
    }
    email.update(overrides)
    return {"type": "email_received", "now": NOW, "email": email}


def workflow(**overrides):
    wf = {
        "id": "w1",
        "name": "Sales triage",
        "trigger": {"type": "email_received", "config": {}},
        "conditions": [{"field": "category", "operator": "equals", "value": "sales"}, {"field": "priority", "operator": "gte", "value": "high"}],
        "condition_logic": "all",
        "actions": [
            {"type": "assign_label", "params": {"label": "Hot lead"}},
            {"type": "send_email", "params": {"subject": "Re: {{subject}}", "body": "Hi {{sender.first_name}}, thanks!"}},
            {"type": "create_lead", "params": {"stage": "qualified"}},
        ],
        "require_approval": True,
    }
    wf.update(overrides)
    return wf


def test_matching_workflow_produces_resolved_plan():
    plan = plan_workflow(workflow(), email_event(), {"require_approval_for_outbound": True})
    assert plan["matched"] is True
    assert [a["type"] for a in plan["actions"]] == ["assign_label", "send_email", "create_lead"]
    send = plan["actions"][1]["params"]
    assert send["subject"] == "Re: Pricing for 50 seats"
    assert send["body"] == "Hi Jane, thanks!"
    assert send["requires_approval"] is True
    assert plan["retry_policy"]["max_attempts"] == 2


def test_conditions_not_met_skips():
    plan = plan_workflow(workflow(), email_event(ai={"priority": "low", "category": "sales"}))
    assert plan["trigger_matched"] is True and plan["matched"] is False
    assert plan["actions"] == []


def test_any_logic():
    wf = workflow(condition_logic="any", conditions=[{"field": "sender", "operator": "domain", "value": "other.com"}, {"field": "subject", "operator": "contains", "value": "pricing"}])
    assert plan_workflow(wf, email_event())["matched"] is True


def test_trigger_mismatch():
    plan = plan_workflow(workflow(), {**email_event(), "type": "email_replied"})
    assert plan["trigger_matched"] is False


def test_sender_operators():
    for op, value, expected in [("domain", "acme.io", True), ("contains", "jane", True), ("equals", "jane@acme.io", True), ("ends_with", "@acme.io", True), ("not_contains", "jane", False)]:
        wf = workflow(conditions=[{"field": "sender", "operator": op, "value": value}], actions=[{"type": "assign_label", "params": {"label": "x"}}])
        assert plan_workflow(wf, email_event())["matched"] is expected, op


def test_approval_disabled_only_when_both_off():
    wf = workflow(require_approval=False)
    assert plan_workflow(wf, email_event(), {"require_approval_for_outbound": True})["actions"][1]["params"]["requires_approval"] is True
    assert plan_workflow(wf, email_event(), {"require_approval_for_outbound": False})["actions"][1]["params"]["requires_approval"] is False


def test_validation_errors():
    errors = validate_workflow({"name": "", "trigger": {"type": "nope"}, "conditions": [{"field": "priority", "operator": "contains", "value": "x"}], "actions": []})
    joined = " | ".join(errors)
    assert "name is required" in joined and "Unknown trigger" in joined and "not valid for priority" in joined and "at least one action" in joined


def test_email_only_action_rejected_for_time_trigger():
    errors = validate_workflow(workflow(trigger={"type": "time", "config": {"schedule_type": "interval", "interval_minutes": 60}}, conditions=[]))
    assert any("needs an email trigger" in e for e in errors)


def test_time_trigger_due():
    wf = workflow(trigger={"type": "time", "config": {"schedule_type": "interval", "interval_minutes": 60}}, conditions=[], actions=[{"type": "create_followup", "params": {"days": 1, "title": "Weekly review"}}])
    wf["last_run_at"] = "2026-11-26T08:30:00+00:00"
    assert plan_workflow(wf, {"type": "time", "now": NOW})["matched"] is True
    wf["last_run_at"] = "2026-11-26T09:30:00+00:00"
    assert plan_workflow(wf, {"type": "time", "now": NOW})["matched"] is False


def test_daily_schedule():
    now = datetime(2026, 11, 26, 9, 5, tzinfo=timezone.utc)
    cfg = {"schedule_type": "daily", "time": "09:00"}
    assert is_due(cfg, None, now) is True
    assert is_due(cfg, now - timedelta(minutes=2), now) is False
    assert is_due(cfg, now - timedelta(days=1), now) is True


def test_retry_policy():
    policy = RetryPolicy(max_attempts=3)
    assert policy.backoff_seconds() == [1.0, 2.0]
    assert should_retry("timeout", 1, policy) is True
    assert should_retry("label is required", 1, policy) is False


def test_catalog_lists_everything():
    cat = catalog()
    assert "email_received" in cat["triggers"] and "send_email" in cat["actions"] and "gte" in cat["conditions"]["priority"]
