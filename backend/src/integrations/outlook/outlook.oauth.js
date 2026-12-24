import { env, integrations } from "../../config/environment.js";
import { ApiError } from "../../utils/ApiError.js";
import { postForm } from "../oauthState.js";

export const OUTLOOK_SCOPES = ["offline_access", "openid", "email", "profile", "User.Read", "Mail.ReadWrite", "Mail.Send"];

const authority = () => `https://login.microsoftonline.com/${env.MICROSOFT_TENANT_ID || "common"}/oauth2/v2.0`;

function assertConfigured() {
  if (!integrations.outlookConfigured) {
    throw ApiError.badRequest("Outlook is not configured. Set MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET and MICROSOFT_REDIRECT_URI in backend/.env");
  }
}

export function getOutlookAuthUrl(state) {
  assertConfigured();
  const params = new URLSearchParams({
    client_id: env.MICROSOFT_CLIENT_ID,
    response_type: "code",
    redirect_uri: env.MICROSOFT_REDIRECT_URI,
    response_mode: "query",
    scope: OUTLOOK_SCOPES.join(" "),
    prompt: "select_account",
    state,
  });
  return `${authority()}/authorize?${params}`;
}

export function exchangeOutlookCode(code) {
  assertConfigured();
  return postForm(`${authority()}/token`, {
    client_id: env.MICROSOFT_CLIENT_ID,
    client_secret: env.MICROSOFT_CLIENT_SECRET,
    code,
    redirect_uri: env.MICROSOFT_REDIRECT_URI,
    grant_type: "authorization_code",
    scope: OUTLOOK_SCOPES.join(" "),
  });
}

export function refreshOutlookToken(refreshToken) {
  assertConfigured();
  return postForm(`${authority()}/token`, {
    client_id: env.MICROSOFT_CLIENT_ID,
    client_secret: env.MICROSOFT_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
    scope: OUTLOOK_SCOPES.join(" "),
  });
}
