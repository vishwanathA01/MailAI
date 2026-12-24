import "dotenv/config";
import { z } from "zod";

const bool = (fallback) =>
  z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => (v === undefined || v === "" ? fallback : v === true || v === "true" || v === "1"));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5100),
  FRONTEND_URL: z.string().url().default("http://localhost:5173"),
  BACKEND_URL: z.string().url().default("http://localhost:5100"),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/mailpilot"),
  REDIS_URL: z.string().optional().default(""),
  JWT_ACCESS_SECRET: z.string().min(1).default("dev_access_secret_change_me"),
  JWT_REFRESH_SECRET: z.string().min(1).default("dev_refresh_secret_change_me"),
  JWT_ACCESS_TTL: z.string().default("15m"),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(7),
  TOKEN_ENCRYPTION_KEY: z.string().default(""),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  GOOGLE_REDIRECT_URI: z.string().optional().default(""),
  GMAIL_PUBSUB_TOPIC: z.string().optional().default(""),
  GMAIL_PUBSUB_VERIFICATION_TOKEN: z.string().optional().default(""),
  MICROSOFT_CLIENT_ID: z.string().optional().default(""),
  MICROSOFT_CLIENT_SECRET: z.string().optional().default(""),
  MICROSOFT_TENANT_ID: z.string().optional().default("common"),
  MICROSOFT_REDIRECT_URI: z.string().optional().default(""),
  OUTLOOK_WEBHOOK_CLIENT_STATE: z.string().optional().default(""),
  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: bool(false),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  SMTP_FROM: z.string().optional().default("MailPilot AI <no-reply@mailpilot.local>"),
  AI_SERVICE_URL: z.string().url().default("http://localhost:8001"),
  INTERNAL_SERVICE_SECRET: z.string().default("dev_internal_secret_change_me"),
  RUN_WORKERS: bool(true),
  ENABLE_SCHEDULER: bool(true),
  STORAGE_DIR: z.string().default("storage"),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(600),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";

const insecureDefaults = ["dev_access_secret_change_me", "dev_refresh_secret_change_me", "dev_internal_secret_change_me", "replace_me"];
if (isProduction) {
  const weak = ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "INTERNAL_SERVICE_SECRET"].filter(
    (key) => insecureDefaults.includes(env[key]) || env[key].length < 32
  );
  if (weak.length) {
    console.error(`Refusing to start in production with weak secrets: ${weak.join(", ")}`);
    process.exit(1);
  }
  if (!/^[0-9a-fA-F]{64}$/.test(env.TOKEN_ENCRYPTION_KEY)) {
    console.error("TOKEN_ENCRYPTION_KEY must be 64 hex characters in production");
    process.exit(1);
  }
}

export const integrations = {
  gmailConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REDIRECT_URI),
  outlookConfigured: Boolean(env.MICROSOFT_CLIENT_ID && env.MICROSOFT_CLIENT_SECRET && env.MICROSOFT_REDIRECT_URI),
  smtpConfigured: Boolean(env.SMTP_HOST),
};
