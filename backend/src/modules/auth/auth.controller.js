import { isProduction, env } from "../../config/environment.js";
import * as authService from "./auth.service.js";

export const REFRESH_COOKIE = "mp_refresh";
const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
  path: "/api/v1/auth",
  maxAge: env.JWT_REFRESH_TTL_DAYS * 24 * 3600 * 1000,
};

function sendSession(res, { accessToken, refreshToken, profile, ...extra }, status = 200) {
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions);
  res.status(status).json({ success: true, data: { accessToken, ...profile, ...extra, refreshExpiresAt: undefined } });
}

const ua = (req) => req.get("user-agent");

export async function register(req, res) {
  sendSession(res, await authService.register(req.body, ua(req)), 201);
}

export async function login(req, res) {
  sendSession(res, await authService.login(req.body, ua(req)));
}

export async function refresh(req, res) {
  try {
    sendSession(res, await authService.refresh(req.cookies?.[REFRESH_COOKIE], ua(req)));
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE, { path: cookieOptions.path });
    throw err;
  }
}

export async function logout(req, res) {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, { path: cookieOptions.path });
  res.json({ success: true, data: { loggedOut: true } });
}

export async function me(req, res) {
  res.json({ success: true, data: await authService.buildProfile(req.user.id, req.orgId) });
}

export async function switchOrganization(req, res) {
  sendSession(res, await authService.switchOrganization(req.user.id, req.body.organizationId, ua(req)));
}

export async function verifyEmail(req, res) {
  res.json({ success: true, data: await authService.verifyEmail(req.body.token) });
}

export async function resendVerification(req, res) {
  res.json({ success: true, data: await authService.resendVerification(req.user.id) });
}

export async function forgotPassword(req, res) {
  const result = await authService.forgotPassword(req.body.email);
  res.json({ success: true, data: { message: "If an account exists for that email, a reset link has been sent.", ...result } });
}

export async function resetPassword(req, res) {
  res.json({ success: true, data: await authService.resetPassword(req.body) });
}

export async function acceptInvite(req, res) {
  sendSession(res, await authService.acceptInvite(req.body, ua(req)));
}
