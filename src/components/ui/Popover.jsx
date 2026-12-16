import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";

/**
 * Floating panel anchored to an element. Flips above the anchor when there is
 * no room below, and closes on outside click or Escape.
 */
export default function Popover({ open, onClose, anchorRef, anchorRect, align = "start", offset = 8, className = "", children }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);

  const place = useCallback(() => {
    const el = ref.current;
    const a = anchorRect || anchorRef?.current?.getBoundingClientRect();
    if (!el || !a) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let left = align === "end" ? a.right - w : align === "center" ? a.left + a.width / 2 - w / 2 : a.left;
    let top = a.bottom + offset;
    let above = false;
    if (top + h > window.innerHeight - 10 && a.top - h - offset > 10) {
      top = a.top - h - offset;
      above = true;
    }
    left = Math.max(10, Math.min(left, window.innerWidth - w - 10));
    top = Math.max(10, Math.min(top, window.innerHeight - h - 10));
    setPos({ left, top, above });
  }, [anchorRef, anchorRect, align, offset]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    place();
    const ro = new ResizeObserver(place);
    if (ref.current) ro.observe(ref.current);
    window.addEventListener("resize", place);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (ref.current?.contains(e.target)) return;
      if (anchorRef?.current?.contains(e.target)) return;
      // Clicks inside a popover opened from this one shouldn't close it.
      if (e.target.closest?.(".popover")) return;
      onClose();
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    document.addEventListener("mousedown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open, onClose, anchorRef]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          className={`popover ${className}`}
          style={{
            left: pos?.left ?? -9999,
            top: pos?.top ?? -9999,
            transformOrigin: pos?.above ? "bottom center" : "top center",
          }}
          initial={{ opacity: 0, scale: 0.94, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
          transition={{ type: "spring", stiffness: 520, damping: 34 }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
