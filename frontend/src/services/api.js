import axios from "axios";
import { useAuthStore } from "../store/authStore.js";

export const api = axios.create({ baseURL: "/api/v1", withCredentials: true, timeout: 60000 });

api.interceptors.request.use((config) => {
  const { accessToken, organization } = useAuthStore.getState();
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  if (organization?._id) config.headers["X-Organization-Id"] = organization._id;
  return config;
});

let refreshing = null;

/** Single-flight refresh: concurrent 401s share one refresh request. */
export function refreshSession() {
  if (!refreshing) {
    refreshing = axios
      .post("/api/v1/auth/refresh", {}, { withCredentials: true })
      .then((res) => {
        useAuthStore.getState().setSession(res.data.data);
        return res.data.data;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const isAuthCall = original?.url?.startsWith("/auth/");
    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        await refreshSession();
        return api(original);
      } catch {
        useAuthStore.getState().clear();
      }
    }
    return Promise.reject(error);
  }
);

/** Unwraps `{ success, data }` envelopes. */
export const unwrap = (promise) => promise.then((res) => res.data.data);

export function getErrorMessage(error, fallback = "Something went wrong") {
  return error?.response?.data?.error?.message || error?.response?.data?.detail || error?.message || fallback;
}
