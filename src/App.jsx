import { useEffect } from "react";
import { MotionConfig, motion } from "motion/react";
import { Brand, TopBar } from "./components/TitleBar";
import TaskPanel from "./components/tasks/TaskPanel";
import TaskEditor from "./components/tasks/TaskEditor";
import CalendarPanel from "./components/calendar/CalendarPanel";
import EventEditor from "./components/calendar/EventEditor";
import Toasts from "./components/ui/Toasts";
import { useBloom } from "./store/useBloom";
import { installHoverSounds } from "./lib/sound";
import logo from "./assets/bloom-logo.png";

const enter = (delay) => ({
  initial: { opacity: 0, y: 30, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { delay, type: "spring", stiffness: 220, damping: 20 },
});

export default function App() {
  const hydrated = useBloom((s) => s.hydrated);
  const hydrate = useBloom((s) => s.hydrate);

  useEffect(() => {
    hydrate();
    return installHoverSounds();
  }, [hydrate]);

  if (!hydrated) {
    return (
      <div className="splash">
        <img src={logo} alt="" />
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app">
        <div className="col">
          <Brand />
          <motion.section className="panel" {...enter(0.05)}>
            <TaskPanel />
          </motion.section>
        </div>
        <div className="col">
          <TopBar />
          <motion.section className="panel" {...enter(0.14)}>
            <CalendarPanel />
          </motion.section>
        </div>
      </div>
      <TaskEditor />
      <EventEditor />
      <Toasts />
    </MotionConfig>
  );
}
