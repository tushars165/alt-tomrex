import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { Check, ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useSession } from "@/lib/session";
import { LIKERT, assessments, isComplete, subscaleAverages, type Assessment } from "@/lib/stage5";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";
import { IS_LIVE } from "@/services/apiClient";
import { AUTH_MODE } from "@/lib/auth-mode";

export const Route = createFileRoute("/assessments/$id")({
  loader: ({ params }) => { if (IS_LIVE || AUTH_MODE === "supabase") return { title: "Assessment" }; const a = assessments.find((x) => x.id === params.id); if (!a) throw notFound(); return { title: a.title }; },
  head: ({ loaderData }) => meta(loaderData?.title ?? "Assessment", "Answer every question to complete this assessment."),
  component: () => <AppShell><Page /></AppShell>,
});

const EMOJI = ["😞", "😕", "😐", "🙂", "😄"];
const emojiFor = (score: number) => EMOJI[Math.min(4, Math.max(0, Math.round(score) - 1))];

function Page() {
  const { id } = Route.useParams();
  const s = useSession();
  const list = useRemote(portal.assessmentList);
  const [r, setR] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  if (list.loading) return <Loading size="page" />;
  const found = list.data?.find((x) => x.id === id);
  if (!found) return <p className="text-muted-foreground">Assessment not found.</p>;
  const a: Assessment = found;
  const answered = a.questions.filter((q) => r[q.id]).length;
  const complete = isComplete(a, r);
  const scores = subscaleAverages(a, r);

  const pct = Math.round((answered / a.questions.length) * 100);

  return (
    <div className="space-y-6">
      <PageHeader title={a.title} subtitle="Tap the face that best matches how much you agree with each statement."><Button variant="outline" asChild><Link to="/assessments">All assessments</Link></Button></PageHeader>

      {submitted ? (
        <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 shadow-card sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-brand text-primary-foreground"><Check className="h-5 w-5" aria-hidden /></span>
            <div><h2 className="font-display text-xl font-bold">Your subscale scores</h2><p className="text-sm text-muted-foreground">Thanks — your answers were submitted.</p></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Object.entries(scores).map(([k, v]) => (
            <div key={k} className="space-y-2 rounded-xl border border-border/60 bg-muted/30 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-medium"><span aria-hidden className="text-2xl">{emojiFor(v)}</span>{k}</span>
                <span className="font-mono font-semibold">{v.toFixed(2)} / 5</span>
              </div>
              <Progress value={(v / 5) * 100} />
            </div>
          ))}
          </div>
        </div>
      ) : (<>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-card sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 font-medium"><ClipboardCheck className="h-4 w-4 text-accent-brand" aria-hidden />{answered} of {a.questions.length} answered</span>
            <span className="font-display font-bold text-accent-brand">{pct}%</span>
          </div>
          <Progress value={pct} />
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
        {a.questions.map((q, i) => {
          const picked = r[q.id];
          return (
            <fieldset key={q.id} className={`rounded-2xl border bg-card p-4 shadow-card transition-colors sm:p-5 ${picked ? "border-accent-brand/40" : "border-border/60"}`}>
              <legend className="sr-only">{i + 1}. {q.text}</legend>
              <div className="mb-4 flex items-start gap-3">
                <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors ${picked ? "bg-gradient-brand text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                  {picked ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <p className="pt-1 font-medium leading-snug">{q.text}</p>
              </div>
              <div role="radiogroup" aria-label={q.text} className="grid grid-cols-5 gap-1.5 sm:gap-3">
                {LIKERT.map((label, n) => (
                  <label key={label} className="cursor-pointer">
                    <input type="radio" name={q.id} value={n + 1} checked={picked === n + 1} onChange={() => setR({ ...r, [q.id]: n + 1 })} className="peer sr-only" />
                    <span className="kiosk-target flex h-full flex-col items-center gap-1 rounded-2xl border-2 border-border/60 bg-muted/30 px-1 py-3 text-center transition-all hover:-translate-y-0.5 hover:border-accent-brand/50 hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-checked:border-accent-brand peer-checked:bg-accent peer-checked:shadow-glow peer-checked:[&>.face]:scale-125 peer-checked:[&>.face]:opacity-100 peer-checked:[&>.face]:grayscale-0 peer-checked:[&>.lbl]:font-semibold peer-checked:[&>.lbl]:text-foreground">
                      <span aria-hidden className="face text-3xl opacity-80 grayscale-[40%] transition-transform sm:text-4xl">{EMOJI[n]}</span>
                      <span className="lbl hidden text-xs leading-tight text-muted-foreground sm:block">{label}</span>
                      <span className="sr-only sm:hidden">{label}</span>
                    </span>
                  </label>
                ))}
              </div>
              <p aria-hidden className="mt-2 h-4 text-center text-xs font-medium text-accent-brand sm:hidden">{picked ? LIKERT[picked - 1] : ""}</p>
            </fieldset>
          );
        })}
        </div>
        <Button size="lg" className="w-full rounded-xl bg-gradient-brand shadow-glow" disabled={!complete || sending} onClick={() => {
          setSending(true);
          portal.submitAssessment(id, r).then(() => { setSubmitted(true); s.audit(`assessment:${id}`); toast.success("Assessment submitted"); })
            .catch((e: Error) => toast.error(e.message)).finally(() => setSending(false));
        }}>
          {complete ? "Submit assessment" : `Answer all questions to submit (${a.questions.length - answered} left)`}
        </Button>
      </>)}
    </div>
  );
}
