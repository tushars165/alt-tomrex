import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarClock, CheckCircle2, ListChecks, ListOrdered, RotateCcw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";
import { CARD, INTERACTIVE, IconTile } from "@/components/premium";
import { PageHeader, meta } from "@/components/PageHeader";
import { fmtDate } from "@/lib/portal-data";
import { answeredCount, loadSurveyDraft, surveySubmissions, type Answers } from "@/lib/stage5";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/surveys/")({
  head: () => meta("Surveys", "Surveys assigned to you."),
  component: () => <AppShell><Page /></AppShell>,
});

function Page() {
  const done = surveySubmissions.use();
  const r = useRemote(portal.surveyList);
  const surveys = r.data ?? [];
  const { username } = useSession();
  // Drafts are in sessionStorage, so read them after mount (not during server render).
  const [drafts, setDrafts] = useState<Record<string, Answers>>({});
  useEffect(() => { setDrafts(Object.fromEntries((r.data ?? []).map((x) => [x.id, loadSurveyDraft(username, x.id)]).filter(([, d]) => d))); }, [r.data, username]);
  return (
    <div className="space-y-6">
      <PageHeader icon={ListChecks} title="Surveys" subtitle="Share how things are going. Your answers go to your care team." />
      {r.loading && <Loading />}
      {!r.loading && r.error && <EmptyState variant="page" icon={TriangleAlert} title="Couldn't load your surveys" description={r.error} action={<Button onClick={() => void r.reload()}><RotateCcw /> Try again</Button>} />}
      {!r.loading && !r.error && surveys.length === 0 && <EmptyState variant="page" icon={ListChecks} title="No surveys assigned" description="When your case team assigns a survey, it will appear here." />}
      <div className="rise-stagger grid gap-5 sm:grid-cols-2">{surveys.map((s) => {
        const submitted = !!done[s.id];
        const draft = submitted ? null : drafts[s.id];
        const progress = draft && s.fields.length ? answeredCount(s, draft) : 0;
        const left = s.due ? Math.ceil((new Date(`${s.due}T23:59`).getTime() - Date.now()) / 86400000) : null;
        const soon = !submitted && left !== null && left <= 3;
        const status = submitted ? { text: "Submitted", cls: "bg-success/15 text-success" } : left !== null && left < 0 ? { text: "Overdue", cls: "bg-destructive/10 text-destructive" } : soon ? { text: left === 0 ? "Due today" : `Due in ${left} day${left === 1 ? "" : "s"}`, cls: "bg-warning/25 text-warning-foreground dark:text-warning" } : progress > 0 ? { text: "In progress", cls: "bg-accent-brand/10 text-accent-brand" } : { text: "Assigned", cls: "bg-accent-brand/10 text-accent-brand" };
        return (
          <Link key={s.id} to="/surveys/$id" params={{ id: s.id }} className={cn(CARD, INTERACTIVE, "group flex flex-col gap-5 p-6 outline-none")}>
            <div className="flex items-start gap-4">
              <IconTile icon={submitted ? CheckCircle2 : ListChecks} tone={submitted ? "success" : "brand"} size="lg" className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3" />
              <div className="min-w-0 flex-1">
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", status.cls)}>{status.text}</span>
                <h2 className="mt-2 font-display text-lg font-bold leading-snug">{s.title}</h2>
              </div>
            </div>
            <ul className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              {s.fields.length > 0 && <li className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5"><ListOrdered className="h-3.5 w-3.5" aria-hidden />{s.fields.length} questions</li>}
              {s.due && <li className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5"><CalendarClock className="h-3.5 w-3.5" aria-hidden />Due {fmtDate(`${s.due}T12:00`)}</li>}
            </ul>
            {progress > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">{progress} of {s.fields.length} answered</p>
                <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent-brand" style={{ width: `${Math.round((progress / s.fields.length) * 100)}%` }} /></div>
              </div>
            )}
            <span className="mt-auto flex items-center justify-between border-t border-border/60 pt-4 text-sm font-semibold text-accent-brand">
              {submitted ? "View answers" : progress > 0 ? "Continue survey" : "Start survey"} <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </span>
          </Link>
        );
      })}</div>
    </div>
  );
}
