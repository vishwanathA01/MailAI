import { create } from "zustand";

const stored = (key, fallback) => {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}

export const useWorkspaceStore = create((set) => ({
  theme: stored("mp-theme", "system"),
  sidebarCollapsed: stored("mp-sidebar", "false") === "true",
  mobileNavOpen: false,
  setTheme: (theme) => {
    localStorage.setItem("mp-theme", theme);
    applyTheme(theme);
    set({ theme });
  },
  toggleSidebar: () =>
    set((s) => {
      localStorage.setItem("mp-sidebar", String(!s.sidebarCollapsed));
      return { sidebarCollapsed: !s.sidebarCollapsed };
    }),
  setMobileNav: (open) => set({ mobileNavOpen: open }),
}));
