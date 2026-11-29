"use client";

import { useEffect, useRef, useState } from "react";

const NOISE = "!<>-_\\/[]{}=+*^?#01";

/**
 * Text that resolves out of ASCII noise from left to right when it first
 * mounts. The server renders the finished text; screen readers get it whole.
 */
export function DecodeText({ text, delay = 0 }: { text: string; delay?: number }) {
  const [shown, setShown] = useState(text);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let started = 0;
    const duration = 900;
    const step = (now: number) => {
      if (!started) started = now + delay;
      const progress = Math.max(0, Math.min(1, (now - started) / duration));
      const settled = progress * (text.length + 6) - 6;
      setShown(
        [...text]
          .map((character, index) => (character === " " || index < settled ? character : NOISE.charAt(Math.floor(Math.random() * NOISE.length))))
          .join(""),
      );
      if (progress < 1) frame = requestAnimationFrame(step);
      else setShown(text);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [text, delay]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{shown}</span>
    </>
  );
}

/**
 * A soft brand light that follows the pointer across its parent section.
 */
export function SlabLight() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const light = ref.current;
    const section = light?.parentElement;
    if (!light || !section) return;
    const move = (event: PointerEvent) => {
      const box = section.getBoundingClientRect();
      light.style.setProperty("--spot-x", `${event.clientX - box.left}px`);
      light.style.setProperty("--spot-y", `${event.clientY - box.top}px`);
      light.style.opacity = "1";
    };
    const leave = () => {
      light.style.opacity = "0";
    };
    section.addEventListener("pointermove", move);
    section.addEventListener("pointerleave", leave);
    return () => {
      section.removeEventListener("pointermove", move);
      section.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <>
      <div
        ref={ref}
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 [background:radial-gradient(520px_circle_at_var(--spot-x,50%)_var(--spot-y,50%),var(--hero-aurora-1),transparent_70%)]"
      />
    </>
  );
}
