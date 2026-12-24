import mongoose from "mongoose";

export const TRIGGER_TYPES = ["email_received", "email_replied", "lead_created", "time"];
export const CONDITION_FIELDS = ["sender", "subject", "body", "sentiment", "priority", "category", "is_lead"];
export const ACTION_TYPES = ["assign_label", "create_draft", "send_email", "schedule_email", "create_lead", "create_followup"];

const workflowSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "" },
    isActive: { type: Boolean, default: false },
    trigger: {
      type: { type: String, enum: TRIGGER_TYPES, required: true },
      config: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    conditions: [
      {
        _id: false,
        field: { type: String, enum: CONDITION_FIELDS, required: true },
        operator: { type: String, required: true },
        value: mongoose.Schema.Types.Mixed,
      },
    ],
    conditionLogic: { type: String, enum: ["all", "any"], default: "all" },
    actions: [
      {
        _id: false,
        type: { type: String, enum: ACTION_TYPES, required: true },
        params: { type: mongoose.Schema.Types.Mixed, default: {} },
      },
    ],
    requireApproval: { type: Boolean, default: true },
    stats: {
      runs: { type: Number, default: 0 },
      successes: { type: Number, default: 0 },
      failures: { type: Number, default: 0 },
      skipped: { type: Number, default: 0 },
      lastRunAt: Date,
    },
  },
  { timestamps: true, minimize: false }
);

workflowSchema.index({ organizationId: 1, isActive: 1, "trigger.type": 1 });

export default mongoose.models.Workflow || mongoose.model("Workflow", workflowSchema);
