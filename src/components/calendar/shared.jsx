import { useState } from "react";
import { addDays } from "date-fns";
import Checkbox from "../ui/Checkbox";
import { TASK_MIME } from "../tasks/TaskItem";
import { useBloom } from "../../store/useBloom";
import { useUI } from "../../store/useUI";
import { addDaysKey, formatClock, formatTime, fromKey, minutesToHHMM, relativeDayLabel, toKey } from "../../lib/dates";
import { playComplete } from "../../lib/sound";
import { textOn } from "../../lib/colors";

export const EVENT_MIME = "application/x-bloom-event";

/** Open whatever a calendar item represents. */
export function openItem(item) {
  const ui = useUI.getState();
  if (item.kind === "task") ui.openTask(item.task.id);
  else if (item.readOnly) ui.openEvent({ remote: item });
  else ui.openEvent({ id: item.id });
}

export function toggleTaskItem(item, done) {
  const s = useBloom.getState();
  if (done) playComplete();
  s.setTaskDone(item.task.id, done);
}

export function startItemDrag(e, item) {
  if (item.kind === "task") e.dataTransfer.setData(TASK_MIME, item.task.id);
  else if (!item.readOnly) e.dataTransfer.setData(EVENT_MIME, item.id);
  else return e.preventDefault();
  e.dataTransfer.effectAllowed = "move";
  e.stopPropagation();
}

const accepts = (e) => e.dataTransfer.types.includes(TASK_MIME) || e.dataTransfer.types.includes(EVENT_MIME);

/**
 * Handles dropping tasks/events onto a day (and optionally a time).
 * `getMinutes(e)` returns minutes-from-midnight for time-grid drops, or null.
 */
export function useDayDrop(day, getMinutes) {
  const [over, setOver] = useState(false);
  const key = toKey(day);

  const onDrop = (e) => {
    setOver(false);
    const taskId = e.dataTransfer.getData(TASK_MIME);
    const eventId = e.dataTransfer.getData(EVENT_MIME);
    if (!taskId && !eventId) return;
    e.preventDefault();
    const minutes = getMinutes ? getMinutes(e) : null;
    const s = useBloom.getState();
    const toast = useUI.getState().toast;

    if (taskId) {
      const prev = s.tasks.find((t) => t.id === taskId);
      if (!prev) return;
      const patch = minutes == null ? { due: key, dueTime: getMinutes ? null : prev.dueTime } : { due: key, dueTime: minutesToHHMM(minutes) };
      s.updateTask(taskId, patch);
      const rel = relativeDayLabel(key);
      const when = /^(Today|Tomorrow|Yesterday)$/.test(rel) ? rel.toLowerCase() : rel;
      toast(`scheduled for ${when.toLowerCase()}${patch.dueTime ? `, ${formatTime(patch.dueTime)}` : ""}`, {
        label: "undo",
        fn: () => s.updateTask(taskId, { due: prev.due, dueTime: prev.dueTime }),
      });
      return;
    }

    const ev = s.events.find((x) => x.id === eventId);
    if (!ev) return;
    const prev = { start: ev.start, end: ev.end, allDay: ev.allDay };
    if (ev.allDay) {
      const delta = Math.round((fromKey(key) - fromKey(ev.start)) / 864e5);
      if (minutes != null) {
        const start = new Date(day.getTime() + minutes * 60_000);
        s.updateEvent(ev.id, { allDay: false, start: start.toISOString(), end: new Date(start.getTime() + 3600_000).toISOString() });
      } else s.updateEvent(ev.id, { start: addDaysKey(ev.start, delta), end: addDaysKey(ev.end, delta) });
    } else {
      const start = new Date(ev.start);
      const duration = new Date(ev.end) - start;
      let next;
      if (minutes != null) next = new Date(day.getTime() + minutes * 60_000);
      else {
        next = new Date(day);
        next.setHours(start.getHours(), start.getMinutes(), 0, 0);
      }
      s.updateEvent(ev.id, { start: next.toISOString(), end: new Date(next.getTime() + duration).toISOString() });
    }
    toast("event moved", { label: "undo", fn: () => s.updateEvent(ev.id, prev) });
  };

  return {
    over,
    dropProps: {
      onDragOver: (e) => {
        if (!accepts(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (!over) setOver(true);
      },
      onDragLeave: (e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOver(false);
      },
      onDrop,
    },
  };
}

export function ItemPill({ item, day }) {
  const isTask = item.kind === "task";
  const startsToday = !item.allDay && toKey(item.start) === toKey(day);
  const continues = item.allDay && item.end > addDays(day, 1) && item.kind === "event";
  const continued = item.allDay && item.start < day && item.kind === "event";
  const cls = [
    "pill",
    item.allDay && !isTask ? "pill-solid" : "pill-timed",
    isTask && "pill-task",
    item.done && "is-done",
    continues && "continues",
    continued && "continued",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={cls}
      style={{ "--c": item.color, "--t": textOn(item.color) }}
      title={item.title}
      draggable={!item.readOnly}
      onDragStart={(e) => startItemDrag(e, item)}
      onClick={(e) => {
        e.stopPropagation();
        openItem(item);
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {isTask ? (
        <Checkbox size={14} color="var(--t)" markColor={item.color} checked={item.done} onChange={(v) => toggleTaskItem(item, v)} label={item.title} />
      ) : (
        !item.allDay && <span className="dot" />
      )}
      {startsToday && <span className="pill-time">{formatClock(item.start)}</span>}
      <span className="pill-title">{item.title}</span>
    </div>
  );
}

/** Open the event editor with a fresh draft. */
export function newEventDraft(day, startMin, endMin, allDay = false) {
  const key = toKey(day);
  if (allDay) {
    useUI.getState().openEvent({ draft: { title: "", allDay: true, start: key, end: addDaysKey(key, 1) } });
    return;
  }
  if (startMin == null) {
    const now = new Date();
    startMin = key === toKey(now) ? Math.min(23 * 60, Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 30) * 30) : 9 * 60;
  }
  if (endMin == null) endMin = Math.min(24 * 60 - 1, startMin + 60);
  const at = (m) => new Date(`${key}T${minutesToHHMM(m)}`).toISOString();
  useUI.getState().openEvent({ draft: { title: "", allDay: false, start: at(startMin), end: at(endMin) } });
}
