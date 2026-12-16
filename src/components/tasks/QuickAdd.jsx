import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { useBloom } from "../../store/useBloom";
import { useUI } from "../../store/useUI";
import { parseQuickAdd } from "../../lib/parse";
import { addDaysKey, todayKey } from "../../lib/dates";
import { textOn } from "../../lib/colors";
import { play } from "../../lib/sound";
import { Expand, Plus } from "../ui/Doodles";

/**
 * The big white "Add To-do Item" pill. Click it and it turns into a text box
 * that understands "essay fri 3pm !high #school".
 */
export default function QuickAdd({ filter, labelId }) {
  const labels = useBloom((s) => s.labels);
  const addTask = useBloom((s) => s.addTask);
  const newTaskDraft = useUI((s) => s.newTaskDraft);
  const focusSignal = useUI((s) => s.quickAddFocus);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [added, setAdded] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!focusSignal) return;
    setOpen(true);
    inputRef.current?.focus();
  }, [focusSignal]);

  const parsed = useMemo(() => parseQuickAdd(text, labels), [text, labels]);

  // Adding while looking at "today" should land in today, not vanish into "all".
  const fields = () => ({
    title: parsed.title,
    due: parsed.due ?? (filter === "today" ? todayKey() : filter === "upcoming" ? addDaysKey(todayKey(), 1) : null),
    dueTime: parsed.dueTime,
    priority: parsed.priority,
    labelId: parsed.labelId ?? labelId,
  });

  const [shell, animateShell] = useAnimate();

  const submit = (e) => {
    e.preventDefault();
    if (!parsed.title) {
      // Nothing typed yet: a little shake, and keep the box open.
      if (shell.current) animateShell(shell.current, { x: [0, -7, 6, -4, 2, 0] }, { duration: 0.3 });
      inputRef.current?.focus();
      return;
    }
    addTask(fields());
    play("add");
    setText("");
    setAdded((n) => n + 1);
  };

  const close = () => {
    setText("");
    setOpen(false);
  };

  // Only one element ever lives here (no exit animations), so nothing invisible
  // can sit on top of the button and swallow clicks.
  return (
    <div className="addbar">
      {!open ? (
        <motion.button
          key="pill"
          type="button"
          className="add-big"
          onClick={() => setOpen(true)}
          initial={false}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.97, y: 3 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
        >
          Add To-do Item
        </motion.button>
      ) : (
        <motion.form
          key="form"
          ref={shell}
          className="add-open"
          onSubmit={submit}
          initial={{ scaleX: 0.96, opacity: 0.6 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          onBlur={(e) => {
            // Close when focus leaves the whole bar with nothing typed.
            if (!text && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
          }}
        >
          <input
            ref={inputRef}
            autoFocus
            value={text}
            placeholder="what needs doing?"
            aria-label="New to-do"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && close()}
          />
          <button
            type="button"
            className="add-icon"
            title="Add with all the details"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              newTaskDraft(fields());
              close();
            }}
          >
            <Expand size={17} />
          </button>
          <motion.button
            key={added}
            type="submit"
            className="add-icon add-go"
            title="Add (Enter)"
            onMouseDown={(e) => e.preventDefault()}
            initial={added ? { rotate: -90, scale: 1.3 } : false}
            animate={{ rotate: 0, scale: 1 }}
          >
            <Plus size={20} />
          </motion.button>
        </motion.form>
      )}

      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="add-hints" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <div className="add-hints-inner">
              {parsed.tokens.length ? (
                <AnimatePresence initial={false} mode="popLayout">
                  {parsed.tokens.map((t) => (
                    <motion.span
                      layout
                      key={t.type}
                      className="add-token"
                      style={t.color ? { background: t.color, color: textOn(t.color) } : undefined}
                      initial={{ scale: 0.4, opacity: 0, rotate: -8 }}
                      animate={{ scale: 1, opacity: 1, rotate: 0 }}
                      exit={{ scale: 0.4, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 520, damping: 20 }}
                    >
                      {t.type === "priority" ? `${"!".repeat(t.value)} ${t.label.split(" ")[0].toLowerCase()}` : t.label.toLowerCase()}
                    </motion.span>
                  ))}
                </AnimatePresence>
              ) : (
                <span className="add-tip">try: essay fri 3pm !high #{(labels[0]?.name || "school").replace(/\s+/g, "").toLowerCase()}</span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
