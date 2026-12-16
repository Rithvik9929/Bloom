import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Heart } from "./Doodles";

const HEARTS = 7;

function Burst({ onDone }) {
  return (
    <>
      {Array.from({ length: HEARTS }, (_, i) => {
        const angle = (i / HEARTS) * Math.PI * 2 - Math.PI / 2;
        const dist = 22 + (i % 2) * 7;
        return (
          <motion.span
            key={i}
            className="check-burst"
            initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: -20 + i * 9 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, scale: [0.3, 1.1, 0], opacity: [1, 1, 0] }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            onAnimationComplete={i === 0 ? onDone : undefined}
          >
            <Heart size={9} />
          </motion.span>
        );
      })}
    </>
  );
}

/**
 * `color` is the ring/fill colour, `markColor` the tick drawn on top of the fill,
 * `burst` the colour of the little hearts that pop out.
 */
export default function Checkbox({ checked, onChange, color = "#fff", markColor = "var(--berry)", burst, size = 24, square = false, label }) {
  const [pop, setPop] = useState(0);

  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={`check ${square ? "square" : ""}`}
      style={{ "--c": color, "--burst": burst || color, width: size, height: size }}
      whileHover={{ scale: 1.12, rotate: -6 }}
      whileTap={{ scale: 0.8 }}
      onClick={(e) => {
        e.stopPropagation();
        if (!checked) setPop((b) => b + 1);
        onChange(!checked);
      }}
    >
      <motion.span
        className="check-fill"
        initial={false}
        animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 520, damping: 22 }}
      />
      <svg className="check-mark" viewBox="0 0 24 24">
        <motion.path
          d="M5 12.8c1.6 1.4 3 2.9 4.3 4.6 2.7-3.9 5.7-7.3 9.4-10.6"
          fill="none"
          stroke={markColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ duration: 0.28, delay: checked ? 0.08 : 0 }}
        />
      </svg>
      <AnimatePresence>{pop > 0 && <Burst key={pop} onDone={() => setPop(0)} />}</AnimatePresence>
    </motion.button>
  );
}
