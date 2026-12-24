/** UI catalog for the workflow builder. The Python automation engine is the authority that validates and evaluates. */
export const EMAIL_CATEGORIES = ["sales", "support", "billing", "meeting", "recruiting", "newsletter", "notification", "personal", "other"];
const TONES = ["professional", "friendly", "concise", "formal", "empathetic", "persuasive"];

export const WORKFLOW_CATALOG = {
  triggers: [
    { type: "email_received", label: "Email received", description: "Runs when a new inbound email arrives (after AI classification)." },
    { type: "email_replied", label: "Contact replied", description: "Runs when someone replies to a thread you sent." },
    { type: "lead_created", label: "Lead created", description: "Runs when a new lead enters the pipeline." },
    {
      type: "time",
      label: "On a schedule",
      description: "Runs on an interval or daily at a set time (UTC).",
      config: [
        { key: "schedule_type", label: "Schedule", type: "select", options: ["interval", "daily"], default: "interval" },
        { key: "interval_minutes", label: "Every (minutes)", type: "number", default: 60 },
        { key: "time", label: "Daily at (HH:MM UTC)", type: "text", default: "09:00" },
      ],
    },
  ],
  conditions: [
    { field: "sender", label: "Sender", operators: ["contains", "not_contains", "equals", "not_equals", "ends_with", "domain"], valueType: "text" },
    { field: "subject", label: "Subject", operators: ["contains", "not_contains", "equals", "starts_with", "regex"], valueType: "text" },
    { field: "body", label: "Body", operators: ["contains", "not_contains", "regex"], valueType: "text" },
    { field: "priority", label: "AI priority", operators: ["equals", "not_equals", "gte", "lte"], valueType: "select", options: ["low", "medium", "high", "urgent"] },
    { field: "sentiment", label: "AI sentiment", operators: ["equals", "not_equals"], valueType: "select", options: ["positive", "neutral", "negative"] },
    { field: "category", label: "AI category", operators: ["equals", "not_equals"], valueType: "select", options: EMAIL_CATEGORIES },
    { field: "is_lead", label: "Is a sales lead", operators: ["equals"], valueType: "select", options: ["true", "false"] },
  ],
  actions: [
    { type: "assign_label", label: "Apply label", params: [{ key: "label", label: "Label", type: "text", required: true }] },
    {
      type: "create_draft",
      label: "Create reply draft",
      params: [
        { key: "use_ai", label: "Write with AI", type: "boolean", default: true },
        { key: "tone", label: "Tone", type: "select", options: TONES, default: "professional" },
        { key: "instructions", label: "Instructions for AI", type: "text" },
        { key: "body", label: "Body (if not using AI)", type: "textarea" },
      ],
    },
    {
      type: "send_email",
      label: "Send email",
      params: [
        { key: "to", label: "To (blank = reply to sender)", type: "text" },
        { key: "subject", label: "Subject", type: "text" },
        { key: "body", label: "Body (supports {{sender.name}}, {{subject}})", type: "textarea" },
        { key: "use_ai", label: "Write with AI", type: "boolean", default: false },
        { key: "tone", label: "Tone", type: "select", options: TONES, default: "professional" },
      ],
    },
    {
      type: "schedule_email",
      label: "Schedule email",
      params: [
        { key: "delay_minutes", label: "Send after (minutes)", type: "number", default: 60, required: true },
        { key: "to", label: "To (blank = sender)", type: "text" },
        { key: "subject", label: "Subject", type: "text" },
        { key: "body", label: "Body", type: "textarea", required: true },
      ],
    },
    {
      type: "create_lead",
      label: "Create lead",
      params: [
        { key: "stage", label: "Stage", type: "select", options: ["new", "contacted", "qualified"], default: "new" },
        { key: "tags", label: "Tags (comma separated)", type: "text" },
      ],
    },
    {
      type: "create_followup",
      label: "Create follow-up",
      params: [
        { key: "days", label: "Due in (days)", type: "number", default: 3, required: true },
        { key: "title", label: "Title", type: "text", default: "Follow up with {{sender.name}}" },
      ],
    },
  ],
};
