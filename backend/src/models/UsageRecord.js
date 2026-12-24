import mongoose from "mongoose";

const usageRecordSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    period: { type: String, required: true }, // YYYY-MM
    metric: { type: String, enum: ["ai_requests", "emails_sent", "emails_synced", "workflow_runs"], required: true },
    count: { type: Number, default: 0 },
  },
  { timestamps: true }
);

usageRecordSchema.index({ organizationId: 1, period: 1, metric: 1 }, { unique: true });

usageRecordSchema.statics.increment = function increment(organizationId, metric, by = 1) {
  const period = new Date().toISOString().slice(0, 7);
  return this.updateOne({ organizationId, period, metric }, { $inc: { count: by } }, { upsert: true });
};

export default mongoose.models.UsageRecord || mongoose.model("UsageRecord", usageRecordSchema);
