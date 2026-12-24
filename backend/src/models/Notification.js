import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // null => all members
    type: { type: String, enum: ["email", "workflow", "lead", "followup", "system", "approval", "campaign", "integration"], default: "system" },
    title: { type: String, required: true },
    message: { type: String, default: "" },
    link: String,
    severity: { type: String, enum: ["info", "success", "warning", "error"], default: "info" },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    metadata: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

notificationSchema.index({ organizationId: 1, userId: 1, createdAt: -1 });

export default mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
