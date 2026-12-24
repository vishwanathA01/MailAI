import mongoose from "mongoose";

const agentRunSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    agent: { type: String, required: true },
    task: { type: String, default: "" },
    emailId: { type: mongoose.Schema.Types.ObjectId, ref: "Email" },
    status: { type: String, enum: ["queued", "running", "success", "failed"], default: "queued" },
    input: mongoose.Schema.Types.Mixed,
    output: mongoose.Schema.Types.Mixed,
    error: String,
    provider: String,
    durationMs: Number,
  },
  { timestamps: true }
);

agentRunSchema.index({ organizationId: 1, createdAt: -1 });

export default mongoose.models.AgentRun || mongoose.model("AgentRun", agentRunSchema);
