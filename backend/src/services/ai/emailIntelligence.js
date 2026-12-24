import { Email } from "../../models/index.js";
import { runAgentTask, toAIEmail } from "./aiClient.js";

const SPAM_THRESHOLD = 0.85;

/** Maps the AI service's triage response onto the Email.ai sub-document. */
export function applyTriage(email, triage) {
  const c = triage.classification || {};
  const lead = triage.lead || {};
  const summary = triage.summary || {};
  const security = triage.security || {};
  email.ai = {
    priority: c.priority || null,
    sentiment: c.sentiment || null,
    category: c.category || null,
    isSpam: Boolean(c.is_spam),
    spamScore: c.spam_score,
    isLead: Boolean(lead.is_lead),
    leadScore: lead.score,
    leadInfo: lead.extracted
      ? { company: lead.extracted.company, phone: lead.extracted.phone, title: lead.extracted.title, budget: lead.extracted.budget, timeline: lead.extracted.timeline }
      : undefined,
    summary: summary.summary,
    actionItems: summary.action_items || [],
    injectionRisk: security.injection_risk || "none",
    source: triage.provider || c.source,
    classifiedAt: new Date(),
  };
  if (email.ai.isSpam && (c.spam_score ?? 0) >= SPAM_THRESHOLD && email.folder === "inbox") email.folder = "spam";
  return email;
}

/** Runs the full triage pipeline (security → classify → summarize → lead) for one email. */
export async function triageEmail(emailId, { organizationId, userId } = {}) {
  const email = await Email.findOne({ _id: emailId, ...(organizationId ? { organizationId } : {}) });
  if (!email) return null;
  const triage = await runAgentTask({
    organizationId: email.organizationId,
    userId,
    agent: "triage",
    task: "classify_email",
    emailId: email._id,
    path: "/agents/triage",
    input: { email: toAIEmail(email) },
  });
  applyTriage(email, triage);
  await email.save();
  return { email, triage };
}
