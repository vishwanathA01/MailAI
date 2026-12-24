import mongoose from "mongoose";

const followUpSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    emailId: { type: mongoose.Schema.Types.ObjectId, ref: "Email" },
    threadId: { type: mongoose.Schema.Types.ObjectId, ref: "Thread" },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead" },
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    title: { type: String, required: true },
    notes: { type: String, default: "" },
    contactEmail: { type: String, lowercase: true },
    dueAt: { type: Date, required: true },
    status: { type: String, enum: ["pending", "completed", "cancelled"], default: "pending" },
    completedAt: Date,
    reminderSentAt: Date,
    autoCancelOnReply: { type: Boolean, default: true },
    source: { type: String, enum: ["user", "workflow", "ai"], default: "user" },
  },
  { timestamps: true }
);

followUpSchema.index({ organizationId: 1, status: 1, dueAt: 1 });

export default mongoose.models.FollowUp || mongoose.model("FollowUp", followUpSchema);
