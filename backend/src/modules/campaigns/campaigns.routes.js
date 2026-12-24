import { z } from "zod";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { authorize } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { Campaign, Email } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";
import { crudRouter, objectIdPattern } from "../crud.js";
import { launchCampaign, renderTemplate, resolveAudience } from "../../services/campaigns/campaignService.js";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  subject: z.string().trim().min(1).max(500),
  body: z.string().min(1).max(50000),
  mailboxId: z.string().regex(objectIdPattern).optional(),
  templateId: z.string().regex(objectIdPattern).optional(),
  audience: z
    .object({ tags: z.array(z.string().trim().min(1)).default([]), contactIds: z.array(z.string().regex(objectIdPattern)).default([]) })
    .default({ tags: [], contactIds: [] }),
});

const router = crudRouter(Campaign, {
  label: "Campaign",
  createSchema: schema,
  updateSchema: schema.partial(),
  buildFilter: (req) => (req.query.status ? { status: req.query.status } : {}),
  beforeCreate: (req, body) => ({ ...body, createdBy: req.user.id, status: "draft" }),
});

router.get(
  "/:id/preview",
  h(async (req, res) => {
    const campaign = await Campaign.findOne(req.scopedId(req.params.id)).lean();
    if (!campaign) throw ApiError.notFound("Campaign not found");
    const audience = await resolveAudience(campaign);
    const sample = audience[0] || { name: "Alex Example", email: "alex@example.com", company: "Example Inc" };
    res.json({
      success: true,
      data: { recipients: audience.length, sampleRecipient: sample.email, subject: renderTemplate(campaign.subject, sample), body: renderTemplate(campaign.body, sample) },
    });
  })
);

router.post(
  "/:id/launch",
  authorize("member"),
  h(async (req, res) => {
    const campaign = await Campaign.findOne(req.scopedId(req.params.id));
    if (!campaign) throw ApiError.notFound("Campaign not found");
    res.json({ success: true, data: await launchCampaign(campaign) });
  })
);

router.post(
  "/:id/schedule",
  authorize("member"),
  validateRequest({ body: z.object({ scheduledAt: z.coerce.date() }) }),
  h(async (req, res) => {
    if (req.body.scheduledAt <= new Date()) throw ApiError.badRequest("scheduledAt must be in the future");
    const campaign = await Campaign.findOneAndUpdate(
      req.scoped({ _id: req.params.id, status: { $in: ["draft", "scheduled"] } }),
      { $set: { status: "scheduled", scheduledAt: req.body.scheduledAt } },
      { new: true }
    );
    if (!campaign) throw ApiError.badRequest("Only draft campaigns can be scheduled");
    res.json({ success: true, data: campaign });
  })
);

router.post(
  "/:id/cancel",
  authorize("member"),
  h(async (req, res) => {
    const campaign = await Campaign.findOneAndUpdate(req.scoped({ _id: req.params.id, status: "scheduled" }), { $set: { status: "draft", scheduledAt: null } }, { new: true });
    if (!campaign) throw ApiError.badRequest("Only scheduled campaigns can be cancelled");
    res.json({ success: true, data: campaign });
  })
);

router.get(
  "/:id/emails",
  h(async (req, res) => {
    const emails = await Email.find(req.scoped({ campaignId: req.params.id })).select("to subject status sentAt sendError deliveredVia").sort({ createdAt: -1 }).limit(500).lean();
    res.json({ success: true, data: emails });
  })
);

export default router;
