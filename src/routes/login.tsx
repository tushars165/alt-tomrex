import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CalendarDays, Eye, EyeOff, MessageSquare, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useSession } from "@/lib/session";
import { ALLOW_SIGNUP } from "@/lib/auth-mode";
import { validatePassword } from "@/lib/personas";
import { sendPasswordReset, signInWithGoogle, signUpWithEmail } from "@/features/auth/api";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — ALT-TOMREX" },
      { name: "description", content: "Sign in to the ALT-TOMREX reentry kiosk and web portal." },
      { property: "og:title", content: "Sign in — ALT-TOMREX" },
      { property: "og:description", content: "Secure sign-in for clients and staff." },
    ],
  }),
  component: Login,
});

const FEATURES = [
  { icon: CalendarDays, title: "Stay on schedule", text: "Agendas, check-ins and reminders in one place." },
  { icon: Wallet, title: "Manage payments", text: "View fees, pay securely and keep your cards on file." },
  { icon: MessageSquare, title: "Stay connected", text: "Message your case team any time." },
];

// Same width everywhere on small screens so the logo, headline, form and cards share left/right edges.
const COL = "mx-auto w-[calc(100%-2rem)] max-w-md sm:w-[calc(100%-4rem)] md:max-w-xl";

function Login() {
  const s = useSession();
  const navigate = useNavigate();
  const supa = s.authMode === "supabase";
  const demo = s.authMode === "demo";
  const [view, setView] = useState<"signin" | "signup" | "forgot">("signin");
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (s.hydrated && s.loggedIn) navigate({ to: "/" }); }, [s.hydrated, s.loggedIn, navigate]);

  const switchView = (v: typeof view) => { setView(v); setError(null); setNotice(null); setP(""); setConfirm(""); };

  const submit = async () => {
    setError(null); setNotice(null); setBusy(true);
    try {
      if (view === "forgot") {
        if (!u.trim()) throw new Error("Enter your email address.");
        await sendPasswordReset(u.trim());
        setNotice("If that email has an account, a reset link is on its way. Check your inbox.");
      } else if (view === "signup") {
        if (!name.trim()) throw new Error("Enter your full name.");
        if (!u.trim()) throw new Error("Enter your email address.");
        const bad = validatePassword(p, confirm);
        if (bad) throw new Error(bad);
        const needsConfirm = await signUpWithEmail(u.trim(), p, name.trim());
        if (needsConfirm) { setNotice("Account created. Check your email for a confirmation link, then sign in."); setView("signin"); setP(""); setConfirm(""); }
      } else {
        const r = await s.login(u, p, remember);
        setError(r.error);
        if (!r.error) navigate({ to: r.passwordExpired ? "/change-password" : "/" });
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  };

  const google = async () => {
    setError(null);
    try { await signInWithGoogle(); } catch (e) { setError(e instanceof Error ? e.message : "Google sign-in failed."); }
  };

  const title = view === "signup" ? "Create your account" : view === "forgot" ? "Reset your password" : "Welcome back";
  const sub = view === "signup" ? "Sign up to get started with ALT-TOMREX" : view === "forgot" ? "We'll email you a link to set a new password" : "Sign in to your ALT-TOMREX account";
  const cta = view === "signup" ? "Create account" : view === "forgot" ? "Send reset link" : "Sign in";

  return (
    <div className="relative isolate flex min-h-[100dvh] flex-col bg-background pb-8 lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr_auto] lg:pb-0">
      {/* One calm surface at every size, with line art flowing behind everything. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="lines-mask absolute inset-0 bg-accent-brand/10" />
        <div className="absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-accent-brand/10 blur-3xl lg:hidden" />
        <div className="absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-brand-glow/10 blur-3xl" />
      </div>

      <div className={`order-1 flex items-center justify-center gap-3 pb-2 pt-8 font-display text-xl font-bold lg:col-start-1 lg:row-start-1 lg:w-[calc(100%-6rem)] lg:justify-start lg:pb-0 lg:pt-10 ${COL}`}>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-brand text-primary-foreground shadow-glow"><ShieldCheck className="h-5 w-5" aria-hidden /></span>ALT-TOMREX
      </div>

      {/* On small screens this wrapper disappears so its children slot into the column order. */}
      <div className="contents lg:col-start-1 lg:row-start-2 lg:mx-auto lg:my-auto lg:flex lg:w-[calc(100%-6rem)] lg:max-w-xl lg:flex-col lg:gap-8 lg:py-10">
        <div className={`order-2 hidden space-y-3 pb-6 pt-2 text-center md:block lg:mx-0 lg:w-full lg:space-y-4 lg:p-0 lg:text-left ${COL}`}>
          <h2 className="font-display text-3xl font-extrabold leading-tight lg:whitespace-nowrap lg:text-4xl xl:text-5xl">
            Your path forward,<br /><span className="bg-gradient-brand bg-clip-text text-transparent dark:bg-none dark:text-accent-brand">all in one place.</span>
          </h2>
          <p className="text-base text-muted-foreground lg:max-w-md lg:text-lg">Schedules, check-ins, payments and messages with your case team — simple, secure and always available.</p>
        </div>
        <ul className={`order-4 hidden space-y-3 pt-6 md:block lg:mx-0 lg:w-full lg:p-0 ${COL}`}>
          {FEATURES.map((f) => (
            <li key={f.title} className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/70 p-3 shadow-card backdrop-blur sm:gap-4 sm:p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-brand text-primary-foreground sm:h-11 sm:w-11"><f.icon className="h-5 w-5" aria-hidden /></span>
              <span><span className="block text-sm font-semibold">{f.title}</span><span className="block text-sm text-muted-foreground">{f.text}</span></span>
            </li>
          ))}
        </ul>
      </div>

      <main className="order-3 flex justify-center py-4 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:items-center lg:px-8 lg:py-10">
        <form className={`animate-rise relative space-y-5 rounded-3xl border border-border/60 bg-card/95 p-5 shadow-glow backdrop-blur sm:p-8 md:p-10 lg:w-full lg:max-w-md lg:p-8 ${COL}`}
          onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <div className="flex flex-col items-center gap-2 text-center">
            <h1 className="font-display text-2xl font-bold">{title}</h1>
            <p className="text-sm text-muted-foreground">{sub}</p>
          </div>
          {supa && ALLOW_SIGNUP && view !== "forgot" && (
            <div role="tablist" aria-label="Sign in or create account" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 text-sm font-medium">
              {(["signin", "signup"] as const).map((v) => (
                <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => switchView(v)}
                  className={`h-10 rounded-lg transition-colors ${view === v ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{v === "signin" ? "Sign in" : "Create account"}</button>
              ))}
            </div>
          )}
          {view === "signup" && <div className="space-y-2"><Label htmlFor="n">Full name</Label><Input id="n" className="h-12 text-base" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>}
          <div className="space-y-2">
            <Label htmlFor="u">{supa ? "Email" : "Username"}</Label>
            <Input id="u" type={supa ? "email" : "text"} inputMode={supa ? "email" : undefined} className="h-12 text-base" value={u} onChange={(e) => setU(e.target.value)} autoComplete={supa ? "email" : "username"} autoCapitalize="none" />
          </div>
          {view !== "forgot" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between"><Label htmlFor="p">Password</Label>
                {supa && view === "signin" && <button type="button" onClick={() => switchView("forgot")} className="text-xs font-medium text-accent-brand hover:underline">Forgot password?</button>}
              </div>
              <div className="relative">
                <Input id="p" type={show ? "text" : "password"} className="h-12 pr-12 text-base" value={p} onChange={(e) => setP(e.target.value)} autoComplete={view === "signup" ? "new-password" : "current-password"} />
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
                  className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground">
                  {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                </button>
              </div>
            </div>
          )}
          {view === "signup" && <div className="space-y-2"><Label htmlFor="cf">Confirm password</Label><Input id="cf" type={show ? "text" : "password"} className="h-12 text-base" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></div>}
          {!supa && view === "signin" && <label className="flex min-h-11 items-center gap-3 text-sm"><Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} className="h-5 w-5" />Remember me</label>}
          {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">{error}</p>}
          {notice && <p role="status" className="rounded-md bg-success/15 p-3 text-sm font-medium text-success">{notice}</p>}
          <Button type="submit" size="lg" disabled={busy} className="kiosk-target w-full bg-gradient-brand text-base shadow-glow hover:opacity-95">{busy ? "Please wait…" : cta}</Button>
          {view === "forgot" && <Button type="button" variant="ghost" className="w-full" onClick={() => switchView("signin")}>Back to sign in</Button>}
          {supa && view !== "forgot" && <>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
            <Button type="button" variant="outline" size="lg" className="kiosk-target w-full gap-2" onClick={() => void google()}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>
              Continue with Google
            </Button>
          </>}
          {demo && <>
            <Button type="button" variant="outline" size="lg" className="kiosk-target w-full" onClick={() => { setU("jdoe"); setP("demo123"); setError(null); }}>Demo Login</Button>
            <p className="text-center text-xs text-muted-foreground">Demo credentials: jdoe / demo123</p>
          </>}
        </form>
      </main>

      <p className={`order-5 pt-6 text-center text-sm text-muted-foreground lg:col-start-1 lg:row-start-3 lg:w-[calc(100%-6rem)] lg:pb-10 lg:pt-0 lg:text-left ${COL}`}>Reentry &amp; Community Supervision Portal</p>
    </div>
  );
}
