import { addDays, differenceInCalendarDays, format, isSameYear } from "date-fns";

const pad = (n) => String(n).padStart(2, "0");

/** Date -> "yyyy-MM-dd" in local time. */
export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "yyyy-MM-dd" -> local midnight Date. */
export const fromKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const todayKey = () => toKey(new Date());
export const addDaysKey = (key, n) => toKey(addDays(fromKey(key), n));

export const hhmmToMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const minutesToHHMM = (min) => {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};
export const dateToHHMM = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "15:30" -> "3:30 pm", "09:00" -> "9 am". */
export function formatTime(hhmm) {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h < 12 ? "am" : "pm";
  const h12 = h % 12 || 12;
  return m ? `${h12}:${pad(m)} ${suffix}` : `${h12} ${suffix}`;
}
export const formatClock = (date) => formatTime(dateToHHMM(date));

/** Human label for a day key relative to today. */
export function relativeDayLabel(key, now = new Date()) {
  const d = fromKey(key);
  const diff = differenceInCalendarDays(d, now);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return format(d, "EEEE");
  if (isSameYear(d, now)) return format(d, "EEE, MMM d");
  return format(d, "MMM d, yyyy");
}

export function dueLabel(task) {
  if (!task.due) return null;
  const rel = relativeDayLabel(task.due);
  return task.dueTime ? `${rel}, ${formatTime(task.dueTime)}` : rel;
}

export function isOverdue(task, now = new Date()) {
  if (!task.due || task.done) return false;
  const today = toKey(now);
  if (task.due < today) return true;
  if (task.due === today && task.dueTime) {
    return hhmmToMinutes(task.dueTime) < now.getHours() * 60 + now.getMinutes();
  }
  return false;
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return "Still up?";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 22) return "Good evening";
  return "Good night";
}
