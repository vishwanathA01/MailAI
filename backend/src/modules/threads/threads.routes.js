import { Router } from "express";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { Thread, Email } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination, paginated } from "../../utils/pagination.js";

const router = Router();

router.get(
  "/",
  h(async (req, res) => {
    const pg = getPagination(req.query);
    const filter = req.scoped({ messageCount: { $gt: 0 } });
    const [items, total] = await Promise.all([
      Thread.find(filter).sort({ lastMessageAt: -1 }).skip(pg.skip).limit(pg.limit).lean(),
      Thread.countDocuments(filter),
    ]);
    res.json({ success: true, data: paginated(items, total, pg) });
  })
);

router.get(
  "/:id",
  h(async (req, res) => {
    const thread = await Thread.findOne(req.scopedId(req.params.id)).lean();
    if (!thread) throw ApiError.notFound("Thread not found");
    const emails = await Email.find(req.scoped({ threadId: thread._id, folder: { $ne: "trash" } })).sort({ createdAt: 1 }).lean();
    res.json({ success: true, data: { ...thread, emails } });
  })
);

export default router;
