import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useCountUp } from "@/hooks/use-count-up";
import { formatUSD } from "@/lib/portal-data";
import { cn } from "@/lib/utils";

/** Shared look for cards: gradient wash, soft shadow. Add INTERACTIVE for cards that are links or buttons. */
export const CARD = "card-premium shadow-card";
export const INTERACTIVE = "transition-all duration-300 hover:-translate-y-1 hover:border-accent-brand/40 hover:shadow-glow focus-visible:-translate-y-1 focus-visible:shadow-glow";

type Tone = "brand" | "soft" | "success" | "warning" | "danger";
const TONES: Record<Tone, string> = {
  brand: "bg-gradient-brand text-primary-foreground shadow-glow",
  soft: "bg-accent-brand/10 text-accent-brand",
  success: "bg-success/15 text-success",
  warning: "bg-warning/25 text-warning-foreground dark:text-warning",
  danger: "bg-destructive/10 text-destructive",
};

export function IconTile({ icon: Icon, tone = "soft", size = "md", className }: { icon: LucideIcon; tone?: Tone; size?: "sm" | "md" | "lg"; className?: string }) {
  const box = size === "sm" ? "h-9 w-9 rounded-lg" : size === "lg" ? "h-14 w-14 rounded-2xl" : "h-11 w-11 rounded-xl";
  const ic = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-7 w-7" : "h-5 w-5";
  return <span aria-hidden className={cn("flex shrink-0 items-center justify-center", box, TONES[tone], className)}><Icon className={ic} /></span>;
}

/** Counts a dollar amount up from zero. */
export function AnimatedUSD({ value, className }: { value: number; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{formatUSD(useCountUp(value))}</span>;
}
/** Counts a whole number up from zero. */
export function AnimatedCount({ value, className }: { value: number; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{Math.round(useCountUp(value, true, 700))}</span>;
}

export function StatChip({ label, value, icon: Icon }: { label: string; value: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-3 py-2.5 backdrop-blur sm:px-4 sm:py-3">
      {Icon && <span aria-hidden className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 sm:flex"><Icon className="h-4 w-4" /></span>}
      <div className="min-w-0"><p className="break-words font-display text-[13px] font-bold leading-tight sm:text-xl">{value}</p><p className="text-[10px] leading-tight opacity-80 sm:text-xs">{label}</p></div>
    </div>
  );
}

/** Brand gradient banner that opens a page: eyebrow, title, subtitle, an optional right-hand slot and a row of stat chips. */
export function PageHero({ icon: Icon, lead, eyebrow, title, subtitle, aside, stats, className }: {
  icon?: LucideIcon; lead?: ReactNode; eyebrow?: string; title: ReactNode; subtitle?: ReactNode; aside?: ReactNode; stats?: ReactNode; className?: string;
}) {
  return (
    <section className={cn("relative overflow-hidden rounded-2xl bg-gradient-brand p-5 text-primary-foreground shadow-glow sm:rounded-3xl sm:p-6 lg:p-8", className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="lines-mask absolute inset-0 bg-white/15" />
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/20 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-brand-deep/40 blur-3xl" />
      </div>
      <span aria-hidden className="hero-sheen" />
      <div className="relative flex flex-wrap items-end justify-between gap-3 sm:gap-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          {lead}
          {Icon && <span aria-hidden className="animate-icon-pop hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:flex"><Icon className="h-7 w-7" /></span>}
          <div className="min-w-0">
            {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80 sm:text-xs">{eyebrow}</p>}
            <h1 className="font-display text-lg font-extrabold leading-tight sm:text-2xl lg:text-3xl">{title}</h1>
            {subtitle && <p className="mt-1 line-clamp-2 max-w-xl text-[13px] opacity-85 sm:mt-1.5 sm:text-sm">{subtitle}</p>}
          </div>
        </div>
        {aside && <div className="relative max-sm:w-full">{aside}</div>}
      </div>
      {stats && <div className="relative mt-4 grid grid-cols-3 gap-2 sm:mt-6 sm:gap-3">{stats}</div>}
    </section>
  );
}
