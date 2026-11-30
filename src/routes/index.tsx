import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { AlertCircle, ArrowRight, CalendarClock, CalendarPlus, CheckCircle2, CreditCard, Info, ListTodo, Mail, MessageSquare, ScanFace, Award, CalendarDays, History, Megaphone, Wallet, type LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { AnimatedCount, AnimatedUSD, CARD, INTERACTIVE, IconTile, PageHero } from "@/components/premium";
import { meta } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSession } from "@/lib/session";
import { dueWithin7, fmtDate, fmtTime, formatUSD, useReminders } from "@/lib/portal-data";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";
import { taskPriorities } from "@/lib/shell";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => meta("Home", "ALT-TOMREX dashboard: today's agenda, announcements, balances, reminders and activity."),
  component: () => <AppShell><Dashboard /></AppShell>,
});

type Detail = { title: string; body: ReactNode } | null;

function Widget({ title, icon, action, children }: { title: string; icon: LucideIcon; action?: ReactNode; children: ReactNode }) {
  return (
    <section className={cn(CARD, "flex min-w-0 flex-col p-5 sm:p-6")}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-3 font-display text-base font-bold">
          <IconTile icon={icon} tone="soft" size="sm" /><span className="truncate">{title}</span>
        </h2>{action}
      </div>
      <div className="flex-1 space-y-2">{children}</div>
    </section>
  );
}

function RetryNote({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />Couldn't load {what}.
      <Button size="sm" variant="outline" className="h-8" onClick={onRetry}>Try again</Button>
    </div>
  );
}

function Priority({ icon, title, count, loading, error, onRetry, tone, to, cta, empty, children }: {
  icon: LucideIcon; title: string; count: number; loading?: boolean; error?: string | null; onRetry?: () => void; tone?: "alert" | undefined;
  to: "/agendas" | "/reminders" | "/messages"; cta: string; empty: string; children: ReactNode;
}) {
  const alert = tone === "alert" && count > 0;
  return (
    <section className={cn(CARD, "group flex min-w-0 flex-col p-5 sm:p-6", alert && "border-destructive/40")}>
      {alert && <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-destructive" />}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <IconTile icon={icon} tone={alert ? "danger" : "brand"} />
          <h2 className="min-w-0 font-display text-base font-bold leading-tight">{title}</h2>
        </div>
        <span className={cn("font-display text-4xl font-extrabold leading-none", alert && "text-destructive")} aria-label={`${count} ${title.toLowerCase()}`}>{loading || error ? "–" : <AnimatedCount value={count} />}</span>
      </div>
      <div className="mt-4 flex-1 text-sm">
        {loading ? <Loading /> : error ? <RetryNote what={title.toLowerCase()} onRetry={() => onRetry?.()} /> : count === 0
          ? <p className="flex items-center gap-2 text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-success" aria-hidden />{empty}</p>
          : <ul className="space-y-2.5">{children}</ul>}
      </div>
      <Link to={to} className="kiosk-target mt-5 inline-flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/30 px-4 text-sm font-semibold transition-colors hover:border-accent-brand/40 hover:bg-accent-brand/10 hover:text-accent-brand">{cta}<ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden /></Link>
    </section>
  );
}

function Dashboard() {
  const s = useSession();
  const p = s.persona;
  const allReminders = useReminders();
  const reminders = dueWithin7(allReminders);
  const agenda = useRemote(portal.todaysAgendas);
  const news = useRemote(portal.announcements);
  const balances = useRemote(() => portal.accountSummary(p.financialsType), [p.financialsType]);
  const rem = useRemote(portal.loadReminders);
  const activity = useRemote(portal.recentActivity);
  const pir = useRemote(portal.positiveIncidents, [p.enablePositiveIncidents]);
  const list = <T,>(r: { data?: T[] | undefined; loading: boolean; error?: string | null; reload?: () => Promise<void> }, empty: string, what: string, icon: LucideIcon) =>
    r.loading ? <Loading /> : r.error ? <RetryNote what={what} onRetry={() => void r.reload?.()} /> : !r.data?.length ? <EmptyState variant="compact" icon={icon} title={empty} /> : null;
  const [detail, setDetail] = useState<Detail>(null);
  const rowCls = "flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/40 p-3 text-left transition-colors hover:border-accent-brand/40 hover:bg-accent";
  const total = balances.data?.reduce((a, b) => a + b.amount, 0) ?? 0;
  const nowMs = Date.now();
  const upcoming = (agenda.data ?? []).filter((x) => new Date(x.end).getTime() >= nowMs).sort((x, y) => x.start.localeCompare(y.start));
  const tasks = taskPriorities(allReminders, nowMs);
  const dueTasks = [...tasks.overdue, ...tasks.dueSoon];
  const quick = [
    p.enableAgendaRequests === "Y" && { to: "/agendas/new", label: "Request leave", icon: CalendarPlus },
    { to: "/checkin", label: "Check in", icon: ScanFace },
    { to: "/messages", label: "Send a message", icon: MessageSquare },
    p.makePaymentEnabled && { to: "/community-financials/payment", label: "Make a payment", icon: CreditCard },
  ].filter(Boolean) as { to: "/agendas/new" | "/checkin" | "/messages" | "/community-financials/payment"; label: string; icon: typeof Mail }[];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const next = upcoming[0];

  return (
    <div className="rise-stagger space-y-6">
      <PageHero
        eyebrow={new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        title={`${greeting}, ${s.displayName.split(" ")[0]}`}
        subtitle={next ? `Next up: ${next.title} at ${fmtTime(next.start)}.` : "You're all clear for the rest of today."}
        aside={<div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur max-sm:w-full sm:px-5 sm:py-4">
          <p className="text-xs uppercase tracking-wider opacity-80">{p.financialsType === "R" ? "Account balance" : "Fees balance"}</p>
          <AnimatedUSD value={total} className="block font-display text-2xl font-extrabold sm:text-4xl" />
        </div>}
      />
      <nav aria-label="Quick actions" className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
        {quick.map((q) => (
          <Link key={q.to} to={q.to} className={cn(CARD, INTERACTIVE, "group flex items-center gap-3 p-4 outline-none")}>
            <IconTile icon={q.icon} tone="soft" size="sm" className="transition-colors duration-300 group-hover:bg-gradient-brand group-hover:text-primary-foreground" />
            <span className="min-w-0 flex-1 text-sm font-semibold leading-tight">{q.label}</span>
            <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground transition-all duration-300 group-hover:translate-x-1 group-hover:text-accent-brand" />
          </Link>
        ))}
      </nav>
      <section aria-label="Needs your attention" className="grid gap-5 md:grid-cols-3">
        <Priority icon={CalendarClock} title="Upcoming appointments" count={upcoming.length} loading={agenda.loading} error={agenda.error} onRetry={() => void agenda.reload()} to="/agendas" cta="Open agendas" empty="Nothing left on today's schedule.">
          {upcoming.slice(0, 3).map((x) => <li key={x.id} className="flex justify-between gap-2"><span className="truncate font-medium">{x.title}</span><span className="shrink-0 text-muted-foreground">{fmtTime(x.start)}</span></li>)}
        </Priority>
        <Priority icon={ListTodo} title="Tasks due soon" count={dueTasks.length} tone={tasks.overdue.length > 0 ? "alert" : undefined} loading={rem.loading} error={rem.error} onRetry={() => void rem.reload()} to="/reminders" cta="Review reminders" empty="Nothing due in the next 7 days.">
          {dueTasks.slice(0, 3).map((r) => {
            const late = tasks.overdue.includes(r);
            return <li key={r.id} className="flex justify-between gap-2"><span className="truncate font-medium">{r.title}</span><span className={`shrink-0 ${late ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{late ? "Overdue" : "Due"} {fmtDate(r.due)}</span></li>;
          })}
        </Priority>
        <Priority icon={Mail} title="Unread messages" count={s.unreadMessages} to="/messages" cta="Open messages" empty="No unread messages.">
          <li className="text-muted-foreground">You have {s.unreadMessages} unread {s.unreadMessages === 1 ? "message" : "messages"} from your care team.</li>
        </Priority>
      </section>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Widget icon={CalendarDays} title="Today's Agenda">
          {list(agenda, "Nothing scheduled today.", "today's agenda", CalendarDays)}
          {agenda.data?.map((a) => (
            <button key={a.id} className={rowCls} onClick={() => setDetail({ title: a.title, body: <>
              <p><b>{a.kind}</b> · {fmtTime(a.start)}–{fmtTime(a.end)}</p><p>{a.location}</p><p className="mt-2">{a.notes}</p></> })}>
              <span><span className="font-medium">{a.title}</span><br /><span className="text-xs text-muted-foreground">{fmtTime(a.start)}</span></span>
              <Badge variant="secondary">{a.kind}</Badge>
            </button>
          ))}
        </Widget>

        <Widget icon={Megaphone} title="Announcements" action={<Link to="/announcements" className="text-sm text-accent-brand">View all</Link>}>
          {list(news, "No announcements.", "announcements", Megaphone)}
          {news.data?.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 p-3 transition-colors hover:border-accent-brand/40 hover:bg-accent-brand/5">
              <span><span className="font-medium">{a.headline}</span><br /><span className="text-xs text-muted-foreground">Expires {fmtDate(a.expires)}</span></span>
              <button aria-label={`Details for ${a.headline}`} onClick={() => setDetail({ title: a.headline, body: <div className="prose-sm space-y-2" dangerouslySetInnerHTML={{ __html: a.html }} /> })}>
                <Info className="h-5 w-5 text-accent-brand" />
              </button>
            </div>
          ))}
        </Widget>

        <Widget icon={Wallet} title={p.financialsType === "R" ? "Resident Accounts" : "Community Fees"}
          action={<Link to={p.financialsType === "R" ? "/financials" : "/community-financials"} aria-label="Open accounts"><ArrowRight className="h-5 w-5 text-accent-brand" /></Link>}>
          {list(balances, "No balances.", "balances", Wallet)}
          {balances.data?.map((b) => (
            <div key={b.label} className="flex justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 p-3 transition-colors hover:border-accent-brand/40 hover:bg-accent-brand/5">
              <span>{b.label}</span>
              <span className={`font-mono font-semibold ${b.amount < 0 ? "text-destructive" : ""}`}>{formatUSD(b.amount)}</span>
            </div>
          ))}
        </Widget>

        <Widget icon={ListTodo} title="Reminders" action={<Link to="/reminders" className="text-sm text-accent-brand">View all</Link>}>
          {rem.loading && <Loading />}
          {rem.error && <RetryNote what="reminders" onRetry={() => void rem.reload()} />}
          {!rem.loading && !rem.error && reminders.length === 0 && <EmptyState variant="compact" icon={CheckCircle2} title="Nothing due in the next 7 days." />}
          {reminders.map((r) => (
            <label key={r.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/60 bg-muted/30 p-3 transition-colors hover:border-accent-brand/40 hover:bg-accent-brand/5">
              <Checkbox checked={r.completed} onCheckedChange={() => {
                portal.toggleReminder(r.id, p.impersonating?.staffName)
                  .then(() => { s.audit(`reminder:toggle:${r.id}`); toast.success("Record updated successfully"); })
                  .catch((e: Error) => toast.error(e.message));
              }} />
              <span className="flex-1">{r.title}</span><span className="text-xs text-muted-foreground">{fmtDate(r.due)}</span>
            </label>
          ))}
        </Widget>

        <Widget icon={History} title="Recent Activity">
          {list(activity, "No activity in the last 3 days.", "recent activity", History)}
          {activity.data?.map((a) => (
            <button key={a.id} className={rowCls} onClick={() => setDetail({ title: a.text, body: <><p>{fmtDate(a.at)} {fmtTime(a.at)}</p><p className="mt-2">{a.detail}</p></> })}>
              <span className="font-medium">{a.text}</span><span className="text-xs text-muted-foreground">{fmtDate(a.at)}</span>
            </button>
          ))}
        </Widget>

        {p.enablePositiveIncidents === "Y" && (
          <Widget icon={Award} title="Positive Incidents">
            {list(pir, "No awards in the past 7 days.", "positive incidents", Award)}
            {pir.data?.filter((x) => Date.now() - new Date(x.date).getTime() <= 7 * 86400000).map((x) => (
              <button key={x.id} className={rowCls} onClick={() => setDetail({ title: x.award, body: <><p>{fmtDate(x.date)}{x.staff ? ` · ${x.staff}` : ""}</p>{x.description && <p className="mt-2">{x.description}</p>}</> })}>
                <span><span className="font-medium">{x.award}</span><br /><span className="text-xs text-muted-foreground">{fmtDate(x.date)}</span></span>
                {x.points > 0 && <Badge>+{x.points}</Badge>}
              </button>
            ))}
          </Widget>
        )}
      </div>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent>
          <DialogHeader icon={Info}><DialogTitle>{detail?.title}</DialogTitle><DialogDescription className="sr-only">Details</DialogDescription></DialogHeader>
          <div className="text-[15px] leading-relaxed [&_ul]:list-disc [&_ul]:pl-5">{detail?.body}</div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
