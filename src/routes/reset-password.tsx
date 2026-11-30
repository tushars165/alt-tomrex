import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loading } from "@/components/Loading";
import { supabase } from "@/integrations/supabase/client";
import { updatePassword } from "@/features/auth/api";
import { validatePassword } from "@/lib/personas";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Reset password — ALT-TOMREX" }, { name: "robots", content: "noindex" }] }),
  component: ResetPassword,
});

/** Landing page for the link in the password-reset email. Supabase signs the user in from the link, then they pick a new password. */
function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"checking" | "ok" | "invalid">("checking");
  const [pw, setPw] = useState("");
  const [cf, setCf] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let alive = true;
    const settle = (ok: boolean) => { if (alive) setReady((r) => (r === "ok" ? r : ok ? "ok" : "invalid")); };
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => { if (event === "PASSWORD_RECOVERY" || session) settle(true); });
    // The link's token is exchanged on load; give it a moment before calling the link invalid.
    supabase.auth.getSession().then(({ data }) => { if (data.session) settle(true); });
    const t = setTimeout(() => settle(false), 4000);
    return () => { alive = false; clearTimeout(t); sub.subscription.unsubscribe(); };
  }, []);

  const submit = async () => {
    const bad = validatePassword(pw, cf);
    if (bad) { setError(bad); return; }
    setBusy(true); setError(null);
    try { await updatePassword(pw); setDone(true); setTimeout(() => navigate({ to: "/" }), 1200); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not update password."); }
    finally { setBusy(false); }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-md space-y-5 rounded-3xl border border-border/60 bg-card p-6 shadow-card sm:p-8">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-brand text-primary-foreground shadow-glow"><KeyRound className="h-6 w-6" aria-hidden /></span>
          <h1 className="font-display text-2xl font-bold">Set a new password</h1>
        </div>
        {ready === "checking" && <Loading />}
        {ready === "invalid" && (
          <div className="space-y-4 text-center">
            <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">This reset link is invalid or has expired.</p>
            <Button asChild className="w-full"><Link to="/login">Back to sign in</Link></Button>
          </div>
        )}
        {ready === "ok" && !done && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <div className="space-y-2"><Label htmlFor="np">New password (6+ characters)</Label><Input id="np" type="password" className="h-12" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
            <div className="space-y-2"><Label htmlFor="nc">Confirm new password</Label><Input id="nc" type="password" className="h-12" value={cf} onChange={(e) => setCf(e.target.value)} autoComplete="new-password" /></div>
            {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">{error}</p>}
            <Button type="submit" size="lg" disabled={busy} className="kiosk-target w-full bg-gradient-brand shadow-glow">{busy ? "Saving…" : "Update password"}</Button>
          </form>
        )}
        {done && <p role="status" className="flex items-center justify-center gap-2 rounded-md bg-success/15 p-3 text-sm font-medium text-success"><ShieldCheck className="h-4 w-4" aria-hidden />Password updated. Signing you in…</p>}
      </div>
    </div>
  );
}
