import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { formatDistanceToNow } from "date-fns";
import { useBloom } from "../../store/useBloom";
import { useUI } from "../../store/useUI";
import Popover from "../ui/Popover";
import Segmented from "../ui/Segmented";
import { Swatches } from "../ui/Fields";
import { Pencil, Plus } from "../ui/Doodles";
import { nextPaletteColor, textOn } from "../../lib/colors";

function EditCalendar({ cal, status, around, onDone }) {
  const updateCalendar = useBloom((s) => s.updateCalendar);
  const removeCalendar = useBloom((s) => s.removeCalendar);
  const restoreCalendar = useBloom((s) => s.restoreCalendar);
  const syncRemote = useBloom((s) => s.syncRemote);
  const remote = useBloom((s) => s.remote);
  const locals = useBloom((s) => s.calendars.filter((c) => c.type === "local").length);
  const toast = useUI((s) => s.toast);
  const lastLocal = cal.type === "local" && locals === 1;

  return (
    <div className="ce">
      <input
        className="field"
        value={cal.name}
        maxLength={40}
        onChange={(e) => updateCalendar(cal.id, { name: e.target.value, autoName: false })}
        onBlur={(e) => !e.target.value.trim() && updateCalendar(cal.id, { name: "untitled" })}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <div className="ce-label">colour</div>
      <Swatches value={cal.color} onChange={(c) => updateCalendar(cal.id, { color: c })} />
      {cal.type === "ical" && (
        <>
          <div className="ce-label">subscribed link</div>
          <div className="ce-url" title={cal.url}>
            {cal.url}
          </div>
          {status && !status.ok && <p className="ce-error">couldn't load this one: {status.error}</p>}
          {status?.ok && (
            <p className="ce-note">
              {status.count} events{remote.fetchedAt ? `, updated ${formatDistanceToNow(remote.fetchedAt)} ago` : ""}
            </p>
          )}
        </>
      )}
      <div className="ce-actions">
        {cal.type === "ical" && (
          <button type="button" className="btn btn-sm" onClick={() => syncRemote({ around, force: true })}>
            {remote.loading ? "loading..." : "refresh"}
          </button>
        )}
        <span className="spacer" />
        <button
          type="button"
          className="btn btn-sm btn-danger"
          disabled={lastLocal}
          title={lastLocal ? "Bloom needs at least one of your own calendars" : undefined}
          onClick={() => {
            const removed = removeCalendar(cal.id);
            onDone();
            if (removed) {
              const n = removed.events.length;
              toast(`removed "${cal.name}"${n ? ` and its ${n} event${n === 1 ? "" : "s"}` : ""}`, { label: "undo", fn: () => restoreCalendar(removed) });
            }
          }}
        >
          remove
        </button>
      </div>
      {cal.type === "local" && <p className="ce-note">{lastLocal ? "this is your only calendar, so it stays" : "your own calendar, events here are editable"}</p>}
    </div>
  );
}

function AddCalendar({ onDone }) {
  const calendars = useBloom((s) => s.calendars);
  const weekStartsOn = useBloom((s) => s.settings.weekStartsOn);
  const setSetting = useBloom((s) => s.setSetting);
  const addLocalCalendar = useBloom((s) => s.addLocalCalendar);
  const addSubscription = useBloom((s) => s.addSubscription);
  const [mode, setMode] = useState("make");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [color, setColor] = useState(() => nextPaletteColor(calendars.map((c) => c.color)));
  const [error, setError] = useState(null);
  const [shake, setShake] = useState(0);

  const submit = (e) => {
    e.preventDefault();
    if (mode === "make") {
      if (!name.trim()) return;
      addLocalCalendar(name, color);
    } else {
      if (!/^(https?|webcal):\/\/\S+/i.test(url.trim())) {
        setError("that link should start with https:// or webcal://");
        setShake((s) => s + 1);
        return;
      }
      addSubscription(url, color);
    }
    onDone();
  };

  return (
    <motion.form className="ce" onSubmit={submit} key={shake} animate={shake ? { x: [0, -8, 7, -5, 3, 0] } : {}} transition={{ duration: 0.35 }}>
      <div className="menu-title">add a calendar</div>
      <Segmented
        id="add-cal"
        onPaper
        value={mode}
        onChange={(m) => {
          setMode(m);
          setError(null);
        }}
        options={[
          { value: "make", label: "make my own" },
          { value: "link", label: "subscribe" },
        ]}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={mode} className="ce-body" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}>
          {mode === "make" ? (
            <input className="field" autoFocus placeholder="school, work, birthdays..." value={name} onChange={(e) => setName(e.target.value)} />
          ) : (
            <>
              <input className="field" autoFocus placeholder="Enter Calendar URL" value={url} onChange={(e) => setUrl(e.target.value)} />
              {error && <p className="ce-error">{error}</p>}
              <details className="ce-help">
                <summary>where do I find the link?</summary>
                <p>
                  <b>Apple:</b> Calendar → right-click a calendar → Share → Public Calendar → copy link.
                  <br />
                  <b>Google:</b> Settings → your calendar → "Secret address in iCal format".
                  <br />
                  <b>Outlook:</b> Settings → Shared calendars → Publish → ICS.
                </p>
              </details>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="ce-label">colour</div>
      <Swatches value={color} onChange={setColor} />
      <div className="ce-actions">
        <span className="ce-week">
          week starts on
          <button type="button" className="text-btn" onClick={() => setSetting("weekStartsOn", weekStartsOn ? 0 : 1)}>
            {weekStartsOn ? "monday" : "sunday"}
          </button>
        </span>
        <span className="spacer" />
        <button type="submit" className="btn btn-line btn-sm" disabled={mode === "make" ? !name.trim() : !url.trim()}>
          {mode === "make" ? "Create" : "Load"}
        </button>
      </div>
    </motion.form>
  );
}

function CalendarChip({ cal, status, around }) {
  const updateCalendar = useBloom((s) => s.updateCalendar);
  const [editing, setEditing] = useState(false);
  const ref = useRef(null);
  const broken = status && !status.ok;

  return (
    <motion.div layout ref={ref} className="cal-chip-wrap" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
      <motion.button
        type="button"
        className={`cal-chip ${cal.enabled ? "is-on" : ""}`}
        style={{ "--c": cal.color, "--t": textOn(cal.color) }}
        whileTap={{ scale: 0.9 }}
        title={cal.enabled ? `Hide ${cal.name}` : `Show ${cal.name}`}
        onClick={() => updateCalendar(cal.id, { enabled: !cal.enabled })}
      >
        <span className="cal-chip-dot" />
        {cal.name}
        {broken && <span className="cal-chip-bang">!</span>}
      </motion.button>
      <button type="button" className="cal-chip-edit" title={`Edit ${cal.name}`} onClick={() => setEditing((o) => !o)}>
        <Pencil size={13} />
      </button>
      <Popover open={editing} onClose={() => setEditing(false)} anchorRef={ref}>
        <EditCalendar cal={cal} status={status} around={around} onDone={() => setEditing(false)} />
      </Popover>
    </motion.div>
  );
}

/** Every calendar as a chip: click to show/hide, pencil to edit, "+ calendar" to add. */
export default function CalendarStrip({ around }) {
  const calendars = useBloom((s) => s.calendars);
  const remote = useBloom((s) => s.remote);
  const showTasks = useBloom((s) => s.settings.showTasksOnCalendar);
  const setSetting = useBloom((s) => s.setSetting);
  const [adding, setAdding] = useState(false);
  const addRef = useRef(null);

  return (
    <div className="cal-strip">
      <AnimatePresence initial={false}>
        {calendars.map((c) => (
          <CalendarChip key={c.id} cal={c} status={remote.status[c.id]} around={around} />
        ))}
      </AnimatePresence>
      <motion.button
        type="button"
        className={`cal-chip todo-chip ${showTasks ? "is-on" : ""}`}
        whileTap={{ scale: 0.9 }}
        title="Show to-dos with a due date on the calendar"
        onClick={() => setSetting("showTasksOnCalendar", !showTasks)}
      >
        <span className="cal-chip-dot" />
        to-dos
      </motion.button>
      <button type="button" ref={addRef} className="cal-chip add-chip" onClick={() => setAdding((o) => !o)}>
        <Plus size={14} /> calendar
      </button>
      <Popover open={adding} onClose={() => setAdding(false)} anchorRef={addRef}>
        <AddCalendar onDone={() => setAdding(false)} />
      </Popover>
      <AnimatePresence>
        {remote.loading && (
          <motion.span className="cal-sync" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            syncing...
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
