import mongoose from "mongoose";

const threadSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    mailboxId: { type: mongoose.Schema.Types.ObjectId, ref: "Mailbox" },
    providerThreadId: String,
    subject: { type: String, default: "" },
    normalizedSubject: { type: String, default: "" },
    participants: [{ name: String, email: String, _id: false }],
    messageCount: { type: Number, default: 0 },
    lastMessageAt: Date,
    snippet: String,
    summary: String,
    hasUnread: { type: Boolean, default: false },
  },
  { timestamps: true }
);

threadSchema.index({ organizationId: 1, providerThreadId: 1 });
threadSchema.index({ organizationId: 1, normalizedSubject: 1, lastMessageAt: -1 });

export default mongoose.models.Thread || mongoose.model("Thread", threadSchema);
