import { create } from "zustand";

let nextId = 1;

export const useNotificationStore = create((set, get) => ({
  toasts: [],
  push: ({ title, message = "", tone = "info", timeout = 4500 }) => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts.slice(-4), { id, title, message, tone }] }));
    if (timeout) setTimeout(() => get().dismiss(id), timeout);
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  success: (title, message) => useNotificationStore.getState().push({ title, message, tone: "success" }),
  error: (title, message) => useNotificationStore.getState().push({ title, message, tone: "error", timeout: 7000 }),
  info: (title, message) => useNotificationStore.getState().push({ title, message, tone: "info" }),
  warning: (title, message) => useNotificationStore.getState().push({ title, message, tone: "warning" }),
};
