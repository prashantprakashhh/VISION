"use client";

import { useEffect, useRef } from "react";

export function AmbientPointer() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarsePointer = window.matchMedia("(pointer: coarse)");
    if (reduceMotion.matches || coarsePointer.matches) return;

    let frame = 0;
    const move = (event: PointerEvent) => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        ref.current?.style.setProperty("--pointer-x", `${event.clientX}px`);
        ref.current?.style.setProperty("--pointer-y", `${event.clientY}px`);
        ref.current?.style.setProperty("--pointer-opacity", "1");
        const x = (event.clientX / window.innerWidth - 0.5) * 2;
        const y = (event.clientY / window.innerHeight - 0.5) * 2;
        document.documentElement.style.setProperty("--motion-x", `${x * 3.5}deg`);
        document.documentElement.style.setProperty("--motion-y", `${y * -2.5}deg`);
      });
    };
    const leave = () => ref.current?.style.setProperty("--pointer-opacity", "0");
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("mouseleave", leave);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("mouseleave", leave);
      document.documentElement.style.removeProperty("--motion-x");
      document.documentElement.style.removeProperty("--motion-y");
    };
  }, []);

  return <div ref={ref} className="ambient-pointer" aria-hidden="true" />;
}
