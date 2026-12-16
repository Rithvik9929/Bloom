import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isSameYear,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { fromKey, hhmmToMinutes, toKey } from "./dates";

export const VIEWS = ["month", "week", "day", "agenda"];
export const AGENDA_DAYS = 30;

export function getRange(view, cursor, weekStartsOn = 0) {
  let start;
  let end;
  if (view === "month") {
    start = startOfWeek(startOfMonth(cursor), { weekStartsOn });
    end = addDays(endOfWeek(endOfMonth(cursor), { weekStartsOn }), 1);
  } else if (view === "week") {
    start = startOfWeek(cursor, { weekStartsOn });
    end = addDays(start, 7);
  } else if (view === "day") {
    start = startOfDay(cursor);
    end = addDays(start, 1);
  } else {
    start = startOfDay(cursor);
    end = addDays(start, AGENDA_DAYS);
  }
  const count = differenceInCalendarDays(end, start);
  const days = Array.from({ length: count }, (_, i) => addDays(start, i));
  return { start, end, days };
}

export function step(view, cursor, dir) {
  if (view === "month") return addMonths(cursor, dir);
  if (view === "week") return addWeeks(cursor, dir);
  if (view === "day") return addDays(cursor, dir);
  return addDays(cursor, dir * 7);
}

export function rangeTitle(view, cursor, range) {
  if (view === "month") return { main: format(cursor, "MMMM"), sub: format(cursor, "yyyy") };
  if (view === "day") return { main: format(cursor, "EEEE"), sub: format(cursor, "MMMM d, yyyy") };
  const a = range.start;
  const b = addDays(range.end, -1);
  const main = isSameMonth(a, b) ? `${format(a, "MMM d")} – ${format(b, "d")}` : `${format(a, "MMM d")} – ${format(b, "MMM d")}`;
  const sub = isSameYear(a, b) ? format(a, "yyyy") : `${format(a, "yyyy")}–${format(b, "yy")}`;
  if (view === "agenda") return { main: `${format(a, "MMM d")} – ${format(b, "MMM d")}`, sub };
  return { main, sub };
}

/* ------------------------------------------------------------------ */
/* Normalising events + tasks into one "item" shape                     */
/* ------------------------------------------------------------------ */

function eventItem(e, color, extra) {
  const allDay = !!e.allDay;
  const start = allDay ? fromKey(e.start) : new Date(e.start);
  let end = allDay ? fromKey(e.end || e.start) : new Date(e.end || e.start);
  if (allDay && end <= start) end = addDays(start, 1);
  if (!allDay && end <= start) end = new Date(start.getTime() + 30 * 60_000);
  return {
    id: e.id,
    kind: "event",
    title: e.title || "(No title)",
    color,
    allDay,
    start,
    end,
    location: e.location,
    source: e,
    ...extra,
  };
}

function taskItem(t, color) {
  const day = fromKey(t.due);
  const allDay = !t.dueTime;
  const start = allDay ? day : new Date(day.getTime() + hhmmToMinutes(t.dueTime) * 60_000);
  const end = allDay ? addDays(day, 1) : new Date(start.getTime() + 30 * 60_000);
  return { id: `task:${t.id}`, kind: "task", title: t.title, color, allDay, start, end, done: t.done, task: t };
}

export function buildItems({ events, remoteEvents, calendars, tasks, labels, settings }) {
  const items = [];
  const cals = Object.fromEntries(calendars.map((c) => [c.id, c]));
  for (const e of events) {
    const cal = cals[e.calendarId];
    if (!cal || !cal.enabled) continue;
    items.push(eventItem(e, cal.color, { calendarName: cal.name, readOnly: false }));
  }
  for (const e of remoteEvents) {
    const cal = cals[e.calendarId];
    if (!cal || !cal.enabled) continue;
    items.push(eventItem(e, cal.color, { calendarName: cal.name, readOnly: true }));
  }
  if (settings.showTasksOnCalendar) {
    const labelColor = Object.fromEntries(labels.map((l) => [l.id, l.color]));
    for (const t of tasks) if (t.due) items.push(taskItem(t, labelColor[t.labelId] || "#E0869D"));
  }
  return items;
}

const rank = (it) => (it.allDay ? (it.kind === "task" ? 1 : 0) : 2);

export const compareItems = (a, b) =>
  rank(a) - rank(b) ||
  a.start - b.start ||
  b.end - b.start - (a.end - a.start) ||
  (a.done === b.done ? 0 : a.done ? 1 : -1) ||
  a.title.localeCompare(b.title);

/** Map of dayKey -> items overlapping that day, sorted for display. */
export function itemsForDays(items, days) {
  const map = new Map(days.map((d) => [toKey(d), []]));
  if (!days.length) return map;
  const first = days[0];
  const last = addDays(days[days.length - 1], 1);
  for (const it of items) {
    if (it.end <= first || it.start >= last) continue;
    for (const d of days) {
      const next = addDays(d, 1);
      if (it.start < next && it.end > d) map.get(toKey(d)).push(it);
    }
  }
  for (const list of map.values()) list.sort(compareItems);
  return map;
}

/**
 * Position timed items in a day column. Overlapping items share the width,
 * Google-Calendar style. Returns minutes-from-midnight plus column info.
 */
export function layoutDay(items, day) {
  const dayStart = day.getTime();
  const blocks = items
    .filter((it) => !it.allDay)
    .map((it) => {
      const top = Math.max(0, (it.start - dayStart) / 60_000);
      const bottom = Math.min(24 * 60, (it.end - dayStart) / 60_000);
      return { item: it, top, bottom: Math.max(bottom, top + 20), col: 0, cols: 1 };
    })
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom);

  let cluster = [];
  let columns = [];
  let clusterEnd = -1;
  const flush = () => {
    for (const b of cluster) b.cols = columns.length;
    cluster = [];
    columns = [];
  };
  for (const b of blocks) {
    if (b.top >= clusterEnd) {
      flush();
      clusterEnd = -1;
    }
    let col = columns.findIndex((end) => end <= b.top);
    if (col < 0) {
      col = columns.length;
      columns.push(b.bottom);
    } else columns[col] = b.bottom;
    b.col = col;
    cluster.push(b);
    clusterEnd = Math.max(clusterEnd, b.bottom);
  }
  flush();
  return blocks;
}
