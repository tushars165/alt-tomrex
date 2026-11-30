import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CreditCard, MapPin, Receipt as ReceiptIcon, Trash2, Wifi } from "lucide-react";
import { AccessDenied } from "@/components/AccessDenied";
import { EmptyState, ResultsEmpty } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { CardBrand } from "@/components/CardBrand";
import { BillingForm } from "@/components/CardForms";
import { PageHeader, meta } from "@/components/PageHeader";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/lib/session";
import { fmtDate, formatUSD, matches } from "@/lib/portal-data";
import { mask, useFinance, type Card, type Payment } from "@/lib/finance";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { useCountUp } from "@/hooks/use-count-up";
import { effectiveDefaultCard, usePrefs } from "@/lib/settings";
import { Loading } from "@/components/Loading";

export const Route = createFileRoute("/wallet")({
  head: () => meta("Wallet", "Card payment history and saved cards."),
  component: () => <AppShell><Page /></AppShell>,
});

function Page() {
  const s = useSession();
  const { payments, cards } = useFinance();
  const [q, setQ] = useState("");
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [billing, setBilling] = useState<Card | null>(null);
  const [removing, setRemoving] = useState<Card | null>(null);
  const cardsLoad = useRemote(portal.loadCards);
  const receiptTotal = useCountUp(receipt ? receipt.principal + receipt.fee : 0, !!receipt);
  const prefs = usePrefs(s.username);
  const def = effectiveDefaultCard(prefs, cards.map((c) => c.id));
  if (s.persona.financialsType === "R") return <AccessDenied title="Wallet isn't available" message="Saved cards and card payments are only available to community clients. Residential accounts are paid through the facility, so there is nothing to manage here." action={{ to: "/financials", label: "Open Resident Accounts" }} />;
  const rows = payments.filter((p) => matches(q, p.brand, p.txnId, p.last4, ...p.items.map((i) => i.name)));

  return (
    <div className="space-y-6">
      <PageHeader title="Wallet" filter={q} onFilter={setQ} />
      <Tabs defaultValue="payments">
        <TabsList><TabsTrigger value="payments">Payments</TabsTrigger><TabsTrigger value="cards">Cards ({cards.length})</TabsTrigger></TabsList>
        <TabsContent value="payments">
          <div className={rows.length === 0 ? undefined : "rounded-lg border bg-card"}>
            {rows.length > 0 && (
        <Table className="table-stack">
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Amount</TableHead><TableHead>Card</TableHead><TableHead>Transaction ID</TableHead></TableRow></TableHeader>
              <TableBody>{rows.map((p) => (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => setReceipt(p)}>
                  <TableCell data-label="Date">{fmtDate(p.date)}</TableCell><TableCell data-label="Amount" className="font-mono">{formatUSD(p.principal + p.fee)}</TableCell>
                  <TableCell data-label="Card"><span className="flex items-center gap-2"><CardBrand brand={p.brand} /> •••• {p.last4}</span></TableCell>
                  <TableCell data-label="Transaction ID" className="break-all font-mono text-accent-brand underline">{p.txnId}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
        )}
            {rows.length === 0 && <ResultsEmpty icon={ReceiptIcon} noun="payments" query={q} onClear={() => setQ("")} title="No payments yet" description="Card payments you make will show up here with a receipt for each." action={s.persona.makePaymentEnabled ? <Button asChild><Link to="/community-financials/payment">Make a payment</Link></Button> : undefined} />}
          </div>
        </TabsContent>
        <TabsContent value="cards">
          {cardsLoad.loading && <Loading />}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),20rem))] gap-x-5 gap-y-6">
            {cards.map((c) => <WalletCard key={c.id} card={c} isDefault={def === c.id} nickname={prefs.nicknames[c.id]} onBilling={() => setBilling(c)} onRemove={() => setRemoving(c)} />)}
            {cards.length === 0 && !cardsLoad.loading && <EmptyState className="col-span-full" icon={CreditCard} title="No saved cards" description="Save a card to pay faster next time." action={<Button asChild><Link to="/settings" search={{ tab: "cards" }}>Add a card</Link></Button>} />}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={!!receipt} onOpenChange={(o) => !o && setReceipt(null)}>
        <DialogContent>
          <DialogHeader icon={ReceiptIcon}><DialogTitle>Receipt</DialogTitle><DialogDescription>{receipt && new Date(receipt.date).toLocaleString()}</DialogDescription></DialogHeader>
          {receipt && <>
            <div className="flex flex-col items-center gap-1 text-center">
              <span className="relative mb-2 flex h-16 w-16 items-center justify-center text-success" aria-hidden>
                <span className="check-ring absolute inset-1 rounded-full bg-success/40" />
                <span className="absolute inset-1 rounded-full bg-success/10" />
                <svg viewBox="0 0 52 52" className="relative h-16 w-16" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                  <circle className="check-circle" cx="26" cy="26" r="24" strokeWidth="2.5" />
                  <path className="check-path" d="M15 27l8 8 14-16" strokeWidth="3.5" />
                </svg>
              </span>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Total paid</p>
              <p className="font-display text-4xl font-extrabold tabular-nums">{formatUSD(receiptTotal)}</p>
            </div>
            <div className="space-y-2 rounded-xl border border-border/60 bg-muted/30 p-4 text-sm">
              {receipt.items.map((i) => <div key={i.name} className="flex justify-between gap-3"><span>{i.name}</span><span className="font-mono">{formatUSD(i.amount)}</span></div>)}
              <div className="flex justify-between gap-3 text-muted-foreground"><span>Service fee</span><span className="font-mono">{formatUSD(receipt.fee)}</span></div>
              <div className="flex justify-between gap-3 border-t border-border/60 pt-2 font-semibold"><span>Total</span><span className="font-mono">{formatUSD(receipt.principal + receipt.fee)}</span></div>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Card</dt><dd className="text-right font-medium">{receipt.brand} •••• {receipt.last4}</dd>
              <dt className="text-muted-foreground">Auth code</dt><dd className="text-right font-mono">{receipt.authCode}</dd>
              <dt className="text-muted-foreground">Transaction</dt><dd className="break-all text-right font-mono">{receipt.txnId}</dd>
            </dl>
          </>}
          <DialogFooter><DialogClose asChild><Button>Done</Button></DialogClose></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!billing} onOpenChange={(o) => !o && setBilling(null)}>
        <DialogContent>{billing && <BillingForm card={billing} onDone={() => setBilling(null)} />}</DialogContent>
      </Dialog>

      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader icon={Trash2} tone="danger"><AlertDialogTitle>Remove this card?</AlertDialogTitle>
            <AlertDialogDescription>{removing && `${removing.brand} ${mask(removing.last4)} will be removed from your vault.`}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (removing) portal.removeCard(removing.id).then(() => toast.success("Card removed")).catch((e: Error) => toast.error(e.message)); }}>Remove</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Months until the card's MM/YY expiry month ends (negative once expired). */
function monthsLeft(exp: string, now = new Date()): number {
  const [m, y] = exp.split("/").map(Number);
  if (!m || !y) return 99;
  return (2000 + y - now.getFullYear()) * 12 + (m - 1 - now.getMonth());
}

const SKIN: Record<Card["brand"], string> = {
  Visa: "bg-gradient-brand",
  Mastercard: "bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900",
};

function WalletCard({ card: c, isDefault, nickname, onBilling, onRemove }: { card: Card; isDefault: boolean; nickname: string | undefined; onBilling: () => void; onRemove: () => void }) {
  const left = monthsLeft(c.exp);
  const expired = left < 0;
  const soon = !expired && left <= 2;
  return (
    <article className="flex min-w-0 flex-col gap-3 [container-type:inline-size]" aria-label={`${nickname ?? c.brand} ending in ${c.last4}`}>
      <div className={`relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl p-[clamp(1rem,6cqw,1.5rem)] text-white shadow-card ${SKIN[c.brand]} ${expired ? "grayscale" : ""}`}>
        <div aria-hidden className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-black/20 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <span aria-hidden className="relative block h-8 w-11 overflow-hidden rounded-md bg-gradient-to-br from-amber-200 via-amber-300 to-amber-500 shadow-inner">
                <span className="absolute inset-x-0 top-1/2 h-px bg-amber-700/40" />
                <span className="absolute inset-y-0 left-1/3 w-px bg-amber-700/40" />
                <span className="absolute inset-y-0 right-1/3 w-px bg-amber-700/40" />
              </span>
              <Wifi aria-hidden className="h-5 w-5 rotate-90 opacity-80" />
            </div>
            <span className="flex h-8 items-center rounded-md bg-white/95 px-2.5 shadow-sm"><CardBrand brand={c.brand} /></span>
          </div>
          <p className="font-mono text-[clamp(0.8rem,5.6cqw,1.35rem)] tracking-[0.16em] drop-shadow" aria-label={`Card number ending ${c.last4}`}>•••• •••• •••• {c.last4}</p>
          <div className="flex items-end justify-between text-xs">
            <div>
              <p className="text-[10px] uppercase tracking-widest opacity-70">Valid thru</p>
              <p className="font-mono text-sm font-semibold">{c.exp}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-widest opacity-70">Billing ZIP</p>
              <p className="font-mono text-sm font-semibold">{c.zip}</p>
            </div>
          </div>
        </div>
        {(expired || soon) && <span className={`absolute left-[clamp(1rem,6cqw,1.5rem)] top-14 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${expired ? "bg-destructive text-destructive-foreground" : "bg-warning text-warning-foreground"}`}>{expired ? "Expired" : "Expires soon"}</span>}
      </div>
      <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-card p-3 shadow-card">
        <p className="flex items-start gap-2 text-xs text-muted-foreground"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /><span className="min-w-0 flex-1 break-words">{c.address || "No billing address on file"}</span>{isDefault && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">Default</span>}</p>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="flex-1 gap-1.5" onClick={onBilling}><MapPin className="h-4 w-4" aria-hidden />Update billing</Button>
          <Button size="sm" variant="ghost" className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onRemove}><Trash2 className="h-4 w-4" aria-hidden />Remove</Button>
        </div>
      </div>
    </article>
  );
}
