import { create } from "zustand";

let toastId = 0;

// Transient UI state: which editor is open, toasts, focus requests.
export const useUI = create((set, get) => ({
  // Task editor: { id } for an existing task, { draft } for a new one.
  taskEditor: null,
  openTask: (id) => set({ taskEditor: { id } }),
  newTaskDraft: (draft = {}) => set({ taskEditor: { draft } }),
  closeTaskEditor: () => set({ taskEditor: null }),

  // Event editor: { id, readOnly?, remote? } or { draft }
  eventEditor: null,
  openEvent: (payload) => set({ eventEditor: payload }),
  closeEventEditor: () => set({ eventEditor: null }),

  // Bumped to ask the quick-add field to focus itself.
  quickAddFocus: 0,
  focusQuickAdd: () => set((s) => ({ quickAddFocus: s.quickAddFocus + 1 })),

  toasts: [],
  toast(message, action) {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, action }] }));
    setTimeout(() => get().dismissToast(id), action ? 5000 : 3000);
    return id;
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
