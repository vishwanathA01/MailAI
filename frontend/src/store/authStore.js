import { create } from "zustand";

/** Access token lives in memory only; the refresh token is an httpOnly cookie. */
export const useAuthStore = create((set) => ({
  status: "loading", // loading | authenticated | anonymous
  accessToken: null,
  user: null,
  organization: null,
  role: null,
  organizations: [],
  setSession: ({ accessToken, user, organization, role, organizations }) =>
    set((s) => ({
      status: "authenticated",
      accessToken: accessToken ?? s.accessToken,
      user: user ?? s.user,
      organization: organization ?? s.organization,
      role: role ?? s.role,
      organizations: organizations ?? s.organizations,
    })),
  setUser: (user) => set({ user }),
  setOrganization: (organization) => set({ organization }),
  clear: () => set({ status: "anonymous", accessToken: null, user: null, organization: null, role: null, organizations: [] }),
}));

const rank = { viewer: 1, member: 2, admin: 3, owner: 4 };
export const hasRole = (role, minimum) => (rank[role] || 0) >= rank[minimum];
