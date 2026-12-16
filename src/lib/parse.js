// Natural-language quick add: "Essay draft fri 3pm !high #school"
import { addDays, addWeeks, startOfWeek } from "date-fns";
import { formatTime, relativeDayLabel, toKey } from "./dates";

const WEEKDAYS = {
  sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2,
  wed: 3, weds: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5, sat: 6, saturday: 6,
};
const MONTHS = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4,
  jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};
const WD = Object.keys(WEEKDAYS).sort((a, b) => b.length - a.length).join("|");
const MO = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const PRE = "(?:(?:on|by|due)\\s+)?";
const END = "(?=\\s)";

const PRIORITY_WORDS = { high: 3, hi: 3, h: 3, medium: 2, med: 2, m: 2, low: 1, lo: 1, l: 1 };
const PRIORITY_NAMES = ["", "Low priority", "Medium priority", "High priority"];

function monthDay(month, day, now) {
  const d = new Date(now.getFullYear(), month, day);
  if (d.getMonth() !== month) return null; // e.g. Feb 31
  // A date a little in the past is probably overdue; one long gone means next year.
  if (now - d > 60 * 864e5) d.setFullYear(d.getFullYear() + 1);
  return d;
}

export function parseQuickAdd(input, labels = [], now = new Date()) {
  let text = ` ${input} `;
  let due = null;
  let dueTime = null;
  let priority = 0;
  let labelId = null;

  const take = (re, fn) => {
    const m = text.match(re);
    if (!m) return;
    if (fn(m) === false) return;
    text = text.replace(m[0], " ");
  };

  // Priority: !, !!, !!!, !high, !med, !low
  take(new RegExp(`\\s!(!{0,2}|high|hi|h|medium|med|m|low|lo|l)${END}`, "i"), (m) => {
    const word = m[1].toLowerCase();
    priority = word.startsWith("!") || word === "" ? word.length + 1 : PRIORITY_WORDS[word];
  });

  // Label: #school (matches label names with spaces removed)
  take(/\s#([\w-]+)(?=\s)/, (m) => {
    const tag = m[1].toLowerCase();
    const norm = (s) => s.replace(/\s+/g, "").toLowerCase();
    const found = labels.find((l) => norm(l.name) === tag) || labels.find((l) => norm(l.name).startsWith(tag));
    if (!found) return false;
    labelId = found.id;
  });

  // Dates
  take(new RegExp(`\\s${PRE}(today|tonight|tdy)${END}`, "i"), (m) => {
    due = now;
    if (m[1].toLowerCase() === "tonight" && !dueTime) dueTime = "20:00";
  });
  if (!due) take(new RegExp(`\\s${PRE}(tomorrow|tmrw|tmr|tomo)${END}`, "i"), () => (due = addDays(now, 1)));
  if (!due)
    take(new RegExp(`\\s${PRE}in\\s+(\\d{1,3})\\s+(days?|weeks?)${END}`, "i"), (m) => {
      const n = Number(m[1]);
      due = m[2].toLowerCase().startsWith("week") ? addWeeks(now, n) : addDays(now, n);
    });
  if (!due)
    take(new RegExp(`\\s${PRE}next\\s+week${END}`, "i"), () => {
      due = addWeeks(startOfWeek(now, { weekStartsOn: 1 }), 1);
    });
  if (!due)
    take(new RegExp(`\\s${PRE}(next\\s+)?(${WD})${END}`, "i"), (m) => {
      const target = WEEKDAYS[m[2].toLowerCase()];
      let diff = (target - now.getDay() + 7) % 7 || 7;
      if (m[1]) diff += 7;
      due = addDays(now, diff);
    });
  if (!due)
    take(new RegExp(`\\s${PRE}(${MO})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?${END}`, "i"), (m) => {
      const d = monthDay(MONTHS[m[1].toLowerCase()], Number(m[2]), now);
      if (!d) return false;
      due = d;
    });
  if (!due)
    take(new RegExp(`\\s${PRE}(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MO})${END}`, "i"), (m) => {
      const d = monthDay(MONTHS[m[2].toLowerCase()], Number(m[1]), now);
      if (!d) return false;
      due = d;
    });
  if (!due)
    take(new RegExp(`\\s${PRE}(\\d{1,2})\\/(\\d{1,2})${END}`), (m) => {
      const d = monthDay(Number(m[1]) - 1, Number(m[2]), now);
      if (!d) return false;
      due = d;
    });

  // Times
  take(/\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?=\s)/i, (m) => {
    let h = Number(m[1]);
    const min = Number(m[2] || 0);
    if (h < 1 || h > 12 || min > 59) return false;
    if (m[3].toLowerCase() === "pm" && h !== 12) h += 12;
    if (m[3].toLowerCase() === "am" && h === 12) h = 0;
    dueTime = `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  });
  take(/\s(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=\s)/, (m) => {
    dueTime = `${m[1].padStart(2, "0")}:${m[2]}`;
  });
  take(/\s(?:at\s+)?(noon|midday)(?=\s)/i, () => (dueTime = "12:00"));
  take(/\sat\s+(\d{1,2})(?=\s)/i, (m) => {
    let h = Number(m[1]);
    if (h > 23) return false;
    if (h >= 1 && h <= 7) h += 12; // "at 3" almost always means the afternoon
    dueTime = `${String(h).padStart(2, "0")}:00`;
  });

  if (dueTime && !due) due = now;

  const dueKey = due ? toKey(due) : null;
  const tokens = [];
  if (dueKey) tokens.push({ type: "date", label: relativeDayLabel(dueKey, now) });
  if (dueTime) tokens.push({ type: "time", label: formatTime(dueTime) });
  if (priority) tokens.push({ type: "priority", label: PRIORITY_NAMES[priority], value: priority });
  if (labelId) {
    const l = labels.find((x) => x.id === labelId);
    tokens.push({ type: "label", label: l.name, color: l.color });
  }

  return {
    title: text.replace(/\s+/g, " ").trim(),
    due: dueKey,
    dueTime,
    priority,
    labelId,
    tokens,
  };
}
