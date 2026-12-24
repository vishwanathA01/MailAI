import mongoose from "mongoose";

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    plan: { type: String, enum: ["free", "pro", "enterprise"], default: "free" },
    settings: {
      autoClassify: { type: Boolean, default: true },
      requireApprovalForOutbound: { type: Boolean, default: true },
      defaultTone: { type: String, default: "professional" },
      timezone: { type: String, default: "UTC" },
      aiEnabled: { type: Boolean, default: true },
    },
    limits: {
      monthlyAiRequests: { type: Number, default: 5000 },
      mailboxes: { type: Number, default: 5 },
      seats: { type: Number, default: 25 },
    },
  },
  { timestamps: true }
);

export default mongoose.models.Organization || mongoose.model("Organization", organizationSchema);
