import { memo, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import Checkbox from "../ui/Checkbox";
import { Cross } from "../ui/Doodles";
import { NO_LABEL_COLOR, useBloom } from "../../store/useBloom";
import { useUI } from "../../store/useUI";
import { dueLabel, isOverdue } from "../../lib/dates";
import { textOn } from "../../lib/colors";
import { playComplete } from "../../lib/sound";

export const TASK_MIME = "application/x-bloom-task";

function TaskItem({ task, label }) {
  const setTaskDone = useBloom((s) => s.setTaskDone);
  const deleteTask = useBloom((s) => s.deleteTask);
  const restoreTask = useBloom((s) => s.restoreTask);
  const openTask = useUI((s) => s.openTask);
  const toast = useUI((s) => s.toast);
  const [completing, setCompleting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const finishTimer = useRef(null);
  useEffect(() => () => clearTimeout(finishTimer.current), []);

  const done = task.done || completing;
  const color = label?.color || NO_LABEL_COLOR;
  const ink = textOn(color);
  const overdue = isOverdue(task);
  const subDone = task.subtasks.filter((s) => s.done).length;

  const toggle = (value) => {
    if (value) {
      setCompleting(true);
      playComplete();
      // Let the tick and strike-through play before the card leaves the list.
      finishTimer.current = setTimeout(() => {
        setTaskDone(task.id, true);
        setCompleting(false);
        toast(`done: ${task.title}`, { label: "undo", fn: () => setTaskDone(task.id, false) });
      }, 700);
    } else if (completing) {
      // Changed your mind mid-strike: just cancel it.
      clearTimeout(finishTimer.current);
      setCompleting(false);
    } else {
      setTaskDone(task.id, false);
    }
  };

  const remove = (e) => {
    e.stopPropagation();
    const removed = deleteTask(task.id);
    if (removed) toast("to-do deleted", { label: "undo", fn: () => restoreTask(removed) });
  };

  const meta = [];
  if (task.priority) meta.push(<span key="p" className="meta prio">{"!".repeat(task.priority)}</span>);
  if (task.due) meta.push(<span key="d" className={`meta ${overdue ? "is-late" : ""}`}>{overdue ? "late · " : ""}{dueLabel(task).toLowerCase()}</span>);
  if (task.subtasks.length) meta.push(<span key="s" className="meta">{subDone}/{task.subtasks.length} steps</span>);
  if (label) meta.push(<span key="l" className="meta">{label.name}</span>);
  if (task.notes) meta.push(<span key="n" className="meta">+ notes</span>);

  return (
    <motion.div
      className="task-wrap"
      layout="position"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.28, ease: [0.55, 0, 0.45, 1] } }}
      transition={{ type: "spring", stiffness: 500, damping: 38, opacity: { duration: 0.2 } }}
    >
      <motion.div
        className="task-bounce"
        initial={{ y: -12, scale: 0.95 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 14 }}
        whileHover={{ scale: 1.03 }}
      >
      {/* native HTML drag lives on a plain div: motion components reserve onDragStart */}
      <div
        className={`task ${done ? "is-done" : ""} ${dragging ? "is-dragging" : ""}`}
        style={{ "--c": color, "--t": ink }}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(TASK_MIME, task.id);
          e.dataTransfer.effectAllowed = "move";
          setDragging(true);
        }}
        onDragEnd={() => setDragging(false)}
        onClick={() => openTask(task.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && openTask(task.id)}
      >
        <Checkbox checked={done} onChange={toggle} color={ink} markColor={color} burst={ink} label={`Finish ${task.title}`} />
        <div className="task-body">
          <div className="task-title">
            <span>{task.title}</span>
          </div>
          {meta.length > 0 && <div className="task-meta">{meta}</div>}
        </div>
        <button type="button" className="task-x" title="Delete" onClick={remove}>
          <Cross size={15} />
        </button>
      </div>
      </motion.div>
    </motion.div>
  );
}

export default memo(TaskItem);
