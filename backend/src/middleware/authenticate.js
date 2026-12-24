import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { env } from "../config/environment.js";
import { ApiError } from "../utils/ApiError.js";
import { Membership, User } from "../models/index.js";

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: "mailpilot", audience: "mailpilot-api" });
}

/**
 * Resolves the caller from a Bearer access token and loads their active
 * membership for the requested organization (token org, or X-Organization-Id).
 */
export async function resolveAuthContext(token, requestedOrgId) {
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    throw ApiError.unauthorized(err.name === "TokenExpiredError" ? "Access token expired" : "Invalid access token");
  }
  const orgId = requestedOrgId || payload.org;
  if (!orgId || !mongoose.isValidObjectId(orgId)) throw ApiError.unauthorized("No organization selected");

  const [user, membership] = await Promise.all([
    User.findById(payload.sub).lean(),
    Membership.findOne({ userId: payload.sub, organizationId: orgId, status: "active" }).lean(),
  ]);
  if (!user || user.status === "disabled") throw ApiError.unauthorized("Account not found or disabled");
  if (!membership) throw ApiError.forbidden("You are not a member of this organization");

  return {
    user: { id: String(user._id), name: user.name, email: user.email, isEmailVerified: user.isEmailVerified },
    orgId: String(orgId),
    role: membership.role,
  };
}

export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    if (scheme !== "Bearer" || !token) throw ApiError.unauthorized();
    const ctx = await resolveAuthContext(token, req.headers["x-organization-id"]);
    req.user = ctx.user;
    req.orgId = ctx.orgId;
    req.role = ctx.role;
    next();
  } catch (err) {
    next(err);
  }
}
