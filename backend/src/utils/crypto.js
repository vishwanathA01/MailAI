import crypto from "node:crypto";
import { env, isProduction } from "../config/environment.js";
import { logger } from "./logger.js";

let key;
function getKey() {
  if (key) return key;
  if (/^[0-9a-fA-F]{64}$/.test(env.TOKEN_ENCRYPTION_KEY)) {
    key = Buffer.from(env.TOKEN_ENCRYPTION_KEY, "hex");
  } else {
    if (isProduction) throw new Error("TOKEN_ENCRYPTION_KEY must be 64 hex characters");
    logger.warn("TOKEN_ENCRYPTION_KEY not set to 64 hex chars; deriving a development key. Do not use in production.");
    key = crypto.createHash("sha256").update(`mailpilot-dev:${env.JWT_ACCESS_SECRET}`).digest();
  }
  return key;
}

/** AES-256-GCM encryption for OAuth tokens at rest. Output: iv.tag.ciphertext (base64). */
export function encrypt(plaintext) {
  if (plaintext === undefined || plaintext === null || plaintext === "") return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((b) => b.toString("base64")).join(".");
}

export function decrypt(payload) {
  if (!payload) return "";
  const [iv, tag, data] = payload.split(".").map((p) => Buffer.from(p, "base64"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export const sha256 = (value) => crypto.createHash("sha256").update(String(value)).digest("hex");
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("hex");

export function timingSafeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}
