import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { authService } from "../services/authService.js";
import { useAuthStore } from "../store/authStore.js";
import { disconnectSocket } from "./useSocket.js";

/** Restores the session from the refresh cookie on page load. */
export async function bootstrapSession() {
  try {
    useAuthStore.getState().setSession(await authService.refresh());
  } catch {
    useAuthStore.getState().clear();
  }
}

export function useAuth() {
  const store = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const login = useCallback(async (credentials) => {
    const session = await authService.login(credentials);
    store.setSession(session);
    return session;
  }, [store]);

  const register = useCallback(async (body) => {
    const session = await authService.register(body);
    store.setSession(session);
    return session;
  }, [store]);

  const logout = useCallback(async () => {
    await authService.logout().catch(() => {});
    disconnectSocket();
    queryClient.clear();
    store.clear();
    navigate("/login");
  }, [navigate, queryClient, store]);

  const switchOrganization = useCallback(async (organizationId) => {
    const session = await authService.switchOrganization(organizationId);
    disconnectSocket();
    queryClient.clear();
    store.setSession(session);
    navigate("/dashboard");
  }, [navigate, queryClient, store]);

  const refreshProfile = useCallback(async () => store.setSession(await authService.me()), [store]);

  return { ...store, login, register, logout, switchOrganization, refreshProfile };
}
