import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarDays, Check, CheckCircle2, Clock, Info, Loader2, MapPin, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { AccessDenied } from "@/components/AccessDenied";
import { AppShell } from "@/components/AppShell";
import { meta } from "@/components/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/lib/session";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading, LoadingOverlay } from "@/components/Loading";
import { Stepper } from "@/components/Stepper";
import { DateTimePicker } from "@/components/DatePicker";
import {
  DESTINATIONS, DRIVERS, PURPOSES, TRANSPORTS, VEHICLES, addAgenda, computeArrival, setWizardOptions, destName, emptyWizard,
  earliestActivityStart, needsDriver, needsVehicle, placeStop, reviewIssues, scheduleIssue, validateStep, type Leg, type Stop, type WizardData,
} from "@/lib/agenda";

export const Route = createFileRoute("/agendas/new")({
  head: () => meta("New Agenda Request", "Step-by-step leave and agenda request wizard."),
  component: NewAgenda,
});

/** Keyed on the navigation, so following a "new request" link while already here still starts an empty form. */
function NewAgenda() {
  const nav = useRouterState({ select: (r) => r.location.state.__TSR_key });
  return <AppShell><Wizard key={nav} /></AppShell>;
}

/** title: step name · hint: sidebar subtitle · desc: card header text. */
const STEPS = [
  { title: "Purpose & Timing", hint: "Reason and departure", desc: "Tell us why you're leaving and when you plan to depart." },
  { title: "Outbound Travel", hint: "Time to first stop", desc: "How long it takes to reach your first destination." },
  { title: "Outbound Transport", hint: "How you'll get there", desc: "Choose how you'll travel, plus any required driver or vehicle." },
  { title: "First Destination", hint: "Where and when", desc: "Pick your first destination and the activity window." },
  { title: "Return or Add Stop", hint: "Head back or add a stop", desc: "Decide whether you're heading back to the facility or visiting another destination first." },
  { title: "Intermediate Travel", hint: "Time between stops", desc: "Travel time between each of your stops." },
  { title: "Return Transport", hint: "How you'll get back", desc: "Choose how you'll return, plus any required driver or vehicle." },
  { title: "Return Travel", hint: "Time back to facility", desc: "How long the trip back to the facility takes." },
  { title: "Arrival Calculator", hint: "Expected return", desc: "Your expected arrival time, worked out from the details so far." },
  { title: "Comments", hint: "Notes for supervisor", desc: "Anything your supervisor should know when reviewing this request." },
  { title: "Review & Submit", hint: "Check and send", desc: "Check every detail before sending the request for approval." },
] as const;
/** Purpose & Timing, First Destination, Intermediate Stops, Return Travel: the steps that change the schedule's span. */
const SCHEDULE_STEPS = [0, 3, 4, 7];
/** "09:30" → "9:30 AM" in the viewer's locale. */
const fmtTime = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return new Date(2000, 0, 1, h ?? 0, m ?? 0).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
const stepAt = (i: number) => STEPS[i] ?? STEPS[0];

function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return <div className={`space-y-1.5 ${className ?? ""}`}><Label>{label}</Label>{children}{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>;
}
function Pick({ value, onChange, options, placeholder }: { value: string; onChange: (v: string) => void; options: readonly string[]; placeholder: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={placeholder}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
    </Select>
  );
}
function LegFields({ leg, onChange }: { leg: Leg; onChange: (l: Leg) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Transport mode" className="sm:col-span-2"><Pick value={leg.mode} placeholder="Choose transport" options={TRANSPORTS} onChange={(v) => onChange({ mode: v as Leg["mode"], driver: "", vehicle: "" })} /></Field>
      {needsDriver(leg.mode) && <Field label="Driver"><Pick value={leg.driver} placeholder="Choose driver" options={DRIVERS} onChange={(v) => onChange({ ...leg, driver: v })} /></Field>}
      {needsVehicle(leg.mode) && <Field label="Approved vehicle"><Pick value={leg.vehicle} placeholder="Choose vehicle" options={VEHICLES} onChange={(v) => onChange({ ...leg, vehicle: v })} /></Field>}
    </div>
  );
}
function Minutes({ label, hint, value, onChange }: { label: string; hint: string; value: number; onChange: (n: number) => void }) {
  return <Field label={label} hint={hint}><Input type="number" min={0} value={value} onChange={(e) => onChange(Number(e.target.value))} className="sm:w-48" /></Field>;
}
function DestinationFields({ stop, onChange }: { stop: Stop; onChange: (s: Stop) => void }) {
  const [q, setQ] = useState("");
  const d = DESTINATIONS.find((x) => x.id === stop.destinationId);
  const hits = DESTINATIONS.filter((x) => (x.name + x.address).toLowerCase().includes(q.toLowerCase()));
  return (<>
    <Field label="Search destinations"><Input placeholder="Name or address…" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
    <div className="grid gap-2">{hits.map((x) => (
      <button key={x.id} type="button" onClick={() => onChange({ ...stop, destinationId: x.id })}
        className={`rounded-xl border border-border/60 p-3 transition-colors text-left ${x.id === stop.destinationId ? "border-accent-brand bg-muted" : "hover:bg-muted"}`}>
        <span className="font-medium">{x.name}</span><br /><span className="text-xs text-muted-foreground">{x.address}</span>
      </button>
    ))}</div>
    {d && <p className="rounded-md bg-muted p-3 text-sm"><b>Address:</b> {d.address}</p>}
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Activity start"><Input type="time" value={stop.activityStart} onChange={(e) => onChange({ ...stop, activityStart: e.target.value })} /></Field>
      <Field label="Activity end"><Input type="time" value={stop.activityEnd} onChange={(e) => onChange({ ...stop, activityEnd: e.target.value })} /></Field>
    </div>
  </>);
}

/** Live recap beside the form on wide screens; fills in as the wizard progresses. */
function Summary({ w, arrival }: { w: WizardData; arrival: Date | null }) {
  const leg = (l: Leg) => [l.mode, l.driver, l.vehicle].filter(Boolean).join(" · ");
  const stops = [w.first, ...w.stops].filter((x) => x.destinationId).map((x) => destName(x.destinationId));
  const rows: [string, string][] = [
    ["Purpose", w.purpose],
    ["Departure", w.departure ? new Date(w.departure).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : ""],
    ["Outbound", leg(w.outbound)],
    ["Destinations", stops.join(" → ")],
    ["Return", leg(w.returnLeg)],
    ["Expected arrival", arrival ? arrival.toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : ""],
  ];
  return (
    <aside aria-label="Request summary" className="hidden xl:block self-start rounded-xl border border-border/60 bg-muted/40 p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Request summary</p>
      <dl className="mt-3 space-y-3 text-sm">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className={v ? "font-medium" : "text-muted-foreground/60"}>{v || "Not set yet"}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

const NEXT_STEPS = [
  { title: "Request submitted", detail: "Your request has been sent.", done: true },
  { title: "Supervisor review", detail: "Your supervisor checks the plan, times and transport.", done: false },
  { title: "Decision", detail: "You'll get a notification when it's approved or denied.", done: false },
];

/** Confirmation shown after a successful submit. */
function Submitted({ w, arrival, onAgendas, onNew }: { w: WizardData; arrival: Date | null; onAgendas: () => void; onNew: () => void }) {
  const at = (d: Date) => d.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const rows: [string, string][] = [
    ["Purpose", w.purpose],
    ["Departure", w.departure ? at(new Date(w.departure)) : "—"],
    ["Expected return", arrival ? at(arrival) : "—"],
    ["Destinations", [w.first, ...w.stops].map((x) => destName(x.destinationId)).filter(Boolean).join(" → ") || "—"],
    ["Transport", [w.outbound.mode, w.returnLeg.mode].filter(Boolean).filter((m, i, a) => a.indexOf(m) === i).join(" / ") || "—"],
  ];
  return (
    <div className="w-full py-4 sm:py-8">
      <section aria-labelledby="done-title" className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card">
        <div className="flex flex-col items-center gap-3 border-b border-border/60 bg-accent-brand/5 px-6 py-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-brand shadow-glow motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-500">
            <CheckCircle2 aria-hidden className="h-8 w-8 text-primary-foreground" />
          </span>
          <h1 id="done-title" className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Request submitted</h1>
          <p className="max-w-md text-sm text-muted-foreground">Your <span className="font-semibold text-foreground">{w.purpose}</span> request has been sent to your supervisor for approval.</p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-warning/10 px-3 py-1 text-xs font-semibold text-warning-foreground dark:text-warning">
            <Clock aria-hidden className="h-3.5 w-3.5" /> Pending approval
          </span>
        </div>

        <div className="grid gap-8 px-6 py-8 md:grid-cols-[minmax(0,1fr)_16rem]">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Request details</h2>
            <dl className="mt-3 divide-y divide-border/60 rounded-xl border border-border/60">
              {rows.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 px-4 py-2.5 text-sm">
                  <dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">What happens next</h2>
            <ol className="mt-3">
              {NEXT_STEPS.map((n, i) => (
                <li key={n.title} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < NEXT_STEPS.length - 1 && <span aria-hidden className="absolute left-[0.6875rem] top-7 h-[calc(100%-1.75rem)] w-0.5 rounded-full bg-border" />}
                  <span aria-hidden className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${n.done ? "bg-accent-brand text-primary-foreground" : "border border-border bg-card text-muted-foreground"}`}>
                    {n.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{n.title}</p>
                    <p className="text-xs text-muted-foreground">{n.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-muted/40 px-6 py-4 sm:flex-row sm:justify-end">
          <Button variant="outline" className="rounded-full" onClick={onNew}><Plus /> New request</Button>
          <Button className="rounded-full px-6" onClick={onAgendas}><CalendarDays /> View my agendas</Button>
        </div>
      </section>
    </div>
  );
}

function Wizard() {
  const s = useSession();
  const navigate = useNavigate();
  const [w, setW] = useState<WizardData>(emptyWizard);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [stopModal, setStopModal] = useState<{ index: number; stop: Stop } | null>(null);
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const opts = useRemote(async () => { const o = await portal.wizardOptions(); if (o) setWizardOptions(o); return true; });

  // Every visit starts empty; clear the per-device draft that older versions auto-saved.
  useEffect(() => { try { localStorage.removeItem("alttomrex.agendaDraft"); } catch { /* storage blocked */ } }, []);

  if (s.persona.enableAgendaRequests !== "Y") return <AccessDenied title="Agenda requests aren't enabled" message="Your profile can view agendas but can't submit new requests. Please speak with your case manager if you need to schedule something." action={{ to: "/agendas", label: "View my agendas" }} />;

  const set = (p: Partial<WizardData>) => { setW((x) => ({ ...x, ...p })); setErr(null); };
  const fail = (at: number, e: string) => { setStep(at); setErr(e); toast.error(`Check “${stepAt(at).title}”`, { description: e }); };
  const next = () => {
    const e = validateStep(step, w); if (e) return fail(step, e);
    setErr(null); setStep(step + 1); setReached((r) => Math.max(r, step + 1));
  };
  /** Stepper click: back freely; forward only up to `reached`, re-checking the steps in between. */
  const goTo = (t: number) => {
    if (t > reached) return;
    for (let i = step; i < t; i++) { const e = validateStep(i, w); if (e) return fail(i, e); }
    setErr(null); setStep(t);
  };
  const reset = () => { setW(emptyWizard()); setStep(0); setReached(0); setErr(null); };
  const arrival = computeArrival(w);
  const issues = step === 10 ? reviewIssues(w) : [];
  // Steps whose fields move the schedule show hours/curfew/overlap problems as they're typed.
  const earliest = step === 3 ? earliestActivityStart(w) : null;
  const live = earliest ? validateStep(3, w) : SCHEDULE_STEPS.includes(step) ? scheduleIssue(step, w) : null;
  const problem = err ?? live;

  const submit = async () => {
    if (issues.length) return;
    setSending(true);
    try {
      await portal.submitAgenda({
        AgendaType: "Leave", LeaveTypeDesc: w.purpose, ScheduledDeparture: new Date(w.departure).toISOString(), ScheduledReturn: arrival!.toISOString(),
        OutboundTravelMinutes: w.outboundMinutes, OutboundTransportMode: w.outbound.mode, OutboundDriver: w.outbound.driver, OutboundVehicle: w.outbound.vehicle,
        Destinations: [w.first, ...w.stops].map((x) => ({ DestinationId: x.destinationId, ActivityStart: x.activityStart, ActivityEnd: x.activityEnd })),
        IntermediateTravelMinutes: w.intermediateMinutes, ReturnTransportMode: w.returnLeg.mode, ReturnDriver: w.returnLeg.driver, ReturnVehicle: w.returnLeg.vehicle,
        ReturnTravelMinutes: w.returnMinutes, Comments: w.comments,
      });
    } catch (e) { toast.error("Couldn't submit your request", { description: e instanceof Error ? e.message : "Server error" }); setSending(false); return; }
    const created = addAgenda({
      type: w.purpose, start: new Date(w.departure).toISOString(), end: arrival!.toISOString(),
      outbound: w.outbound, returnLeg: w.returnLeg, destinations: [w.first, ...w.stops].map((x) => destName(x.destinationId)), comments: w.comments,
    }, s.persona.impersonating?.staffName ?? "John Doe");
    try { await portal.saveAgenda(created, "insert"); await portal.loadAgendas(); }
    catch (e) { toast.error("Couldn't save your request", { description: e instanceof Error ? e.message : "Please try again." }); await portal.loadAgendas().catch(() => undefined); setSending(false); return; }
    setSending(false);
    setDone(true); toast.success("Agenda request submitted", { description: "It's now pending supervisor approval." });
  };

  if (opts.loading) return <Loading size="page" label="Loading request options…" />;

  if (done) return <Submitted w={w} arrival={arrival} onAgendas={() => navigate({ to: "/agendas" })}
    onNew={() => { reset(); setDone(false); }} />;

  return (
    // Large screens: fill the viewport below the top bar (and impersonation banner) and scroll each panel on its own.
    <div className={`mx-auto flex w-full max-w-[1600px] flex-col gap-6 ${s.persona.impersonating ? "lg:h-[calc(100dvh-9.75rem)]" : "lg:h-[calc(100dvh-7.5rem)]"}`}>
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="outline" size="icon" asChild className="h-10 w-10 shrink-0 rounded-full shadow-sm">
          <Link to="/agendas" aria-label="Back to agendas"><ArrowLeft /></Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">New Agenda Request</h1>
          <p className="text-sm text-muted-foreground">Request leave or an outing for supervisor approval.</p>
        </div>
        <Button variant="ghost" size="sm" disabled={sending} onClick={() => { reset(); toast.success("Form cleared"); }} className="text-muted-foreground"><Trash2 /> Start over</Button>
      </div>

      <div className="grid gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pr-2">
          <Stepper steps={STEPS} current={step} reached={reached} onSelect={goTo} title="Request Progress" footer={
            <div className="flex gap-3 rounded-xl border border-accent-brand/20 bg-accent-brand/5 p-4">
              <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" />
              <div>
                <p className="text-sm font-semibold">Need assistance?</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Your case manager can help you plan this request.</p>
              </div>
            </div>
          } />
        </div>

        <section aria-labelledby="step-title" className="flex min-w-0 flex-col rounded-2xl border border-border/60 bg-card shadow-card lg:min-h-0 lg:overflow-hidden">
          <header className="border-b border-border/60 px-6 py-5">
            <h2 id="step-title" className="font-display text-xl font-bold">{stepAt(step).title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{stepAt(step).desc}</p>
          </header>

          <div className={`grid flex-1 content-start gap-6 px-6 py-6 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain ${step < 10 ? "xl:grid-cols-[minmax(0,1fr)_20rem]" : ""}`}>
            <div className="min-w-0 space-y-5">
              {step === 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Purpose" hint="The reason for this leave or outing."><Pick value={w.purpose} placeholder="Choose purpose" options={PURPOSES} onChange={(v) => set({ purpose: v })} /></Field>
                  <Field label="Departure date & time" hint="Must be in the future."><DateTimePicker value={w.departure} disabled={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }} onChange={(v) => set({ departure: v })} /></Field>
                </div>
              )}
              {step === 1 && <Minutes label="Travel time to first destination (minutes)" hint="Between 0 and 180 minutes." value={w.outboundMinutes} onChange={(n) => set({ outboundMinutes: n })} />}
              {step === 2 && <LegFields leg={w.outbound} onChange={(l) => set({ outbound: l })} />}
              {step === 3 && <DestinationFields stop={w.first} onChange={(f) => set({ first: f })} />}
              {step === 4 && (() => {
                const last = w.stops.at(-1) ?? w.first;
                const addStop = () => setStopModal({ index: -1, stop: { destinationId: "", activityStart: last.activityEnd, activityEnd: "", travelMinutes: 0 } });
                return (<>
                  {/* The trip so far: first destination is fixed here (edit it on its own step); extra stops can be edited or removed. */}
                  <ol aria-label="Your destinations" className="space-y-2">
                    <li className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/30 p-3">
                      <MapPin aria-hidden className="h-4 w-4 shrink-0 text-accent-brand" />
                      <span className="flex-1"><b>{destName(w.first.destinationId)}</b> · {fmtTime(w.first.activityStart)} – {fmtTime(w.first.activityEnd)}</span>
                      <Button size="icon" variant="ghost" aria-label="Edit first destination" onClick={() => { setErr(null); setStep(3); }}><Pencil /></Button>
                    </li>
                    {w.stops.map((st, i) => (
                      <li key={i} className="flex items-center gap-3 rounded-xl border border-border/60 p-3">
                        <MapPin aria-hidden className="h-4 w-4 shrink-0 text-accent-brand" />
                        <span className="flex-1"><b>{destName(st.destinationId)}</b> · {fmtTime(st.activityStart)} – {fmtTime(st.activityEnd)}</span>
                        <Button size="icon" variant="ghost" aria-label={`Edit ${destName(st.destinationId)}`} onClick={() => setStopModal({ index: i, stop: st })}><Pencil /></Button>
                        <Button size="icon" variant="ghost" aria-label={`Remove ${destName(st.destinationId)}`} onClick={() => { set({ stops: w.stops.filter((_, j) => j !== i) }); toast.success("Stop removed"); }}><Trash2 /></Button>
                      </li>
                    ))}
                  </ol>
                  <div className="space-y-4 rounded-xl border border-accent-brand/30 bg-accent-brand/5 p-5">
                    <div>
                      <p className="font-semibold">Will you be returning to the facility from {destName(last.destinationId)}?</p>
                      <p className="mt-1 text-sm text-muted-foreground">Choose Yes to plan the trip back, or No to add another destination. Stops are kept in time order, so you can also add one in between.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button className="rounded-full" onClick={next}><Check /> Yes, I'm returning</Button>
                      <Button variant="outline" className="rounded-full" onClick={addStop}><Plus /> No, add another destination</Button>
                    </div>
                  </div>
                </>);
              })()}
              {step === 5 && <Minutes label="Travel time between stops (minutes)" hint="Between 0 and 120 minutes." value={w.intermediateMinutes} onChange={(n) => set({ intermediateMinutes: n })} />}
              {step === 6 && <LegFields leg={w.returnLeg} onChange={(l) => set({ returnLeg: l })} />}
              {step === 7 && <Minutes label="Return travel time to facility (minutes)" hint="Between 0 and 180 minutes." value={w.returnMinutes} onChange={(n) => set({ returnMinutes: n })} />}
              {step === 8 && (
                <div className="rounded-md bg-muted p-4">
                  <p className="text-sm text-muted-foreground">Expected arrival back at the facility</p>
                  <p className="font-display text-3xl font-bold">{arrival ? arrival.toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "—"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Last activity end + {w.returnMinutes} min return travel.</p>
                </div>
              )}
              {step === 9 && <Field label="Notes for your supervisor"><Textarea rows={5} maxLength={500} value={w.comments} onChange={(e) => set({ comments: e.target.value })} /><span className="text-xs text-muted-foreground">{w.comments.length}/500</span></Field>}
              {step === 10 && (<>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="font-semibold">Purpose</dt><dd>{w.purpose}</dd>
                  <dt className="font-semibold">Departure</dt><dd>{w.departure && new Date(w.departure).toLocaleString()}</dd>
                  <dt className="font-semibold">Outbound</dt><dd>{[w.outbound.mode, w.outbound.driver, w.outbound.vehicle].filter(Boolean).join(" · ")}</dd>
                  <dt className="font-semibold">Destinations</dt><dd>{[w.first, ...w.stops].map((x) => destName(x.destinationId)).join(" → ")}</dd>
                  <dt className="font-semibold">Return</dt><dd>{[w.returnLeg.mode, w.returnLeg.driver, w.returnLeg.vehicle].filter(Boolean).join(" · ")}</dd>
                  <dt className="font-semibold">Arrival</dt><dd>{arrival?.toLocaleString()}</dd>
                  <dt className="font-semibold">Comments</dt><dd>{w.comments || "—"}</dd>
                </dl>
                {issues.length > 0
                  ? <Alert variant="destructive"><AlertTitle>Cannot submit yet</AlertTitle><AlertDescription><ul className="list-disc pl-4">{issues.map((i) => <li key={i}>{i}</li>)}</ul></AlertDescription></Alert>
                  : <Alert><CheckCircle2 className="h-4 w-4" /><AlertTitle>All checks passed</AlertTitle><AlertDescription>Within phase hours and curfew.</AlertDescription></Alert>}
              </>)}
              {problem && (
                <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm font-medium text-destructive">
                  <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="space-y-2">
                    <p>{problem}</p>
                    {earliest && (
                      <Button size="sm" variant="outline" className="h-8 rounded-full border-destructive/30 bg-card text-foreground"
                        onClick={() => { set({ first: { ...w.first, activityStart: earliest } }); toast.success(`Activity start set to ${fmtTime(earliest)}`); }}>
                        <Clock /> Start at {fmtTime(earliest)}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
            {step < 10 && <Summary w={w} arrival={arrival} />}
          </div>

          {/* Pinned under the scrolling body on large screens; sticky to the viewport on small ones. */}
          <footer className="sticky bottom-0 z-10 shrink-0 lg:static flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-border/60 bg-card/95 px-6 py-4 backdrop-blur supports-[backdrop-filter]:bg-card/80">
            <div className="flex gap-2">
              {step > 0 && <Button variant="ghost" className="rounded-full" disabled={sending} onClick={() => { setErr(null); setStep(step - 1); }}><ArrowLeft /> Back</Button>}
            </div>
            {step < 10 ? <Button className="rounded-full px-6" onClick={next}>Next Step <ArrowRight /></Button>
              : <Button className="rounded-full px-6" disabled={issues.length > 0 || sending} aria-busy={sending} onClick={submit}>
                  {sending ? <><Loader2 className="animate-spin" /> Submitting…</> : <><Send /> Submit Request</>}
                </Button>}
          </footer>
        </section>
      </div>
      <LoadingOverlay show={sending} label="Submitting your request…" detail="This can take a few seconds. Please don't close the page." />

      <Dialog open={!!stopModal} onOpenChange={(o) => !o && setStopModal(null)}>
        <DialogContent>
          <DialogHeader icon={MapPin}><DialogTitle>{stopModal?.index === -1 ? "Add stop" : "Edit stop"}</DialogTitle><DialogDescription>Choose a destination and activity window.</DialogDescription></DialogHeader>
          {stopModal && <DestinationFields stop={stopModal.stop} onChange={(st) => setStopModal({ ...stopModal, stop: st })} />}
          <DialogFooter><Button disabled={!stopModal?.stop.destinationId || !stopModal.stop.activityStart || stopModal.stop.activityEnd <= stopModal.stop.activityStart}
            onClick={() => {
              if (!stopModal) return;
              set({ stops: placeStop(w.stops, stopModal.stop, stopModal.index) }); toast.success(stopModal.index === -1 ? "Stop added" : "Stop updated"); setStopModal(null);
            }}>Save stop</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
