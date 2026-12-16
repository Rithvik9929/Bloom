import { motion } from "motion/react";

/** Row of tabs with a white pill that slides to the active one. */
export default function Segmented({ id, options, value, onChange, onPaper = false, className = "" }) {
  return (
    <div className={`tabs ${onPaper ? "on-paper" : ""} ${className}`} role="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            title={o.title}
            className={`tab ${active ? "is-active" : ""}`}
            onClick={() => onChange(o.value)}
          >
            {active && <motion.span layoutId={`tab-${id}`} className="tab-pill" transition={{ type: "spring", stiffness: 480, damping: 30 }} />}
            <span className="tab-label">
              {o.label}
              {o.count > 0 && <span className="tab-count">{o.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
