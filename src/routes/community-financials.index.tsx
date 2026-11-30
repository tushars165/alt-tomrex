import { createFileRoute, Link } from "@tanstack/react-router";
import { CreditCard, Layers, RadioTower, Scale, UserCheck, Wallet } from "lucide-react";
import { AccessDenied } from "@/components/AccessDenied";
import { AppShell } from "@/components/AppShell";
import { AnimatedCount, AnimatedUSD, CARD, IconTile, PageHero, StatChip } from "@/components/premium";
import { meta } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";
import { formatUSD } from "@/lib/portal-data";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";

export const Route = createFileRoute("/community-financials/")({
  head: () => meta("Community Accounts", "Program enrollments, service fees and online payments."),
  component: () => <AppShell><Page /></AppShell>,
});

const iconFor = (name: string) => /supervis/i.test(name) ? UserCheck : /monitor/i.test(name) ? RadioTower : /restitution|court/i.test(name) ? Scale : Layers;

function Page() {
  const s = useSession();
  const r = useRemote(portal.paymentBalances);
  const enrollments = r.data ?? [];
  if (s.persona.financialsType !== "C") return <AccessDenied title="Community accounts aren't available" message="Community accounts are only available to supervised community clients. Your profile uses Resident Accounts to view balances and ledgers." action={{ to: "/financials", label: "Open Resident Accounts" }} />;
  if (r.loading) return <Loading size="page" />;
  const services = enrollments.flatMap((e) => e.services);
  const total = services.reduce((a, b) => a + b.due, 0);
  const largest = services.reduce((m, x) => Math.max(m, x.due), 0);
  return (
    <div className="rise-stagger space-y-6">
      <PageHero
        icon={Wallet}
        eyebrow="Community accounts"
        title="Total balance due"
        subtitle="Program fees and services across your enrollments."
        aside={<div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <AnimatedUSD value={total} className="font-display text-3xl font-extrabold sm:text-4xl lg:text-5xl" />
          {s.persona.makePaymentEnabled
            ? <Button asChild size="lg" className="kiosk-target h-12 gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-primary shadow-lg transition hover:-translate-y-0.5 hover:bg-white/95 hover:shadow-xl sm:h-14 sm:rounded-2xl sm:px-7 sm:text-base"><Link to="/community-financials/payment"><CreditCard className="h-5 w-5" aria-hidden />Make payment</Link></Button>
            : <Button size="lg" disabled className="h-14 rounded-2xl px-7 text-base">Payments disabled in this mode</Button>}
        </div>}
        stats={<>
          <StatChip icon={Layers} label="Programs" value={<AnimatedCount value={enrollments.length} />} />
          <StatChip icon={Wallet} label="Services" value={<AnimatedCount value={services.length} />} />
          <StatChip icon={Scale} label="Largest balance" value={formatUSD(largest)} />
        </>}
      />
      <div className="grid gap-5 lg:grid-cols-2">
        {enrollments.map((e) => {
          const sub = e.services.reduce((a, b) => a + b.due, 0);
          return (
            <section key={e.id} className={`${CARD} flex flex-col p-0`}>
              <header className="flex items-center gap-3 p-4 sm:gap-4 sm:p-6">
                <IconTile icon={iconFor(e.program)} tone="brand" size="md" className="sm:h-14 sm:w-14 sm:rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-base font-bold leading-snug sm:text-lg">{e.program}</h2>
                  <p className="text-xs text-muted-foreground">{e.services.length} {e.services.length === 1 ? "service" : "services"}</p>
                </div>
                <div className="text-right"><p className="text-[11px] uppercase tracking-wider text-muted-foreground">Due</p><p className="font-display text-base font-bold tabular-nums text-destructive sm:text-lg">{formatUSD(sub)}</p></div>
              </header>
              <ul className="divide-y divide-border/60 border-t border-border/60">
                {e.services.map((sv) => (
                  <li key={sv.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm transition-colors hover:bg-muted/40 sm:px-6 sm:py-3.5 sm:text-[15px]">
                    <span className="min-w-0 truncate">{sv.name}</span>
                    <span className="shrink-0 font-mono font-semibold tabular-nums">{formatUSD(sv.due)}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
