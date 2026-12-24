import { create } from "zustand";

const emptyDraft = { id: null, to: "", cc: "", bcc: "", subject: "", bodyText: "", inReplyToEmailId: null, attachments: [] };

export const useEmailStore = create((set) => ({
  composer: { open: false, draft: emptyDraft },
  selectedIds: [],
  openComposer: (draft = {}) => set({ composer: { open: true, draft: { ...emptyDraft, ...draft } } }),
  closeComposer: () => set({ composer: { open: false, draft: emptyDraft } }),
  toggleSelected: (id) => set((s) => ({ selectedIds: s.selectedIds.includes(id) ? s.selectedIds.filter((x) => x !== id) : [...s.selectedIds, id] })),
  setSelected: (ids) => set({ selectedIds: ids }),
  clearSelected: () => set({ selectedIds: [] }),
}));
