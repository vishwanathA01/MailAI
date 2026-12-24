import { z } from "zod";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { authorize } from "../../middleware/authorize.js";
import { FollowUp, Email } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";
import { crudRouter, objectIdPattern } from "../crud.js";

const schema = z.object({
  title: z.string().trim().min(1).max(200),
  notes: z.string().max(5000).default(""),
  contactEmail: z.string().trim().toLowerCase().email().optional(),
  dueAt: z.coerce.date(),
  emailId: z.string().regex(objectIdPattern).optional(),
  leadId: z.string().regex(objectIdPattern).optional(),
  assigneeId: z.string().regex(objectIdPattern).optional(),
  autoCancelOnReply: z.boolean().default(true),
  status: z.enum(["pending", "completed", "cancelled"]).optional(),
});

const router = crudRouter(FollowUp, {
  label: "Follow-up",
  createSchema: schema,
  updateSchema: schema.partial(),
  sort: { status: -1, dueAt: 1 },
  populate: { path: "emailId", select: "subject from threadId" },
  buildFilter: (req) => {
    const now = new Date();
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.due === "overdue") Object.assign(filter, { status: "pending", dueAt: { $lt: now } });
    if (req.query.due === "today") Object.assign(filter, { status: "pending", dueAt: { $gte: now, $lte: endOfDay } });
    if (req.query.due === "upcoming") Object.assign(filter, { status: "pending", dueAt: { $gt: endOfDay } });
    return filter;
  },
  beforeCreate: async (req, body) => {
    if (body.emailId) {
      const email = await Email.findOne(req.scopedId(body.emailId)).lean();
      if (!email) throw ApiError.badRequest("Linked email not found");
      return { ...body, threadId: email.threadId, contactEmail: body.contactEmail || email.from?.email, assigneeId: body.assigneeId || req.user.id };
    }
    return { ...body, assigneeId: body.assigneeId || req.user.id };
  },
});

router.post(
  "/:id/complete",
  authorize("member"),
  h(async (req, res) => {
    const doc = await FollowUp.findOneAndUpdate(req.scopedId(req.params.id), { $set: { status: "completed", completedAt: new Date() } }, { new: true });
    if (!doc) throw ApiError.notFound("Follow-up not found");
    res.json({ success: true, data: doc });
  })
);

export default router;
