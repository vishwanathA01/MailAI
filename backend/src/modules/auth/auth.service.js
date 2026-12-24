import jwt from "jsonwebtoken";
import { env, isProduction } from "../../config/environment.js";
import { User, Organization, Membership } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";
import { randomToken, sha256 } from "../../utils/crypto.js";
import { sendSystemEmail } from "../../services/email/mailer.js";
import { getOrCreateLocalMailbox } from "../../services/email/emailService.js";

const MAX_SESSIONS = 10;

function slugify(name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "workspace";
  return `${base}-${randomToken(3)}`;
}

export function signAccessToken(user, organizationId, role) {
  return jwt.sign({ sub: String(user._id), org: String(organizationId), role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL,
    issuer: "mailpilot",
    audience: "mailpilot-api",
  });
}

async function issueSession(user, organizationId, userAgent) {
  const membership = await Membership.findOne({ userId: user._id, organizationId, status: "active" });
  if (!membership) throw ApiError.forbidden("You are not a member of this organization");
  const refreshToken = randomToken(48);
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 3600 * 1000);
  await User.updateOne(
    { _id: user._id },
    {
      $push: { refreshTokens: { $each: [{ tokenHash: sha256(refreshToken), expiresAt, userAgent: userAgent?.slice(0, 200) }], $slice: -MAX_SESSIONS } },
      $set: { lastLoginAt: new Date(), defaultOrganizationId: organizationId },
    }
  );
  return {
    accessToken: signAccessToken(user, organizationId, membership.role),
    refreshToken,
    refreshExpiresAt: expiresAt,
  };
}

export async function buildProfile(userId, organizationId) {
  const [user, memberships] = await Promise.all([
    User.findById(userId),
    Membership.find({ userId, status: "active" }).populate("organizationId", "name slug plan settings").lean(),
  ]);
  if (!user) throw ApiError.unauthorized();
  const current = memberships.find((m) => String(m.organizationId?._id) === String(organizationId));
  return {
    user: user.toJSON(),
    organization: current?.organizationId || null,
    role: current?.role || null,
    organizations: memberships
      .filter((m) => m.organizationId)
      .map((m) => ({ id: String(m.organizationId._id), name: m.organizationId.name, role: m.role })),
  };
}

async function sendVerification(user) {
  const token = randomToken(32);
  await User.updateOne({ _id: user._id }, { $set: { emailVerificationTokenHash: sha256(token) } });
  const url = `${env.FRONTEND_URL}/verify-email?token=${token}`;
  await sendSystemEmail({ to: user.email, subject: "Verify your MailPilot AI email", text: `Hi ${user.name},\n\nConfirm your email address: ${url}\n` });
  return isProduction ? undefined : url;
}

export async function register({ name, email, password, organizationName }, userAgent) {
  if (await User.exists({ email })) throw ApiError.conflict("An account with this email already exists");
  const user = new User({ name, email });
  await user.setPassword(password);
  await user.save();

  const org = await Organization.create({ name: organizationName || `${name.split(" ")[0]}'s Workspace`, slug: slugify(organizationName || name), ownerId: user._id });
  await Membership.create({ organizationId: org._id, userId: user._id, role: "owner" });
  user.defaultOrganizationId = org._id;
  await user.save();
  await getOrCreateLocalMailbox(org._id, user);

  const devVerificationUrl = await sendVerification(user);
  const session = await issueSession(user, org._id, userAgent);
  return { ...session, profile: await buildProfile(user._id, org._id), devVerificationUrl };
}

export async function login({ email, password }, userAgent) {
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await user.comparePassword(password))) throw ApiError.unauthorized("Invalid email or password");
  if (user.status === "disabled") throw ApiError.forbidden("This account is disabled");
  if (user.status === "invited") throw ApiError.forbidden("Accept your invitation before signing in");

  let orgId = user.defaultOrganizationId;
  if (!orgId || !(await Membership.exists({ userId: user._id, organizationId: orgId, status: "active" }))) {
    const first = await Membership.findOne({ userId: user._id, status: "active" }).sort({ createdAt: 1 });
    if (!first) throw ApiError.forbidden("Your account is not a member of any organization");
    orgId = first.organizationId;
  }
  const session = await issueSession(user, orgId, userAgent);
  return { ...session, profile: await buildProfile(user._id, orgId) };
}

/** Rotates the refresh token: the old one is invalidated and a new pair is issued. */
export async function refresh(refreshToken, userAgent) {
  if (!refreshToken) throw ApiError.unauthorized("Refresh token missing");
  const tokenHash = sha256(refreshToken);
  const user = await User.findOne({ "refreshTokens.tokenHash": tokenHash }).select("+refreshTokens");
  if (!user) throw ApiError.unauthorized("Session expired, please sign in again");
  const stored = user.refreshTokens.find((t) => t.tokenHash === tokenHash);
  await User.updateOne({ _id: user._id }, { $pull: { refreshTokens: { tokenHash } } });
  if (!stored || stored.expiresAt < new Date()) throw ApiError.unauthorized("Session expired, please sign in again");
  if (user.status !== "active") throw ApiError.forbidden("This account is not active");

  let orgId = user.defaultOrganizationId;
  if (!(await Membership.exists({ userId: user._id, organizationId: orgId, status: "active" }))) {
    const first = await Membership.findOne({ userId: user._id, status: "active" });
    if (!first) throw ApiError.forbidden("No active organization");
    orgId = first.organizationId;
  }
  const session = await issueSession(user, orgId, userAgent);
  return { ...session, profile: await buildProfile(user._id, orgId) };
}

export async function logout(refreshToken) {
  if (!refreshToken) return;
  await User.updateOne({ "refreshTokens.tokenHash": sha256(refreshToken) }, { $pull: { refreshTokens: { tokenHash: sha256(refreshToken) } } });
}

export async function switchOrganization(userId, organizationId, userAgent) {
  const user = await User.findById(userId);
  const session = await issueSession(user, organizationId, userAgent);
  return { ...session, profile: await buildProfile(userId, organizationId) };
}

export async function verifyEmail(token) {
  const user = await User.findOneAndUpdate(
    { emailVerificationTokenHash: sha256(token) },
    { $set: { isEmailVerified: true }, $unset: { emailVerificationTokenHash: 1 } },
    { new: true }
  );
  if (!user) throw ApiError.badRequest("Verification link is invalid or already used");
  return { email: user.email };
}

export async function resendVerification(userId) {
  const user = await User.findById(userId);
  if (user.isEmailVerified) return { alreadyVerified: true };
  return { devVerificationUrl: await sendVerification(user) };
}

export async function forgotPassword(email) {
  const user = await User.findOne({ email, status: "active" });
  if (!user) return {}; // do not reveal whether the account exists
  const token = randomToken(32);
  await User.updateOne({ _id: user._id }, { $set: { passwordResetTokenHash: sha256(token), passwordResetExpiresAt: new Date(Date.now() + 3600 * 1000) } });
  const url = `${env.FRONTEND_URL}/forgot-password?token=${token}`;
  await sendSystemEmail({ to: user.email, subject: "Reset your MailPilot AI password", text: `Reset your password (valid for 1 hour): ${url}\n\nIf you did not request this, ignore this email.` });
  return isProduction ? {} : { devResetUrl: url };
}

export async function resetPassword({ token, password }) {
  const user = await User.findOne({ passwordResetTokenHash: sha256(token), passwordResetExpiresAt: { $gt: new Date() } }).select("+passwordHash");
  if (!user) throw ApiError.badRequest("Reset link is invalid or has expired");
  await user.setPassword(password);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.refreshTokens = []; // sign out every session
  await user.save();
  return { email: user.email };
}

export async function acceptInvite({ token, name, password }, userAgent) {
  const membership = await Membership.findOne({ inviteTokenHash: sha256(token), status: "invited" }).select("+inviteTokenHash");
  if (!membership) throw ApiError.badRequest("Invitation is invalid or already accepted");
  const user = await User.findById(membership.userId).select("+passwordHash");
  if (user.status === "invited") {
    await user.setPassword(password);
    if (name) user.name = name;
    user.status = "active";
    user.isEmailVerified = true;
  }
  user.defaultOrganizationId = membership.organizationId;
  await user.save();
  membership.status = "active";
  membership.inviteTokenHash = undefined;
  await membership.save();
  const session = await issueSession(user, membership.organizationId, userAgent);
  return { ...session, profile: await buildProfile(user._id, membership.organizationId) };
}
