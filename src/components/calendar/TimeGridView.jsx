import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { format } from "date-fns";
import { itemsForDays, layoutDay } from "../../lib/calendar";
import { formatClock, formatTime, minutesToHHMM, toKey } from "../../lib/dates";
import { useNow } from "../../lib/hooks";
import Checkbox from "../ui/Checkbox";
import { Heart } from "../ui/Doodles";
import { textOn } from "../../lib/colors";
import { ItemPill, newEventDraft, openItem, startItemDrag, toggleTaskItem, useDayDrop } from "./shared";

const HOUR = 52;
const SNAP = 15;

function minutesFromEvent(e, el) {
  const rect = el.getBoundingClientRect();
  const raw = ((e.clientY - rect.top) / HOUR) * 60;
  return Math.max(0, Math.min(24 * 60 - SNAP, Math.floor(raw / SNAP) * SNAP));
}

function Block({ block }) {
  const { item, top, bottom, col, cols } = block;
  const height = ((bottom - top) / 60) * HOUR - 2;
  const isTask = item.kind === "task";
  return (
    // A plain div: motion components swallow onDragStart, and native drag is needed here.
    <div
      className={`tg-event ${isTask ? "is-task" : ""} ${item.done ? "is-done" : ""}`}
      style={{
        "--c": item.color,
        "--t": textOn(item.color),
        top: (top / 60) * HOUR + 1,
        height: Math.max(18, height),
        left: `calc(${(col / cols) * 100}% + 2px)`,
        width: `calc(${100 / cols}% - 5px)`,
      }}
      draggable={!item.readOnly}
      onDragStart={(e) => startItemDrag(e, item)}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => openItem(item)}
      title={item.title}
    >
      <div className="tg-ev-title">
        {isTask && <Checkbox size={14} color="var(--t)" markColor={item.color} checked={item.done} onChange={(v) => toggleTaskItem(item, v)} label={item.title} />}
        <span>{item.title}</span>
      </div>
      {height > 34 && !isTask && (
        <div className="tg-ev-time">
          {formatClock(item.start)} – {formatClock(item.end)}
        </div>
      )}
      {height > 54 && item.location && <div className="tg-ev-loc">{item.location}</div>}
    </div>
  );
}

function DayColumn({ day, items, isToday, nowMin }) {
  const colRef = useRef(null);
  const drag = useRef(null);
  const [sel, setSel] = useState(null);
  const blocks = useMemo(() => layoutDay(items, day), [items, day]);
  const { over, dropProps } = useDayDrop(day, (e) => minutesFromEvent(e, colRef.current));

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    const m = minutesFromEvent(e, colRef.current);
    drag.current = { anchor: m, moved: false };
    setSel({ a: m, b: m + 60 });
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const m = minutesFromEvent(e, colRef.current);
    const { anchor } = drag.current;
    if (m !== anchor) drag.current.moved = true;
    if (!drag.current.moved) return;
    setSel(m >= anchor ? { a: anchor, b: m + SNAP } : { a: m, b: anchor + SNAP });
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    const range = sel;
    drag.current = null;
    setSel(null);
    if (range) newEventDraft(day, range.a, Math.min(range.b, 24 * 60 - 1));
  };

  return (
    <div
      ref={colRef}
      className={`tg-col ${isToday ? "is-today" : ""} ${over ? "is-over" : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null;
        setSel(null);
      }}
      {...dropProps}
    >
      {blocks.map((b) => (
        <Block key={b.item.id} block={b} />
      ))}
      {sel && (
        <motion.div
          className="tg-sel"
          style={{ top: (sel.a / 60) * HOUR, height: ((sel.b - sel.a) / 60) * HOUR }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {formatTime(minutesToHHMM(sel.a))} – {formatTime(minutesToHHMM(Math.min(sel.b, 1439)))}
        </motion.div>
      )}
      {isToday && (
        <div className="tg-now" style={{ top: (nowMin / 60) * HOUR }}>
          <Heart size={15} />
        </div>
      )}
    </div>
  );
}

function AllDayCell({ day, items }) {
  const { over, dropProps } = useDayDrop(day);
  return (
    <div className={`tg-allday-cell ${over ? "is-over" : ""}`} {...dropProps} onDoubleClick={() => newEventDraft(day, null, null, true)}>
      {items.map((it) => (
        <ItemPill key={it.id} item={it} day={day} />
      ))}
    </div>
  );
}

export default function TimeGridView({ range, items, onOpenDay }) {
  const scrollRef = useRef(null);
  const now = useNow(30_000);
  const today = toKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const days = range.days;
  const byDay = useMemo(() => itemsForDays(items, days), [items, days]);
  const hasToday = days.some((d) => toKey(d) === today);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const hour = hasToday ? Math.max(0, nowMin / 60 - 2) : 7.5;
    el.scrollTop = hour * HOUR;
    // Only on mount: don't fight the user's scrolling afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cols = { gridTemplateColumns: `58px repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <div className={`tg ${days.length === 1 ? "is-day" : ""}`}>
      <div className="tg-head" style={cols}>
        <div />
        {days.map((d) => (
          <button type="button" key={toKey(d)} className={`tg-dayhead ${toKey(d) === today ? "is-today" : ""}`} onClick={() => onOpenDay(d)}>
            <span className="tg-dow">{format(d, days.length === 1 ? "EEEE" : "EEE").toLowerCase()}</span>
            <span className="tg-date">{d.getDate()}</span>
          </button>
        ))}
      </div>
      <div className="tg-allday" style={cols}>
        <div className="tg-allday-label">all-day</div>
        {days.map((d) => (
          <AllDayCell key={toKey(d)} day={d} items={byDay.get(toKey(d)).filter((it) => it.allDay)} />
        ))}
      </div>
      <div className="tg-scroll" ref={scrollRef}>
        <div className="tg-body" style={{ ...cols, height: 24 * HOUR }}>
          <div className="tg-hours">
            {Array.from({ length: 23 }, (_, i) => (
              <span key={i} style={{ top: (i + 1) * HOUR }}>
                {formatTime(minutesToHHMM((i + 1) * 60))}
              </span>
            ))}
          </div>
          {days.map((d) => (
            <DayColumn key={toKey(d)} day={d} items={byDay.get(toKey(d))} isToday={toKey(d) === today} nowMin={nowMin} />
          ))}
        </div>
      </div>
    </div>
  );
}
