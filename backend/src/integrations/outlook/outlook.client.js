import { Mailbox } from "../../models/index.js";
import { decryptTokens, encryptTokens } from "../../services/encryption/tokenCipher.js";
import { refreshOutlookToken } from "./outlook.oauth.js";
import { ProviderError } from "../gmail/gmail.client.js";

const BASE = "https://graph.microsoft.com/v1.0";

async function getAccessToken(mailbox, force = false) {
  const tokens = decryptTokens(mailbox);
  if (!force && tokens.accessToken && mailbox.tokenExpiresAt && mailbox.tokenExpiresAt > new Date()) return tokens.accessToken;
  if (!tokens.refreshToken) throw new ProviderError(401, "Outlook refresh token missing; reconnect the mailbox");
  const refreshed = await refreshOutlookToken(tokens.refreshToken);
  const update = encryptTokens({ accessToken: refreshed.access_token, refreshToken: refreshed.refresh_token, expiresIn: refreshed.expires_in });
  await Mailbox.updateOne({ _id: mailbox._id }, { $set: update });
  Object.assign(mailbox, update);
  return refreshed.access_token;
}

/** Authenticated Microsoft Graph call. `path` may be relative ("/me/...") or an absolute nextLink/deltaLink. */
export async function graphRequest(mailbox, path, { method = "GET", body, raw = false, headers = {} } = {}) {
  const url = path.startsWith("http") ? path : `${BASE}${path}`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = await getAccessToken(mailbox, attempt > 0);
    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401 && attempt === 0) continue;
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new ProviderError(res.status, `Graph API ${res.status}: ${err.error?.message || res.statusText}`);
    }
    if (raw) return res;
    return res.status === 202 || res.status === 204 ? {} : res.json();
  }
  throw new ProviderError(401, "Outlook authorization failed");
}

export async function getOutlookProfile(accessToken) {
  const res = await fetch(`${BASE}/me?$select=displayName,mail,userPrincipalName`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new ProviderError(res.status, "Could not load Outlook profile");
  return res.json();
}
