import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, LayoutList, ListChecks, Loader2, RotateCcw, Send, SquareStack, TriangleAlert } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { meta } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { DatePicker } from "@/components/DatePicker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSession } from "@/lib/session";
import { fmtDate } from "@/lib/portal-data";
import {
  answeredCount, clearSurveyDraft, formatAnswer, loadSurveyDraft, parseSubmission, saveSurveyDraft, surveyErrors, surveyFieldError,
  surveyPayload, surveys, surveySubmissions, type Answers, type Survey, type SurveyField,
} from "@/lib/stage5";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";
import { AUTH_MODE } from "@/lib/auth-mode";
import { IS_LIVE } from "@/services/apiClient";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/surveys/$id")({
  loader: ({ params }) => { if (IS_LIVE || AUTH_MODE === "supabase") return { title: "Survey" }; const s = surveys.find((x) => x.id === params.id); if (!s) throw notFound(); return { title: s.title }; },
  head: ({ loaderData }) => meta(loaderData?.title ?? "Survey", "Complete your assigned survey."),
  component: () => <AppShell><Page /></AppShell>,
});

type Mode = "single" | "all";
const MODE_KEY = "alttomrex.surveyMode";
/** Touch screens (kiosks, phones) default to one question per screen; the choice is remembered per device. */
function initialMode(): Mode {
  try { const m = localStorage.getItem(MODE_KEY); if (m === "single" || m === "all") return m; } catch { /* storage blocked */ }
  return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches ? "single" : "all";
}

function FieldInput({ f, v, set, options, invalid, big }: { f: SurveyField; v: string | boolean | undefined; set: (v: string | boolean) => void; options: string[]; invalid: boolean; big?: boolean | undefined }) {
  const id = `f-${f.id}`;
  const desc = invalid ? `${id}-err` : undefined;
  switch (f.type) {
    case "checkbox": return (
      <label htmlFor={id} className={cn("flex cursor-pointer items-center gap-3 rounded-xl border border-border/60 p-4 transition-colors hover:bg-muted/60", v === true && "border-accent-brand/40 bg-accent-brand/5")}>
        <Checkbox id={id} checked={v === true} onCheckedChange={(c) => set(c === true)} className={big ? "h-6 w-6" : undefined} />
        <span className="text-sm font-medium">{v === true ? "Yes" : "No"} <span className="font-normal text-muted-foreground">· tap to change</span></span>
      </label>);
    case "dropdown": return big ? (
      <div role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={desc} className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <button key={o} type="button" role="radio" aria-checked={v === o} onClick={() => set(o)}
            className={cn("kiosk-target rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              v === o ? "border-accent-brand bg-accent-brand/10 text-accent-brand" : "border-border/60 hover:bg-muted/60")}>{o}</button>
        ))}
      </div>
    ) : (
      <Select value={(v as string) ?? ""} onValueChange={set}>
        <SelectTrigger id={id} aria-invalid={invalid} aria-describedby={desc}><SelectValue placeholder="Select…" /></SelectTrigger>
        <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
      </Select>);
    case "date": return <DatePicker id={id} value={(v as string) ?? ""} invalid={invalid} describedBy={desc} className={big ? "h-12 text-base" : undefined} onChange={set} />;
    default: return <Input id={id} type={f.type === "numeric" ? "number" : f.type} inputMode={f.type === "numeric" ? "decimal" : undefined} min={f.type === "numeric" ? 0 : undefined}
      value={(v as string) ?? ""} aria-invalid={invalid} aria-describedby={desc} className={big ? "h-12 text-base" : undefined} onChange={(e) => set(e.target.value)} />;
  }
}

function Question({ f, n, a, err, options, onChange, big }: { f: SurveyField; n: number; a: Answers; err?: string | undefined; options: string[]; onChange: (v: string | boolean) => void; big?: boolean | undefined }) {
  return (
    <div className="space-y-2.5">
      <Label id={`f-${f.id}-label`} htmlFor={f.type === "dropdown" && big ? undefined : `f-${f.id}`} className={cn("flex gap-2 leading-snug", big ? "text-lg font-semibold" : "text-sm")}>
        <span className="text-muted-foreground">{n}.</span><span>{f.label}{f.required ? <span className="text-destructive"> *</span> : <span className="ml-1.5 text-xs font-normal text-muted-foreground">(optional)</span>}</span>
      </Label>
      <FieldInput f={f} v={a[f.id]} set={onChange} options={options} invalid={!!err} big={big} />
      {err && <p id={`f-${f.id}-err`} role="alert" className="flex items-center gap-1.5 text-sm font-medium text-destructive"><TriangleAlert aria-hidden className="h-4 w-4" />{err}</p>}
    </div>
  );
}

function Submitted({ survey, json }: { survey: Survey; json: string }) {
  const sub = parseSubmission(json);
  return (
    <section aria-labelledby="sv-done" className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card">
      <div className="flex flex-col items-center gap-3 border-b border-border/60 bg-accent-brand/5 px-6 py-10 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-brand shadow-glow motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-500"><CheckCircle2 aria-hidden className="h-8 w-8 text-primary-foreground" /></span>
        <h2 id="sv-done" className="font-display text-2xl font-extrabold tracking-tight">Survey submitted</h2>
        <p className="max-w-md text-sm text-muted-foreground">Thank you. Your answers have been shared with your care team{sub?.submittedAt ? ` on ${new Date(sub.submittedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : ""}.</p>
      </div>
      <div className="px-6 py-6">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Your answers</h3>
        <dl className="mt-3 divide-y divide-border/60 rounded-xl border border-border/60">
          {survey.fields.map((f, i) => (
            <div key={f.id} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4">
              <dt className="text-muted-foreground">{i + 1}. {f.label}</dt>
              <dd className={cn("font-medium", formatAnswer(f, sub?.values[f.id]) === "Not answered" && "font-normal text-muted-foreground")}>{formatAnswer(f, sub?.values[f.id])}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">Submitted answers can't be changed. Message your case manager if something needs correcting.</p>
      </div>
      <div className="flex justify-end border-t border-border/60 bg-muted/40 px-6 py-4">
        <Button asChild className="rounded-full px-6"><Link to="/surveys"><ListChecks /> Back to surveys</Link></Button>
      </div>
    </section>
  );
}

function Page() {
  const { id } = Route.useParams();
  const s = useSession();
  const detail = useRemote(() => portal.surveyDetail(id), [id]);
  const done = surveySubmissions.use();
  const [a, setA] = useState<Answers>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [mode, setModeState] = useState<Mode>("all");
  const [q, setQ] = useState(0);
  const restored = useRef(false);

  useEffect(() => { setModeState(initialMode()); }, []);
  // Resume a draft from this browser session once the survey has loaded.
  useEffect(() => {
    if (!detail.data || restored.current || done[id]) return;
    restored.current = true;
    const d = loadSurveyDraft(s.username, id);
    if (d && Object.keys(d).length) {
      setA(d);
      const first = detail.data.survey.fields.findIndex((f) => d[f.id] === undefined || d[f.id] === "");
      setQ(first < 0 ? detail.data.survey.fields.length - 1 : first);
      toast.info("Draft restored", { description: "Picking up where you left off." });
    }
  }, [detail.data, done, id, s.username]);

  if (detail.loading) return <Loading size="page" label="Loading survey…" />;
  if (detail.error) return <EmptyState variant="page" icon={TriangleAlert} title="Couldn't load this survey" description={detail.error} action={<Button onClick={() => void detail.reload()}><RotateCcw /> Try again</Button>} />;
  if (!detail.data) return <EmptyState variant="page" icon={ListChecks} title="Survey not found" description="It may have been withdrawn by your care team." action={<Button asChild variant="outline"><Link to="/surveys">All surveys</Link></Button>} />;

  const { survey, categories } = detail.data;
  const total = survey.fields.length;
  const answered = answeredCount(survey, a);
  const opts = (f: SurveyField) => categories[f.category ?? ""] ?? [];
  const field = survey.fields[Math.min(q, total - 1)];
  const setMode = (m: Mode) => { setModeState(m); try { localStorage.setItem(MODE_KEY, m); } catch { /* storage blocked */ } };
  const change = (f: SurveyField, v: string | boolean) => {
    const next = { ...a, [f.id]: v };
    setA(next); saveSurveyDraft(s.username, id, next);
    if (errs[f.id]) setErrs((e) => { const { [f.id]: _gone, ...rest } = e; return rest; });
  };
  const goNext = () => {
    if (!field) return;
    const e = surveyFieldError(field, a[field.id]);
    if (e) { setErrs((x) => ({ ...x, [field.id]: e })); return; }
    setQ((i) => Math.min(i + 1, total - 1));
  };

  const submit = async () => {
    const e = surveyErrors(survey, a); setErrs(e);
    const bad = survey.fields.findIndex((f) => e[f.id]);
    if (bad >= 0) {
      if (mode === "single") setQ(bad); else document.getElementById(`f-${survey.fields[bad]!.id}`)?.focus();
      toast.error(`${Object.keys(e).length} question${Object.keys(e).length > 1 ? "s need" : " needs"} attention`, { description: `Starting with question ${bad + 1}.` });
      return;
    }
    const payload = surveyPayload(survey, a, s.username || "jdoe");
    setSending(true);
    try { await portal.submitSurvey(payload); }
    catch (err) { toast.error("Couldn't submit your survey", { description: err instanceof Error ? err.message : "Your answers are kept, so you can try again." }); setSending(false); return; }
    setSending(false);
    clearSurveyDraft(s.username, id);
    surveySubmissions.set({ ...done, [id]: JSON.stringify(payload, null, 2) }); s.audit(`survey:${id}`);
    toast.success("Survey submitted", { description: "Thank you. Your care team can now see your answers." });
  };

  const pct = total ? Math.round((answered / total) * 100) : 0;
  const last = q >= total - 1;

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="outline" size="icon" asChild className="h-10 w-10 shrink-0 rounded-full shadow-sm"><Link to="/surveys" aria-label="All surveys"><ArrowLeft /></Link></Button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{survey.title}</h1>
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            <span>{total} question{total === 1 ? "" : "s"}</span>
            {survey.due && <span className="inline-flex items-center gap-1"><CalendarClock aria-hidden className="h-3.5 w-3.5" />Due {fmtDate(`${survey.due}T12:00`)}</span>}
          </p>
        </div>
      </div>

      {done[id] ? <Submitted survey={survey} json={done[id]!} /> : total === 0 ? (
        <EmptyState variant="inline" icon={ListChecks} title="This survey has no questions yet" description="Check back later or ask your case manager." />
      ) : (
        <section aria-label="Survey" className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card">
          <div className="space-y-3 border-b border-border/60 px-6 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm"><span className="font-semibold">{answered} of {total}</span> <span className="text-muted-foreground">answered · draft kept until you close this tab</span></p>
              <div role="group" aria-label="Question layout" className="inline-flex rounded-full border border-border/60 bg-muted/50 p-0.5">
                {([["single", "One at a time", SquareStack], ["all", "All questions", LayoutList]] as const).map(([m, label, Icon]) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                    className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", mode === m ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                    <Icon aria-hidden className="h-3.5 w-3.5" />{label}
                  </button>
                ))}
              </div>
            </div>
            <div role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered} className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-accent-brand transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {mode === "single" && field ? (
            <div className="space-y-6 px-6 py-8">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent-brand">Question {q + 1} of {total}</p>
                <div aria-hidden className="flex gap-1">{survey.fields.map((f, i) => <span key={f.id} className={cn("h-1.5 w-5 rounded-full", i === q ? "bg-accent-brand" : a[f.id] !== undefined && a[f.id] !== "" ? "bg-accent-brand/40" : "bg-border")} />)}</div>
              </div>
              <Question key={field.id} f={field} n={q + 1} a={a} err={errs[field.id]} options={opts(field)} onChange={(v) => change(field, v)} big />
            </div>
          ) : (
            <div className="grid gap-px bg-border/60 lg:grid-cols-2">
              {survey.fields.map((f, i) => (
                <div key={f.id} className="bg-card px-6 py-5 lg:last:odd:col-span-2"><Question f={f} n={i + 1} a={a} err={errs[f.id]} options={opts(f)} onChange={(v) => change(f, v)} /></div>
              ))}
            </div>
          )}

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-muted/40 px-6 py-4">
            {mode === "single" ? (
              <Button variant="ghost" className="kiosk-target rounded-full" disabled={q === 0 || sending} onClick={() => setQ((i) => Math.max(0, i - 1))}><ArrowLeft /> Previous</Button>
            ) : <span className="text-xs text-muted-foreground"><span className="text-destructive">*</span> Required</span>}
            {mode === "single" && !last ? (
              <Button className="kiosk-target rounded-full px-6" onClick={goNext}>Next <ArrowRight /></Button>
            ) : (
              <Button className="kiosk-target rounded-full px-6" disabled={sending} aria-busy={sending} onClick={submit}>
                {sending ? <><Loader2 className="animate-spin" /> Submitting…</> : <><Send /> Submit survey</>}
              </Button>
            )}
          </footer>
        </section>
      )}
    </div>
  );
}
