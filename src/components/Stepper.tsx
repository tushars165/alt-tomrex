import { useState, type ReactNode } from "react";
import { Check, ChevronDown, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export type Step = { title: string; hint: string };

type Props = {
  steps: readonly Step[];
  /** Index of the step being shown. */
  current: number;
  /** Furthest step reached; steps after it are locked. */
  reached: number;
  onSelect: (index: number) => void;
  title?: string;
  /** Shown under the step list on large screens (e.g. a help card). */
  footer?: ReactNode;
};

type State = "done" | "current" | "open" | "locked";
const stateOf = (i: number, current: number, reached: number): State =>
  i === current ? "current" : i > reached ? "locked" : i < reached ? "done" : "open";

function Marker({ i, state }: { i: number; state: State }) {
  return (
    <span aria-hidden className={cn(
      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-[11px] font-bold transition-colors",
      state === "current" && "border-transparent bg-accent-brand text-primary-foreground shadow-sm",
      state === "done" && "border-accent-brand/30 bg-accent-brand/10 text-accent-brand",
      state === "open" && "border-accent-brand/40 bg-card text-accent-brand",
      state === "locked" && "border-border bg-muted/60 text-muted-foreground",
    )}>
      {state === "done" ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
    </span>
  );
}

const statusText: Record<State, string> = { done: "Completed", current: "Current step", open: "In progress", locked: "Locked" };

/** Step cards; reached steps are buttons, later ones are locked. */
function StepList({ steps, current, reached, onSelect }: Pick<Props, "steps" | "current" | "reached" | "onSelect">) {
  return (
    <ol className="space-y-1">
      {steps.map((s, i) => {
        const state = stateOf(i, current, reached);
        const clickable = state === "done" || state === "open";
        return (
          <li key={s.title}>
            <button type="button" disabled={!clickable} aria-current={state === "current" ? "step" : undefined}
              aria-label={`${s.title}, ${statusText[state]}`} onClick={() => clickable && onSelect(i)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                state === "current" ? "border-accent-brand/30 bg-accent-brand/10" : "border-transparent",
                clickable && "hover:bg-muted", state === "locked" && "cursor-not-allowed",
              )}>
              <Marker i={i} state={state} />
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-sm font-medium",
                  state === "current" ? "font-semibold text-accent-brand" : state === "locked" ? "text-muted-foreground" : "text-foreground")}>{s.title}</span>
                {(state === "current" || state === "done") && <span className="block truncate text-xs text-muted-foreground">{state === "done" ? "Completed" : s.hint}</span>}
              </span>
              {state === "locked" && <Lock aria-hidden className="h-3.5 w-3.5 text-muted-foreground/50" />}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-accent-brand transition-[width] duration-500" style={{ width: `${value}%` }} />
    </div>
  );
}

/**
 * Wizard progress panel: a sidebar of step cards on large screens, and a compact
 * header with an expandable step list on small ones.
 */
export function Stepper({ steps, current, reached, onSelect, title = "Progress", footer }: Props) {
  const [open, setOpen] = useState(false);
  const pct = ((current + 1) / steps.length) * 100;
  return (
    <nav aria-label={title} className="space-y-4">
      <div className="hidden lg:block space-y-4">
        <div className="space-y-2">
          <p className="font-display text-base font-bold">{title}</p>
          <p className="text-xs text-muted-foreground">Step {current + 1} of {steps.length}</p>
          <Bar value={pct} />
        </div>
        <StepList steps={steps} current={current} reached={reached} onSelect={onSelect} />
        {footer}
      </div>

      <div className="lg:hidden rounded-2xl border border-border/60 bg-card p-4 shadow-card">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 text-left">
          <Marker i={current} state="current" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">Step {current + 1} of {steps.length}</span>
            <span className="block truncate font-semibold">{steps[current]?.title}</span>
          </span>
          <span className="flex items-center gap-1 text-xs font-medium text-accent-brand">All steps <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} /></span>
        </button>
        <div className="mt-3"><Bar value={pct} /></div>
        {open && <div className="mt-3 border-t border-border/60 pt-3"><StepList steps={steps} current={current} reached={reached} onSelect={(i) => { setOpen(false); onSelect(i); }} /></div>}
      </div>
    </nav>
  );
}
