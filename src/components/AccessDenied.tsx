import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Home, Lock, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";

type Target = "/" | "/agendas" | "/financials" | "/community-financials";

/** Shown in place of a screen the signed-in persona isn't allowed to use. */
export function AccessDenied({ title = "This section isn't available for your account", message, action }: {
  title?: string; message?: string; action?: { to: Target; label: string };
}) {
  const s = useSession();
  return (
    <div className="flex min-h-[calc(100dvh-12rem)] items-center justify-center">
    <section aria-labelledby="access-denied-title" className="flex w-full max-w-md flex-col items-center rounded-3xl border border-border/60 bg-card px-5 py-8 text-center shadow-card sm:px-8 sm:py-10">
      <div className="relative mb-8 flex h-24 items-center justify-center" aria-hidden>
        <span className="absolute h-24 w-24 rounded-full bg-accent-brand/5" />
        <span className="absolute h-20 w-20 rounded-full bg-accent-brand/10" />
        <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-brand text-primary-foreground shadow-glow"><Lock className="h-6 w-6" /></span>
      </div>
      <span className="rounded-full bg-destructive/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-destructive">Access restricted</span>
      <h1 id="access-denied-title" className="mt-4 font-display text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
      {message && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{message}</p>}
      <p className="mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-border/60 bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
        <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden /><span className="truncate">Signed in as <span className="font-medium text-foreground">{s.persona.label}</span></span>
      </p>
      <div className="mt-6 flex w-full flex-col items-stretch justify-center gap-3 sm:flex-row sm:flex-wrap">
        <Button asChild className="kiosk-target gap-2 rounded-xl bg-gradient-brand shadow-glow"><Link to="/"><Home className="h-4 w-4" aria-hidden />Back to dashboard</Link></Button>
        {action && <Button asChild variant="outline" className="kiosk-target gap-2 rounded-xl"><Link to={action.to}>{action.label}<ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>}
        <Button variant="ghost" className="kiosk-target gap-2 rounded-xl" onClick={() => window.history.back()}><ArrowLeft className="h-4 w-4" aria-hidden />Go back</Button>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">Think this is a mistake? Contact your case manager or facility staff.</p>
    </section>
    </div>
  );
}
