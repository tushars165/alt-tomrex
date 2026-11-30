import { createFileRoute } from "@tanstack/react-router";
import { Award, CalendarDays, Sparkles, Star, UserRound } from "lucide-react";
import { AccessDenied } from "@/components/AccessDenied";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { AnimatedCount, CARD, IconTile, PageHero, StatChip } from "@/components/premium";
import { meta } from "@/components/PageHeader";
import { Loading } from "@/components/Loading";
import { useSession } from "@/lib/session";
import { fmtDate } from "@/lib/portal-data";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";

export const Route = createFileRoute("/positive-incidents")({
  head: () => meta("Positive Incidents", "Awards and recognition you have earned."),
  component: () => <AppShell><Page /></AppShell>,
});

const ago = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`;
};

function Page() {
  const s = useSession();
  const r = useRemote(portal.positiveIncidents, [s.persona.enablePositiveIncidents]);
  if (s.persona.enablePositiveIncidents !== "Y") return <AccessDenied />;
  if (r.loading) return <Loading size="page" />;
  const rows = [...(r.data ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  const points = rows.reduce((sum, x) => sum + x.points, 0);
  const recent = rows.filter((x) => Date.now() - new Date(x.date).getTime() <= 30 * 86400000).length;
  if (rows.length === 0) return <EmptyState variant="page" icon={Award} title="No positive incidents yet" description="Awards and recognition from staff will show up here." />;

  return (
    <div className="rise-stagger space-y-6">
      <PageHero
        icon={Award}
        eyebrow="Recognition"
        title="Positive incidents"
        subtitle="Good work gets noticed. Here is the recognition you have earned from staff."
        stats={<>
          <StatChip icon={Award} label="Awards earned" value={<AnimatedCount value={rows.length} />} />
          {points > 0 && <StatChip icon={Star} label="Total points" value={<AnimatedCount value={points} />} />}
          <StatChip icon={Sparkles} label="Last 30 days" value={<AnimatedCount value={recent} />} />
        </>}
      />
      <div className="grid gap-5 md:grid-cols-2">
        {rows.map((x, i) => (
          <article key={x.id} className={`${CARD} flex gap-4 p-5 sm:p-6 ${i === 0 ? "is-featured" : ""}`}>
            <IconTile icon={Award} tone="warning" size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {i === 0 && <span className="rounded-full bg-accent-brand px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-accent-brand-foreground">Latest</span>}
                {x.points > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-gradient-brand px-2.5 py-0.5 text-xs font-bold text-primary-foreground shadow-glow"><Star className="h-3 w-3" aria-hidden />+{x.points} points</span>}
              </div>
              <h2 className="mt-1.5 font-display text-lg font-bold leading-snug">{x.award}</h2>
              {x.description && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{x.description}</p>}
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" aria-hidden />{fmtDate(x.date)} · {ago(x.date)}</span>
                {x.staff && <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" aria-hidden />{x.staff}</span>}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
