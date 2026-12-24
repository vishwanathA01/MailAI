import mongoose from "mongoose";

const workflowExecutionSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    workflowId: { type: mongoose.Schema.Types.ObjectId, ref: "Workflow", required: true, index: true },
    triggerType: String,
    emailId: { type: mongoose.Schema.Types.ObjectId, ref: "Email" },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead" },
    status: { type: String, enum: ["running", "success", "skipped", "failed", "partial"], default: "running" },
    dryRun: { type: Boolean, default: false },
    conditionResults: { type: [mongoose.Schema.Types.Mixed], default: [] },
    actionResults: [
      {
        _id: false,
        type: { type: String },
        status: { type: String, enum: ["success", "failed", "skipped"] },
        output: mongoose.Schema.Types.Mixed,
        error: String,
        attempts: Number,
      },
    ],
    log: { type: [String], default: [] },
    error: String,
    startedAt: { type: Date, default: Date.now },
    finishedAt: Date,
    durationMs: Number,
  },
  { timestamps: true }
);

workflowExecutionSchema.index({ organizationId: 1, createdAt: -1 });

export default mongoose.models.WorkflowExecution || mongoose.model("WorkflowExecution", workflowExecutionSchema);
