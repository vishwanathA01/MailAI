import { Router } from "express";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { Notification } from "../../models/index.js";
import { getPagination, paginated } from "../../utils/pagination.js";
import { visibleTo } from "../../services/notification/notificationService.js";

const router = Router();

router.get(
  "/",
  h(async (req, res) => {
    const pg = getPagination(req.query, { defaultLimit: 30 });
    const filter = visibleTo(req.tenant.organizationId, req.user.id);
    if (req.query.unread === "true") filter.readBy = { $ne: req.user.id };
    if (req.query.type) filter.type = req.query.type;
    const [items, total, unread] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...visibleTo(req.tenant.organizationId, req.user.id), readBy: { $ne: req.user.id } }),
    ]);
    const shaped = items.map(({ readBy, ...n }) => ({ ...n, isRead: (readBy || []).some((id) => String(id) === req.user.id) }));
    res.json({ success: true, data: { ...paginated(shaped, total, pg), unread } });
  })
);

router.get(
  "/unread-count",
  h(async (req, res) => {
    const count = await Notification.countDocuments({ ...visibleTo(req.tenant.organizationId, req.user.id), readBy: { $ne: req.user.id } });
    res.json({ success: true, data: { count } });
  })
);

router.post(
  "/read-all",
  h(async (req, res) => {
    const result = await Notification.updateMany(visibleTo(req.tenant.organizationId, req.user.id), { $addToSet: { readBy: req.user.id } });
    res.json({ success: true, data: { modified: result.modifiedCount } });
  })
);

router.post(
  "/:id/read",
  h(async (req, res) => {
    await Notification.updateOne({ ...visibleTo(req.tenant.organizationId, req.user.id), _id: req.params.id }, { $addToSet: { readBy: req.user.id } });
    res.json({ success: true, data: { read: true } });
  })
);

router.delete(
  "/:id",
  h(async (req, res) => {
    await Notification.deleteOne({ organizationId: req.tenant.organizationId, userId: req.user.id, _id: req.params.id });
    res.json({ success: true, data: { deleted: true } });
  })
);

export default router;
