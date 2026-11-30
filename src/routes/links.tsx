import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ExternalLink, Link2 } from "lucide-react";
import { ResultsEmpty } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { matches } from "@/lib/portal-data";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";

export const Route = createFileRoute("/links")({
  head: () => meta("Helpful Links", "Hotlines, community centers and employment boards."),
  component: () => <AppShell><Page /></AppShell>,
});

function Page() {
  const [q, setQ] = useState("");
  const load = useRemote(portal.helpfulLinks);
  const rows = (load.data ?? []).filter((l) => matches(q, l.name, l.category, l.url));
  return (
    <div className="space-y-6">
      <PageHeader title="Helpful Links" filter={q} onFilter={setQ} />
      <div className={rows.length === 0 ? undefined : "rounded-lg border bg-card"}>
        {rows.length > 0 && (
        <Table>
          <TableHeader><TableRow><TableHead>Resource</TableHead><TableHead>Category</TableHead><TableHead>Link</TableHead></TableRow></TableHeader>
          <TableBody>{rows.map((l) => (
            <TableRow key={l.url}>
              <TableCell className="font-medium">{l.name}</TableCell>
              <TableCell><Badge variant="secondary">{l.category}</Badge></TableCell>
              <TableCell><a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent-brand hover:underline">Open <ExternalLink className="h-4 w-4" /></a></TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
        )}
        {load.loading && <Loading />}
        {!load.loading && rows.length === 0 && <ResultsEmpty icon={Link2} noun="links" query={q} onClear={() => setQ("")} title="No helpful links yet" description="Useful community resources will be listed here." />}
      </div>
    </div>
  );
}
