import { Campaign, Contact, User } from "../../models/index.js";
import { createOutboundEmail } from "../email/emailService.js";
import { createNotification } from "../notification/notificationService.js";
import { ApiError } from "../../utils/ApiError.js";

/** Replaces {{name}}, {{first_name}}, {{company}}, {{email}} with contact fields. */
export function renderTemplate(template, contact) {
  const vars = {
    name: contact.name || contact.email,
    first_name: (contact.name || "").split(" ")[0] || "there",
    company: contact.company || "",
    email: contact.email,
    title: contact.title || "",
  };
  return String(template || "").replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, key) => vars[key] ?? "");
}

export async function resolveAudience(campaign) {
  const filter = { organizationId: campaign.organizationId, unsubscribed: { $ne: true } };
  const or = [];
  if (campaign.audience?.tags?.length) or.push({ tags: { $in: campaign.audience.tags } });
  if (campaign.audience?.contactIds?.length) or.push({ _id: { $in: campaign.audience.contactIds } });
  if (!or.length) return [];
  return Contact.find({ ...filter, $or: or }).limit(5000).lean();
}

/** Creates one personalized email per audience contact and queues them for delivery. */
export async function launchCampaign(campaign) {
  const claimed = await Campaign.findOneAndUpdate(
    { _id: campaign._id, status: { $in: ["draft", "scheduled"] } },
    { $set: { status: "sending" } },
    { new: true }
  );
  if (!claimed) throw ApiError.conflict("Campaign has already been launched");
  const contacts = await resolveAudience(claimed);
  if (!contacts.length) {
    claimed.set({ status: "failed" });
    await claimed.save();
    throw ApiError.badRequest("Campaign audience is empty: add contacts with the selected tags");
  }
  const user = await User.findById(claimed.createdBy).lean();
  let queued = 0;
  for (const contact of contacts) {
    await createOutboundEmail({
      organizationId: claimed.organizationId,
      user,
      mailboxId: claimed.mailboxId,
      to: [{ name: contact.name, email: contact.email }],
      subject: renderTemplate(claimed.subject, contact),
      bodyText: renderTemplate(claimed.body, contact),
      mode: "send",
      source: "campaign",
      campaignId: claimed._id,
    });
    queued += 1;
  }
  claimed.set({ status: "sent", sentAt: new Date(), "stats.recipients": queued });
  await claimed.save();
  await createNotification({
    organizationId: claimed.organizationId,
    type: "campaign",
    severity: "success",
    title: `Campaign launched: ${claimed.name}`,
    message: `${queued} emails queued for delivery.`,
    link: `/campaigns?id=${claimed._id}`,
  });
  return claimed;
}
