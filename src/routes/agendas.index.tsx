import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import { toast } from "sonner";
import { CalendarClock, CalendarDays, CalendarIcon, Copy, Eye, History, Pencil, Plus, type LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DatePicker } from "@/components/DatePicker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSession } from "@/lib/session";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";
import { fmtDate, fmtTime } from "@/lib/portal-data";
import { DAY, canEdit, copyAgenda, getAgendas, updateAgenda, useAgendas, TRANSPORTS, type Agenda, type Status } from "@/lib/agenda";

export const Route = createFileRoute("/agendas/")({
  head: () => meta("Agendas", "View, copy and request leave and agenda schedules."),
  component: () => <AppShell><AgendasPage /></AppShell>,
});

const statusVariant: Record<Status, "success" | "warning" | "danger"> = { Approved: "success", Pending: "warning", Denied: "danger" };
const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

type Modal = { kind: "details" | "edit" | "copy" | "logs"; agenda: Agenda } | null;

function AgendasPage() {
  const s = useSession();
  const local = useAgendas();
  const today = startOfDay(new Date());
  const minD = new Date(today.getTime() - 7 * DAY), maxD = new Date(today.getTime() + 30 * DAY);
  const [range, setRange] = useState<DateRange | undefined>({ from: today, to: new Date(today.getTime() + 3 * DAY) });
  const [status, setStatus] = useState<"all" | Status>("all");
  const [modal, setModal] = useState<Modal>(null);
  const who = s.persona.impersonating?.staffName ?? "John Doe";

  const from = range?.from ? startOfDay(range.from) : minD;
  const to = new Date(startOfDay(range?.to ?? range?.from ?? maxD).getTime() + DAY - 1);
  // Supabase: load everything once into the shared working copy (deps exclude `local` so our own edits don't trigger a reload that could overwrite them).
  const supaMode = s.authMode === "supabase" && !s.live;
  const remote = useRemote(() => (supaMode ? portal.loadAgendas().then(() => [] as Agenda[]) : portal.agendasForRange(from, to)), supaMode ? [] : [from.getTime(), to.getTime(), local]);
  const waiting = remote.loading && (s.live || supaMode);
  const all = s.live ? remote.data ?? [] : supaMode && remote.loading ? [] : local;
  const rows = useMemo(() => {
    return all.filter((a) => { const d = new Date(a.start); return d >= from && d <= to && (status === "all" || a.status === status); })
      .sort((a, b) => a.start.localeCompare(b.start));
  }, [all, from.getTime(), to.getTime(), status]);

  return (
    <div className="space-y-6 pb-24">
      <PageHeader title="Agendas">
        <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
          <SelectTrigger className="w-36" aria-label="Status filter"><SelectValue /></SelectTrigger>
          <SelectContent>{["all", "Approved", "Pending", "Denied"].map((v) => <SelectItem key={v} value={v}>{v === "all" ? "All statuses" : v}</SelectItem>)}</SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="justify-start"><CalendarIcon className="h-4 w-4" />
              {range?.from ? `${format(range.from, "MMM d")} – ${format(range.to ?? range.from, "MMM d, yyyy")}` : "Pick dates"}</Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="end">
            <Calendar mode="range" selected={range} onSelect={setRange} numberOfMonths={2} defaultMonth={range?.from ?? today}
              disabled={[{ before: minD }, { after: maxD }]} className="pointer-events-auto p-3" />
          </PopoverContent>
        </Popover>
      </PageHeader>

      <div className={rows.length === 0 && !waiting ? undefined : "rounded-2xl border border-border/60 bg-card shadow-card overflow-hidden"}>
        {rows.length > 0 && (
        <Table className="table-stack">
          <TableHeader><TableRow><TableHead>Agenda Type</TableHead><TableHead>Start Time</TableHead><TableHead>End Time</TableHead><TableHead>Request Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
          <TableBody>{rows.map((a) => (
            <TableRow key={a.id}>
              <TableCell data-label="Agenda Type" className="font-medium">{a.type}</TableCell>
              <TableCell data-label="Start Time">{fmtDate(a.start)} {fmtTime(a.start)}</TableCell>
              <TableCell data-label="End Time">{fmtTime(a.end)}</TableCell>
              <TableCell data-label="Request Status"><Badge variant={statusVariant[a.status]}>{a.status}</Badge></TableCell>
              <TableCell data-label="Actions" className="space-x-1 text-right">
                <Button size="icon" variant="ghost" aria-label="Details" onClick={() => setModal({ kind: "details", agenda: a })}><Eye /></Button>
                {canEdit(a) && <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setModal({ kind: "edit", agenda: a })}><Pencil /></Button>}
                {a.status === "Approved" && new Date(a.start).getTime() < Date.now() &&
                  <Button size="icon" variant="ghost" aria-label="Copy agenda" onClick={() => setModal({ kind: "copy", agenda: a })}><Copy /></Button>}
                <Button size="icon" variant="ghost" aria-label="Change logs" onClick={() => setModal({ kind: "logs", agenda: a })}><History /></Button>
              </TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
        )}
        {waiting && <Loading />}
        {!waiting && rows.length === 0 && <EmptyState icon={CalendarDays} title="No agendas in this range" description="Try a different date range or status filter." action={s.persona.enableAgendaRequests === "Y" ? <Button asChild><Link to="/agendas/new"><Plus className="mr-1.5 h-4 w-4" />Add agenda request</Link></Button> : undefined} />}
      </div>

      {s.persona.enableAgendaRequests === "Y" && (
        <Button asChild size="lg" className="fixed bottom-4 right-4 z-20 rounded-full shadow-lg sm:bottom-6 sm:right-6">
          <Link to="/agendas/new"><Plus /> Add Agenda Request</Link>
        </Button>
      )}

      <Dialog open={!!modal} onOpenChange={(o) => !o && setModal(null)}>
        <DialogContent>
          {modal?.kind === "details" && <Details a={modal.agenda} />}
          {modal?.kind === "logs" && <Logs a={modal.agenda} />}
          {modal?.kind === "copy" && <CopyForm a={modal.agenda} who={who} onDone={() => setModal(null)} />}
          {modal?.kind === "edit" && <EditForm a={modal.agenda} who={who} onDone={() => setModal(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Head({ title, desc, icon }: { title: string; desc: string; icon: LucideIcon }) {
  return <DialogHeader icon={icon}><DialogTitle>{title}</DialogTitle><DialogDescription>{desc}</DialogDescription></DialogHeader>;
}

function Details({ a }: { a: Agenda }) {
  const leg = (l: Agenda["outbound"]) => [l.mode, l.driver, l.vehicle].filter(Boolean).join(" · ");
  return (<>
    <Head icon={CalendarClock} title={`${a.type} leave`} desc={`${fmtDate(a.start)}, ${fmtTime(a.start)} – ${fmtTime(a.end)}`} />
    <dl className="divide-y divide-border/60 rounded-xl border border-border/60 bg-muted/20">
      {([
        ["Status", <Badge key="s" variant={statusVariant[a.status]}>{a.status}</Badge>],
        ["Destinations", a.destinations.join(", ") || "—"],
        ["Outbound", leg(a.outbound) || "—"],
        ["Return", leg(a.returnLeg) || "—"],
        ["Comments", a.comments || "—"],
      ] as [string, ReactNode][]).map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-6 px-4 py-3 text-[15px]">
          <dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  </>);
}

function Logs({ a }: { a: Agenda }) {
  return (<>
    <Head icon={History} title="Change logs" desc={`History for ${a.type} on ${fmtDate(a.start)}`} />
    <ol className="relative ml-1.5 space-y-5 border-l-2 border-border/70 pl-6">
      {a.logs.map((l, i) => (
        <li key={i} className="relative">
          <span aria-hidden className={`absolute -left-[33px] top-1 h-3 w-3 rounded-full ring-4 ring-card ${i === a.logs.length - 1 ? "bg-accent-brand" : "bg-muted-foreground/50"}`} />
          <p className="text-[15px] font-medium">{l.action}</p>
          <p className="text-sm text-muted-foreground">{l.by} · {fmtDate(l.at)} {fmtTime(l.at)}</p>
        </li>
      ))}
    </ol>
  </>);
}

function CopyForm({ a, who, onDone }: { a: Agenda; who: string; onDone: () => void }) {
  const [date, setDate] = useState("");
  const [err, setErr] = useState("");
  return (<>
    <Head icon={Copy} title="Copy agenda" desc={`Clone this ${a.type} leave (${fmtTime(a.start)}–${fmtTime(a.end)}) to a new date.`} />
    <Label htmlFor="copy-date">New date</Label>
    <DatePicker id="copy-date" value={date} onChange={(d) => { setDate(d); setErr(""); }} />
    {err && <p className="text-sm text-destructive">{err}</p>}
    <DialogFooter><Button disabled={!date} onClick={() => {
      const r = copyAgenda(a.id, new Date(`${date}T00:00`), who);
      if (typeof r === "string") return setErr(r);
      toast.success("Agenda copied as a new pending request"); onDone();
      void portal.saveAgenda(r, "insert").then(() => portal.loadAgendas()).catch((e: Error) => { toast.error(e.message); void portal.loadAgendas(); });
    }}>Copy</Button></DialogFooter>
  </>);
}

function EditForm({ a, who, onDone }: { a: Agenda; who: string; onDone: () => void }) {
  const [mode, setMode] = useState(a.outbound.mode);
  const [comments, setComments] = useState(a.comments);
  return (<>
    <Head icon={Pencil} title="Edit request" desc="Saving resubmits the request for approval." />
    <Label>Transport mode</Label>
    <Select value={mode} onValueChange={(v) => setMode(v as typeof mode)}>
      <SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger>
      <SelectContent>{TRANSPORTS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
    </Select>
    <Label htmlFor="edit-c">Comments</Label>
    <Input id="edit-c" value={comments} onChange={(e) => setComments(e.target.value)} />
    <DialogFooter><Button onClick={() => {
      updateAgenda(a.id, { outbound: { ...a.outbound, mode }, comments, status: "Pending" }, who, "Request edited and resubmitted");
      toast.success("Record updated successfully"); onDone();
      const saved = getAgendas().find((x) => x.id === a.id);
      if (saved) void portal.saveAgenda(saved, "update").then(() => portal.loadAgendas()).catch((e: Error) => { toast.error(e.message); void portal.loadAgendas(); });
    }}>Save</Button></DialogFooter>
  </>);
}
