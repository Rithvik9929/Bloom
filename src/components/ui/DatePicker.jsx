import { useState } from "react";
import { addDays, addMonths, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight } from "./Doodles";
import { fromKey, toKey, todayKey } from "../../lib/dates";

export default function DatePicker({ value, onChange, weekStartsOn = 0 }) {
  const [month, setMonth] = useState(() => startOfMonth(value ? fromKey(value) : new Date()));
  const start = startOfWeek(month, { weekStartsOn });
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const today = todayKey();

  return (
    <div className="dp">
      <div className="dp-head">
        <span className="dp-title">{format(month, "MMMM yyyy")}</span>
        <div className="dp-nav">
          <button type="button" className="btn btn-dark btn-sm btn-round" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Previous month">
            <ChevronLeft size={15} />
          </button>
          <button type="button" className="btn btn-dark btn-sm btn-round" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="Next month">
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
      <div className="dp-grid">
        {days.slice(0, 7).map((d) => (
          <div key={d.getDay()} className="dp-dow">
            {format(d, "EEEEEE").toLowerCase()}
          </div>
        ))}
        {days.map((d) => {
          const k = toKey(d);
          const cls = [
            "dp-day",
            !isSameMonth(d, month) && "is-outside",
            k === today && "is-today",
            k === value && "is-selected",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button type="button" key={k} className={cls} onClick={() => onChange(k)}>
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
