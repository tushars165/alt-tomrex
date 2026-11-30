import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ResultsEmpty } from "@/components/EmptyState";
import { Gavel } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDate, matches, type Sanction } from "@/lib/portal-data";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";

export const Route = createFileRoute("/sanctions")({
  head: () => meta("Disciplinary Sanctions", "Federal IR client sanctions and in-house sanctions."),
  component: () => <AppShell><Page /></AppShell>,
});

function SanctionTable({ title, rows, q, onClear }: { title: string; rows: Sanction[]; q: string; onClear: () => void }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <div className={rows.length === 0 ? undefined : "rounded-lg border bg-card"}>
        {rows.length > 0 && (
        <Table className="table-stack">
          <TableHeader><TableRow><TableHead>Sanction Type</TableHead><TableHead>Imposed Date</TableHead><TableHead>Expiration Date</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
          <TableBody>{rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell data-label="Sanction Type" className="font-medium">{r.type}</TableCell><TableCell data-label="Imposed Date">{fmtDate(r.imposed)}</TableCell><TableCell data-label="Expiration Date">{fmtDate(r.expires)}</TableCell>
              <TableCell data-label="Status">{new Date(r.expires) > new Date() ? <Badge variant="destructive">Active</Badge> : <Badge variant="secondary">Expired</Badge>}</TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
        )}
        {rows.length === 0 && <ResultsEmpty className="min-h-0 [&>div]:py-6" icon={Gavel} noun="sanctions" query={q} onClear={onClear} title="No sanctions" description="Nothing to show here. That's a good sign." />}
      </div>
    </section>
  );
}

function Page() {
  const [q, setQ] = useState("");
  const f = (r: Sanction) => matches(q, r.type);
  const r = useRemote(portal.sanctions);
  return (
    <div className="space-y-6">
      <PageHeader title="Disciplinary Sanctions" filter={q} onFilter={setQ} />
      {r.loading ? <Loading /> : <>
        <SanctionTable title="Federal IR Client Sanctions" rows={(r.data?.federal ?? []).filter(f)} q={q} onClear={() => setQ("")} />
        <SanctionTable title="In-House Sanctions" rows={(r.data?.inHouse ?? []).filter(f)} q={q} onClear={() => setQ("")} />
      </>}
    </div>
  );
}
