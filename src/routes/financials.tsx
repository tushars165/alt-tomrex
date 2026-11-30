import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Landmark, PiggyBank, Receipt, Wallet } from "lucide-react";
import { AccessDenied } from "@/components/AccessDenied";
import { EmptyState } from "@/components/EmptyState";
import { AnimatedCount, AnimatedUSD, CARD, INTERACTIVE, IconTile, PageHero, StatChip } from "@/components/premium";
import { cn } from "@/lib/utils";
import { AppShell } from "@/components/AppShell";
import { PageHeader, meta } from "@/components/PageHeader";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/lib/session";
import { fmtDate, formatUSD, matches } from "@/lib/portal-data";
import { accountBalance, ledger, type ResAccount } from "@/lib/finance";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";

export const Route = createFileRoute("/financials")({
  head: () => meta("Resident Accounts", "Resident trust, savings and subsistence account ledgers."),
  component: () => <AppShell><Page /></AppShell>,
});

function Page() {
  const s = useSession();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<ResAccount | null>(null);
  const accounts = useRemote(portal.residentAccounts);
  const txns = useRemote(async () => (sel ? portal.residentAccountTxns(sel.id) : null), [sel?.id]);
  const selTxns = sel ? (txns.data ?? sel.txns) : [];
  if (accounts.loading) return <Loading size="page" />;
  const residentialAccounts = accounts.data ?? [];
  if (s.persona.financialsType !== "R") return <AccessDenied title="Resident accounts aren't available" message="Resident accounts are only available to residential clients. Your profile uses Community Accounts to view fees and payments." action={{ to: "/community-financials", label: "Open Community Accounts" }} />;
  const list = (open: boolean) => residentialAccounts.filter((a) => a.open === open && matches(q, a.name));
  const openAccounts = residentialAccounts.filter((a) => a.open);
  const balanceOf = (a: ResAccount) => (a.txns.length ? accountBalance(a) : 0);
  const total = openAccounts.reduce((sum, a) => sum + balanceOf(a), 0);
  const inCredit = openAccounts.filter((a) => balanceOf(a) > 0).length;
  const owed = openAccounts.filter((a) => balanceOf(a) < 0).length;
  const iconFor = (name: string) => /trust/i.test(name) ? Landmark : /saving/i.test(name) ? PiggyBank : /subsist|owed/i.test(name) ? Receipt : Wallet;
  const grid = (rows: ResAccount[]) => (
    <div className="rise-stagger grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map((a) => {
        const bal = balanceOf(a);
        const last = [...a.txns].sort((x, y) => y.date.localeCompare(x.date))[0];
        return (
          <button key={a.id} onClick={() => setSel(a)} className={cn(CARD, INTERACTIVE, "group flex flex-col gap-5 p-6 text-left outline-none")}>
            <div className="flex items-start gap-4">
              <IconTile icon={iconFor(a.name)} tone={bal < 0 ? "danger" : "brand"} size="lg" className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-base font-bold">{a.name}</p>
                <span className={cn("mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold", a.open ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}>{a.open ? "Open" : "Closed"}</span>
              </div>
            </div>
            <div>
              {a.txns.length > 0
                ? <><AnimatedUSD value={bal} className={cn("block font-display text-3xl font-extrabold tracking-tight", bal < 0 && "text-destructive")} /><p className="mt-1 text-xs text-muted-foreground">{bal < 0 ? "Amount owed" : "Available balance"}</p></>
                : <p className="text-sm text-muted-foreground">No transactions yet</p>}
            </div>
            <span className="mt-auto flex items-center justify-between border-t border-border/60 pt-4 text-sm">
              <span className="text-muted-foreground">{last ? `Last activity ${fmtDate(last.date)}` : "Tap to view ledger"}</span>
              <span className="flex items-center gap-1 font-semibold text-accent-brand">Ledger <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" /></span>
            </span>
          </button>
        );
      })}
      {rows.length === 0 && <EmptyState className="col-span-full" icon={Wallet} title="No accounts here" description="Accounts will show up once they are set up for you." />}
    </div>
  );
  return (
    <div className="space-y-6">
      <PageHero
        icon={Landmark}
        eyebrow="Resident accounts"
        title="Your money at a glance"
        subtitle="Trust, savings and subsistence balances, updated as transactions post."
        aside={<div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur max-sm:w-full sm:px-5 sm:py-4"><p className="text-xs uppercase tracking-wider opacity-80">Combined balance</p><AnimatedUSD value={total} className="block font-display text-2xl font-extrabold sm:text-4xl" /></div>}
        stats={<>
          <StatChip icon={Wallet} label="Open accounts" value={<AnimatedCount value={openAccounts.length} />} />
          <StatChip icon={PiggyBank} label="In credit" value={<AnimatedCount value={inCredit} />} />
          <StatChip icon={Receipt} label="With amount owed" value={<AnimatedCount value={owed} />} />
        </>}
      />
      <PageHeader title="Accounts" filter={q} onFilter={setQ} />
      <Tabs defaultValue="open">
        <TabsList><TabsTrigger value="open">Open</TabsTrigger><TabsTrigger value="closed">Closed</TabsTrigger></TabsList>
        <TabsContent value="open">{grid(list(true))}</TabsContent>
        <TabsContent value="closed">{grid(list(false))}</TabsContent>
      </Tabs>
      <Dialog open={!!sel} onOpenChange={(o) => !o && setSel(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader icon={Wallet}><DialogTitle>{sel?.name} ledger</DialogTitle><DialogDescription>Balance {formatUSD(ledger(selTxns).at(-1)?.balance ?? 0)}</DialogDescription></DialogHeader>
          <div className="overflow-hidden rounded-xl border border-border/60"><Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Description</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead><TableHead className="text-right">Balance</TableHead></TableRow></TableHeader>
            <TableBody>{ledger(selTxns).map((t) => (
              <TableRow key={t.id}>
                <TableCell>{fmtDate(t.date)}</TableCell><TableCell>{t.description}</TableCell>
                <TableCell className="text-right font-mono">{t.debit ? formatUSD(t.debit) : ""}</TableCell>
                <TableCell className="text-right font-mono">{t.credit ? formatUSD(t.credit) : ""}</TableCell>
                <TableCell className="text-right font-mono font-semibold">{formatUSD(t.balance)}</TableCell>
              </TableRow>
            ))}</TableBody>
          </Table></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
