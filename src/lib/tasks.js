import { differenceInCalendarDays } from "date-fns";
import { fromKey, hhmmToMinutes, relativeDayLabel, toKey } from "./dates";

export const byUrgency = (a, b) =>
  (a.due || "9999").localeCompare(b.due || "9999") ||
  (a.dueTime ? hhmmToMinutes(a.dueTime) : 1e4) - (b.dueTime ? hhmmToMinutes(b.dueTime) : 1e4) ||
  b.priority - a.priority ||
  a.createdAt - b.createdAt;

const byPriority = (a, b) => b.priority - a.priority || byUrgency(a, b);

export function countTasks(tasks, now = new Date()) {
  const today = toKey(now);
  let todayCount = 0;
  let upcoming = 0;
  let open = 0;
  for (const t of tasks) {
    if (t.done) continue;
    open++;
    if (t.due && t.due <= today) todayCount++;
    else if (t.due) upcoming++;
  }
  return { today: todayCount, upcoming, all: open };
}

/** Split tasks into titled sections for the chosen filter. */
export function groupTasks(tasks, filter, labelId, now = new Date()) {
  const today = toKey(now);
  let list = labelId ? tasks.filter((t) => t.labelId === labelId) : tasks;

  if (filter === "done") {
    list = list.filter((t) => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    const sections = new Map();
    for (const t of list) {
      const d = t.doneAt ? new Date(t.doneAt) : now;
      const diff = differenceInCalendarDays(now, d);
      const title = diff === 0 ? "Today" : diff === 1 ? "Yesterday" : diff < 7 ? "This week" : "Earlier";
      if (!sections.has(title)) sections.set(title, []);
      sections.get(title).push(t);
    }
    return [...sections].map(([title, items]) => ({ id: title, title, items }));
  }

  list = list.filter((t) => !t.done);

  if (filter === "today") {
    const overdue = list.filter((t) => t.due && t.due < today).sort(byUrgency);
    const due = list.filter((t) => t.due === today).sort(byUrgency);
    return [
      { id: "overdue", title: "Overdue", tone: "danger", items: overdue },
      { id: "today", title: "Today", items: due },
    ].filter((g) => g.items.length);
  }

  if (filter === "upcoming") {
    const future = list.filter((t) => t.due && t.due > today).sort(byUrgency);
    const sections = new Map();
    for (const t of future) {
      const title = relativeDayLabel(t.due, now);
      if (!sections.has(t.due)) sections.set(t.due, { id: t.due, title, items: [] });
      sections.get(t.due).items.push(t);
    }
    return [...sections.values()];
  }

  // "all": bucket by horizon
  const buckets = [
    { id: "overdue", title: "Overdue", tone: "danger", items: [] },
    { id: "today", title: "Today", items: [] },
    { id: "tomorrow", title: "Tomorrow", items: [] },
    { id: "week", title: "Next 7 days", items: [] },
    { id: "later", title: "Later", items: [] },
    { id: "someday", title: "Anytime", items: [] },
  ];
  for (const t of list) {
    if (!t.due) buckets[5].items.push(t);
    else {
      const diff = differenceInCalendarDays(fromKey(t.due), now);
      const i = diff < 0 ? 0 : diff === 0 ? 1 : diff === 1 ? 2 : diff <= 7 ? 3 : 4;
      buckets[i].items.push(t);
    }
  }
  buckets.forEach((b) => b.items.sort(b.id === "someday" ? byPriority : byUrgency));
  return buckets.filter((b) => b.items.length);
}
