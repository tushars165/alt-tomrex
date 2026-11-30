import { createFileRoute } from "@tanstack/react-router";
import { ListChecks, PartyPopper } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ResultsEmpty } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/lib/session";
import { fmtDate, matches, useReminders, type Reminder } from "@/lib/portal-data";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";

export const Route = createFileRoute("/reminders")({
  head: () => meta("Reminders & Tasks", "Track and complete your pending reminders and tasks."),
  component: () => <AppShell><RemindersPage /></AppShell>,
});

function RemindersPage() {
  const s = useSession();
  const all = useReminders();
  const load = useRemote(portal.loadReminders);
  const [q, setQ] = useState("");
  const list = (done: boolean) => all.filter((r) => r.completed === done && matches(q, r.title));
  const toggle = (r: Reminder) => {
    portal.toggleReminder(r.id, s.persona.impersonating?.staffName)
      .then(() => { s.audit(`reminder:toggle:${r.id}`); toast.success("Record updated successfully"); })
      .catch((e: Error) => toast.error(e.message));
  };
  const render = (rows: Reminder[], done: boolean) => load.loading ? <Loading /> : rows.length === 0
    ? <ResultsEmpty icon={done ? ListChecks : PartyPopper} noun="reminders" query={q} onClear={() => setQ("")} title={done ? "Nothing completed yet" : "You're all caught up"} description={done ? "Tasks you finish will be listed here." : "No open reminders or tasks right now."} />
    : rows.map((r) => (
      <label key={r.id} className="flex cursor-pointer items-center gap-3 rounded-md border bg-card p-4">
        <Checkbox checked={r.completed} onCheckedChange={() => toggle(r)} />
        <span className="flex-1"><span className="font-medium">{r.title}</span>
          {r.modifiedBy && <span className="block text-xs text-muted-foreground">{r.modifiedBy}</span>}</span>
        <span className="text-sm text-muted-foreground">Due {fmtDate(r.due)}</span>
      </label>
    ));
  return (
    <div className="space-y-6">
      <PageHeader title="Reminders & Tasks" filter={q} onFilter={setQ} />
      <Tabs defaultValue="open">
        <TabsList><TabsTrigger value="open">Not Completed ({list(false).length})</TabsTrigger><TabsTrigger value="done">Completed ({list(true).length})</TabsTrigger></TabsList>
        <TabsContent value="open" className="space-y-2">{render(list(false), false)}</TabsContent>
        <TabsContent value="done" className="space-y-2">{render(list(true), true)}</TabsContent>
      </Tabs>
    </div>
  );
}
