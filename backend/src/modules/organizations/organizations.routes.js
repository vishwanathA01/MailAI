import { Router } from "express";
import { z } from "zod";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { authorize } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { Organization, Membership, User } from "../../models/index.js";
import { randomToken } from "../../utils/crypto.js";
import { getOrCreateLocalMailbox } from "../../services/email/emailService.js";

const router = Router();

router.get("/current", h(async (req, res) => res.json({ success: true, data: await Organization.findById(req.tenant.organizationId).lean() })));

router.patch(
  "/current",
  authorize("admin"),
  validateRequest({
    body: z.object({
      name: z.string().trim().min(1).max(120).optional(),
      settings: z
        .object({
          autoClassify: z.boolean().optional(),
          requireApprovalForOutbound: z.boolean().optional(),
          defaultTone: z.string().max(30).optional(),
          timezone: z.string().max(60).optional(),
          aiEnabled: z.boolean().optional(),
        })
        .optional(),
    }),
  }),
  h(async (req, res) => {
    const update = {};
    if (req.body.name) update.name = req.body.name;
    for (const [k, v] of Object.entries(req.body.settings || {})) update[`settings.${k}`] = v;
    const org = await Organization.findByIdAndUpdate(req.tenant.organizationId, { $set: update }, { new: true });
    res.json({ success: true, data: org });
  })
);

router.post(
  "/",
  validateRequest({ body: z.object({ name: z.string().trim().min(1).max(120) }) }),
  h(async (req, res) => {
    const slug = `${req.body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}-${randomToken(3)}`;
    const org = await Organization.create({ name: req.body.name, slug, ownerId: req.user.id });
    await Membership.create({ organizationId: org._id, userId: req.user.id, role: "owner" });
    await getOrCreateLocalMailbox(org._id, await User.findById(req.user.id).lean());
    res.status(201).json({ success: true, data: org });
  })
);

export default router;
