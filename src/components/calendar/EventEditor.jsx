import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { format } from "date-fns";
import Modal from "../ui/Modal";
import { DateField, Switch, TimeField } from "../ui/Fields";
import { useBloom } from "../../store/useBloom";
import { useUI } from "../../store/useUI";
import { api } from "../../lib/api";
import { textOn } from "../../lib/colors";
import { addDaysKey, dateToHHMM, formatClock, fromKey, hhmmToMinutes, toKey } from "../../lib/dates";
import { useAutosize } from "../../lib/hooks";

const at = (key, hhmm) => new Date(`${key}T${hhmm}`);

function toForm(ev, homeId) {
  const base = { title: ev.title || "", calendarId: ev.calendarId || homeId, location: ev.location || "", notes: ev.notes || "" };
  if (ev.allDay) {
    return { ...base, allDay: true, startDate: ev.start, endDate: addDaysKey(ev.end || ev.start, -1), startTime: "09:00", endTime: "10:00" };
  }
  const s = new Date(ev.start);
  const e = new Date(ev.end);
  return { ...base, allDay: false, startDate: toKey(s), startTime: dateToHHMM(s), endDate: toKey(e), endTime: dateToHHMM(e) };
}

function fromForm(f) {
  const base = { title: f.title.trim() || "untitled event", calendarId: f.calendarId, location: f.location.trim(), notes: f.notes };
  if (f.allDay) {
    const end = f.endDate < f.startDate ? f.startDate : f.endDate;
    return { ...base, allDay: true, start: f.startDate, end: addDaysKey(end, 1) };
  }
  const s = at(f.startDate, f.startTime);
  let e = at(f.endDate, f.endTime);
  if (e <= s) e = new Date(s.getTime() + 30 * 60_000);
  return { ...base, allDay: false, start: s.toISOString(), end: e.toISOString() };
}

function whenText(item) {
  const s = item.start;
  const e = item.end;
  if (item.allDay) {
    const last = new Date(e.getTime() - 864e5);
    return toKey(s) === toKey(last) ? format(s, "EEEE, MMMM d") : `${format(s, "EEE, MMM d")} – ${format(last, "EEE, MMM d")}`;
  }
  if (toKey(s) === toKey(e)) return `${format(s, "EEEE, MMMM d")} · ${formatClock(s)} – ${formatClock(e)}`;
  return `${format(s, "EEE, MMM d")}, ${formatClock(s)} – ${format(e, "EEE, MMM d")}, ${formatClock(e)}`;
}

function Row({ label, children, top }) {
  return (
    <div className="te-row" style={top ? { alignItems: "flex-start" } : undefined}>
      <span className="te-row-label" style={top ? { paddingTop: 8 } : undefined}>
        {label}
      </span>
      <div className="te-row-value">{children}</div>
    </div>
  );
}

function NotesArea(props) {
  const ref = useAutosize(props.value);
  return <textarea ref={ref} rows={2} {...props} />;
}

function CalendarPicker({ value, onChange }) {
  const calendars = useBloom((s) => s.calendars);
  const locals = useMemo(() => calendars.filter((c) => c.type === "local"), [calendars]);
  return (
    <div className="te-wrap">
      {locals.map((c) => (
        <motion.button
          type="button"
          key={c.id}
          whileTap={{ scale: 0.9 }}
          animate={{ scale: value === c.id ? 1.08 : 1 }}
          className={`te-label ${value === c.id ? "is-active" : ""}`}
          style={{ background: c.color, color: textOn(c.color) }}
          onClick={() => onChange(c.id)}
        >
          {c.name}
        </motion.button>
      ))}
    </div>
  );
}

function EventForm({ form, setForm, onSave }) {
  const weekStartsOn = useBloom((s) => s.settings.weekStartsOn);
  const patch = (p) => setForm((f) => ({ ...f, ...p }));

  // Moving the start drags the end along, keeping the length.
  const moveStart = (p) =>
    setForm((f) => {
      const next = { ...f, ...p };
      if (f.allDay) {
        const span = Math.round((fromKey(f.endDate) - fromKey(f.startDate)) / 864e5);
        return { ...next, endDate: addDaysKey(next.startDate, Math.max(0, span)) };
      }
      const dur = Math.max(15 * 60_000, at(f.endDate, f.endTime) - at(f.startDate, f.startTime));
      const end = new Date(at(next.startDate, next.startTime).getTime() + dur);
      return { ...next, endDate: toKey(end), endTime: dateToHHMM(end) };
    });

  const sameDay = form.startDate === form.endDate;

  return (
    <div className="modal-body ee">
      <input
        className="te-title ee-title"
        placeholder="what's happening?"
        value={form.title}
        autoFocus
        onChange={(e) => patch({ title: e.target.value })}
        onKeyDown={(e) => e.key === "Enter" && onSave()}
      />

      <Row label="when">
        <div className="te-wrap">
          <DateField value={form.startDate} className="field-pill" onChange={(k) => moveStart({ startDate: k })} weekStartsOn={weekStartsOn} />
          {!form.allDay && <TimeField value={form.startTime} onChange={(t) => moveStart({ startTime: t })} />}
          <span className="te-time">to</span>
          {!form.allDay && (
            <TimeField
              value={form.endTime}
              onChange={(t) => patch({ endTime: t })}
              minMinutes={sameDay ? Math.min(hhmmToMinutes(form.startTime) + 15, 23 * 60 + 45) : 0}
              durationFrom={sameDay ? hhmmToMinutes(form.startTime) : null}
            />
          )}
          {(form.allDay || !sameDay) && (
            <DateField value={form.endDate} className="field-pill" onChange={(k) => patch({ endDate: k < form.startDate ? form.startDate : k })} weekStartsOn={weekStartsOn} />
          )}
        </div>
      </Row>
      <Row label="">
        <div className="te-wrap">
          <label className="ee-allday">
            <Switch on={form.allDay} onChange={(v) => patch({ allDay: v })} label="All day" />
            all day
          </label>
          {!form.allDay && sameDay && (
            <button type="button" className="text-btn ee-link" onClick={() => patch({ endDate: addDaysKey(form.startDate, 1) })}>
              + ends another day
            </button>
          )}
        </div>
      </Row>

      <Row label="calendar">
        <CalendarPicker value={form.calendarId} onChange={(id) => patch({ calendarId: id })} />
      </Row>

      <Row label="where">
        <input className="field ee-input" placeholder="add a place" value={form.location} onChange={(e) => patch({ location: e.target.value })} />
      </Row>

      <Row label="notes" top>
        <NotesArea className="te-notes ee-notes" placeholder="anything to remember..." value={form.notes} onChange={(e) => patch({ notes: e.target.value })} />
      </Row>
    </div>
  );
}

function RemoteDetails({ item }) {
  const ev = item.source;
  return (
    <div className="modal-body ee">
      <div className="ee-card" style={{ "--c": item.color, "--t": textOn(item.color) }}>
        <h3>{item.title}</h3>
        <p>{whenText(item)}</p>
        {ev.recurring && <span className="ee-tag">repeats</span>}
      </div>
      <Row label="calendar">
        <span className="ee-text">
          <span className="dot" style={{ "--c": item.color }} /> {item.calendarName} <span className="ee-muted">(subscribed, read-only)</span>
        </span>
      </Row>
      {item.location && (
        <Row label="where">
          <span className="ee-text selectable">{item.location}</span>
        </Row>
      )}
      {ev.notes && (
        <Row label="notes" top>
          <p className="ee-text ee-notes-text selectable">{ev.notes}</p>
        </Row>
      )}
    </div>
  );
}

export default function EventEditor() {
  const editor = useUI((s) => s.eventEditor);
  const close = useUI((s) => s.closeEventEditor);
  const openEvent = useUI((s) => s.openEvent);
  const toast = useUI((s) => s.toast);
  const stored = useBloom((s) => (editor?.id ? s.events.find((e) => e.id === editor.id) : null));
  const homeCalendarId = useBloom((s) => s.homeCalendarId);
  const addEvent = useBloom((s) => s.addEvent);
  const updateEvent = useBloom((s) => s.updateEvent);
  const deleteEvent = useBloom((s) => s.deleteEvent);
  const restoreEvent = useBloom((s) => s.restoreEvent);

  const [form, setForm] = useState(null);
  const seen = useRef(null);
  if (editor !== seen.current) {
    seen.current = editor;
    const src = editor?.draft || stored;
    setForm(src ? toForm(src, homeCalendarId()) : null);
  }

  const mode = editor?.remote ? "remote" : editor?.draft ? "new" : stored ? "edit" : null;
  const last = useRef(null);
  if (mode) last.current = { mode, form, remote: editor?.remote };
  const shown = mode ? { mode, form, remote: editor?.remote } : last.current;

  const save = () => {
    if (!form) return;
    const data = fromForm(form);
    if (mode === "new") addEvent(data);
    else if (mode === "edit") updateEvent(stored.id, data);
    close();
  };

  const copyToMine = () => {
    const { id, calendarId, readOnly, recurring, url, ...rest } = editor.remote.source;
    openEvent({ draft: rest });
  };

  const title = shown?.mode === "remote" ? "Event" : shown?.mode === "new" ? "Create Event" : "Edit Event";

  return (
    <Modal open={!!mode && (mode === "remote" || !!form)} onClose={close} width={580} title={title}>
      {shown && (
        <>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={shown.mode} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="ee-wrap">
              {shown.mode === "remote" ? <RemoteDetails item={shown.remote} /> : shown.form && <EventForm form={shown.form} setForm={setForm} onSave={save} />}
            </motion.div>
          </AnimatePresence>
          <div className="modal-foot">
            {shown.mode === "remote" ? (
              <>
                {shown.remote.source.url && (
                  <button type="button" className="btn" onClick={() => api.openExternal(shown.remote.source.url)}>
                    open link
                  </button>
                )}
                <span className="spacer" />
                <button type="button" className="btn btn-dark" onClick={copyToMine} title="Make an editable copy in one of your own calendars">
                  copy to my calendar
                </button>
              </>
            ) : (
              <>
                {shown.mode === "edit" && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      const removed = deleteEvent(stored.id);
                      close();
                      if (removed) toast("event deleted", { label: "undo", fn: () => restoreEvent(removed) });
                    }}
                  >
                    delete
                  </button>
                )}
                <span className="spacer" />
                <button type="button" className="btn" onClick={close}>
                  cancel
                </button>
                <button type="button" className="btn btn-dark" onClick={save}>
                  {shown.mode === "new" ? "Add Event" : "save"}
                </button>
              </>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
