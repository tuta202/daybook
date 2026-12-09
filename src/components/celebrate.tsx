"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const TICK_EVENT = "daybook:tick";
const COLORS = ["--accent", "--moss", "--ochre", "--plum", "--teal"];
const MAX_LAYERS = 2;
let layers = 0;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A short buzz on phones that allow it (Android); silently nothing elsewhere. */
export function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not allowed here */
  }
}

/**
 * Confetti from the middle of `from`. Each piece is one small element moved by the Web Animations API (transform and opacity only),
 * so the browser runs it off the main thread and it stays smooth while React renders. Everything is removed when the last piece lands.
 */
export function confetti(from: Element | null, { count = 44, power = 1 }: { count?: number; power?: number } = {}) {
  if (!from || layers >= MAX_LAYERS || reducedMotion()) return;
  const box = from.getBoundingClientRect();
  const css = getComputedStyle(document.documentElement);
  const palette = COLORS.map((name) => css.getPropertyValue(name).trim()).filter(Boolean);

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = `position:fixed;left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px;width:0;height:0;pointer-events:none;z-index:70;contain:layout style`;

  const runs: Promise<unknown>[] = [];
  const pieces: [HTMLElement, Keyframe[], number][] = [];
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("i");
    const w = 5 + Math.random() * 5;
    const h = w * (0.45 + Math.random() * 0.5);
    piece.style.cssText = `position:absolute;left:${-w / 2}px;top:${-h / 2}px;width:${w}px;height:${h}px;border-radius:${Math.random() < 0.3 ? "50%" : "1.5px"};background:${palette[i % palette.length] ?? "#c2552d"}`;
    layer.append(piece);

    const angle = (-90 + (Math.random() - 0.5) * 140) * (Math.PI / 180);
    const speed = (520 + Math.random() * 520) * power;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const drag = 2.6;
    const gravity = 900;
    const seconds = 1.3 + Math.random() * 0.7;
    const spin = (Math.random() - 0.5) * 900;
    const flip = 360 + Math.random() * 720;
    const frames: Keyframe[] = [0, 0.1, 0.22, 0.36, 0.52, 0.68, 0.84, 1].map((f) => {
      const t = f * seconds;
      const slow = (1 - Math.exp(-drag * t)) / drag;
      const x = vx * slow;
      const y = vy * slow + (gravity / drag) * (t - slow);
      return { transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(spin * f).toFixed(0)}deg) rotateX(${(flip * f).toFixed(0)}deg)`, opacity: f < 0.7 ? 1 : (1 - f) / 0.3 };
    });
    pieces.push([piece, frames, seconds * 1000]);
  }

  document.body.append(layer);
  layers++;
  for (const [piece, frames, ms] of pieces) runs.push(piece.animate(frames, { duration: ms, easing: "linear", fill: "forwards" }).finished);
  void Promise.allSettled(runs).then(() => {
    layer.remove();
    layers--;
  });
}

/** One sweep of light along a progress bar, removed when it ends. */
function shine(bar: Element | null | undefined) {
  if (!bar || reducedMotion()) return;
  bar.classList.remove("bar-shine");
  void (bar as HTMLElement).offsetWidth;
  bar.classList.add("bar-shine");
  bar.addEventListener("animationend", () => bar.classList.remove("bar-shine"), { once: true });
}

/** Tells the page a task was ticked, so a card can celebrate when its last task is done. */
export function announceTick(id: string, done: boolean, from: Element | null) {
  if (done) buzz(12);
  window.dispatchEvent(new CustomEvent(TICK_EVENT, { detail: { id, done, from } }));
}

type TickDetail = { id: string; done: boolean; from: Element | null };

const celebratedDays = new Set<string>();

/**
 * Watches the ticks of the pinned tasks of one day and celebrates once, the moment the last of them is done.
 * It only reacts to a tick made here, so opening a day that is already finished does not set it off again.
 */
export function FocusCelebration({ day, ids, doneIds }: { day: string; ids: string[]; doneIds: string[] }) {
  const [shown, setShown] = useState(false);
  const done = useRef(new Set(doneIds));
  const doneKey = doneIds.join(",");
  const idsKey = ids.join(",");

  useEffect(() => {
    done.current = new Set(doneKey ? doneKey.split(",") : []);
  }, [doneKey]);

  useEffect(() => {
    if (!shown) return;
    const t = window.setTimeout(() => setShown(false), 3400);
    return () => window.clearTimeout(t);
  }, [shown]);

  useEffect(() => {
    const pinned = idsKey ? idsKey.split(",") : [];
    const onTick = (e: Event) => {
      const { id, done: isDone, from } = (e as CustomEvent<TickDetail>).detail;
      if (!pinned.includes(id)) return;
      if (isDone) done.current.add(id);
      else done.current.delete(id);
      if (!isDone || celebratedDays.has(day) || !pinned.every((p) => done.current.has(p))) return;
      celebratedDays.add(day);
      confetti(from, { count: 64 });
      buzz([16, 70, 28]);
      setShown(true);
    };
    window.addEventListener(TICK_EVENT, onTick);
    return () => window.removeEventListener(TICK_EVENT, onTick);
  }, [day, idsKey]);

  return (
    <p role="status" className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center px-4">
      {shown && (
        <span className="animate-cheer motion-reduce:animate-none rounded-full bg-moss px-4 py-2 text-sm font-semibold text-card shadow-pop">
          {ids.length === 1 ? "Done. That's a good day." : `All ${ids.length} done. That's a good day.`}
        </span>
      )}
    </p>
  );
}

/**
 * Wraps a goal's "+1" or "Mark done" form: when submitting it finishes the goal, confetti comes out of the button and the goal's bar
 * gets a sweep of light. `finishes` is worked out by the server page from the numbers it shows.
 */
export function CelebrateOnSubmit({ finishes, children }: { finishes: boolean; children: ReactNode }) {
  return (
    <span
      className="contents"
      onSubmitCapture={(e) => {
        if (!finishes) return;
        const form = e.target as HTMLFormElement;
        confetti(form.querySelector("button") ?? form, { count: 36, power: 0.8 });
        buzz([14, 60, 22]);
        shine(form.closest("li, section")?.querySelector("[role=progressbar] > div"));
      }}
    >
      {children}
    </span>
  );
}
