import { Router } from "express";
import { asyncHandler as h } from "../utils/asyncHandler.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { authorize } from "../middleware/authorize.js";
import { ApiError } from "../utils/ApiError.js";
import { getPagination, paginated } from "../utils/pagination.js";

/**
 * Builds tenant-scoped CRUD routes for a model. Every query goes through req.scoped()/req.scopedId().
 * Hooks: buildFilter(req) for list filtering, beforeCreate(req, body), afterCreate(req, doc).
 */
export function crudRouter(Model, { createSchema, updateSchema, buildFilter = () => ({}), sort = { createdAt: -1 }, populate, beforeCreate, afterCreate, label = "Resource" }) {
  const router = Router();

  router.get(
    "/",
    h(async (req, res) => {
      const pg = getPagination(req.query);
      const filter = req.scoped(await buildFilter(req));
      let query = Model.find(filter).sort(sort).skip(pg.skip).limit(pg.limit);
      if (populate) query = query.populate(populate);
      const [items, total] = await Promise.all([query.lean(), Model.countDocuments(filter)]);
      res.json({ success: true, data: paginated(items, total, pg) });
    })
  );

  router.get(
    "/:id",
    h(async (req, res) => {
      let query = Model.findOne(req.scopedId(req.params.id));
      if (populate) query = query.populate(populate);
      const doc = await query.lean();
      if (!doc) throw ApiError.notFound(`${label} not found`);
      res.json({ success: true, data: doc });
    })
  );

  router.post(
    "/",
    authorize("member"),
    validateRequest({ body: createSchema }),
    h(async (req, res) => {
      const body = beforeCreate ? await beforeCreate(req, req.body) : req.body;
      const doc = await Model.create({ ...body, organizationId: req.tenant.organizationId });
      if (afterCreate) await afterCreate(req, doc);
      res.status(201).json({ success: true, data: doc });
    })
  );

  router.patch(
    "/:id",
    authorize("member"),
    validateRequest({ body: updateSchema || createSchema.partial() }),
    h(async (req, res) => {
      const doc = await Model.findOneAndUpdate(req.scopedId(req.params.id), { $set: req.body }, { new: true, runValidators: true });
      if (!doc) throw ApiError.notFound(`${label} not found`);
      res.json({ success: true, data: doc });
    })
  );

  router.delete(
    "/:id",
    authorize("member"),
    h(async (req, res) => {
      const doc = await Model.findOneAndDelete(req.scopedId(req.params.id));
      if (!doc) throw ApiError.notFound(`${label} not found`);
      res.json({ success: true, data: { deleted: true } });
    })
  );

  return router;
}

export const objectIdPattern = /^[a-f\d]{24}$/i;
