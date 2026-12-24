import axios from "axios";
import { api, unwrap } from "./api.js";

export const authService = {
  register: (body) => unwrap(api.post("/auth/register", body)),
  login: (body) => unwrap(api.post("/auth/login", body)),
  logout: () => unwrap(api.post("/auth/logout")),
  me: () => unwrap(api.get("/auth/me")),
  // Bypass the interceptor (no retry loop) when restoring a session on page load.
  refresh: () => axios.post("/api/v1/auth/refresh", {}, { withCredentials: true }).then((r) => r.data.data),
  forgotPassword: (email) => unwrap(api.post("/auth/forgot-password", { email })),
  resetPassword: (token, password) => unwrap(api.post("/auth/reset-password", { token, password })),
  verifyEmail: (token) => unwrap(api.post("/auth/verify-email", { token })),
  resendVerification: () => unwrap(api.post("/auth/resend-verification")),
  acceptInvite: (body) => unwrap(api.post("/auth/accept-invite", body)),
  switchOrganization: (organizationId) => unwrap(api.post("/auth/switch-organization", { organizationId })),
};
