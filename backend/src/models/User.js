import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const refreshTokenSchema = new mongoose.Schema(
  { tokenHash: { type: String, required: true }, expiresAt: { type: Date, required: true }, userAgent: String },
  { _id: false, timestamps: { createdAt: true, updatedAt: false } }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    avatarUrl: String,
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationTokenHash: { type: String, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    refreshTokens: { type: [refreshTokenSchema], select: false, default: [] },
    defaultOrganizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization" },
    preferences: {
      theme: { type: String, enum: ["light", "dark", "system"], default: "system" },
      signature: { type: String, default: "" },
      emailNotifications: { type: Boolean, default: true },
    },
    lastLoginAt: Date,
    status: { type: String, enum: ["active", "invited", "disabled"], default: "active" },
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function setPassword(password) {
  this.passwordHash = await bcrypt.hash(password, 12);
};

userSchema.methods.comparePassword = function comparePassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.methods.toJSON = function toJSON() {
  const obj = this.toObject({ versionKey: false });
  delete obj.passwordHash;
  delete obj.refreshTokens;
  delete obj.emailVerificationTokenHash;
  delete obj.passwordResetTokenHash;
  delete obj.passwordResetExpiresAt;
  return obj;
};

export default mongoose.models.User || mongoose.model("User", userSchema);
