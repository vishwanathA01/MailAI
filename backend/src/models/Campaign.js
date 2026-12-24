import mongoose from "mongoose";

const campaignSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    mailboxId: { type: mongoose.Schema.Types.ObjectId, ref: "Mailbox" },
    templateId: { type: mongoose.Schema.Types.ObjectId, ref: "EmailTemplate" },
    name: { type: String, required: true, trim: true },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    audience: {
      tags: { type: [String], default: [] },
      contactIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Contact" }],
    },
    status: { type: String, enum: ["draft", "scheduled", "sending", "sent", "failed", "cancelled"], default: "draft" },
    scheduledAt: Date,
    sentAt: Date,
    stats: {
      recipients: { type: Number, default: 0 },
      sent: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      replies: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

export default mongoose.models.Campaign || mongoose.model("Campaign", campaignSchema);
