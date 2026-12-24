import mongoose from "mongoose";

export const LEAD_STAGES = ["new", "contacted", "qualified", "proposal", "won", "lost"];

const leadSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    contactId: { type: mongoose.Schema.Types.ObjectId, ref: "Contact" },
    sourceEmailId: { type: mongoose.Schema.Types.ObjectId, ref: "Email" },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    name: { type: String, default: "" },
    email: { type: String, required: true, lowercase: true },
    company: { type: String, default: "" },
    phone: { type: String, default: "" },
    stage: { type: String, enum: LEAD_STAGES, default: "new" },
    score: { type: Number, min: 0, max: 100, default: 0 },
    value: { type: Number, default: 0 },
    source: { type: String, default: "email" },
    notes: { type: String, default: "" },
    tags: { type: [String], default: [] },
  },
  { timestamps: true }
);

leadSchema.index({ organizationId: 1, stage: 1, score: -1 });
leadSchema.index({ organizationId: 1, email: 1 });

export default mongoose.models.Lead || mongoose.model("Lead", leadSchema);
