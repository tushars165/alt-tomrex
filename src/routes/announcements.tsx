import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { BellRing, CalendarClock, Megaphone } from "lucide-react";
import { ResultsEmpty } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { CARD, IconTile } from "@/components/premium";
import { PageHeader, meta } from "@/components/PageHeader";
import { fmtDate, matches } from "@/lib/portal-data";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/announcements")({
  head: () => meta("Announcements", "Current institutional notices and announcements."),
  component: () => <AppShell><Page /></AppShell>,
});

const daysLeft = (expires: string) => Math.ceil((new Date(expires).getTime() - Date.now()) / 86400000);

function Page() {
  const [q, setQ] = useState("");
  const r = useRemote(portal.announcements);
  const all = r.data ?? [];
  const rows = all.filter((a) => matches(q, a.headline, a.html));
  const soon = all.filter((a) => daysLeft(a.expires) <= 3).length;

  return (
    <div className="space-y-6">
      <PageHeader icon={Megaphone} title="Announcements" subtitle="Notices and updates from your facility." filter={q} onFilter={setQ}>
        {all.length > 0 && <>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-brand/10 px-3 py-1.5 text-xs font-semibold text-accent-brand"><BellRing className="h-3.5 w-3.5" aria-hidden />{all.length} active</span>
          {soon > 0 && <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/25 px-3 py-1.5 text-xs font-semibold text-warning-foreground dark:text-warning"><CalendarClock className="h-3.5 w-3.5" aria-hidden />{soon} expiring soon</span>}
        </>}
      </PageHeader>
      {r.loading && <Loading />}
      {!r.loading && rows.length === 0 && <ResultsEmpty variant="page" icon={Megaphone} noun="announcements" query={q} onClear={() => setQ("")} title="No announcements" description="You're all caught up. New facility announcements will appear here." />}
      <div className="rise-stagger grid gap-5 md:grid-cols-2">
        {rows.map((a, i) => {
          const left = daysLeft(a.expires);
          const urgent = left <= 3;
          return (
            <article key={a.id} className={cn(CARD, "flex flex-col p-0", i === 0 && rows.length > 1 && "is-featured md:col-span-2")}>
              <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", urgent ? "bg-warning" : "bg-gradient-to-b from-accent-brand to-brand-glow")} />
              <div className="flex flex-1 flex-col gap-4 p-5 pl-6 sm:p-6 sm:pl-7">
                <div className="flex items-start gap-4">
                  <IconTile icon={urgent ? CalendarClock : Megaphone} tone={urgent ? "warning" : "brand"} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {i === 0 && rows.length > 1 && <span className="rounded-full bg-accent-brand px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-accent-brand-foreground">Latest</span>}
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", urgent ? "bg-warning/25 text-warning-foreground dark:text-warning" : "bg-success/15 text-success")}>
                        {left <= 0 ? "Expires today" : left === 1 ? "Expires tomorrow" : urgent ? `Expires in ${left} days` : "Active"}
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-bold leading-snug">{a.headline}</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">Posted by facility staff · expires {fmtDate(a.expires)}</p>
                  </div>
                </div>
                <div className="space-y-2 text-[15px] leading-relaxed text-muted-foreground [&_li]:marker:text-accent-brand [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: a.html }} />
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
