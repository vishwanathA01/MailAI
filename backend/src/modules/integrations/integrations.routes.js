import { Router } from "express";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { authorize } from "../../middleware/authorize.js";
import { env, integrations } from "../../config/environment.js";
import { Mailbox, Organization } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";
import { createOAuthState, verifyOAuthState } from "../../integrations/oauthState.js";
import { getGmailAuthUrl, exchangeGmailCode, GMAIL_SCOPES } from "../../integrations/gmail/gmail.oauth.js";
import { getGmailProfile } from "../../integrations/gmail/gmail.messages.js";
import { startGmailWatch } from "../../integrations/gmail/gmail.webhook.js";
import { getOutlookAuthUrl, exchangeOutlookCode, OUTLOOK_SCOPES } from "../../integrations/outlook/outlook.oauth.js";
import { getOutlookProfile } from "../../integrations/outlook/outlook.client.js";
import { createOutlookSubscription } from "../../integrations/outlook/outlook.webhook.js";
import { encryptTokens } from "../../services/encryption/tokenCipher.js";
import { enqueueSync } from "../../queues/sync.queue.js";
import { createNotification } from "../../services/notification/notificationService.js";
import { logger } from "../../utils/logger.js";

/** Authenticated routes: status + start the OAuth flow. */
export const integrationsRouter = Router();

integrationsRouter.get(
  "/status",
  h(async (req, res) => {
    const mailboxes = await Mailbox.find(req.scoped({ status: { $ne: "disconnected" } })).lean();
    res.json({
      success: true,
      data: {
        gmail: { configured: integrations.gmailConfigured, pushEnabled: Boolean(env.GMAIL_PUBSUB_TOPIC) },
        outlook: { configured: integrations.outlookConfigured },
        smtp: { configured: integrations.smtpConfigured },
        mailboxes,
      },
    });
  })
);

async function assertMailboxLimit(req) {
  const org = await Organization.findById(req.tenant.organizationId).lean();
  const count = await Mailbox.countDocuments(req.scoped({ provider: { $ne: "local" }, status: { $ne: "disconnected" } }));
  if (count >= (org.limits?.mailboxes || 5)) throw ApiError.badRequest("Mailbox limit reached for your plan");
}

integrationsRouter.get(
  "/gmail/connect",
  authorize("admin"),
  h(async (req, res) => {
    await assertMailboxLimit(req);
    const state = createOAuthState({ userId: req.user.id, organizationId: req.orgId, provider: "gmail" });
    res.json({ success: true, data: { url: getGmailAuthUrl(state) } });
  })
);

integrationsRouter.get(
  "/outlook/connect",
  authorize("admin"),
  h(async (req, res) => {
    await assertMailboxLimit(req);
    const state = createOAuthState({ userId: req.user.id, organizationId: req.orgId, provider: "outlook" });
    res.json({ success: true, data: { url: getOutlookAuthUrl(state) } });
  })
);

/** Public routes: the provider redirects the browser here (no Authorization header; trust comes from the signed state). */
export const oauthCallbackRouter = Router();

const redirectTo = (res, params) => res.redirect(`${env.FRONTEND_URL}/integrations?${new URLSearchParams(params)}`);

async function saveMailbox({ state, provider, emailAddress, displayName, tokens, scopes }) {
  const mailbox = await Mailbox.findOneAndUpdate(
    { organizationId: state.org, provider, emailAddress: emailAddress.toLowerCase() },
    {
      $set: {
        userId: state.sub,
        displayName,
        status: "active",
        scopes,
        ...encryptTokens({ accessToken: tokens.access_token, refreshToken: tokens.refresh_token, expiresIn: tokens.expires_in }),
      },
      $setOnInsert: { organizationId: state.org, provider, emailAddress: emailAddress.toLowerCase() },
    },
    { upsert: true, new: true }
  ).select("+accessTokenEncrypted +refreshTokenEncrypted");
  return mailbox;
}

oauthCallbackRouter.get("/gmail/callback", async (req, res) => {
  try {
    if (req.query.error) return redirectTo(res, { error: String(req.query.error) });
    const state = verifyOAuthState(String(req.query.state || ""), "gmail");
    const tokens = await exchangeGmailCode(String(req.query.code || ""));
    if (!tokens.refresh_token) logger.warn("Gmail did not return a refresh token; the user may need to revoke access and reconnect");
    const temp = { _id: null, ...encryptTokens({ accessToken: tokens.access_token, refreshToken: tokens.refresh_token, expiresIn: tokens.expires_in }) };
    const profile = await getGmailProfile({ ...temp, tokenExpiresAt: new Date(Date.now() + 60000) });
    const mailbox = await saveMailbox({ state, provider: "gmail", emailAddress: profile.emailAddress, displayName: profile.emailAddress, tokens, scopes: GMAIL_SCOPES });
    const watch = await startGmailWatch(mailbox).catch((err) => logger.warn(`Gmail watch failed: ${err.message}`));
    if (watch) await Mailbox.updateOne({ _id: mailbox._id }, { $set: { "webhook.expiresAt": watch.expiresAt } });
    await enqueueSync(mailbox._id, "initial");
    await createNotification({ organizationId: state.org, type: "integration", severity: "success", title: "Gmail connected", message: `${profile.emailAddress} is syncing.` });
    return redirectTo(res, { connected: "gmail" });
  } catch (err) {
    logger.error(`Gmail OAuth callback failed: ${err.message}`);
    return redirectTo(res, { error: err.message });
  }
});

oauthCallbackRouter.get("/outlook/callback", async (req, res) => {
  try {
    if (req.query.error) return redirectTo(res, { error: String(req.query.error_description || req.query.error) });
    const state = verifyOAuthState(String(req.query.state || ""), "outlook");
    const tokens = await exchangeOutlookCode(String(req.query.code || ""));
    const profile = await getOutlookProfile(tokens.access_token);
    const emailAddress = profile.mail || profile.userPrincipalName;
    const mailbox = await saveMailbox({ state, provider: "outlook", emailAddress, displayName: profile.displayName, tokens, scopes: OUTLOOK_SCOPES });
    const sub = await createOutlookSubscription(mailbox).catch((err) => logger.warn(`Outlook subscription failed: ${err.message}`));
    if (sub) await Mailbox.updateOne({ _id: mailbox._id }, { $set: { "webhook.subscriptionId": sub.subscriptionId, "webhook.expiresAt": sub.expiresAt } });
    await enqueueSync(mailbox._id, "initial");
    await createNotification({ organizationId: state.org, type: "integration", severity: "success", title: "Outlook connected", message: `${emailAddress} is syncing.` });
    return redirectTo(res, { connected: "outlook" });
  } catch (err) {
    logger.error(`Outlook OAuth callback failed: ${err.message}`);
    return redirectTo(res, { error: err.message });
  }
});
