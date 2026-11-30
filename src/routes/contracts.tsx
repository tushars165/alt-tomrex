import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronRight, FileSignature, ListChecks, Target } from "lucide-react";
import { EmptyState, ResultsEmpty } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDate, matches } from "@/lib/portal-data";
import { stepProgress } from "@/lib/stage5";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";

export const Route = createFileRoute("/contracts")({
  head: () => meta("Treatment Contracts", "Treatment plans, goals and action steps."),
  component: () => <AppShell><Page /></AppShell>,
});

const d = (s: string) => fmtDate(`${s}T12:00`);

function Page() {
  const [q, setQ] = useState("");
  const [cId, setC] = useState<string | null>(null);
  const [gId, setG] = useState<string | null>(null);
  const list = useRemote(portal.contracts);
  const contracts = list.data ?? [];
  const c0 = contracts.find((x) => x.id === cId);
  const goals = useRemote(async () => (cId ? portal.contractGoals(cId) : null), [cId]);
  const c = c0 && { ...c0, goals: goals.data ?? c0.goals };
  const g0 = c?.goals.find((x) => x.id === gId);
  const steps = useRemote(async () => (gId ? portal.goalActions(gId) : null), [gId]);
  const g = g0 && { ...g0, steps: steps.data ?? g0.steps };
  const busy = list.loading || (!!cId && goals.loading) || (!!gId && steps.loading);
  const crumb = "text-accent-brand hover:underline";
  const emptyView = !busy && (
    (!c && contracts.filter((x) => matches(q, x.name)).length === 0) ||
    (!!c && !g && c.goals.filter((x) => matches(q, x.description)).length === 0) ||
    (!!g && g.steps.length === 0)
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Treatment Contracts" filter={q} onFilter={setQ} />
      <nav className="flex items-center gap-1 text-sm">
        <button className={crumb} onClick={() => { setC(null); setG(null); }}>Contracts</button>
        {c && <><ChevronRight className="h-4 w-4" /><button className={crumb} onClick={() => setG(null)}>{c.name}</button></>}
        {g && <><ChevronRight className="h-4 w-4" /><span>{g.description}</span></>}
      </nav>
      <div className={emptyView ? undefined : "rounded-2xl border border-border/60 bg-card shadow-card overflow-hidden"}>
        {busy && <Loading />}
        {!busy && !c && contracts.length === 0 && <EmptyState icon={FileSignature} title="No treatment contracts" description="Treatment plans created with your care team will appear here." />}
        {!busy && !c && contracts.length > 0 && contracts.filter((x) => matches(q, x.name)).length === 0 && <ResultsEmpty icon={FileSignature} noun="contracts" query={q} onClear={() => setQ("")} title="No contracts" />}
        {!busy && !c && contracts.filter((x) => matches(q, x.name)).length > 0 && <Table>
          <TableHeader><TableRow><TableHead>Treatment Plan Name</TableHead><TableHead>Assigned Date</TableHead><TableHead>Goals</TableHead></TableRow></TableHeader>
          <TableBody>{contracts.filter((x) => matches(q, x.name)).map((x) => (
            <TableRow key={x.id} className="cursor-pointer" onClick={() => { setC(x.id); setQ(""); }}>
              <TableCell className="font-medium text-accent-brand">{x.name}</TableCell><TableCell>{d(x.assigned)}</TableCell><TableCell>{x.goals.length}</TableCell>
            </TableRow>))}</TableBody>
        </Table>}
        {!busy && c && !g && c.goals.length === 0 && <EmptyState icon={Target} title="No goals yet" description="Goals for this plan will be added by your case team." />}
        {!busy && c && !g && c.goals.length > 0 && c.goals.filter((x) => matches(q, x.description)).length === 0 && <ResultsEmpty icon={Target} noun="goals" query={q} onClear={() => setQ("")} title="No goals" />}
        {!busy && c && !g && c.goals.filter((x) => matches(q, x.description)).length > 0 && <Table>
          <TableHeader><TableRow><TableHead>Goal Description</TableHead><TableHead>Target Date</TableHead><TableHead>Achieved Date</TableHead><TableHead>Progress</TableHead></TableRow></TableHeader>
          <TableBody>{c.goals.filter((x) => matches(q, x.description)).map((x) => (
            <TableRow key={x.id} className="cursor-pointer" onClick={() => { setG(x.id); setQ(""); }}>
              <TableCell className="font-medium text-accent-brand">{x.description}</TableCell><TableCell>{d(x.target)}</TableCell>
              <TableCell>{x.achieved ? d(x.achieved) : "—"}</TableCell><TableCell className="w-40"><Progress value={stepProgress(x)} /></TableCell>
            </TableRow>))}</TableBody>
        </Table>}
        {!busy && g && g.steps.length === 0 && <EmptyState icon={ListChecks} title="No action steps yet" description="Steps for this goal will appear here." />}
        {!busy && g && g.steps.length > 0 && <Table>
          <TableHeader><TableRow><TableHead>Action Step</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
          <TableBody>{g.steps.filter((x) => matches(q, x.text, x.status)).map((x) => (
            <TableRow key={x.id}><TableCell>{x.text}</TableCell>
              <TableCell><Badge variant={x.status === "Completed" ? "default" : x.status === "In Progress" ? "secondary" : "outline"}>{x.status}</Badge></TableCell></TableRow>))}</TableBody>
        </Table>}
      </div>
    </div>
  );
}
