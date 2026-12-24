import { startAIService, startApp, createClient } from "../helpers/setup.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const { waitForIdle } = await import("../../src/queues/queueFactory.js");

let app;
let owner;
const password = "Passw0rd123";
// Started before tests are declared so `skip` options can depend on it.
const ai = await startAIService();

before(async () => {
  app = await startApp();
  owner = createClient(app.base);
  const res = await owner.post("/auth/register", { name: "Olivia Owner", email: "owner@acme.test", password, organizationName: "Acme" });
  assert.equal(res.status, 201, JSON.stringify(res.body));
});

after(async () => {
  await waitForIdle(10000).catch(() => {});
  await app?.stop();
  ai?.stop();
});

const skipWithoutAI = () => (ai.available ? false : "AI service not available");

test("health reports database and queue driver", async () => {
  const res = await owner.get("/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.database, "connected");
  assert.equal(res.body.queue, "inline");
});

test("auth: me, refresh rotation, logout, bad credentials", async () => {
  const me = await owner.get("/auth/me");
  assert.equal(me.data.user.email, "owner@acme.test");
  assert.equal(me.data.role, "owner");
  assert.equal(me.data.organization.name, "Acme");
  assert.equal(me.data.user.passwordHash, undefined);

  const oldCookie = owner.cookie;
  const refreshed = await owner.post("/auth/refresh");
  assert.equal(refreshed.status, 200);
  assert.notEqual(owner.cookie, oldCookie, "refresh token rotates");

  const replay = await fetch(`${app.base}/auth/refresh`, { method: "POST", headers: { Cookie: oldCookie } });
  assert.equal(replay.status, 401, "old refresh token is rejected");

  const bad = await createClient(app.base).post("/auth/login", { email: "owner@acme.test", password: "wrong" });
  assert.equal(bad.status, 401);

  const weak = await createClient(app.base).post("/auth/register", { name: "X", email: "x@x.test", password: "short" });
  assert.equal(weak.status, 400);

  const unauth = await createClient(app.base).get("/emails");
  assert.equal(unauth.status, 401);
});

test("password reset flow", async () => {
  const anon = createClient(app.base);
  const forgot = await anon.post("/auth/forgot-password", { email: "owner@acme.test" });
  const token = new URL(forgot.data.devResetUrl).searchParams.get("token");
  const reset = await anon.post("/auth/reset-password", { token, password: "NewPassw0rd1" });
  assert.equal(reset.status, 200);
  assert.equal((await anon.post("/auth/login", { email: "owner@acme.test", password: "NewPassw0rd1" })).status, 200);
  await anon.post("/auth/reset-password", { token, password }).then((r) => assert.equal(r.status, 400, "token is single use"));
  // restore the original password for the rest of the suite
  const again = await anon.post("/auth/forgot-password", { email: "owner@acme.test" });
  await anon.post("/auth/reset-password", { token: new URL(again.data.devResetUrl).searchParams.get("token"), password });
  await owner.post("/auth/login", { email: "owner@acme.test", password });
});

test("compose: sending requires a real delivery provider; schedules can be cancelled", async () => {
  const draft = await owner.post("/emails", { to: ["client@example.com"], subject: "Proposal", bodyText: "Draft body", action: "draft" });
  assert.equal(draft.status, 201);
  assert.equal(draft.data.status, "draft");

  const edited = await owner.patch(`/emails/${draft.data._id}`, { bodyText: "Final body" });
  assert.equal(edited.data.bodyText, "Final body");

  const sendAttempt = await owner.post(`/emails/${draft.data._id}/send`);
  assert.equal(sendAttempt.status, 503);
  assert.match(JSON.stringify(sendAttempt.body), /Select a connected Gmail or Outlook mailbox.*SMTP_HOST/);
  const after = await owner.get(`/emails/${draft.data._id}`);
  assert.equal(after.data.status, "draft");

  const scheduledAt = new Date(Date.now() + 3600 * 1000).toISOString();
  const scheduled = await owner.post("/emails", { to: [{ name: "Bo", email: "bo@example.com" }], subject: "Later", bodyText: "Hi", action: "schedule", scheduledAt });
  assert.equal(scheduled.data.status, "scheduled");
  const cancelled = await owner.post(`/emails/${scheduled.data._id}/cancel`);
  assert.equal(cancelled.data.status, "draft");

  const noRecipient = await owner.post("/emails", { subject: "x", bodyText: "y", action: "send" });
  assert.equal(noRecipient.status, 400);

  const directSend = await owner.post("/emails", { to: ["client@example.com"], subject: "Proposal", bodyText: "Final body", action: "send" });
  assert.equal(directSend.status, 503);

  const legacyQueued = await owner.post("/emails", { to: ["client@example.com"], subject: "Queued", bodyText: "Do not simulate", action: "draft" });
  const { Email } = await import("../../src/models/index.js");
  const { deliverEmail } = await import("../../src/services/email/emailService.js");
  await Email.updateOne({ _id: legacyQueued.data._id }, { $set: { status: "queued", folder: "sent" } });
  await assert.rejects(deliverEmail(legacyQueued.data._id), /Select a connected Gmail or Outlook mailbox/);
  const failedLegacy = await owner.get(`/emails/${legacyQueued.data._id}`);
  assert.equal(failedLegacy.data.status, "failed");
  assert.equal(failedLegacy.data.deliveredVia, null);
});

test("inbound email → AI triage → workflow → lead, label, approval draft", { skip: skipWithoutAI() }, async () => {
  const wf = await owner.post("/workflows", {
    name: "Sales triage",
    isActive: true,
    trigger: { type: "email_received", config: {} },
    conditions: [{ field: "category", operator: "equals", value: "sales" }],
    actions: [
      { type: "assign_label", params: { label: "Hot lead" } },
      { type: "create_lead", params: { stage: "new" } },
      { type: "send_email", params: { body: "Hi {{sender.first_name}}, thanks for reaching out!" } },
      { type: "create_followup", params: { days: 2 } },
    ],
  });
  assert.equal(wf.status, 201, JSON.stringify(wf.body));

  const inbound = await owner.post("/emails/simulate-inbound", {
    from: { name: "Jane Doe", email: "jane@acmerobotics.com" },
    subject: "Pricing for 50 seats",
    body: "Hi, could you send a quote for 50 seats and book a demo next week? Our budget is $20k.\n\nJane Doe\nVP Sales, Acme Robotics",
  });
  assert.equal(inbound.status, 201);
  await waitForIdle();

  const email = (await owner.get(`/emails/${inbound.data._id}`)).data;
  assert.equal(email.ai.category, "sales");
  assert.equal(email.ai.isLead, true);
  assert.ok(email.labels.includes("Hot lead"));

  const leads = (await owner.get("/leads")).data.items;
  const lead = leads.find((l) => l.email === "jane@acmerobotics.com");
  assert.ok(lead, "lead created");
  assert.equal(lead.company, "Acme Robotics");

  const pending = (await owner.get("/emails?folder=drafts&status=pending_approval")).data.items;
  const approval = pending.find((e) => e.to[0].email === "jane@acmerobotics.com");
  assert.ok(approval, "outbound workflow email waits for approval");

  const approved = await owner.post(`/emails/${approval._id}/approve`);
  assert.equal(approved.status, 200);
  await waitForIdle();
  assert.equal((await owner.get(`/emails/${approval._id}`)).data.status, "sent");

  const executions = (await owner.get(`/workflows/executions?workflowId=${wf.data._id}`)).data.items;
  assert.equal(executions[0].status, "success");

  const followups = (await owner.get("/followups?status=pending")).data.items;
  const original = followups.find((f) => f.contactEmail === "jane@acmerobotics.com");
  assert.ok(original, "workflow created a follow-up");

  // A reply on the same thread completes the follow-up automatically.
  await owner.post("/emails/simulate-inbound", { from: { name: "Jane Doe", email: "jane@acmerobotics.com" }, subject: "Re: Pricing for 50 seats", body: "Thanks, received!", inReplyToEmailId: approval._id });
  await waitForIdle();
  const closed = (await owner.get(`/followups/${original._id}`)).data;
  assert.equal(closed.status, "completed");

  const notifications = (await owner.get("/notifications")).data;
  assert.ok(notifications.items.some((n) => n.type === "approval"));
  assert.ok(notifications.unread > 0);
  await owner.post("/notifications/read-all");
  assert.equal((await owner.get("/notifications/unread-count")).data.count, 0);
});

test("workflow validation and dry run", { skip: skipWithoutAI() }, async () => {
  const invalid = await owner.post("/workflows", {
    name: "Bad",
    trigger: { type: "time", config: { schedule_type: "interval", interval_minutes: 60 } },
    actions: [{ type: "assign_label", params: { label: "x" } }],
  });
  assert.equal(invalid.status, 400);
  assert.match(invalid.body.error.message, /needs an email trigger/);

  const wf = await owner.post("/workflows", {
    name: "Urgent only",
    trigger: { type: "email_received" },
    conditions: [{ field: "priority", operator: "equals", value: "urgent" }],
    actions: [{ type: "assign_label", params: { label: "Urgent" } }],
  });
  const dry = await owner.post(`/workflows/${wf.data._id}/run`, { dryRun: true });
  assert.equal(dry.status, 200);
  assert.ok(["skipped", "success"].includes(dry.data.status));
  assert.equal(dry.data.dryRun, true);
});

test("AI endpoints: reply, compose, grammar, chat, status", { skip: skipWithoutAI() }, async () => {
  const inbox = (await owner.get("/emails?folder=inbox")).data.items;
  const reply = await owner.post(`/ai/reply/${inbox[0]._id}`, { tone: "friendly" });
  assert.equal(reply.status, 200);
  assert.ok(reply.data.body.length > 20);

  const compose = await owner.post("/ai/compose", { prompt: "Invite the team to the quarterly review", tone: "professional" });
  assert.ok(compose.data.subject && compose.data.body);

  const grammar = await owner.post("/ai/grammar", { text: "i recieve teh report" });
  assert.match(grammar.data.text, /^I receive the report/);

  const chat = await owner.post("/ai/chat", { message: "Do I have any emails from Jane?" });
  assert.equal(chat.status, 200);
  assert.ok(chat.data.reply && chat.data.conversation_id);

  const status = await owner.get("/ai/status");
  assert.equal(status.data.online, true);

  const runs = await owner.get("/ai/runs");
  assert.ok(runs.data.items.length > 0, "agent runs are recorded");
});

test("contacts CRUD, import and tenant isolation", async () => {
  const created = await owner.post("/contacts", { name: "Carl", email: "carl@example.com", tags: ["vip"] });
  assert.equal(created.status, 201);
  const dup = await owner.post("/contacts", { email: "carl@example.com" });
  assert.equal(dup.status, 409);
  const imported = await owner.post("/contacts/import", { contacts: [{ email: "dee@example.com", name: "Dee", tags: ["vip"] }, { email: "eve@example.com", tags: ["vip"] }] });
  assert.equal(imported.data.upserted, 2);
  const search = await owner.get("/contacts?q=carl");
  assert.equal(search.data.items.length, 1);

  // A second organization cannot see or modify the first one's data.
  const other = createClient(app.base);
  await other.post("/auth/register", { name: "Mallory", email: "mallory@evil.test", password, organizationName: "Evil" });
  assert.equal((await other.get(`/contacts/${created.data._id}`)).status, 404);
  assert.equal((await other.patch(`/contacts/${created.data._id}`, { name: "pwned" })).status, 404);
  assert.equal((await other.get("/contacts")).data.items.length, 0);
  const forged = await other.get("/contacts", { "X-Organization-Id": owner.token && (await owner.get("/auth/me")).data.organization._id });
  assert.equal(forged.status, 403, "cannot switch into an organization without membership");
});

test("team: invite viewer, accept, viewer is read-only", async () => {
  const invite = await owner.post("/team/invite", { email: "viewer@acme.test", name: "Vic", role: "viewer" });
  assert.equal(invite.status, 201);
  const token = new URL(invite.data.devInviteUrl).searchParams.get("invite");

  const viewer = createClient(app.base);
  const accepted = await viewer.post("/auth/accept-invite", { token, password });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.data.role, "viewer");

  assert.equal((await viewer.get("/contacts")).status, 200);
  assert.equal((await viewer.post("/contacts", { email: "nope@example.com" })).status, 403);
  assert.equal((await viewer.post("/team/invite", { email: "x@y.test" })).status, 403);

  const members = (await owner.get("/team")).data;
  assert.equal(members.length, 2);
  const membership = members.find((m) => m.user.email === "viewer@acme.test");
  const promoted = await owner.patch(`/team/${membership.id}`, { role: "member" });
  assert.equal(promoted.data.role, "member");
});

test("campaign preview and launch", async () => {
  const campaign = await owner.post("/campaigns", { name: "VIP launch", subject: "Hello {{first_name}}", body: "Hi {{name}}, we have news.", audience: { tags: ["vip"] } });
  assert.equal(campaign.status, 201);
  const preview = await owner.get(`/campaigns/${campaign.data._id}/preview`);
  assert.equal(preview.data.recipients, 3);
  assert.match(preview.data.subject, /^Hello /);

  const launched = await owner.post(`/campaigns/${campaign.data._id}/launch`);
  assert.equal(launched.status, 200);
  await waitForIdle();
  const emails = (await owner.get(`/campaigns/${campaign.data._id}/emails`)).data;
  assert.equal(emails.length, 3);
  assert.ok(emails.every((e) => e.status === "sent"));
  assert.equal((await owner.get(`/campaigns/${campaign.data._id}`)).data.stats.sent, 3);
  assert.equal((await owner.post(`/campaigns/${campaign.data._id}/launch`)).status, 409, "cannot launch twice");
});

test("analytics, counts, billing and settings", async () => {
  const dashboard = await owner.get("/analytics/dashboard");
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.data.activity.length, 7);
  assert.ok(dashboard.data.stats.sentWeek >= 1);

  const overview = await owner.get("/analytics/overview?days=30");
  assert.equal(overview.data.series.length, 30);

  const counts = await owner.get("/emails/counts");
  assert.equal(typeof counts.data.unread, "number");

  const usage = await owner.get("/billing/usage");
  assert.ok(usage.data.usage.emails_sent >= 1);

  const settings = await owner.patch("/organizations/current", { settings: { requireApprovalForOutbound: true, defaultTone: "friendly" } });
  assert.equal(settings.data.settings.defaultTone, "friendly");

  const prefs = await owner.patch("/users/me", { preferences: { signature: "— Olivia" } });
  assert.equal(prefs.data.preferences.signature, "— Olivia");
});

test("bulk actions and trash", async () => {
  const a = await owner.post("/emails/simulate-inbound", { from: "news@letters.test", subject: "Weekly newsletter", body: "This week in news. Unsubscribe here." });
  await waitForIdle();
  const bulk = await owner.post("/emails/bulk", { ids: [a.data._id], action: "trash" });
  assert.equal(bulk.data.modified, 1);
  assert.equal((await owner.get(`/emails/${a.data._id}`)).data.folder, "trash");
  const del = await owner.post("/emails/bulk", { ids: [a.data._id], action: "delete" });
  assert.equal(del.data.modified, 1);
  assert.equal((await owner.get(`/emails/${a.data._id}`)).status, 404);
});
