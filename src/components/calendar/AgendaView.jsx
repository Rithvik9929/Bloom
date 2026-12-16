import { useMemo } from "react";
import { motion } from "motion/react";
import { format } from "date-fns";
import { itemsForDays } from "../../lib/calendar";
import { formatClock, relativeDayLabel, toKey } from "../../lib/dates";
import Checkbox from "../ui/Checkbox";
import logo from "../../assets/bloom-logo.png";
import { openItem, toggleTaskItem } from "./shared";

function timeLabel(item, day) {
  if (item.allDay) return item.kind === "task" ? "due" : "all day";
  const startsToday = toKey(item.start) === toKey(day);
  const endsToday = toKey(new Date(item.end - 1)) === toKey(day);
  if (item.kind === "task") return formatClock(item.start);
  if (!startsToday && !endsToday) return "all day";
  if (!startsToday) return `until ${formatClock(item.end)}`;
  return `${formatClock(item.start)} – ${formatClock(item.end)}`;
}

export default function AgendaView({ range, items, onOpenDay }) {
  const byDay = useMemo(() => itemsForDays(items, range.days), [items, range]);
  const today = toKey(new Date());
  const days = range.days.filter((d) => byDay.get(toKey(d)).length || toKey(d) === today);

  if (!days.length) {
    return (
      <div className="agenda-empty">
        <div className="empty-bubble">
          <img src={logo} alt="" />
        </div>
        <p>nothing planned for now</p>
      </div>
    );
  }

  return (
    <div className="agenda">
      {days.map((d, i) => {
        const key = toKey(d);
        const list = byDay.get(key);
        const rel = relativeDayLabel(key);
        return (
          <motion.section
            key={key}
            className={`ag-day ${key === today ? "is-today" : ""}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i, 12) * 0.035, type: "spring", stiffness: 300, damping: 30 }}
          >
            <button type="button" className="ag-date" onClick={() => onOpenDay(d)}>
              <span className="ag-num">{d.getDate()}</span>
              <span className="ag-dow">{format(d, "EEE").toLowerCase()}</span>
              {(rel === "Today" || rel === "Tomorrow") && <span className="ag-rel">{rel.toLowerCase()}</span>}
            </button>
            <div className="ag-items">
              {list.length === 0 && <p className="ag-none">nothing today</p>}
              {list.map((it) => (
                <div
                  key={it.id}
                  role="button"
                  tabIndex={0}
                  className={`ag-item ${it.done ? "is-done" : ""}`}
                  style={{ "--c": it.color }}
                  onClick={() => openItem(it)}
                  onKeyDown={(e) => e.key === "Enter" && openItem(it)}
                >
                  <span className="ag-time">{timeLabel(it, d)}</span>
                  <span className="ag-bar" />
                  {it.kind === "task" && (
                    <Checkbox size={18} color={it.color} markColor="#fff" checked={it.done} onChange={(v) => toggleTaskItem(it, v)} label={it.title} />
                  )}
                  <span className="ag-main">
                    <span className="ag-title">{it.title}</span>
                    {(it.location || it.calendarName) && (
                      <span className="ag-sub">
                        {it.location ? (
                          <>@ {it.location}</>
                        ) : (
                          it.calendarName
                        )}
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </motion.section>
        );
      })}
    </div>
  );
}
