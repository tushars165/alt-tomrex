import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SearchX } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "page" | "inline" | "compact";

/**
 * Shown when a screen, table or widget has nothing to display.
 * - page: centered in the content area with no card or background (use when the whole screen is empty)
 * - inline: centered in the area where a table or list would be (no card or background)
 * - compact: small version for dashboard widgets and short lists
 */
export function EmptyState({ icon: Icon, title, description, action, variant = "inline", className }: {
  icon: LucideIcon; title: string; description?: string | undefined; action?: ReactNode; variant?: Variant; className?: string | undefined;
}) {
  const small = variant === "compact";
  const art = (
    <div aria-hidden className={cn("relative flex items-center justify-center", small ? "h-16 w-16" : "h-28 w-28")}>
      <span className="absolute inset-0 rounded-full bg-accent-brand/5" />
      <span className={cn("absolute rounded-full bg-accent-brand/10", small ? "inset-2" : "inset-3")} />
      <span className="absolute inset-0 animate-[spin_40s_linear_infinite] rounded-full border border-dashed border-accent-brand/30" />
      <span className={cn("animate-float relative flex items-center justify-center bg-gradient-brand text-primary-foreground shadow-glow", small ? "h-10 w-10 rounded-xl" : "h-14 w-14 rounded-2xl")}>
        <Icon className={small ? "h-5 w-5" : "h-7 w-7"} />
      </span>
      {!small && <>
        <span className="animate-float absolute right-1 top-4 h-2.5 w-2.5 rounded-full bg-accent-brand/60 [animation-delay:-1.2s]" />
        <span className="animate-float absolute bottom-3 left-0 h-2 w-2 rounded-full bg-brand-glow/70 [animation-delay:-2.4s]" />
        <span className="animate-float absolute -right-1 bottom-6 h-1.5 w-1.5 rounded-full bg-accent-brand/40 [animation-delay:-0.6s]" />
      </>}
    </div>
  );
  const body = (
    <div className={cn("animate-rise relative flex flex-col items-center text-center", small ? "gap-2 px-4 py-6" : "gap-3 px-6 py-12")}>
      {art}
      <h2 className={cn("font-display font-bold tracking-tight", small ? "text-sm" : "mt-2 text-xl")}>{title}</h2>
      {description && <p className={cn("max-w-sm text-muted-foreground", small ? "text-xs" : "text-sm leading-relaxed")}>{description}</p>}
      {action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
  if (variant === "compact") return <div role="status" className={className}>{body}</div>;
  if (variant === "inline") return <div role="status" className={cn("flex min-h-[calc(100dvh-22rem)] items-center justify-center", className)}>{body}</div>;
  return (
    <div role="status" className={cn("flex min-h-[calc(100dvh-16rem)] items-center justify-center", className)}>
      {body}
    </div>
  );
}

/** Empty state that explains a filter/search caused it (with a way to clear it) or, with no query, the true empty case. */
export function ResultsEmpty({ icon, noun, query, onClear, title, description, action, variant = "inline", className }: {
  icon: LucideIcon; noun: string; query: string; onClear: () => void; title: string; description?: string | undefined; action?: ReactNode; variant?: Variant; className?: string | undefined;
}) {
  if (query.trim()) {
    return <EmptyState variant={variant} className={className} icon={SearchX} title={`No ${noun} match “${query.trim()}”`} description="Check the spelling or try a different search term."
      action={<Button variant="outline" onClick={onClear}>Clear search</Button>} />;
  }
  return <EmptyState variant={variant} className={className} icon={icon} title={title} description={description} action={action} />;
}
