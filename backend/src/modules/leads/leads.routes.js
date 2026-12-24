import { z } from "zod";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { Lead } from "../../models/index.js";
import { LEAD_STAGES } from "../../models/Lead.js";
import { escapeRegex } from "../../utils/email.js";
import { eventBus } from "../../events/eventBus.js";
import { EventTypes } from "../../events/eventTypes.js";
import { crudRouter } from "../crud.js";

const leadSchema = z.object({
  name: z.string().trim().max(120).default(""),
  email: z.string().trim().toLowerCase().email(),
  company: z.string().trim().max(120).default(""),
  phone: z.string().trim().max(40).default(""),
  stage: z.enum(LEAD_STAGES).default("new"),
  score: z.number().min(0).max(100).default(50),
  value: z.number().min(0).default(0),
  source: z.string().max(60).default("manual"),
  notes: z.string().max(5000).default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
});

const router = crudRouter(Lead, {
  label: "Lead",
  createSchema: leadSchema,
  updateSchema: leadSchema.partial(),
  sort: { score: -1, createdAt: -1 },
  buildFilter: (req) => {
    const filter = {};
    if (req.query.stage) filter.stage = req.query.stage;
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), "i");
      filter.$or = [{ name: rx }, { email: rx }, { company: rx }];
    }
    return filter;
  },
  beforeCreate: (req, body) => ({ ...body, ownerId: req.user.id }),
  afterCreate: (req, lead) =>
    eventBus.publish(EventTypes.LEAD_CREATED, { organizationId: req.orgId, leadId: String(lead._id), name: lead.name, email: lead.email }),
});

router.get(
  "/meta/pipeline",
  h(async (req, res) => {
    const rows = await Lead.aggregate([
      { $match: req.scoped() },
      { $group: { _id: "$stage", count: { $sum: 1 }, value: { $sum: "$value" }, avgScore: { $avg: "$score" } } },
    ]);
    const byStage = Object.fromEntries(rows.map((r) => [r._id, r]));
    res.json({
      success: true,
      data: LEAD_STAGES.map((stage) => ({ stage, count: byStage[stage]?.count || 0, value: byStage[stage]?.value || 0, avgScore: Math.round(byStage[stage]?.avgScore || 0) })),
    });
  })
);

export default router;
