import mongoose from "mongoose";

export const ROLES = ["owner", "admin", "member", "viewer"];

const membershipSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    role: { type: String, enum: ROLES, default: "member" },
    status: { type: String, enum: ["active", "invited", "suspended"], default: "active" },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    inviteTokenHash: { type: String, select: false },
  },
  { timestamps: true }
);

membershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

export default mongoose.models.Membership || mongoose.model("Membership", membershipSchema);
