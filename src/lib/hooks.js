import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Current time, refreshed every `ms` (so "overdue" and the now-line stay honest). */
export function useNow(ms = 60_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export const isTypingTarget = (el) =>
  !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);

/** Global single-key shortcuts that stay quiet while typing or when a dialog is open. */
export function useShortcuts(map) {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target) || document.querySelector(".modal-root, .popover")) return;
      const fn = ref.current[e.key] || ref.current[e.key.toLowerCase()];
      if (fn) {
        e.preventDefault();
        fn(e);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Textarea that grows with its content. */
export function useAutosize(value) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return ref;
}

/**
 * A sideways-scrolling strip: the mouse wheel scrolls it sideways, you can drag
 * it with the mouse, and it reports which ends have more hidden so they can fade.
 * `deps` should change when the contents change (e.g. the labels).
 */
export function useHScroll(deps = []) {
  const ref = useRef(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  const update = () => {
    const el = ref.current;
    if (!el) return;
    const start = el.scrollLeft > 2;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }));
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e) => {
      if (el.scrollWidth <= el.clientWidth) return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!d) return;
      e.preventDefault();
      el.scrollLeft += d;
    };
    let drag = null;
    let dragged = false;
    const onDown = (e) => {
      if (e.button !== 0 || el.scrollWidth <= el.clientWidth) return;
      drag = { x: e.clientX, left: el.scrollLeft };
      dragged = false;
    };
    const onMove = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 5) dragged = true;
      if (dragged) el.scrollLeft = drag.left - dx;
    };
    const onUp = () => {
      drag = null;
    };
    // A drag shouldn't also count as clicking the chip it started on.
    const onClick = (e) => {
      if (dragged) {
        e.stopPropagation();
        e.preventDefault();
        dragged = false;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("scroll", update, { passive: true });
    el.addEventListener("mousedown", onDown);
    el.addEventListener("click", onClick, true);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("scroll", update);
      el.removeEventListener("mousedown", onDown);
      el.removeEventListener("click", onClick, true);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      ro.disconnect();
    };
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(update, deps);

  const fade = `${edges.start ? "fade-start" : ""} ${edges.end ? "fade-end" : ""}`;
  return [ref, fade];
}
