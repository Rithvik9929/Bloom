import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { startOfDay } from "date-fns";
import { useBloom } from "../../store/useBloom";
import { buildItems, getRange, rangeTitle, step } from "../../lib/calendar";
import { toKey } from "../../lib/dates";
import { useShortcuts } from "../../lib/hooks";
import Segmented from "../ui/Segmented";
import { ChevronLeft, ChevronRight, Plus } from "../ui/Doodles";
import MonthView from "./MonthView";
import TimeGridView from "./TimeGridView";
import AgendaView from "./AgendaView";
import CalendarStrip from "./CalendarStrip";
import { newEventDraft } from "./shared";

const VIEW_OPTIONS = [
  { value: "month", label: "month", title: "Month (M)" },
  { value: "week", label: "week", title: "Week (W)" },
  { value: "day", label: "day", title: "Day (D)" },
  { value: "agenda", label: "list", title: "List (A)" },
];

const HEADINGS = {
  month: "overview for this month . . .",
  week: "your week at a glance . . .",
  day: "one day at a time . . .",
  agenda: "what's coming up . . .",
};

const slide = {
  enter: (d) => ({ opacity: 0, x: d * 56, rotate: d * 0.6 }),
  center: { opacity: 1, x: 0, rotate: 0 },
  exit: (d) => ({ opacity: 0, x: d * -56, rotate: d * -0.6 }),
};

function useCalendarItems() {
  const events = useBloom((s) => s.events);
  const remoteEvents = useBloom((s) => s.remote.events);
  const calendars = useBloom((s) => s.calendars);
  const tasks = useBloom((s) => s.tasks);
  const labels = useBloom((s) => s.labels);
  const settings = useBloom((s) => s.settings);
  return useMemo(
    () => buildItems({ events, remoteEvents, calendars, tasks, labels, settings }),
    [events, remoteEvents, calendars, tasks, labels, settings]
  );
}

export default function CalendarPanel() {
  const view = useBloom((s) => s.settings.calendarView);
  const weekStartsOn = useBloom((s) => s.settings.weekStartsOn);
  const setSetting = useBloom((s) => s.setSetting);
  const calendars = useBloom((s) => s.calendars);
  const syncRemote = useBloom((s) => s.syncRemote);
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [dir, setDir] = useState(0);

  const items = useCalendarItems();
  const range = useMemo(() => getRange(view, cursor, weekStartsOn), [view, cursor, weekStartsOn]);
  const title = rangeTitle(view, cursor, range);

  // Keep subscribed calendars fresh around wherever you're looking.
  const calKey = calendars
    .filter((c) => c.type === "ical")
    .map((c) => c.id + c.url)
    .join("|");
  const monthKey = `${cursor.getFullYear()}-${cursor.getMonth()}`;
  useEffect(() => {
    syncRemote({ around: cursor });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calKey, monthKey]);
  useEffect(() => {
    const id = setInterval(() => syncRemote({ around: cursor, force: true }), 10 * 60_000);
    return () => clearInterval(id);
  }, [cursor, syncRemote]);

  const go = (d) => {
    setDir(d);
    setCursor((c) => step(view, c, d));
  };
  const goToday = () => {
    const today = startOfDay(new Date());
    setDir(today > cursor ? 1 : today < cursor ? -1 : 0);
    setCursor(today);
  };
  const changeView = (v) => {
    setDir(0);
    setSetting("calendarView", v);
  };
  const openDay = (day) => {
    setDir(0);
    setCursor(startOfDay(day));
    setSetting("calendarView", "day");
  };
  const newEvent = () => {
    const today = toKey(new Date());
    const inRange = range.days.some((d) => toKey(d) === today);
    newEventDraft(inRange || view === "month" ? new Date() : cursor);
  };

  useShortcuts({
    t: goToday,
    ArrowLeft: () => go(-1),
    ArrowRight: () => go(1),
    m: () => changeView("month"),
    w: () => changeView("week"),
    d: () => changeView("day"),
    a: () => changeView("agenda"),
    e: newEvent,
  });

  const viewKey = `${view}:${toKey(range.start)}`;

  return (
    <div className="cal">
      <header className="cal-top">
        <AnimatePresence mode="wait" initial={false}>
          <motion.h2 key={view} className="cal-heading" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}>
            {HEADINGS[view]}
          </motion.h2>
        </AnimatePresence>
        <Segmented id="cal-view" className="cal-views" value={view} onChange={changeView} options={VIEW_OPTIONS} />
      </header>

      <div className="paper cal-paper">
        <div className="cal-toolbar">
          <div className="cal-title">
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.h3
                key={title.main + title.sub}
                initial={{ opacity: 0, y: dir ? dir * 16 : 8, rotate: dir * -2 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                exit={{ opacity: 0, y: dir ? dir * -16 : -8 }}
                transition={{ type: "spring", stiffness: 420, damping: 26 }}
              >
                {title.main} <span>{title.sub}</span>
              </motion.h3>
            </AnimatePresence>
          </div>
          <div className="cal-controls">
            <button type="button" className="btn btn-dark btn-sm" onClick={goToday} title="Today (T)">
              today
            </button>
            <motion.button whileTap={{ x: -3 }} type="button" className="btn btn-dark btn-sm btn-round" onClick={() => go(-1)} aria-label="Previous" title="Previous (←)">
              <ChevronLeft size={16} />
            </motion.button>
            <motion.button whileTap={{ x: 3 }} type="button" className="btn btn-dark btn-sm btn-round" onClick={() => go(1)} aria-label="Next" title="Next (→)">
              <ChevronRight size={16} />
            </motion.button>
            <button type="button" className="btn btn-sm" onClick={newEvent} title="New event (E)">
              <Plus size={15} /> event
            </button>
          </div>
        </div>

        <CalendarStrip around={cursor} />

        <div className="cal-stage">
          <AnimatePresence initial={false} custom={dir}>
            <motion.div
              key={viewKey}
              className="cal-view"
              custom={dir}
              variants={slide}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ x: { type: "spring", stiffness: 380, damping: 34 }, rotate: { type: "spring", stiffness: 380, damping: 34 }, opacity: { duration: 0.2 } }}
            >
              {view === "month" && <MonthView range={range} cursor={cursor} items={items} onOpenDay={openDay} />}
              {(view === "week" || view === "day") && <TimeGridView range={range} items={items} onOpenDay={openDay} />}
              {view === "agenda" && <AgendaView range={range} items={items} onOpenDay={openDay} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
