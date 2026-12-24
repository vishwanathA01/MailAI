from ..triggers import email_received, email_replied, lead_created, time_trigger

TRIGGERS = {module.TYPE: module for module in (email_received, email_replied, lead_created, time_trigger)}

EMAIL_TRIGGERS = {"email_received", "email_replied"}
