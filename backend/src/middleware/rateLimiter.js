import rateLimit from "express-rate-limit";
import { env, isProduction, isTest } from "../config/environment.js";

const handler = (_req, res) =>
  res.status(429).json({ success: false, error: { message: "Too many requests, please try again later." } });

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => isTest,
  handler,
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isProduction ? 20 : 200,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => isTest,
  handler,
});

export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: isProduction ? 30 : 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => isTest,
  keyGenerator: (req) => req.orgId || req.ip,
  handler,
});
