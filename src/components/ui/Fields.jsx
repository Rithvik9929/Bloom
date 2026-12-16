import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Heart } from "./Doodles";
import Popover from "./Popover";
import DatePicker from "./DatePicker";
import { PALETTE } from "../../lib/colors";
import { useBloom } from "../../store/useBloom";
import { formatTime, minutesToHHMM, relativeDayLabel } from "../../lib/dates";

export function Switch({ on, onChange, color, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`switch ${on ? "on" : ""}`}
      style={color ? { "--c": color } : undefined}
      onClick={() => onChange(!on)}
    >
      <motion.span className="switch-knob" animate={{ x: on ? 16 : 0 }} transition={{ type: "spring", stiffness: 600, damping: 32 }} />
    </button>
  );
}

export function Swatches({ value, onChange }) {
  return (
    <div className="swatches">
      {PALETTE.map((p) => (
        <button
          type="button"
          key={p.value}
          title={p.name}
          aria-label={p.name}
          className={`swatch ${value === p.value ? "is-selected" : ""}`}
          style={{ "--c": p.value }}
          onClick={() => onChange(p.value)}
        />
      ))}
    </div>
  );
}

/** A pill button that opens a date picker. */
export function DateField({ value, onChange, placeholder = "Pick a date", className = "field-pill", weekStartsOn }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const savedWeekStart = useBloom((s) => s.settings.weekStartsOn);
  weekStartsOn ??= savedWeekStart;
  return (
    <>
      <button type="button" ref={ref} className={className} onClick={() => setOpen((o) => !o)}>
        {value ? relativeDayLabel(value).toLowerCase() : <span className="muted">{placeholder}</span>}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref}>
        <DatePicker
          value={value}
          weekStartsOn={weekStartsOn}
          onChange={(k) => {
            onChange(k);
            setOpen(false);
          }}
        />
      </Popover>
    </>
  );
}

/** A pill button that opens a scrollable list of times in 15-minute steps. */
export function TimeField({ value, onChange, minMinutes = 0, durationFrom, placeholder = "Time", className = "field-pill" }) {
  const ref = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const times = [];
  for (let m = minMinutes; m < 24 * 60; m += 15) times.push(minutesToHHMM(m));

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      const el = listRef.current?.querySelector(".is-active");
      el?.scrollIntoView({ block: "center" });
    });
  }, [open]);

  const durationLabel = (t) => {
    if (durationFrom == null) return null;
    const [h, m] = t.split(":").map(Number);
    const mins = h * 60 + m - durationFrom;
    if (mins <= 0) return null;
    return mins < 60 ? `${mins}m` : `${+(mins / 60).toFixed(2)}h`;
  };

  return (
    <>
      <button type="button" ref={ref} className={className} onClick={() => setOpen((o) => !o)}>
        {value ? formatTime(value) : <span className="muted">{placeholder}</span>}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={ref}>
        <div className="time-list" ref={listRef}>
          {times.map((t) => (
            <button
              type="button"
              key={t}
              className={`menu-item ${t === value ? "is-active" : ""}`}
              onClick={() => {
                onChange(t);
                setOpen(false);
              }}
            >
              {formatTime(t)}
              <span className="hint">{t === value ? <Heart size={12} /> : durationLabel(t)}</span>
            </button>
          ))}
        </div>
      </Popover>
    </>
  );
}
