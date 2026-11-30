import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FileText, Folder, Library } from "lucide-react";
import { ResultsEmpty } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { matches } from "@/lib/portal-data";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";

export const Route = createFileRoute("/resources")({
  head: () => meta("Resource Library", "Downloadable reentry guides, templates and forms."),
  component: () => <AppShell><Page /></AppShell>,
});

function Page() {
  const [q, setQ] = useState("");
  const remote = useRemote(portal.resources);
  const resources = remote.data ?? [];
  const [progress, setProgress] = useState<Record<string, number>>({});
  const active = Object.entries(progress).filter(([, v]) => v < 100);

  useEffect(() => {
    if (active.length === 0) return;
    const t = setInterval(() => setProgress((p) => {
      const next = { ...p };
      for (const k of Object.keys(next)) if ((next[k] ?? 0) < 100) {
        next[k] = Math.min(100, (next[k] ?? 0) + 20);
        if (next[k] === 100) {
          const f = resources.find((r) => r.id === k);
          portal.downloadResource(k, f?.name ?? "file").then(() => toast.success(`${f?.name} downloaded securely`)).catch((e: Error) => toast.error(e.message));
        }
      }
      return next;
    }), 300);
    return () => clearInterval(t);
  }, [active.length]);

  const rows = resources.filter((r) => matches(q, r.name, r.folder, r.type));
  const folders = [...new Set(rows.map((r) => r.folder))];
  return (
    <div className="space-y-6">
      <PageHeader title="Resource Library" filter={q} onFilter={setQ} />
      <div className={!remote.loading && rows.length === 0 ? undefined : "rounded-lg border bg-card"}>
        {rows.length > 0 && (
        <Table className="table-stack">
          <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Size</TableHead><TableHead className="w-48">Status</TableHead></TableRow></TableHeader>
          <TableBody>
            {folders.map((f) => [
              <TableRow key={f} className="bg-muted/50"><TableCell colSpan={4} className="font-semibold"><Folder className="mr-2 inline h-4 w-4" />{f}</TableCell></TableRow>,
              ...rows.filter((r) => r.folder === f).map((r) => (
                <TableRow key={r.id}>
                  <TableCell data-label="Name"><button className="flex items-center gap-2 text-left sm:pl-6 text-accent-brand hover:underline" disabled={(progress[r.id] ?? 100) < 100 && r.id in progress}
                    onClick={() => setProgress((p) => ({ ...p, [r.id]: 0 }))}><FileText className="h-4 w-4" />{r.name}</button></TableCell>
                  <TableCell data-label="Type">{r.type}</TableCell><TableCell data-label="Size">{r.size}</TableCell>
                  <TableCell data-label="Status">{r.id in progress ? ((progress[r.id] ?? 0) < 100
                    ? <div className="space-y-1"><Progress value={progress[r.id]} /><span className="text-xs text-muted-foreground">Secure download {progress[r.id]}%</span></div>
                    : <span className="text-sm text-muted-foreground">Downloaded</span>) : null}</TableCell>
                </TableRow>
              )),
            ])}
          </TableBody>
        </Table>
        )}
        {remote.loading && <Loading />}
        {!remote.loading && rows.length === 0 && <ResultsEmpty icon={Library} noun="resources" query={q} onClear={() => setQ("")} title="No resources yet" description="Documents and guides shared with you will appear here." />}
      </div>
    </div>
  );
}
