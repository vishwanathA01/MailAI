import jwt from "jsonwebtoken";
import { randomToken } from "../utils/crypto.js";
import { env } from "../config/environment.js";
import { ApiError } from "../utils/ApiError.js";

/** OAuth `state` is a short-lived signed token binding the callback to the user and org that started the flow. */
export function createOAuthState({ userId, organizationId, provider }) {
  return jwt.sign({ sub: userId, org: organizationId, provider, nonce: randomToken(8) }, env.JWT_ACCESS_SECRET, {
    expiresIn: "10m",
    issuer: "mailpilot",
    audience: `oauth:${provider}`,
  });
}

export function verifyOAuthState(state, provider) {
  try {
    return jwt.verify(state, env.JWT_ACCESS_SECRET, { issuer: "mailpilot", audience: `oauth:${provider}` });
  } catch {
    throw ApiError.badRequest("Invalid or expired OAuth state");
  }
}

export async function postForm(url, params) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(400, `OAuth token request failed: ${data.error_description || data.error || res.status}`);
  return data;
}
