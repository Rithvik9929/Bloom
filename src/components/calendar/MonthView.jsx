import { useEffect, useMemo, useRef, useState } from "react";
import { format, isSameMonth, isWeekend } from "date-fns";
import { Plus } from "../ui/Doodles";
import Popover from "../ui/Popover";
import { itemsForDays } from "../../lib/calendar";
import { toKey } from "../../lib/dates";
import { useNow } from "../../lib/hooks";
import { ItemPill, newEventDraft, useDayDrop } from "./shared";

const PILL_H = 24; // 22px pill + 2px gap
const CELL_CHROME = 39; // header row + padding + border
const GAP = 6;

function DayCell({ date, inMonth, isToday, items, maxItems, onOpenDay }) {
  const { over, dropProps } = useDayDrop(date);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);
  const visible = items.slice(0, maxItems);
  const hidden = items.length - visible.length;

  const cls = [
    "day",
    !inMonth && "is-outside",
    isToday && "is-today",
    isWeekend(date) && "is-weekend",
    over && "is-over",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={cls}
      {...dropProps}
      onDoubleClick={() => newEventDraft(date)}
    >
      <div className="day-head">
        <button type="button" className="day-num" onClick={() => onOpenDay(date)} title="Open day">
          {date.getDate() === 1 ? format(date, "MMM d").toLowerCase() : date.getDate()}
        </button>
        {hidden > 0 && (
          <button
            type="button"
            ref={moreRef}
            className="day-more"
            title={`${hidden} more`}
            onClick={(e) => {
              e.stopPropagation();
              setMoreOpen((o) => !o);
            }}
          >
            +{hidden}
          </button>
        )}
        <button type="button" className="day-add" title="New event" onClick={() => newEventDraft(date)}>
          <Plus size={14} />
        </button>
      </div>
      <div className="day-items">
        {visible.map((it) => (
          <ItemPill key={it.id} item={it} day={date} />
        ))}
      </div>
      <Popover open={moreOpen} onClose={() => setMoreOpen(false)} anchorRef={moreRef}>
        <div className="day-pop">
          <button type="button" className="day-pop-title" onClick={() => onOpenDay(date)}>
            {format(date, "EEEE, MMMM d").toLowerCase()}
          </button>
          {items.map((it) => (
            <ItemPill key={it.id} item={it} day={date} />
          ))}
        </div>
      </Popover>
    </div>
  );
}

export default function MonthView({ range, cursor, items, onOpenDay }) {
  const gridRef = useRef(null);
  const [rowH, setRowH] = useState(120);
  const weeks = range.days.length / 7;
  const now = useNow();
  const today = toKey(now);

  const byDay = useMemo(() => itemsForDays(items, range.days), [items, range]);

  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setRowH((entry.contentRect.height - GAP * (weeks - 1)) / weeks));
    ro.observe(el);
    return () => ro.disconnect();
  }, [weeks]);

  const maxItems = Math.max(0, Math.floor((rowH - CELL_CHROME + 2) / PILL_H));

  return (
    <div className="month">
      <div className="month-dow">
        {range.days.slice(0, 7).map((d) => (
          <div key={d.getDay()}>{format(d, "EEEE").toLowerCase()}</div>
        ))}
      </div>
      <div className="month-grid" ref={gridRef} style={{ gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))` }}>
        {range.days.map((d) => {
          const key = toKey(d);
          return (
            <DayCell
              key={key}
              date={d}
              inMonth={isSameMonth(d, cursor)}
              isToday={key === today}
              items={byDay.get(key)}
              maxItems={maxItems}
              onOpenDay={onOpenDay}
            />
          );
        })}
      </div>
    </div>
  );
}
