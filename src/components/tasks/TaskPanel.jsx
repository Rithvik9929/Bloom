import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useBloom } from "../../store/useBloom";
import { useUI } from "../../store/useUI";
import { countTasks, groupTasks } from "../../lib/tasks";
import { useHScroll, useNow, useShortcuts } from "../../lib/hooks";
import { api } from "../../lib/api";
import { textOn } from "../../lib/colors";
import Segmented from "../ui/Segmented";
import Popover from "../ui/Popover";
import { Heart, Squiggle } from "../ui/Doodles";
import QuickAdd from "./QuickAdd";
import TaskItem from "./TaskItem";
import LabelManager from "./LabelManager";
import logo from "../../assets/bloom-logo.png";

const FILTERS = ["today", "upcoming", "all", "done"];

const EMPTY = {
  today: "nothing due today <3",
  upcoming: "nothing coming up yet",
  all: "no to-dos yet, add one up top!",
  done: "nothing finished yet",
};

function EmptyState({ filter }) {
  return (
    <motion.div className="empty" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
      <motion.div className="empty-bubble" animate={{ rotate: [0, 8, -6, 0] }} transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}>
        <img src={logo} alt="" />
      </motion.div>
      <p>{EMPTY[filter]}</p>
    </motion.div>
  );
}

function SendToReminders() {
  const send = useBloom((s) => s.sendToReminders);
  const toast = useUI((s) => s.toast);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (api.platform !== "darwin") {
      toast("Apple Reminders only works in the Mac version of Bloom");
      return;
    }
    setBusy(true);
    const res = await send();
    setBusy(false);
    if (!res.ok) toast(res.error);
    else if (res.failed) toast(`sent ${res.sent}, ${res.failed} didn't make it: ${res.error}`);
    else if (res.sent === 0 && !res.ticked) toast("no open to-dos to send");
    else {
      const parts = [];
      if (res.sent) parts.push(`sent ${res.sent} to-do${res.sent === 1 ? "" : "s"} to Apple Reminders`);
      if (res.ticked) parts.push(`${res.ticked} already done there, so ticked off here too`);
      toast(parts.join(" · "));
    }
  };

  return (
    <button type="button" className="btn btn-sm" onClick={run} disabled={busy} title="Copies your open to-dos into Apple Reminders. Sending again updates them instead of making duplicates.">
      {busy ? (
        <>
          <motion.span style={{ display: "grid" }} animate={{ scale: [1, 1.35, 1] }} transition={{ repeat: Infinity, duration: 0.7 }}>
            <Heart size={14} />
          </motion.span>
          sending...
        </>
      ) : (
        "send to Apple Reminders"
      )}
    </button>
  );
}

export default function TaskPanel() {
  const tasks = useBloom((s) => s.tasks);
  const labels = useBloom((s) => s.labels);
  const filter = useBloom((s) => s.settings.taskFilter);
  const setSetting = useBloom((s) => s.setSetting);
  const clearCompleted = useBloom((s) => s.clearCompleted);
  const toast = useUI((s) => s.toast);
  const focusQuickAdd = useUI((s) => s.focusQuickAdd);
  const [labelId, setLabelId] = useState(null);
  const [labelsOpen, setLabelsOpen] = useState(false);
  const labelsBtn = useRef(null);
  const now = useNow();

  useShortcuts({ n: focusQuickAdd });

  const [labelStrip, labelFade] = useHScroll([labels]);
  // If the label you're filtering by gets deleted, go back to everything.
  useEffect(() => {
    if (labelId && !labels.some((l) => l.id === labelId)) setLabelId(null);
  }, [labels, labelId]);
  const pickLabel = (id, el) => {
    setLabelId(id);
    el?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
  };

  const labelMap = useMemo(() => Object.fromEntries(labels.map((l) => [l.id, l])), [labels]);
  const groups = useMemo(() => groupTasks(tasks, filter, labelId, now), [tasks, filter, labelId, now]);
  const counts = useMemo(() => countTasks(tasks, now), [tasks, now]);

  const dir = useRef(0);
  const prevFilter = useRef(filter);
  if (prevFilter.current !== filter) {
    dir.current = FILTERS.indexOf(filter) > FILTERS.indexOf(prevFilter.current) ? 1 : -1;
    prevFilter.current = filter;
  }

  return (
    <div className="tp">
      <QuickAdd filter={filter} labelId={labelId} />

      <Segmented
        id="task-filter"
        className="tp-tabs"
        value={filter}
        onChange={(f) => setSetting("taskFilter", f)}
        options={[
          { value: "today", label: "today", count: counts.today },
          { value: "upcoming", label: "upcoming", count: counts.upcoming },
          { value: "all", label: "all" },
          { value: "done", label: "done" },
        ]}
      />

      <div className="label-bar">
        <div className={`label-scroll ${labelFade}`} ref={labelStrip}>
          <button type="button" className={`label-chip ${!labelId ? "is-active" : ""}`} onClick={(e) => pickLabel(null, e.currentTarget)}>
            everything
          </button>
          {labels.map((l) => (
            <button
              type="button"
              key={l.id}
              className={`label-chip ${labelId === l.id ? "is-active" : ""}`}
              style={{ "--c": l.color, "--t": textOn(l.color) }}
              onClick={(e) => pickLabel(labelId === l.id ? null : l.id, e.currentTarget)}
            >
              {l.name}
            </button>
          ))}
        </div>
        <button type="button" ref={labelsBtn} className="text-btn on-berry" onClick={() => setLabelsOpen((o) => !o)}>
          labels
        </button>
        <Popover open={labelsOpen} onClose={() => setLabelsOpen(false)} anchorRef={labelsBtn} align="end">
          <LabelManager />
        </Popover>
      </div>

      <div className="paper tp-list">
        <AnimatePresence mode="wait" initial={false} custom={dir.current}>
          <motion.div
            key={filter + (labelId || "")}
            custom={dir.current}
            variants={{
              in: (d) => ({ opacity: 0, x: d * 30 }),
              show: { opacity: 1, x: 0 },
              out: (d) => ({ opacity: 0, x: d * -30 }),
            }}
            initial="in"
            animate="show"
            exit="out"
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
          >
            <AnimatePresence initial={false}>
              {groups.map((g) => (
                <motion.section key={g.id} layout="position" className="tp-group" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <h3 className={`tp-group-title ${g.tone === "danger" ? "is-late" : ""}`}>
                    <span className="squiggle">
                      {g.title.toLowerCase()}
                      <Squiggle />
                    </span>
                    <span className="count">{g.items.length}</span>
                  </h3>
                  <AnimatePresence initial={false}>
                    {g.items.map((t) => (
                      <TaskItem key={t.id} task={t} label={labelMap[t.labelId]} />
                    ))}
                  </AnimatePresence>
                </motion.section>
              ))}
            </AnimatePresence>
            {groups.length === 0 && <EmptyState filter={filter} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="tp-foot">
        <SendToReminders />
        <AnimatePresence>
          {filter === "done" && groups.length > 0 && (
            <motion.button
              type="button"
              className="text-btn on-berry"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              onClick={() => {
                const removed = clearCompleted();
                toast(`cleared ${removed.length} finished to-do${removed.length === 1 ? "" : "s"}`, {
                  label: "undo",
                  fn: () => useBloom.setState((s) => ({ tasks: [...s.tasks, ...removed] })),
                });
              }}
            >
              clear done
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
