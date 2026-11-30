import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ClipboardCheck, Clock, Gauge, ListOrdered } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { CARD, INTERACTIVE, IconTile } from "@/components/premium";
import { PageHeader, meta } from "@/components/PageHeader";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { fmtDate } from "@/lib/portal-data";
import { Loading } from "@/components/Loading";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/assessments/")({
  head: () => meta("Assessments", "Psychological and risk assessments assigned to you."),
  component: () => <AppShell><Page /></AppShell>,
});

function Page() {
  const r = useRemote(portal.assessmentList);
  const assessments = r.data ?? [];
  return (
    <div className="space-y-6">
      <PageHeader icon={ClipboardCheck} title="Assessments" subtitle="Short questionnaires that help your care team tailor your plan." />
      {r.loading && <Loading />}
      {!r.loading && assessments.length === 0 && <EmptyState variant="page" icon={ClipboardCheck} title="No assessments assigned" description="When your case team assigns an assessment, it will appear here." />}
      <div className="rise-stagger grid gap-5 sm:grid-cols-2">{assessments.map((a) => (
        <Link key={a.id} to="/assessments/$id" params={{ id: a.id }} className={cn(CARD, INTERACTIVE, "group flex flex-col gap-5 p-6 outline-none")}>
          <div className="flex items-start gap-4">
            <IconTile icon={ClipboardCheck} tone="brand" size="lg" className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3" />
            <div className="min-w-0 flex-1">
              {a.completedAt
                ? <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">Completed {fmtDate(a.completedAt)}</span>
                : <span className="rounded-full bg-accent-brand/10 px-2.5 py-0.5 text-xs font-semibold text-accent-brand">Not started</span>}
              <h2 className="mt-2 font-display text-lg font-bold leading-snug">{a.title}</h2>
            </div>
          </div>
          <ul className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <li className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5"><ListOrdered className="h-3.5 w-3.5" aria-hidden />{a.questions.length} questions</li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5"><Clock className="h-3.5 w-3.5" aria-hidden />About {Math.max(2, Math.ceil(a.questions.length * 0.4))} min</li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5"><Gauge className="h-3.5 w-3.5" aria-hidden />1–5 scale</li>
          </ul>
          <span className="mt-auto flex items-center justify-between border-t border-border/60 pt-4 text-sm font-semibold text-accent-brand">
            {a.completedAt ? "Take again" : "Start assessment"} <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </span>
        </Link>
      ))}</div>
    </div>
  );
}
