import { AuditLog } from "../models/index.js";
import { logger } from "../utils/logger.js";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Records every mutating, authenticated request after the response is sent. */
export function auditMiddleware(req, res, next) {
  if (!MUTATING.has(req.method)) return next();
  res.on("finish", () => {
    if (!req.orgId || res.statusCode >= 500) return;
    const route = (req.baseUrl + (req.route?.path || "")).replace(/^\/api\/v1/, "");
    AuditLog.create({
      organizationId: req.orgId,
      userId: req.user?.id,
      action: `${req.method} ${route}`,
      method: req.method,
      path: req.originalUrl.split("?")[0],
      statusCode: res.statusCode,
      resourceId: req.params?.id,
      ip: req.ip,
      userAgent: req.get("user-agent")?.slice(0, 300),
    }).catch((err) => logger.warn(`Audit log write failed: ${err.message}`));
  });
  return next();
}

export function audit(req, action, metadata) {
  return AuditLog.create({
    organizationId: req.orgId,
    userId: req.user?.id,
    action,
    method: req.method,
    path: req.originalUrl?.split("?")[0],
    ip: req.ip,
    metadata,
  }).catch((err) => logger.warn(`Audit log write failed: ${err.message}`));
}
