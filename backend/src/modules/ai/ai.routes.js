import { Router } from "express";
import { z } from "zod";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { authorize } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { aiLimiter } from "../../middleware/rateLimiter.js";
import { Email, Thread, Organization, AgentRun, FollowUp, Lead } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";
import { callAI, runAgentTask, toAIEmail } from "../../services/ai/aiClient.js";
import { applyTriage } from "../../services/ai/emailIntelligence.js";
import { eventBus } from "../../events/eventBus.js";
import { EventTypes } from "../../events/eventTypes.js";
import { getPagination, paginated } from "../../utils/pagination.js";
import { escapeRegex } from "../../utils/email.js";

const router = Router();
router.use(aiLimiter);

const TONES = ["professional", "friendly", "concise", "formal", "empathetic", "persuasive", "casual"];

async function assertAIEnabled(req) {
  const org = await Organization.findById(req.tenant.organizationId).select("settings").lean();
  if (org?.settings?.aiEnabled === false) throw ApiError.forbidden("AI features are disabled for this organization");
  return org;
}

async function loadEmail(req) {
  const email = await Email.findOne(req.scopedId(req.params.emailId));
  if (!email) throw ApiError.notFound("Email not found");
  return email;
}

const task = (req, agent, taskName, path, input, emailId) =>
  runAgentTask({ organizationId: req.tenant.organizationId, userId: req.user.id, agent, task: taskName, path, input, emailId });

router.get("/status", h(async (_req, res) => {
  try {
    res.json({ success: true, data: { online: true, ...(await callAI("/status", null, { method: "GET", timeoutMs: 4000 })) } });
  } catch (err) {
    res.json({ success: true, data: { online: false, error: err.message } });
  }
}));

router.get("/agents", h(async (_req, res) => res.json({ success: true, data: await callAI("/agents", null, { method: "GET" }) })));

router.get(
  "/runs",
  h(async (req, res) => {
    const pg = getPagination(req.query);
    const filter = req.scoped(req.query.agent ? { agent: req.query.agent } : {});
    const [items, total] = await Promise.all([
      AgentRun.find(filter).select("-input -output").sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit).lean(),
      AgentRun.countDocuments(filter),
    ]);
    res.json({ success: true, data: paginated(items, total, pg) });
  })
);

router.post(
  "/classify/:emailId",
  authorize("member"),
  h(async (req, res) => {
    await assertAIEnabled(req);
    const email = await loadEmail(req);
    const triage = await task(req, "triage", "classify_email", "/agents/triage", { email: toAIEmail(email) }, email._id);
    applyTriage(email, triage);
    await email.save();
    eventBus.publish(EventTypes.EMAIL_CLASSIFIED, { organizationId: req.orgId, emailId: String(email._id), ai: email.ai, manual: true });
    res.json({ success: true, data: { ai: email.ai, triage } });
  })
);

router.post(
  "/summarize/:emailId",
  h(async (req, res) => {
    await assertAIEnabled(req);
    const email = await loadEmail(req);
    const result = await task(req, "summarizer", "summarize_email", "/summarize", { email: toAIEmail(email) }, email._id);
    await Email.updateOne({ _id: email._id }, { $set: { "ai.summary": result.summary, "ai.actionItems": result.action_items || [] } });
    res.json({ success: true, data: result });
  })
);

router.post(
  "/summarize-thread/:threadId",
  h(async (req, res) => {
    await assertAIEnabled(req);
    const thread = await Thread.findOne(req.scopedId(req.params.threadId));
    if (!thread) throw ApiError.notFound("Thread not found");
    const emails = await Email.find(req.scoped({ threadId: thread._id, folder: { $ne: "trash" } })).sort({ createdAt: 1 }).limit(30).lean();
    const result = await task(req, "summarizer", "summarize_thread", "/summarize/thread", { emails: emails.map(toAIEmail) });
    thread.summary = result.summary;
    await thread.save();
    res.json({ success: true, data: result });
  })
);

router.post(
  "/reply/:emailId",
  validateRequest({ body: z.object({ instructions: z.string().max(2000).default(""), tone: z.enum(TONES).optional() }) }),
  h(async (req, res) => {
    const org = await assertAIEnabled(req);
    const email = await loadEmail(req);
    const result = await task(
      req,
      "reply",
      "generate_reply",
      "/write/reply",
      { email: toAIEmail(email), instructions: req.body.instructions, tone: req.body.tone || org?.settings?.defaultTone || "professional", sender_name: req.user.name },
      email._id
    );
    res.json({ success: true, data: result });
  })
);

router.post(
  "/compose",
  validateRequest({ body: z.object({ prompt: z.string().min(3).max(4000), tone: z.enum(TONES).default("professional"), recipientName: z.string().max(120).optional() }) }),
  h(async (req, res) => {
    await assertAIEnabled(req);
    res.json({
      success: true,
      data: await task(req, "writer", "compose_email", "/write/compose", { prompt: req.body.prompt, tone: req.body.tone, recipient_name: req.body.recipientName, sender_name: req.user.name }),
    });
  })
);

router.post(
  "/tone",
  validateRequest({ body: z.object({ text: z.string().min(1).max(20000), tone: z.enum(TONES) }) }),
  h(async (req, res) => {
    await assertAIEnabled(req);
    res.json({ success: true, data: await task(req, "writer", "transform_tone", "/write/tone", req.body) });
  })
);

router.post(
  "/grammar",
  validateRequest({ body: z.object({ text: z.string().min(1).max(20000) }) }),
  h(async (req, res) => {
    await assertAIEnabled(req);
    res.json({ success: true, data: await task(req, "writer", "correct_grammar", "/write/grammar", req.body) });
  })
);

router.post(
  "/analyze",
  validateRequest({ body: z.object({ subject: z.string().max(500).default(""), body: z.string().min(1).max(20000), sender: z.string().max(200).default("unknown@example.com") }) }),
  h(async (req, res) => {
    await assertAIEnabled(req);
    const email = { id: "adhoc", sender: req.body.sender, sender_name: "", to: [], subject: req.body.subject, body: req.body.body, labels: [] };
    res.json({ success: true, data: await task(req, "triage", "analyze_text", "/agents/triage", { email }) });
  })
);

router.post(
  "/suggest-workflow",
  validateRequest({ body: z.object({ description: z.string().min(5).max(2000) }) }),
  h(async (req, res) => {
    await assertAIEnabled(req);
    res.json({ success: true, data: await task(req, "workflow", "suggest_workflow", "/workflows/suggest", req.body) });
  })
);

router.post(
  "/security-scan",
  validateRequest({ body: z.object({ text: z.string().min(1).max(20000) }) }),
  h(async (req, res) => res.json({ success: true, data: await task(req, "security", "scan_text", "/security/scan", req.body) }))
);

/** Inbox assistant: the backend retrieves tenant-scoped context; the AI service never queries the database. */
router.post(
  "/chat",
  validateRequest({ body: z.object({ message: z.string().min(1).max(4000), conversationId: z.string().max(80).optional() }) }),
  h(async (req, res) => {
    await assertAIEnabled(req);
    const org = req.tenant.organizationId;
    const words = req.body.message
      .toLowerCase()
      .split(/[^a-z0-9@.]+/)
      .filter((w) => w.length > 3 && !["what", "which", "emails", "email", "show", "about", "from", "have", "there", "today", "this", "that", "with"].includes(w))
      .slice(0, 6);
    const keywordFilter = words.length
      ? { $or: words.flatMap((w) => [{ subject: new RegExp(escapeRegex(w), "i") }, { "from.email": new RegExp(escapeRegex(w), "i") }, { "from.name": new RegExp(escapeRegex(w), "i") }, { snippet: new RegExp(escapeRegex(w), "i") }]) }
      : {};
    const [matching, recent, unread, urgent, followUps, leads] = await Promise.all([
      words.length ? Email.find({ organizationId: org, folder: { $nin: ["trash", "spam"] }, ...keywordFilter }).sort({ receivedAt: -1 }).limit(10).lean() : [],
      Email.find({ organizationId: org, folder: "inbox" }).sort({ receivedAt: -1 }).limit(15).lean(),
      Email.countDocuments({ organizationId: org, folder: "inbox", isRead: false }),
      Email.countDocuments({ organizationId: org, folder: "inbox", "ai.priority": "urgent" }),
      FollowUp.find({ organizationId: org, status: "pending" }).sort({ dueAt: 1 }).limit(5).lean(),
      Lead.find({ organizationId: org, stage: { $nin: ["won", "lost"] } }).sort({ score: -1 }).limit(5).lean(),
    ]);
    const seen = new Set();
    const emails = [...matching, ...recent].filter((e) => !seen.has(String(e._id)) && seen.add(String(e._id))).slice(0, 20);
    const result = await task(req, "assistant", "inbox_chat", "/chat", {
      message: req.body.message,
      conversation_id: req.body.conversationId,
      user_name: req.user.name,
      context: {
        emails: emails.map((e) => ({ ...toAIEmail(e), body: (e.bodyText || "").slice(0, 1500), is_read: e.isRead, summary: e.ai?.summary })),
        stats: { unread, urgent, pending_followups: followUps.length },
        followups: followUps.map((f) => ({ title: f.title, due_at: f.dueAt, contact: f.contactEmail })),
        leads: leads.map((l) => ({ name: l.name, email: l.email, company: l.company, stage: l.stage, score: l.score })),
      },
    });
    res.json({ success: true, data: result });
  })
);

export default router;
