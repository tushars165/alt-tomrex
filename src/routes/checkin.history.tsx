import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { MapPin, ScanFace } from "lucide-react";
import { ResultsEmpty } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDate, fmtTime, matches } from "@/lib/portal-data";
import { checkins, mapsUrl } from "@/lib/stage5";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";

export const Route = createFileRoute("/checkin/history")({
  head: () => meta("Check-In History", "Past photo and GPS check-ins."),
  component: () => <AppShell><Page /></AppShell>,
});

const deviceCheck = (a: { status: string; score: number | null }) =>
  a.status === "match" ? `Device check: looks like you (${a.score}%)` : a.status === "unclear" ? `Device check: unclear (${a.score}%)` : a.status === "no_match" ? `Device check: doesn't look like your baseline (${a.score}%)`
  : a.status === "no_face" ? "Device check: no face found" : a.status === "multiple_faces" ? "Device check: more than one face" : a.status === "no_baseline" ? "Device check: no baseline photo" : "Device check: couldn't compare";

function Page() {
  const list = checkins.use();
  const load = useRemote(portal.loadCheckIns);
  const [q, setQ] = useState("");
  const rows = list.filter((c) => matches(q, c.result, fmtDate(c.at)));
  return (
    <div className="space-y-6">
      <PageHeader title="Check-In History" filter={q} onFilter={setQ}><Button asChild><Link to="/checkin/capture">New Check-In</Link></Button></PageHeader>
      <div className={!load.loading && rows.length === 0 ? undefined : "rounded-2xl border border-border/60 bg-card shadow-card overflow-hidden"}>
        {rows.length > 0 && (
        <Table className="table-stack">
          <TableHeader><TableRow><TableHead>Date & Time</TableHead><TableHead>Coordinates</TableHead><TableHead>Accuracy</TableHead><TableHead>Result</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>{rows.map((c) => (
            <TableRow key={c.id}>
              <TableCell data-label="Date & Time">{fmtDate(c.at)} {fmtTime(c.at)}</TableCell>
              <TableCell data-label="Coordinates" className="font-mono text-sm">{c.lat.toFixed(5)}, {c.lng.toFixed(5)}</TableCell>
              <TableCell data-label="Accuracy">{c.accuracy ? `±${c.accuracy} m` : "—"}</TableCell>
              <TableCell data-label="Result"><Badge variant={c.result === "Verified" ? "default" : "destructive"}>{c.result}{c.match ? ` · ${c.match}%` : ""}</Badge>{c.advisory && <span className="mt-1 block text-xs text-muted-foreground" title="Estimated on your device. Staff make the final decision.">{deviceCheck(c.advisory)}</span>}</TableCell>
              <TableCell className="text-right"><Button size="sm" variant="outline" asChild>
                <a href={mapsUrl(c.lat, c.lng)} target="_blank" rel="noopener noreferrer"><MapPin /> View on Google Maps</a></Button></TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
        )}
        {load.loading && <Loading />}
        {!load.loading && rows.length === 0 && <ResultsEmpty icon={ScanFace} noun="check-ins" query={q} onClear={() => setQ("")} title="No check-ins yet" description="Your verified check-ins will be listed here." action={<Button asChild><Link to="/checkin/capture">New check-in</Link></Button>} />}
      </div>
    </div>
  );
}
