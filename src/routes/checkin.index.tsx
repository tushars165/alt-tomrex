import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Camera, CheckCircle2, History, MapPin, ShieldCheck, UserSquare } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AnimatedCount, CARD, INTERACTIVE, IconTile, PageHero, StatChip } from "@/components/premium";
import { meta } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { fmtDate, fmtTime } from "@/lib/portal-data";
import { checkins } from "@/lib/stage5";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/checkin/")({
  head: () => meta("Check-In", "Photo and location check-ins for supervision."),
  component: () => <AppShell><Page /></AppShell>,
});

function Page() {
  useRemote(portal.loadCheckIns);
  const list = checkins.use();
  const last = [...list].sort((a, b) => b.at.localeCompare(a.at))[0];
  const verified = list.filter((c) => c.result === "Verified").length;
  const rate = list.length ? Math.round((verified / list.length) * 100) : 0;

  const cards = [
    { to: "/checkin/history" as const, icon: History, title: "Check-In History", text: "Review every past check-in with its location and match result." },
    { to: "/clientphoto/upload" as const, icon: UserSquare, title: "Baseline Photo", text: "Keep your reference photo up to date so check-ins verify smoothly." },
  ];

  return (
    <div className="rise-stagger space-y-6">
      <PageHero
        icon={ShieldCheck}
        eyebrow="Supervision"
        title="Ready for your check-in?"
        subtitle="Take a quick photo and share your location. It only takes a moment."
        aside={<Button asChild size="lg" className="kiosk-target h-12 gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-primary shadow-lg transition hover:-translate-y-0.5 hover:bg-white/95 hover:shadow-xl sm:h-14 sm:rounded-2xl sm:px-7 sm:text-base"><Link to="/checkin/capture"><Camera className="h-5 w-5" aria-hidden />Start check-in</Link></Button>}
        stats={<>
          <StatChip icon={CheckCircle2} label="Total check-ins" value={<AnimatedCount value={list.length} />} />
          <StatChip icon={ShieldCheck} label="Verification rate" value={<><AnimatedCount value={rate} />%</>} />
          <StatChip icon={MapPin} label="Last check-in" value={last ? `${fmtDate(last.at)}` : "None yet"} />
        </>}
      />
      {last && (
        <p className="-mt-2 px-1 text-sm text-muted-foreground">
          Most recent: <span className="font-medium text-foreground">{fmtDate(last.at)} at {fmtTime(last.at)}</span> — {last.result}{last.match ? ` (${last.match}% match)` : ""}.
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        {cards.map((c) => (
          <Link key={c.to} to={c.to} className={cn(CARD, INTERACTIVE, "group flex items-start gap-5 p-6 outline-none")}>
            <IconTile icon={c.icon} tone="brand" size="lg" className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3" />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-bold">{c.title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{c.text}</span>
            </span>
            <ArrowRight aria-hidden className="mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-all duration-300 group-hover:translate-x-1 group-hover:text-accent-brand" />
          </Link>
        ))}
      </div>
    </div>
  );
}
