import { createPortal } from "react-dom";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

type Size = "screen" | "page" | "block" | "inline";

/** Branded spinner: a soft ring with a gradient arc turning around the shield mark. */
function Spinner({ small }: { small?: boolean }) {
  const box = small ? "h-9 w-9" : "h-14 w-14";
  return (
    <span aria-hidden className={cn("relative flex shrink-0 items-center justify-center", box)}>
      <span className="absolute inset-0 rounded-full bg-accent-brand/10 motion-safe:animate-pulse" />
      <span className="absolute inset-0 rounded-full border-[3px] border-accent-brand/15" />
      <span className="absolute inset-0 animate-spin rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,transparent_120deg,var(--brand-glow)_250deg,var(--accent-brand)_360deg)] [animation-duration:0.9s] [mask:radial-gradient(farthest-side,transparent_calc(100%-3px),#000_calc(100%-3px))]" />
      <ShieldCheck className={cn("text-accent-brand", small ? "h-4 w-4" : "h-6 w-6")} />
    </span>
  );
}

/**
 * Centred loading indicator.
 * - screen: covers the whole window (while the session is restored)
 * - page: fills the content area, centred (when a whole screen is loading)
 * - block: centred inside a card, list or tab (default)
 * - inline: small and tight, for short rows
 */
export function Loading({ label = "Loading…", size = "block", className }: { label?: string; size?: Size; className?: string }) {
  const frame: Record<Size, string> = {
    screen: "fixed inset-0 z-50 bg-background",
    page: "min-h-[calc(100dvh-7.5rem)]",
    block: "py-10",
    inline: "py-3",
  };
  return (
    <div role="status" aria-live="polite" className={cn("flex w-full flex-col items-center justify-center gap-3 text-center", frame[size], className)}>
      <Spinner small={size === "inline"} />
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
    </div>
  );
}

/**
 * Centred card over a dimmed page, for waits the user should not interrupt (uploads, comparisons). Renders nothing when `show` is false.
 * It is attached to <body>: a page's entrance animation would otherwise trap a fixed-position child inside the content area.
 */
export function LoadingOverlay({ show, label = "Please wait…", detail }: { show: boolean; label?: string; detail?: string }) {
  if (!show || typeof document === "undefined") return null;
  return createPortal(
    <div role="alert" aria-busy="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
      <div className="flex w-full max-w-xs flex-col items-center gap-4 rounded-2xl border border-border/60 bg-card px-8 py-8 text-center shadow-[0_24px_60px_-24px_rgb(0_0_0/0.5)]">
        <Spinner />
        <div>
          <p className="font-display text-base font-bold">{label}</p>
          {detail && <p className="mt-1 text-sm text-muted-foreground">{detail}</p>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
