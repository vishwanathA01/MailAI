import mongoose from "mongoose";

const mailboxSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    provider: { type: String, enum: ["gmail", "outlook", "local"], required: true },
    emailAddress: { type: String, required: true, lowercase: true },
    displayName: String,
    status: { type: String, enum: ["active", "error", "disconnected", "syncing"], default: "active" },
    // OAuth tokens are encrypted with AES-256-GCM (utils/crypto.js) and never returned by the API.
    accessTokenEncrypted: { type: String, select: false },
    refreshTokenEncrypted: { type: String, select: false },
    tokenExpiresAt: Date,
    scopes: [String],
    sync: {
      historyId: String, // Gmail
      deltaLink: String, // Outlook
      lastSyncedAt: Date,
      lastError: String,
      messagesSynced: { type: Number, default: 0 },
    },
    webhook: {
      subscriptionId: String,
      expiresAt: Date,
    },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

mailboxSchema.index({ organizationId: 1, provider: 1, emailAddress: 1 }, { unique: true });
mailboxSchema.index({ "webhook.subscriptionId": 1 }, { sparse: true });

export default mongoose.models.Mailbox || mongoose.model("Mailbox", mailboxSchema);
