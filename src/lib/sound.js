// Bloom's little sounds:
//  - hover:    a faint brush of paper, barely there
//  - add:      two light pencil dots
//  - complete: a pencil striking through the line (timed to the strike animation)
import { useBloom } from "../store/useBloom";
import { pencilJot, pencilStroke, softTap } from "./synth";

/* Pencil sounds: synthesised once, played through Web Audio ----------- */
let ctx = null;
let master = null;
const variants = {};

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

// A few takes of each so repeated ticks don't sound robotic.
const MAKERS = {
  complete: (sr) => [7, 21, 42].map((seed, i) => pencilStroke({ sr, seed, duration: 0.36 + i * 0.03 })),
  add: (sr) => [3, 9].map((seed) => pencilJot({ sr, seed })),
  hover: (sr) => [650, 720, 800].map((tone, i) => softTap({ sr, tone, seed: 5 + i })),
};

function playSynth(name) {
  const ac = audio();
  if (!ac) return;
  const takes = (variants[name] ||= MAKERS[name](ac.sampleRate).map((samples) => {
    const buf = ac.createBuffer(1, samples.length, ac.sampleRate);
    buf.copyToChannel(samples, 0);
    return buf;
  }));
  const src = ac.createBufferSource();
  src.buffer = takes[Math.floor(Math.random() * takes.length)];
  src.playbackRate.value = 0.96 + Math.random() * 0.08;
  src.connect(master);
  src.start();
}

export function play(name, { force = false } = {}) {
  if (!force && !useBloom.getState().settings.sound) return;
  try {
    playSynth(name);
  } catch {
    /* sounds are a nicety; never break the UI over them */
  }
}

export const playComplete = () => play("complete");

/** Soft hover ticks on buttons and chips (not on every calendar day, which got noisy). */
export function installHoverSounds() {
  let last = null;
  let lastAt = 0;
  const onOver = (e) => {
    const el = e.target.closest?.("button, .task, .label-chip, .cal-chip, .ag-item");
    if (!el || el === last) return;
    last = el;
    const now = performance.now();
    if (now - lastAt < 90) return;
    lastAt = now;
    play("hover");
  };
  const onOut = (e) => {
    if (last && !last.contains(e.relatedTarget)) last = null;
  };
  document.addEventListener("mouseover", onOver);
  document.addEventListener("mouseout", onOut);
  return () => {
    document.removeEventListener("mouseover", onOver);
    document.removeEventListener("mouseout", onOut);
  };
}
