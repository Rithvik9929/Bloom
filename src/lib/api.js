// Thin wrapper over the preload bridge. When the UI runs in a plain browser
// (e.g. `npx vite` for quick styling work) it falls back to localStorage.
const KEYS = ["tasks", "labels", "events", "calendars", "settings"];
const LS = "bloom-dev:";

const browserFallback = {
  platform: "web",
  window: {
    minimize() {},
    toggleMaximize() {},
    close() {},
    onMaximized: () => () => {},
  },
  data: {
    async load() {
      const out = {};
      for (const k of KEYS) {
        const raw = localStorage.getItem(LS + k);
        out[k] = raw ? JSON.parse(raw) : null;
      }
      return out;
    },
    async set(key, value) {
      localStorage.setItem(LS + key, JSON.stringify(value));
      return true;
    },
  },
  calendar: {
    async fetch(sources) {
      return Object.fromEntries(
        sources.map((s) => [s.id, { ok: false, error: "Calendar sync runs in the desktop app." }])
      );
    },
  },
  reminders: {
    async send() {
      return { ok: false, error: "Apple Reminders is only available in the Mac app." };
    },
  },
  async openExternal(url) {
    window.open(url, "_blank", "noopener");
  },
};

export const isDesktop = typeof window !== "undefined" && !!window.bloom;
export const api = isDesktop ? window.bloom : browserFallback;
