import { Mailbox } from "../../models/index.js";
import { decryptTokens, encryptTokens } from "../../services/encryption/tokenCipher.js";
import { refreshGmailToken } from "./gmail.oauth.js";

const BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

export class ProviderError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function getAccessToken(mailbox, force = false) {
  const tokens = decryptTokens(mailbox);
  if (!force && tokens.accessToken && mailbox.tokenExpiresAt && mailbox.tokenExpiresAt > new Date()) return tokens.accessToken;
  if (!tokens.refreshToken) throw new ProviderError(401, "Gmail refresh token missing; reconnect the mailbox");
  const refreshed = await refreshGmailToken(tokens.refreshToken);
  const update = encryptTokens({ accessToken: refreshed.access_token, expiresIn: refreshed.expires_in });
  if (refreshed.refresh_token) Object.assign(update, encryptTokens({ refreshToken: refreshed.refresh_token }));
  await Mailbox.updateOne({ _id: mailbox._id }, { $set: update });
  Object.assign(mailbox, update);
  return refreshed.access_token;
}

/** Authenticated Gmail REST call with automatic token refresh and one retry on 401. */
export async function gmailRequest(mailbox, path, { method = "GET", query, body, raw = false } = {}) {
  const url = `${BASE}${path}${query ? `?${new URLSearchParams(query)}` : ""}`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = await getAccessToken(mailbox, attempt > 0);
    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401 && attempt === 0) continue;
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new ProviderError(res.status, `Gmail API ${res.status}: ${err.error?.message || res.statusText}`);
    }
    if (raw) return res;
    return res.status === 204 ? {} : res.json();
  }
  throw new ProviderError(401, "Gmail authorization failed");
}
