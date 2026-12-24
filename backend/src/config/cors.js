import { env, isProduction } from "./environment.js";

const allowed = new Set(env.FRONTEND_URL.split(",").map((o) => o.trim()));

export const corsOptions = {
  credentials: true,
  origin(origin, callback) {
    // Same-origin requests and server-to-server calls have no Origin header.
    if (!origin || allowed.has(origin)) return callback(null, true);
    if (!isProduction && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return callback(null, true);
    return callback(null, false);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Organization-Id"],
};

export function isAllowedOrigin(origin) {
  return !origin || allowed.has(origin) || (!isProduction && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin));
}
