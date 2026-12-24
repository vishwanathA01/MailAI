import { Email, Lead, FollowUp, Organization } from "../../models/index.js";
import { createOutboundEmail } from "../email/emailService.js";
import { callAI, toAIEmail } from "../ai/aiClient.js";
import { createNotification } from "../notification/notificationService.js";
import { eventBus } from "../../events/eventBus.js";
import { EventTypes } from "../../events/eventTypes.js";
import { parseAddressList } from "../../utils/email.js";

async function composeBody(ctx, params) {
  if (params.use_ai && ctx.email) {
    const reply = await callAI("/write/reply", {
      email: toAIEmail(ctx.email),
      instructions: params.instructions || "",
      tone: params.tone || ctx.org?.settings?.defaultTone || "professional",
    });
    return { subject: params.subject || reply.subject, body: reply.body };
  }
  return { subject: params.subject || (ctx.email ? `Re: ${ctx.email.subject}` : ctx.workflow.name), body: params.body || "" };
}

function recipients(ctx, params) {
  const list = params.to ? parseAddressList(params.to) : ctx.email ? [ctx.email.from] : ctx.lead ? [{ name: ctx.lead.name, email: ctx.lead.email }] : [];
  if (!list.length) throw new Error("No recipient: set 'to' or use an email-based trigger");
  return list;
}

const outboundBase = (ctx) => ({
  organizationId: ctx.organizationId,
  user: ctx.owner,
  inReplyToEmailId: ctx.email && ctx.email.direction === "inbound" ? ctx.email._id : undefined,
  source: "workflow",
  workflowId: ctx.workflow._id,
});

async function notifyApproval(ctx, email, verb) {
  await createNotification({
    organizationId: ctx.organizationId,
    type: "approval",
    severity: "warning",
    title: `Approval needed: ${ctx.workflow.name}`,
    message: `A workflow wants to ${verb} "${email.subject}" to ${email.to.map((t) => t.email).join(", ")}.`,
    link: `/drafts?email=${email._id}`,
  });
}

/** Node-side executors for the actions planned by the Python automation engine. */
export const actionExecutors = {
  async assign_label(ctx, params) {
    if (!ctx.email) throw new Error("assign_label requires an email trigger");
    const label = String(params.label || "").trim();
    if (!label) throw new Error("label is required");
    await Email.updateOne({ _id: ctx.email._id }, { $addToSet: { labels: label } });
    return { label };
  },

  async create_draft(ctx, params) {
    const { subject, body } = await composeBody(ctx, params);
    const email = await createOutboundEmail({ ...outboundBase(ctx), to: recipients(ctx, params), subject, bodyText: body, mode: "draft" });
    await createNotification({
      organizationId: ctx.organizationId,
      type: "workflow",
      title: "Draft ready for review",
      message: `${ctx.workflow.name} drafted "${subject}".`,
      link: `/drafts?email=${email._id}`,
    });
    return { emailId: String(email._id), subject };
  },

  async send_email(ctx, params) {
    const { subject, body } = await composeBody(ctx, params);
    if (!body.trim()) throw new Error("Email body is empty");
    const needsApproval = params.requires_approval !== false || ctx.org?.settings?.requireApprovalForOutbound !== false;
    const email = await createOutboundEmail({ ...outboundBase(ctx), to: recipients(ctx, params), subject, bodyText: body, mode: needsApproval ? "approval" : "send" });
    if (needsApproval) await notifyApproval(ctx, email, "send");
    return { emailId: String(email._id), status: email.status };
  },

  async schedule_email(ctx, params) {
    const minutes = Number(params.delay_minutes);
    if (!Number.isFinite(minutes) || minutes < 1) throw new Error("delay_minutes must be at least 1");
    const { subject, body } = await composeBody(ctx, params);
    const scheduledAt = new Date(Date.now() + minutes * 60 * 1000);
    const needsApproval = params.requires_approval !== false || ctx.org?.settings?.requireApprovalForOutbound !== false;
    const email = await createOutboundEmail({
      ...outboundBase(ctx),
      to: recipients(ctx, params),
      subject,
      bodyText: body,
      scheduledAt,
      mode: needsApproval ? "approval" : "schedule",
    });
    if (needsApproval) await notifyApproval(ctx, email, "schedule");
    return { emailId: String(email._id), scheduledAt, status: email.status };
  },

  async create_lead(ctx, params) {
    if (!ctx.email) throw new Error("create_lead requires an email trigger");
    const sender = ctx.email.from;
    const existing = await Lead.findOne({ organizationId: ctx.organizationId, email: sender.email });
    if (existing) return { leadId: String(existing._id), created: false };
    const tags = String(params.tags || "").split(",").map((t) => t.trim()).filter(Boolean);
    const info = ctx.email.ai?.leadInfo || {};
    const lead = await Lead.create({
      organizationId: ctx.organizationId,
      sourceEmailId: ctx.email._id,
      name: sender.name || sender.email.split("@")[0],
      email: sender.email,
      company: info.company || "",
      phone: info.phone || "",
      stage: params.stage || "new",
      score: Math.round(ctx.email.ai?.leadScore ?? params.score ?? 50),
      source: "workflow",
      tags,
      notes: [ctx.email.ai?.summary, info.budget && `Budget: ${info.budget}`, info.timeline && `Timeline: ${info.timeline}`, info.title && `Title: ${info.title}`].filter(Boolean).join("\n"),
    });
    eventBus.publish(EventTypes.LEAD_CREATED, { organizationId: String(ctx.organizationId), leadId: String(lead._id), name: lead.name, email: lead.email });
    return { leadId: String(lead._id), created: true };
  },

  async create_followup(ctx, params) {
    const days = Number(params.days ?? 3);
    if (!Number.isFinite(days) || days < 0) throw new Error("days must be a positive number");
    const followUp = await FollowUp.create({
      organizationId: ctx.organizationId,
      emailId: ctx.email?._id,
      threadId: ctx.email?.threadId,
      leadId: ctx.lead?._id,
      assigneeId: ctx.owner?._id,
      title: params.title || `Follow up: ${ctx.email?.subject || ctx.workflow.name}`,
      contactEmail: ctx.email?.from?.email || ctx.lead?.email,
      dueAt: new Date(Date.now() + days * 24 * 3600 * 1000),
      source: "workflow",
    });
    return { followUpId: String(followUp._id), dueAt: followUp.dueAt };
  },
};

export async function loadOrganization(organizationId) {
  return Organization.findById(organizationId).lean();
}
