import { Router } from "express";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { Email, Workflow, WorkflowExecution, Lead, FollowUp, AgentRun, Contact } from "../../models/index.js";

const router = Router();
const DAY = 24 * 3600 * 1000;

function dayKeys(days) {
  const keys = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i -= 1) keys.push(new Date(today.getTime() - i * DAY).toISOString().slice(0, 10));
  return keys;
}

async function dailySeries(org, since, days) {
  const rows = await Email.aggregate([
    { $match: { organizationId: org, $or: [{ receivedAt: { $gte: since } }, { sentAt: { $gte: since } }] } },
    {
      $project: {
        direction: 1,
        day: { $dateToString: { format: "%Y-%m-%d", date: { $ifNull: ["$receivedAt", { $ifNull: ["$sentAt", "$createdAt"] }] } } },
        status: 1,
      },
    },
    { $match: { $or: [{ direction: "inbound" }, { status: "sent" }] } },
    { $group: { _id: { day: "$day", direction: "$direction" }, count: { $sum: 1 } } },
  ]);
  const map = new Map(rows.map((r) => [`${r._id.day}|${r._id.direction}`, r.count]));
  return dayKeys(days).map((day) => ({ date: day, received: map.get(`${day}|inbound`) || 0, sent: map.get(`${day}|outbound`) || 0 }));
}

const breakdown = (org, field, since) =>
  Email.aggregate([
    { $match: { organizationId: org, direction: "inbound", receivedAt: { $gte: since }, [field]: { $ne: null } } },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]).then((rows) => rows.map((r) => ({ key: r._id, count: r.count })));

/** Average minutes between an inbound email and our next sent reply in the same thread. */
async function avgResponseMinutes(org, since) {
  const rows = await Email.aggregate([
    { $match: { organizationId: org, threadId: { $ne: null }, createdAt: { $gte: since }, $or: [{ direction: "inbound" }, { status: "sent" }] } },
    { $sort: { createdAt: 1 } },
    { $group: { _id: "$threadId", msgs: { $push: { d: "$direction", t: { $ifNull: ["$sentAt", "$receivedAt"] } } } } },
  ]);
  const gaps = [];
  for (const { msgs } of rows) {
    for (let i = 0; i < msgs.length - 1; i += 1) {
      if (msgs[i].d === "inbound" && msgs[i + 1].d === "outbound" && msgs[i].t && msgs[i + 1].t) gaps.push((msgs[i + 1].t - msgs[i].t) / 60000);
    }
  }
  return gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
}

router.get(
  "/dashboard",
  h(async (req, res) => {
    const org = req.tenant.organizationId;
    const since7 = new Date(Date.now() - 7 * DAY);
    const now = new Date();
    const [unread, urgent, receivedWeek, sentWeek, activeWorkflows, workflowRuns, openLeads, followUpsDue, overdue, recentEmails, series, workflows, aiRuns] = await Promise.all([
      Email.countDocuments({ organizationId: org, folder: "inbox", isRead: false }),
      Email.countDocuments({ organizationId: org, folder: "inbox", "ai.priority": { $in: ["urgent", "high"] }, isRead: false }),
      Email.countDocuments({ organizationId: org, direction: "inbound", receivedAt: { $gte: since7 } }),
      Email.countDocuments({ organizationId: org, status: "sent", sentAt: { $gte: since7 } }),
      Workflow.countDocuments({ organizationId: org, isActive: true }),
      WorkflowExecution.countDocuments({ organizationId: org, dryRun: false, createdAt: { $gte: since7 }, status: { $in: ["success", "partial"] } }),
      Lead.countDocuments({ organizationId: org, stage: { $nin: ["won", "lost"] } }),
      FollowUp.countDocuments({ organizationId: org, status: "pending", dueAt: { $lte: new Date(now.getTime() + DAY) } }),
      FollowUp.countDocuments({ organizationId: org, status: "pending", dueAt: { $lt: now } }),
      Email.find({ organizationId: org, folder: "inbox" }).select("-bodyHtml -bodyText").sort({ receivedAt: -1 }).limit(6).lean(),
      dailySeries(org, since7, 7),
      Workflow.find({ organizationId: org }).select("name isActive stats trigger").sort({ "stats.lastRunAt": -1 }).limit(5).lean(),
      AgentRun.countDocuments({ organizationId: org, createdAt: { $gte: since7 } }),
    ]);
    res.json({
      success: true,
      data: {
        stats: { unread, urgent, receivedWeek, sentWeek, activeWorkflows, workflowRuns, openLeads, followUpsDue, overdue, aiRuns },
        activity: series,
        recentEmails,
        workflows,
      },
    });
  })
);

router.get(
  "/overview",
  h(async (req, res) => {
    const days = Math.min(90, Math.max(7, parseInt(req.query.days, 10) || 30));
    const org = req.tenant.organizationId;
    const since = new Date(Date.now() - days * DAY);
    const [series, categories, sentiment, priority, topSenders, execStats, leadStages, avgResponse, contacts, aiRuns] = await Promise.all([
      dailySeries(org, since, days),
      breakdown(org, "ai.category", since),
      breakdown(org, "ai.sentiment", since),
      breakdown(org, "ai.priority", since),
      Email.aggregate([
        { $match: { organizationId: org, direction: "inbound", receivedAt: { $gte: since } } },
        { $group: { _id: "$from.email", name: { $first: "$from.name" }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      WorkflowExecution.aggregate([{ $match: { organizationId: org, dryRun: false, createdAt: { $gte: since } } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      Lead.aggregate([{ $match: { organizationId: org } }, { $group: { _id: "$stage", count: { $sum: 1 }, value: { $sum: "$value" } } }]),
      avgResponseMinutes(org, since),
      Contact.countDocuments({ organizationId: org }),
      AgentRun.aggregate([{ $match: { organizationId: org, createdAt: { $gte: since } } }, { $group: { _id: "$agent", count: { $sum: 1 }, avgMs: { $avg: "$durationMs" } } }]),
    ]);
    const totals = series.reduce((acc, d) => ({ received: acc.received + d.received, sent: acc.sent + d.sent }), { received: 0, sent: 0 });
    res.json({
      success: true,
      data: {
        days,
        totals: { ...totals, contacts, avgResponseMinutes: avgResponse },
        series,
        categories,
        sentiment,
        priority,
        topSenders: topSenders.map((s) => ({ email: s._id, name: s.name, count: s.count })),
        workflowExecutions: Object.fromEntries(execStats.map((e) => [e._id, e.count])),
        leadStages: leadStages.map((l) => ({ stage: l._id, count: l.count, value: l.value })),
        aiUsage: aiRuns.map((a) => ({ agent: a._id, count: a.count, avgMs: Math.round(a.avgMs || 0) })),
      },
    });
  })
);

export default router;
