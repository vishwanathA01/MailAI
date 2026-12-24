import mongoose from "mongoose";
import { ApiError } from "../utils/ApiError.js";

/**
 * Every tenant-owned query must be scoped by organizationId. This middleware
 * attaches helpers so route handlers never build an unscoped filter by hand.
 */
export function tenantIsolation(req, _res, next) {
  if (!req.orgId) return next(ApiError.unauthorized("Organization context missing"));
  const organizationId = new mongoose.Types.ObjectId(req.orgId);
  req.tenant = { organizationId };
  req.scoped = (filter = {}) => ({ ...filter, organizationId });
  req.scopedId = (id) => {
    if (!mongoose.isValidObjectId(id)) throw ApiError.notFound();
    return { _id: id, organizationId };
  };
  return next();
}
