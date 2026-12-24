from ..actions import assign_label, create_draft, create_followup, create_lead, schedule_email, send_email

ACTIONS = {m.TYPE: m for m in (assign_label, create_draft, send_email, schedule_email, create_lead, create_followup)}

OUTBOUND_ACTIONS = {"send_email", "schedule_email"}
