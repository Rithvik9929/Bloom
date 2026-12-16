import { useRef, useState } from "react";
import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { format } from "date-fns";
import Modal from "../ui/Modal";
import Popover from "../ui/Popover";
import Checkbox from "../ui/Checkbox";
import { DateField, TimeField } from "../ui/Fields";
import { Cross, Plus } from "../ui/Doodles";
import LabelManager from "./LabelManager";
import { NO_LABEL_COLOR, newTask, uid, useBloom } from "../../store/useBloom";
import { useUI } from "../../store/useUI";
import { addDaysKey, todayKey } from "../../lib/dates";
import { PRIORITIES, textOn } from "../../lib/colors";
import { useAutosize } from "../../lib/hooks";
import { play, playComplete } from "../../lib/sound";

function AutoTextarea({ value, className, ...props }) {
  const ref = useAutosize(value);
  return <textarea ref={ref} rows={1} value={value} className={className} {...props} />;
}

function Row({ label, children }) {
  return (
    <div className="te-row">
      <span className="te-row-label">{label}</span>
      <div className="te-row-value">{children}</div>
    </div>
  );
}

function Pill({ active, onClick, children, ...rest }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.9 }} className={`field-pill ${active ? "is-active" : ""}`} onClick={onClick} {...rest}>
      {children}
    </motion.button>
  );
}

function DueControl({ value, patch }) {
  const today = todayKey();
  const quick = [
    { key: today, label: "today" },
    { key: addDaysKey(today, 1), label: "tomorrow" },
    { key: addDaysKey(today, 7), label: "next week" },
  ];
  const isQuick = quick.some((q) => q.key === value.due);
  return (
    <div className="te-wrap">
      {quick.map((q) => (
        <Pill key={q.label} active={value.due === q.key} onClick={() => patch(value.due === q.key ? { due: null, dueTime: null } : { due: q.key })}>
          {q.label}
        </Pill>
      ))}
      <DateField value={isQuick ? null : value.due} placeholder="pick a day" className={`field-pill ${value.due && !isQuick ? "is-active" : ""}`} onChange={(k) => patch({ due: k })} />
      <AnimatePresence initial={false}>
        {value.due && (
          <motion.span className="te-time" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
            at
            <TimeField value={value.dueTime} placeholder="any time" onChange={(t) => patch({ dueTime: t })} />
            {value.dueTime && (
              <button type="button" className="te-mini-x" title="Remove time" onClick={() => patch({ dueTime: null })}>
                <Cross size={12} />
              </button>
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

function LabelSelect({ value, patch }) {
  const labels = useBloom((s) => s.labels);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  return (
    <div className="te-wrap">
      {labels.map((l) => (
        <motion.button
          type="button"
          key={l.id}
          whileTap={{ scale: 0.9 }}
          animate={{ scale: value.labelId === l.id ? 1.08 : 1 }}
          className={`te-label ${value.labelId === l.id ? "is-active" : ""}`}
          style={{ background: l.color, color: textOn(l.color) }}
          onClick={() => patch({ labelId: value.labelId === l.id ? null : l.id })}
        >
          {l.name}
        </motion.button>
      ))}
      <button type="button" ref={ref} className="text-btn" onClick={() => setOpen((o) => !o)}>
        + new label
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref}>
        <LabelManager />
      </Popover>
    </div>
  );
}

function SubtaskRow({ sub, onChange, onRemove, onEnter }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={sub}
      dragListener={false}
      dragControls={controls}
      className={`st-item ${sub.done ? "is-done" : ""}`}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      whileDrag={{ scale: 1.03, rotate: -1 }}
    >
      <span className="st-grip" title="Drag to reorder" onPointerDown={(e) => controls.start(e)}>
        ⋮⋮
      </span>
      <Checkbox square size={20} color="var(--peony)" markColor="#fff" checked={sub.done} onChange={(v) => onChange({ done: v })} label={sub.title} />
      <input
        className="st-input"
        value={sub.title}
        data-subtask={sub.id}
        onChange={(e) => onChange({ title: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onEnter();
          }
          if (e.key === "Backspace" && !sub.title) {
            e.preventDefault();
            onRemove();
          }
        }}
      />
      <button type="button" className="te-mini-x st-remove" title="Remove" onClick={onRemove}>
        <Cross size={12} />
      </button>
    </Reorder.Item>
  );
}

function Subtasks({ value, patch }) {
  const [draft, setDraft] = useState("");
  const addRef = useRef(null);
  const subs = value.subtasks;
  const done = subs.filter((s) => s.done).length;
  const setSubs = (next) => patch({ subtasks: next });

  const add = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setSubs([...subs, { id: uid(), title: draft.trim(), done: false }]);
    setDraft("");
    play("add");
  };

  return (
    <div className="st-card">
      <div className="st-head">
        <span>steps</span>
        {subs.length > 0 && (
          <span className="st-count">
            {done} of {subs.length}
          </span>
        )}
      </div>
      {subs.length > 0 && (
        <div className="st-bar">
          <motion.span animate={{ width: `${(done / subs.length) * 100}%` }} transition={{ type: "spring", stiffness: 160, damping: 18 }} />
        </div>
      )}
      <Reorder.Group axis="y" values={subs} onReorder={setSubs} className="st-list">
        <AnimatePresence initial={false}>
          {subs.map((s) => (
            <SubtaskRow
              key={s.id}
              sub={s}
              onChange={(p) => {
                if (p.done) playComplete();
                setSubs(subs.map((x) => (x.id === s.id ? { ...x, ...p } : x)));
              }}
              onRemove={() => {
                const i = subs.findIndex((x) => x.id === s.id);
                setSubs(subs.filter((x) => x.id !== s.id));
                requestAnimationFrame(() => {
                  const prev = subs[i - 1];
                  if (prev) document.querySelector(`[data-subtask="${prev.id}"]`)?.focus();
                  else addRef.current?.focus();
                });
              }}
              onEnter={() => addRef.current?.focus()}
            />
          ))}
        </AnimatePresence>
      </Reorder.Group>
      <form className="st-add" onSubmit={add}>
        <Plus size={16} />
        <input ref={addRef} placeholder="add a step..." value={draft} onChange={(e) => setDraft(e.target.value)} />
      </form>
    </div>
  );
}

function TaskForm({ value, patch, isNew, onDone }) {
  const labels = useBloom((s) => s.labels);
  const label = labels.find((l) => l.id === value.labelId);
  const color = label?.color || NO_LABEL_COLOR;

  return (
    <div className="modal-body te">
      <div className="te-top">
        <Checkbox
          size={30}
          color="#fff"
          markColor={color}
          burst="#fff"
          checked={value.done}
          label="Done"
          onChange={(v) => {
            if (v) playComplete();
            patch({ done: v, doneAt: v ? Date.now() : null });
          }}
        />
        <AutoTextarea
          className={`te-title ${value.done ? "is-done" : ""}`}
          value={value.title}
          placeholder="what needs doing?"
          autoFocus={isNew}
          onChange={(e) => patch({ title: e.target.value.replace(/\n/g, " ") })}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (isNew) onDone();
              else e.currentTarget.blur();
            }
          }}
        />
      </div>
      <AutoTextarea className="te-notes" value={value.notes} placeholder="notes, links, little thoughts..." onChange={(e) => patch({ notes: e.target.value })} />

      <Row label="due">
        <DueControl value={value} patch={patch} />
      </Row>
      <Row label="label">
        <LabelSelect value={value} patch={patch} />
      </Row>
      <Row label="priority">
        <div className="te-wrap">
          {PRIORITIES.map((p) => (
            <Pill key={p.value} active={value.priority === p.value} onClick={() => patch({ priority: p.value })}>
              {p.mark ? `${p.mark} ${p.label}` : p.label}
            </Pill>
          ))}
        </div>
      </Row>

      <Subtasks value={value} patch={patch} />
    </div>
  );
}

export default function TaskEditor() {
  const editor = useUI((s) => s.taskEditor);
  const close = useUI((s) => s.closeTaskEditor);
  const toast = useUI((s) => s.toast);
  const task = useBloom((s) => (editor?.id ? s.tasks.find((t) => t.id === editor.id) : null));
  const updateTask = useBloom((s) => s.updateTask);
  const addTask = useBloom((s) => s.addTask);
  const deleteTask = useBloom((s) => s.deleteTask);
  const restoreTask = useBloom((s) => s.restoreTask);

  // New to-dos are a local draft until "Add Task"; existing ones save as you type.
  const [draft, setDraft] = useState(null);
  const draftKey = useRef(null);
  if (editor?.draft && draftKey.current !== editor) {
    draftKey.current = editor;
    setDraft(newTask(editor.draft));
  }

  // Keep showing the last content while the window animates away.
  const last = useRef(null);
  const isNew = !!editor?.draft;
  const current = editor ? (isNew ? draft : task) : null;
  if (current) last.current = { value: current, isNew };
  const shown = current ? { value: current, isNew } : last.current;
  const open = !!editor && !!current;

  const patch = (p) => {
    if (isNew) setDraft((d) => ({ ...d, ...p }));
    else if (task) updateTask(task.id, p);
  };

  const create = () => {
    if (!draft?.title.trim()) return;
    const { id, createdAt, ...rest } = draft;
    addTask({ ...rest, title: draft.title.trim() });
    play("add");
    close();
  };

  const handleClose = () => {
    if (!isNew && task && !task.title.trim()) updateTask(task.id, { title: "untitled" });
    close();
  };

  return (
    <Modal open={open} onClose={handleClose} width={620} title={shown?.isNew ? "Create To-do Item" : "Edit To-do Item"}>
      {shown && (
        <>
          <TaskForm value={shown.value} patch={patch} isNew={shown.isNew} onDone={create} />
          <div className="modal-foot">
            {!shown.isNew && <span className="te-created">made {format(new Date(shown.value.createdAt), "MMM d")}</span>}
            <span className="spacer" />
            {!shown.isNew && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  const removed = deleteTask(shown.value.id);
                  close();
                  if (removed) toast("to-do deleted", { label: "undo", fn: () => restoreTask(removed) });
                }}
              >
                delete
              </button>
            )}
            {shown.isNew ? (
              <>
                <button type="button" className="btn" onClick={close}>
                  cancel
                </button>
                <button type="button" className="btn btn-dark" disabled={!shown.value.title.trim()} onClick={create}>
                  Add Task
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-dark" onClick={handleClose}>
                done
              </button>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
