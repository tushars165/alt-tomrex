import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Check, CircleDashed, Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passwordStrength, validatePassword } from "@/lib/personas";
import { useSession } from "@/lib/session";
import { signInWithEmail, updatePassword } from "@/features/auth/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/change-password")({
  head: () => ({
    meta: [
      { title: "Change password — ALT-TOMREX" },
      { name: "description", content: "Update your ALT-TOMREX portal password." },
      { property: "og:title", content: "Change password — ALT-TOMREX" },
      { property: "og:description", content: "Update your portal password." },
    ],
  }),
  component: () => <AppShell><ChangePassword /></AppShell>,
});

const STRENGTH = [
  { label: "", bar: "bg-muted" },
  { label: "Weak", bar: "bg-destructive" },
  { label: "Fair", bar: "bg-warning" },
  { label: "Good", bar: "bg-accent-brand" },
  { label: "Strong", bar: "bg-success" },
] as const;

function PasswordField({ id, label, value, onChange, autoComplete, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; hint?: ReactNode }) {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} className="h-12 pr-12" value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={show}
          className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground">
          {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
        </button>
      </div>
      {hint}
    </div>
  );
}

function Rule({ ok, children }: { ok: boolean; children: string }) {
  return (
    <li className={cn("flex items-center gap-2 text-xs", ok ? "text-success" : "text-muted-foreground")}>
      {ok ? <Check className="h-3.5 w-3.5" aria-hidden /> : <CircleDashed className="h-3.5 w-3.5" aria-hidden />}{children}<span className="sr-only">{ok ? " (met)" : " (not met yet)"}</span>
    </li>
  );
}

function ChangePassword() {
  const s = useSession();
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [cf, setCf] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => { setError(null); }, [cur, pw, cf]);
  const strength = passwordStrength(pw);
  const lenOk = pw.length >= 6, matchOk = !!cf && pw === cf;

  return (
    <div className="flex min-h-[calc(100dvh-12rem)] items-center justify-center">
      <form noValidate className="w-full max-w-md rounded-3xl border border-border/60 bg-card p-5 shadow-card sm:p-8" onSubmit={async (e) => {
        e.preventDefault();
        const err = !cur ? "Enter your current password." : validatePassword(pw, cf);
        setError(err); setDone(false);
        if (err) return;
        if (s.authMode === "supabase") {
          // Re-check the current password first, then set the new one.
          try { await signInWithEmail(s.username, cur); await updatePassword(pw); }
          catch (ex) { setError(ex instanceof Error && /invalid email or password/i.test(ex.message) ? "Your current password is incorrect." : ex instanceof Error ? ex.message : "Could not update password."); return; }
        }
        s.audit("password:changed"); toast.success("Password updated"); setCur(""); setPw(""); setCf(""); setDone(true);
      }}>
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-brand text-primary-foreground shadow-glow"><KeyRound className="h-6 w-6" aria-hidden /></span>
          <h1 className="font-display text-2xl font-bold tracking-tight">Change password</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Choose a new password you don't use anywhere else.</p>
        </div>

        <div className="space-y-5">
          <PasswordField id="c" label="Current password" value={cur} onChange={setCur} autoComplete="current-password" />
          <PasswordField id="n" label="New password" value={pw} onChange={setPw} autoComplete="new-password" hint={
            <div className="space-y-2 pt-1" aria-live="polite">
              <div className="flex items-center gap-3">
                <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden>{[1, 2, 3, 4].map((i) => <span key={i} className={cn("h-1.5 rounded-full transition-colors", i <= strength ? STRENGTH[strength].bar : "bg-muted")} />)}</div>
                <span className="w-12 text-right text-xs font-medium text-muted-foreground">{STRENGTH[strength].label}</span>
              </div>
              <ul className="space-y-1"><Rule ok={lenOk}>At least 6 characters</Rule><Rule ok={matchOk}>Matches the confirmation</Rule></ul>
            </div>
          } />
          <PasswordField id="f" label="Confirm new password" value={cf} onChange={setCf} autoComplete="new-password" />
        </div>

        {error && <p role="alert" className="mt-5 rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive">{error}</p>}
        {done && <p role="status" className="mt-5 flex items-center gap-2 rounded-xl bg-success/15 p-3 text-sm font-medium text-success"><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />Your password has been updated.</p>}

        <div className="mt-6 flex flex-col gap-2">
          <Button type="submit" size="lg" className="kiosk-target w-full rounded-xl bg-gradient-brand shadow-glow">Update password</Button>
          <Button asChild variant="ghost" className="w-full"><Link to="/profile">Back to profile</Link></Button>
        </div>
      </form>
    </div>
  );
}
