import mongoose from "mongoose";

const contactSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    name: { type: String, default: "", trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    company: { type: String, default: "" },
    phone: { type: String, default: "" },
    title: { type: String, default: "" },
    tags: { type: [String], default: [] },
    notes: { type: String, default: "" },
    lastContactedAt: Date,
    emailCount: { type: Number, default: 0 },
    unsubscribed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

contactSchema.index({ organizationId: 1, email: 1 }, { unique: true });

export default mongoose.models.Contact || mongoose.model("Contact", contactSchema);
