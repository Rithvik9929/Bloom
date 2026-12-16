import { motion } from "motion/react";
import logo from "../assets/bloom-logo.png";
import minusButton from "../assets/minus-button.png";
import xButton from "../assets/x-button.png";
import { Note } from "./ui/Doodles";
import { api } from "../lib/api";
import { play } from "../lib/sound";
import { flushPersist, useBloom } from "../store/useBloom";

/** "Bloom ✿" in the left column, just like the original. */
export function Brand() {
  return (
    <header className="brand drag">
      <motion.span
        className="brand-name"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
      >
        Bloom
      </motion.span>
      <motion.img
        src={logo}
        alt=""
        className="brand-logo no-drag"
        initial={{ scale: 0, rotate: -120 }}
        animate={{ scale: 1, rotate: 0 }}
        whileHover={{ rotate: 45, scale: 1.08 }}
        transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.15 }}
      />
    </header>
  );
}

/** "Made with Love <3", the sound toggle, and the window buttons. */
export function TopBar() {
  const sound = useBloom((s) => s.settings.sound);
  const setSetting = useBloom((s) => s.setSetting);

  const toggleSound = () => {
    setSetting("sound", !sound);
    if (!sound) play("complete", { force: true }); // let you hear what you just turned on
  };

  return (
    <header className="topbar drag">
      <span className="signature">Made with Love &lt;3</span>
      <motion.button
        type="button"
        className={`sound-btn ${sound ? "" : "is-off"}`}
        title={sound ? "Sounds are on (hover ticks, add pop, done chime). Click to mute." : "Sounds are off. Click to turn on."}
        aria-label={sound ? "Mute sounds" : "Turn sounds on"}
        aria-pressed={sound}
        onClick={toggleSound}
        animate={sound ? { rotate: [0, -12, 10, 0] } : { rotate: 0 }}
        transition={{ duration: 0.4 }}
      >
        <Note size={20} />
      </motion.button>
      <motion.img src={minusButton} alt="Minimize" className="img-btn" whileTap={{ y: 2 }} onClick={api.window.minimize} />
      <motion.img src={xButton} alt="Close" className="img-btn" whileTap={{ y: 2 }} onClick={() => flushPersist().finally(api.window.close)} />
    </header>
  );
}
