import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useBloom } from "../../store/useBloom";
import { useUI } from "../../store/useUI";
import { Swatches } from "../ui/Fields";
import { Cross } from "../ui/Doodles";
import { nextPaletteColor } from "../../lib/colors";

function LabelRow({ label }) {
  const updateLabel = useBloom((s) => s.updateLabel);
  const deleteLabel = useBloom((s) => s.deleteLabel);
  const restoreLabel = useBloom((s) => s.restoreLabel);
  const toast = useUI((s) => s.toast);
  const [picking, setPicking] = useState(false);

  return (
    <motion.div layout className="lm-row" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }}>
      <div className="lm-line">
        <button type="button" className={`swatch ${picking ? "is-selected" : ""}`} style={{ "--c": label.color }} title="Change colour" onClick={() => setPicking((p) => !p)} />
        <input
          className="lm-name"
          value={label.name}
          maxLength={24}
          onChange={(e) => updateLabel(label.id, { name: e.target.value })}
          onBlur={(e) => !e.target.value.trim() && updateLabel(label.id, { name: "untitled" })}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        <button
          type="button"
          className="lm-x"
          title="Delete label"
          onClick={() => {
            const removed = deleteLabel(label.id);
            if (removed) toast(`deleted the "${label.name}" label`, { label: "undo", fn: () => restoreLabel(removed) });
          }}
        >
          <Cross size={14} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {picking && (
          <motion.div className="lm-palette" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <Swatches
              value={label.color}
              onChange={(c) => {
                updateLabel(label.id, { color: c });
                setPicking(false);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function LabelManager() {
  const labels = useBloom((s) => s.labels);
  const addLabel = useBloom((s) => s.addLabel);
  const [name, setName] = useState("");
  const [color, setColor] = useState(() => nextPaletteColor(labels.map((l) => l.color)));

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    addLabel(name, color);
    setName("");
    setColor(nextPaletteColor([...labels.map((l) => l.color), color]));
  };

  return (
    <div className="lm">
      <div className="menu-title">labels</div>
      {labels.length === 0 && <p className="lm-empty">no labels yet</p>}
      <AnimatePresence initial={false}>
        {labels.map((l) => (
          <LabelRow key={l.id} label={l} />
        ))}
      </AnimatePresence>
      <div className="menu-sep" />
      <form className="lm-new" onSubmit={submit}>
        <span className="swatch is-selected" style={{ "--c": color }} />
        <input className="lm-name" placeholder="new label..." value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="btn btn-dark btn-sm" disabled={!name.trim()}>
          add
        </button>
      </form>
      <div className="lm-palette">
        <Swatches value={color} onChange={setColor} />
      </div>
    </div>
  );
}
