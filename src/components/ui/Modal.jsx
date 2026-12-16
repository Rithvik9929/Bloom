import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import xButton from "../../assets/x-button.png";

export default function Modal({ open, onClose, width = 560, title, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="modal-root">
          <motion.div
            className="modal-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onMouseDown={onClose}
          />
          <motion.div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            style={{ width }}
            initial={{ opacity: 0, y: 40, scale: 0.9, rotate: -1.5 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, y: 24, scale: 0.94, rotate: 1, transition: { duration: 0.16 } }}
            transition={{ type: "spring", stiffness: 380, damping: 22 }}
          >
            <div className="modal-head">
              <h2 className="modal-title">{title}</h2>
              <motion.img
                src={xButton}
                alt="Close"
                className="img-btn"
                whileHover={{ scale: 1.06 }}
                whileTap={{ y: 2 }}
                onClick={onClose}
              />
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
