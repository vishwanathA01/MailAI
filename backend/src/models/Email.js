import mongoose from "mongoose";

const address = new mongoose.Schema({ name: { type: String, default: "" }, email: { type: String, required: true, lowercase: true } }, { _id: false });

export const FOLDERS = ["inbox", "sent", "drafts", "scheduled", "archive", "trash", "spam"];

const emailSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    mailboxId: { type: mongoose.Schema.Types.ObjectId, ref: "Mailbox" },
    threadId: { type: mongoose.Schema.Types.ObjectId, ref: "Thread" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    provider: { type: String, enum: ["gmail", "outlook", "local"], default: "local" },
    providerMessageId: String,
    providerThreadId: String,
    internetMessageId: String,
    inReplyTo: String,
    direction: { type: String, enum: ["inbound", "outbound"], required: true },
    folder: { type: String, enum: FOLDERS, default: "inbox" },
    status: { type: String, enum: ["received", "draft", "pending_approval", "scheduled", "queued", "sending", "sent", "failed", "cancelled"], default: "received" },
    from: { type: address, required: true },
    to: { type: [address], default: [] },
    cc: { type: [address], default: [] },
    bcc: { type: [address], default: [] },
    subject: { type: String, default: "" },
    bodyText: { type: String, default: "" },
    bodyHtml: { type: String, default: "" },
    snippet: { type: String, default: "" },
    labels: { type: [String], default: [] },
    isRead: { type: Boolean, default: false },
    isStarred: { type: Boolean, default: false },
    attachments: [
      { filename: String, mimeType: String, size: Number, storageKey: String, providerAttachmentId: String },
    ],
    receivedAt: Date,
    sentAt: Date,
    scheduledAt: Date,
    sendError: String,
    deliveredVia: { type: String, enum: ["gmail", "outlook", "smtp", "simulated", null], default: null },
    requiresApproval: { type: Boolean, default: false },
    source: { type: String, enum: ["user", "workflow", "campaign", "ai", "sync", "seed", "simulation"], default: "user" },
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: "Campaign" },
    workflowId: { type: mongoose.Schema.Types.ObjectId, ref: "Workflow" },
    ai: {
      priority: { type: String, enum: ["low", "medium", "high", "urgent", null], default: null },
      sentiment: { type: String, enum: ["positive", "neutral", "negative", null], default: null },
      category: { type: String, default: null },
      isSpam: { type: Boolean, default: false },
      spamScore: Number,
      isLead: { type: Boolean, default: false },
      leadScore: Number,
      leadInfo: { company: String, phone: String, title: String, budget: String, timeline: String },
      summary: String,
      actionItems: [String],
      injectionRisk: { type: String, enum: ["none", "low", "medium", "high", null], default: null },
      source: String,
      classifiedAt: Date,
    },
  },
  { timestamps: true }
);

emailSchema.index({ organizationId: 1, folder: 1, receivedAt: -1 });
emailSchema.index({ organizationId: 1, isStarred: 1 });
emailSchema.index({ organizationId: 1, threadId: 1, createdAt: 1 });
emailSchema.index({ organizationId: 1, status: 1, scheduledAt: 1 });
emailSchema.index({ organizationId: 1, mailboxId: 1, providerMessageId: 1 }, { unique: true, partialFilterExpression: { providerMessageId: { $type: "string" } } });
emailSchema.index({ subject: "text", bodyText: "text", "from.email": "text", "from.name": "text" });

export default mongoose.models.Email || mongoose.model("Email", emailSchema);
