import { create } from "zustand";
import { addMonths, startOfMonth } from "date-fns";
import { api } from "../lib/api";
import { BERRY, PEONY } from "../lib/colors";

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const PERSISTED = ["tasks", "labels", "events", "calendars", "settings"];

// Bloom's original default label. Nothing else is pre-made.
const DEFAULT_LABELS = [{ id: "default", name: "Default", color: "#944957" }];

export const DEFAULT_SETTINGS = {
  sound: true,
  showTasksOnCalendar: true,
  calendarView: "month",
  taskFilter: "all",
  weekStartsOn: 0,
};

export function newTask(partial = {}) {
  return {
    id: uid(),
    title: "",
    notes: "",
    done: false,
    doneAt: null,
    createdAt: Date.now(),
    due: null,
    dueTime: null,
    priority: 0,
    labelId: null,
    subtasks: [],
    ...partial,
  };
}

/**
 * Calendars come in two kinds:
 *  - "local": your own calendars, made in Bloom, whose events you can edit
 *  - "ical":  read-only subscriptions to an iCal / webcal link
 * Bloom always keeps at least one local calendar so new events have a home.
 */
function normaliseCalendars(rawCalendars, rawEvents) {
  const calendars = (rawCalendars || []).map((c) => ({ ...c, type: c.type || (c.url ? "ical" : "local") }));
  if (!calendars.some((c) => c.type === "local")) {
    calendars.unshift({ id: "my-calendar", name: "my calendar", color: BERRY, enabled: true, type: "local" });
  }
  const home = calendars.find((c) => c.type === "local").id;
  const events = (rawEvents || []).map((e) => (e.calendarId && calendars.some((c) => c.id === e.calendarId) ? e : { ...e, calendarId: home }));
  return { calendars, events };
}

let syncRun = 0;

export const useBloom = create((set, get) => ({
  hydrated: false,
  tasks: [],
  labels: [],
  events: [],
  calendars: [],
  settings: DEFAULT_SETTINGS,
  remote: { events: [], from: null, to: null, key: "", status: {}, loading: false, fetchedAt: null },

  async hydrate() {
    const data = await api.data.load();
    const { calendars, events } = normaliseCalendars(data.calendars, data.events);
    set({
      hydrated: true,
      tasks: data.tasks || [],
      labels: data.labels || DEFAULT_LABELS,
      events,
      calendars,
      settings: { ...DEFAULT_SETTINGS, ...(data.settings || {}) },
    });
  },

  /* Tasks ---------------------------------------------------------- */
  addTask(partial) {
    const task = newTask(partial);
    set((s) => ({ tasks: [...s.tasks, task] }));
    return task.id;
  },
  updateTask(id, patch) {
    set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  },
  setTaskDone(id, done) {
    get().updateTask(id, { done, doneAt: done ? Date.now() : null });
  },
  deleteTask(id) {
    const s = get();
    const index = s.tasks.findIndex((t) => t.id === id);
    if (index < 0) return null;
    const task = s.tasks[index];
    set({ tasks: s.tasks.filter((t) => t.id !== id) });
    return { task, index };
  },
  restoreTask({ task, index }) {
    set((s) => {
      const tasks = [...s.tasks];
      tasks.splice(Math.min(index, tasks.length), 0, task);
      return { tasks };
    });
  },
  clearCompleted() {
    const removed = get().tasks.filter((t) => t.done);
    set((s) => ({ tasks: s.tasks.filter((t) => !t.done) }));
    return removed;
  },

  /* Labels --------------------------------------------------------- */
  addLabel(name, color) {
    const label = { id: uid(), name: name.trim(), color };
    set((s) => ({ labels: [...s.labels, label] }));
    return label.id;
  },
  updateLabel(id, patch) {
    set((s) => ({ labels: s.labels.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  },
  deleteLabel(id) {
    const s = get();
    const index = s.labels.findIndex((l) => l.id === id);
    if (index < 0) return null;
    const label = s.labels[index];
    const taskIds = s.tasks.filter((t) => t.labelId === id).map((t) => t.id);
    set({
      labels: s.labels.filter((l) => l.id !== id),
      tasks: s.tasks.map((t) => (t.labelId === id ? { ...t, labelId: null } : t)),
    });
    return { label, index, taskIds };
  },
  restoreLabel({ label, index, taskIds }) {
    const ids = new Set(taskIds);
    set((s) => {
      const labels = [...s.labels];
      labels.splice(Math.min(index, labels.length), 0, label);
      return { labels, tasks: s.tasks.map((t) => (ids.has(t.id) && !t.labelId ? { ...t, labelId: label.id } : t)) };
    });
  },

  /* Events (on local calendars) ------------------------------------ */
  homeCalendarId() {
    const locals = get().calendars.filter((c) => c.type === "local");
    return (locals.find((c) => c.enabled) || locals[0])?.id;
  },
  addEvent(ev) {
    const event = { id: uid(), location: "", notes: "", calendarId: get().homeCalendarId(), ...ev };
    set((s) => ({ events: [...s.events, event] }));
    return event.id;
  },
  updateEvent(id, patch) {
    set((s) => ({ events: s.events.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
  },
  deleteEvent(id) {
    const ev = get().events.find((e) => e.id === id);
    set((s) => ({ events: s.events.filter((e) => e.id !== id) }));
    return ev;
  },
  restoreEvent(ev) {
    set((s) => ({ events: [...s.events, ev] }));
  },

  /* Calendars ------------------------------------------------------ */
  addLocalCalendar(name, color) {
    const cal = { id: uid(), name: name.trim() || "new calendar", color, enabled: true, type: "local" };
    set((s) => ({ calendars: [...s.calendars, cal] }));
    return cal.id;
  },
  addSubscription(url, color) {
    const cal = { id: uid(), name: "new calendar", url: url.trim(), color, enabled: true, type: "ical", autoName: true };
    set((s) => ({ calendars: [...s.calendars, cal] }));
    return cal.id;
  },
  updateCalendar(id, patch) {
    set((s) => ({ calendars: s.calendars.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  },
  /** Removes a calendar (and, for local ones, its events). Returns an undo payload. */
  removeCalendar(id) {
    const s = get();
    const cal = s.calendars.find((c) => c.id === id);
    if (!cal) return null;
    if (cal.type === "local" && s.calendars.filter((c) => c.type === "local").length === 1) return null;
    const index = s.calendars.indexOf(cal);
    const events = s.events.filter((e) => e.calendarId === id);
    set({ calendars: s.calendars.filter((c) => c.id !== id), events: s.events.filter((e) => e.calendarId !== id) });
    return { cal, index, events };
  },
  restoreCalendar({ cal, index, events }) {
    set((s) => {
      const calendars = [...s.calendars];
      calendars.splice(Math.min(index, calendars.length), 0, cal);
      return { calendars, events: [...s.events, ...events] };
    });
  },

  /** Fetch subscribed calendars for a window around `around`. */
  async syncRemote({ around = new Date(), force = false } = {}) {
    const { calendars, remote } = get();
    const sources = calendars.filter((c) => c.type === "ical" && c.url).map(({ id, url }) => ({ id, url }));
    const key = sources.map((s) => s.id + s.url).join("|");
    const from = addMonths(startOfMonth(around), -2);
    const to = addMonths(startOfMonth(around), 8);

    if (!sources.length) {
      syncRun++;
      set({ remote: { ...remote, events: [], key, status: {}, loading: false } });
      return;
    }
    const covered =
      remote.key === key && remote.from && remote.to &&
      remote.from <= addMonths(around, -1) && remote.to >= addMonths(around, 2);
    if (covered && !force) return;

    const run = ++syncRun;
    set({ remote: { ...get().remote, loading: true } });
    let results;
    try {
      results = await api.calendar.fetch(sources, from.toISOString(), to.toISOString());
    } catch (err) {
      results = Object.fromEntries(sources.map((s) => [s.id, { ok: false, error: err?.message || String(err) }]));
    }
    if (run !== syncRun) return; // a newer sync started meanwhile; let it win

    const previous = get().remote.events;
    const events = [];
    const status = {};
    for (const s of sources) {
      const r = results[s.id];
      if (!r) continue;
      status[s.id] = r.ok ? { ok: true, count: r.events.length } : { ok: false, error: r.error };
      // Offline for a moment? Keep showing what we had rather than blanking the calendar.
      if (!r.ok) events.push(...previous.filter((e) => e.calendarId === s.id));
      if (r.ok) {
        events.push(...r.events);
        // Adopt the feed's own name the first time we see it.
        const cal = get().calendars.find((c) => c.id === s.id);
        const placeholder = cal && cal.autoName !== false && (cal.autoName || ["new calendar", "My calendar"].includes(cal.name));
        if (placeholder && r.calName) get().updateCalendar(s.id, { name: r.calName, autoName: false });
      }
    }
    set({ remote: { events, from, to, key, status, loading: false, fetchedAt: Date.now() } });
  },

  /* Apple Reminders ------------------------------------------------ */
  /** Sends open tasks to Apple Reminders (macOS). Already-sent tasks are updated, not duplicated. */
  async sendToReminders() {
    const { tasks, labels } = get();
    const labelName = Object.fromEntries(labels.map((l) => [l.id, l.name]));
    const payload = tasks
      .filter((t) => !t.done || t.appleId)
      .map((t) => ({
        id: t.id,
        appleId: t.appleId || null,
        title: t.title,
        notes: [t.notes, ...t.subtasks.map((s) => `${s.done ? "☑" : "☐"} ${s.title}`)].filter(Boolean).join("\n"),
        list: labelName[t.labelId] ? `Bloom · ${labelName[t.labelId]}` : "Bloom",
        due: t.due ? new Date(`${t.due}T${t.dueTime || "00:00"}`).toISOString() : null,
        allDay: !!t.due && !t.dueTime,
        priority: [0, 9, 5, 1][t.priority] || 0,
        done: t.done,
      }));
    if (!payload.length) return { ok: true, sent: 0, failed: 0 };

    const res = await api.reminders.send(payload);
    if (!res.ok) return res;
    const ids = Object.fromEntries(res.results.filter((r) => r.appleId).map((r) => [r.id, r.appleId]));
    const doneThere = new Set(res.results.filter((r) => r.doneInReminders).map((r) => r.id));
    set((s) => ({
      tasks: s.tasks.map((t) => {
        if (!ids[t.id] && !doneThere.has(t.id)) return t;
        const next = { ...t, appleId: ids[t.id] || t.appleId };
        return doneThere.has(t.id) ? { ...next, done: true, doneAt: Date.now() } : next;
      }),
    }));
    const failed = res.results.filter((r) => r.error);
    const skipped = res.results.filter((r) => r.skipped).length;
    return {
      ok: true,
      sent: res.results.length - failed.length - skipped - doneThere.size,
      ticked: doneThere.size,
      failed: failed.length,
      error: failed[0]?.error,
    };
  },

  /* Settings ------------------------------------------------------- */
  setSetting(key, value) {
    set((s) => ({ settings: { ...s.settings, [key]: value } }));
  },
}));

export const NO_LABEL_COLOR = PEONY;

// Persist each top-level slice shortly after it changes.
const timers = {};
useBloom.subscribe((state, prev) => {
  if (!state.hydrated || !prev.hydrated) return;
  for (const key of PERSISTED) {
    if (state[key] === prev[key]) continue;
    clearTimeout(timers[key]);
    timers[key] = setTimeout(() => {
      delete timers[key];
      api.data.set(key, useBloom.getState()[key]);
    }, 250);
  }
});

/** Write any changes still waiting on the 250ms debounce (used when closing the window). */
export function flushPersist() {
  const pending = Object.keys(timers);
  return Promise.all(
    pending.map((key) => {
      clearTimeout(timers[key]);
      delete timers[key];
      return api.data.set(key, useBloom.getState()[key]);
    })
  );
}
if (typeof window !== "undefined") window.addEventListener("beforeunload", () => void flushPersist());
