import { useEffect, useState } from "react";

/** Eases a number up from zero (skipped when the user prefers reduced motion). */
export function useCountUp(target: number, run = true, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) { setV(0); return; }
    const calm = document.documentElement.dataset["reduceMotion"] === "true" || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / ms); setV(target * (1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, ms]);
  return v;
}
