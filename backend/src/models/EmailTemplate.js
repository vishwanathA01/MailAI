import mongoose from "mongoose";

const emailTemplateSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true, trim: true },
    subject: { type: String, default: "" },
    body: { type: String, required: true },
    category: { type: String, default: "general" },
    variables: { type: [String], default: [] },
    usageCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

emailTemplateSchema.pre("save", function extractVariables(next) {
  const found = new Set();
  for (const match of `${this.subject} ${this.body}`.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)) found.add(match[1]);
  this.variables = [...found];
  next();
});

export default mongoose.models.EmailTemplate || mongoose.model("EmailTemplate", emailTemplateSchema);
