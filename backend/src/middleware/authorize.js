import { ApiError } from "../utils/ApiError.js";

const rank = { viewer: 1, member: 2, admin: 3, owner: 4 };

/** Requires the caller's role to be at least `minimumRole` (viewer < member < admin < owner). */
export function authorize(minimumRole = "member") {
  return (req, _res, next) => {
    if (!req.role) return next(ApiError.unauthorized());
    if ((rank[req.role] || 0) < rank[minimumRole]) return next(ApiError.forbidden());
    return next();
  };
}

/** Viewers are read-only: any mutating request requires at least the member role. */
export function readOnlyForViewers(req, _res, next) {
  if (req.role === "viewer" && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next(ApiError.forbidden("Viewers have read-only access"));
  }
  return next();
}

export const hasRole = (role, minimumRole) => (rank[role] || 0) >= rank[minimumRole];
