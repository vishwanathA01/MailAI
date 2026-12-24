/**
 * Loads demo data from database/seeders/demo-data.json.
 *   npm run seed            create the demo workspace if it does not exist
 *   npm run seed -- --reset recreate it from scratch
 * Inbound emails are triaged by the AI service when it is running (otherwise they stay unclassified).
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { configureQueues, waitForIdle, closeQueues } from "../queues/queueFactory.js";
import { registerAllWorkers } from "../workers/index.js";
import { registerEventHandlers } from "../events/eventHandlers.js";
import * as models from "../models/index.js";
import { getOrCreateLocalMailbox, ingestInboundMessage, resolveThread, refreshThreadStats } from "../services/email/emailService.js";
import { makeSnippet } from "../utils/email.js";
import { env } from "../config/environment.js";

const { User, Organization, Membership, Contact, Email, Workflow, EmailTemplate, Campaign } = models;
const here = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.resolve(here, "../../../database/seeders/demo-data.json");
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000);

async function aiOnline() {
  try {
    return (await fetch(`${env.AI_SERVICE_URL}/health`)).ok;
  } catch {
    return false;
  }
}

async function removeOrganization(orgId) {
  await Promise.all(
    Object.values(models)
      .filter((m) => m.schema.path("organizationId") && m.modelName !== "Organization")
      .map((m) => m.deleteMany({ organizationId: orgId }))
  );
  await Organization.deleteOne({ _id: orgId });
}

async function main() {
  const reset = process.argv.includes("--reset");
  const data = JSON.parse(await fs.readFile(dataFile, "utf8"));
  await connectDatabase();
  configureQueues(null);
  registerAllWorkers();
  registerEventHandlers();

  let user = await User.findOne({ email: data.user.email });
  if (user && !reset) {
    console.log(`Demo user already exists. Sign in with ${data.user.email} / ${data.user.password} (use --reset to recreate).`);
    return;
  }
  if (user) {
    for (const m of await Membership.find({ userId: user._id })) await removeOrganization(m.organizationId);
    await User.deleteOne({ _id: user._id });
  }

  user = new User({ name: data.user.name, email: data.user.email, isEmailVerified: true, preferences: { signature: `— ${data.user.name}` } });
  await user.setPassword(data.user.password);
  await user.save();
  const org = await Organization.create({ name: data.organization.name, slug: `demo-${Date.now().toString(36)}`, ownerId: user._id });
  await Membership.create({ organizationId: org._id, userId: user._id, role: "owner" });
  user.defaultOrganizationId = org._id;
  await user.save();
  const mailbox = await getOrCreateLocalMailbox(org._id, user);

  await Contact.insertMany(data.contacts.map((c) => ({ ...c, organizationId: org._id })));
  await Workflow.insertMany(data.workflows.map((w) => ({ ...w, organizationId: org._id, createdBy: user._id })));
  for (const t of data.templates) await EmailTemplate.create({ ...t, organizationId: org._id, createdBy: user._id });
  await Campaign.create({
    organizationId: org._id,
    createdBy: user._id,
    name: "VIP product update",
    subject: data.templates[1].subject,
    body: data.templates[1].body,
    audience: { tags: ["vip"] },
  });

  for (const s of data.sent) {
    const thread = await resolveThread({ organizationId: org._id, mailboxId: mailbox._id, subject: s.subject, participants: [s.to], date: hoursAgo(s.hoursAgo) });
    await Email.create({
      organizationId: org._id,
      mailboxId: mailbox._id,
      threadId: thread._id,
      createdBy: user._id,
      direction: "outbound",
      folder: "sent",
      status: "sent",
      deliveredVia: "simulated",
      from: { name: user.name, email: user.email },
      to: [s.to],
      subject: s.subject,
      bodyText: s.body,
      snippet: makeSnippet(s.body),
      isRead: true,
      sentAt: hoursAgo(s.hoursAgo),
      source: "seed",
    });
    await refreshThreadStats(thread._id);
  }

  const online = await aiOnline();
  for (const e of [...data.emails].reverse()) {
    await ingestInboundMessage({
      organizationId: org._id,
      mailbox,
      source: "seed",
      message: { from: e.from, to: [{ name: user.name, email: user.email }], subject: e.subject, bodyText: e.body, receivedAt: hoursAgo(e.hoursAgo), isRead: e.hoursAgo > 48 },
    });
  }
  console.log(online ? "Triaging seeded emails with the AI service…" : `AI service offline at ${env.AI_SERVICE_URL}: seeded emails will stay unclassified (use "Classify" in the inbox later).`);
  await waitForIdle(60000);
  console.log(`\nDemo workspace ready. Sign in with ${data.user.email} / ${data.user.password}`);
}

main()
  .catch((err) => {
    console.error(`Seed failed: ${err.stack || err.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeQueues();
    await disconnectDatabase();
  });
