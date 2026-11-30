import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { AccessDenied } from "@/components/AccessDenied";
import { AppShell } from "@/components/AppShell";
import { CardBrand } from "@/components/CardBrand";
import { meta } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useSession } from "@/lib/session";
import { formatUSD } from "@/lib/portal-data";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { effectiveDefaultCard, usePrefs } from "@/lib/settings";
import { Loading } from "@/components/Loading";
import {
  SERVICE_FEE, brandOf, mask, useFinance, validateAmounts, validateNewCard, type Payment,
} from "@/lib/finance";

export const Route = createFileRoute("/community-financials/payment")({
  head: () => meta("Make a Payment", "Pay program and service fees by card."),
  component: () => <AppShell><Wizard /></AppShell>,
});

const STEPS = ["Amount", "Payment Method", "Review", "Receipt"];
const fmtCardNum = (v: string) => v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
const fmtExp = (v: string) => { const d = v.replace(/\D/g, "").slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };

function Wizard() {
  const s = useSession();
  const { cards } = useFinance();
  const [step, setStep] = useState(0);
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const prefs = usePrefs(s.username);
  const [method, setMethod] = useState<string>(effectiveDefaultCard(prefs, cards.map((c) => c.id)) ?? cards[0]?.id ?? "new");
  const [card, setCard] = useState({ number: "", exp: "", cvv: "", zip: "" });
  const [save, setSave] = useState(prefs.payments.saveNewCards);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const bal = useRemote(portal.paymentBalances);
  const cardsLoad = useRemote(portal.loadCards);
  const enrollments = bal.data ?? [];

  if (s.persona.financialsType !== "C" || !s.persona.makePaymentEnabled)
    return <AccessDenied title="Payments aren't available" message="Online payments aren't available for this profile right now. Nothing has been charged." action={{ to: "/community-financials", label: "Back to Community Accounts" }} />;

  if (bal.loading || cardsLoad.loading) return <Loading size="page" />;
  const services = enrollments.flatMap((e) => e.services.map((sv) => ({ ...sv, program: e.program })));
  const items = services.filter((sv) => (amounts[sv.id] ?? 0) > 0).map((sv) => ({ id: sv.id, name: sv.name, amount: amounts[sv.id]! }));
  const principal = items.reduce((a, b) => a + b.amount, 0);
  const saved = cards.find((c) => c.id === method);
  const newBrand = brandOf(card.number);

  const next = () => {
    const e = step === 0 ? validateAmounts(amounts) : step === 1 && method === "new" ? validateNewCard(card) : null;
    setErr(e); if (!e) setStep(step + 1);
  };
  const submit = () => {
    setBusy(true);
    const digits = card.number.replace(/\D/g, "");
    const used = saved ?? { id: "one-time", brand: newBrand!, last4: digits.slice(-4) };
    portal.makePayment({ card: used, items, ...(saved ? {} : { newCard: { ...card, save } }) })
      .then((p) => { setReceipt(p); s.audit("payment:success"); setStep(3); })
      .catch((e: Error) => { setErr(e.message); toast.error(e.message); })
      .finally(() => setBusy(false));
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold print:hidden">Make a Payment</h1>
      <div className="space-y-1 print:hidden">
        <div className="flex justify-between text-sm">{STEPS.map((t, i) => <span key={t} className={i === step ? "font-bold" : "text-muted-foreground"}>{i + 1}. {t}</span>)}</div>
        <Progress value={((step + 1) / 4) * 100} />
      </div>

      <section className="space-y-4 rounded-lg border bg-card p-6 shadow-card">
        {step === 0 && (<>
          <p className="text-sm text-muted-foreground">Enter how much to pay toward each service. Minimum $5.00 per payment.</p>
          {enrollments.map((e) => (
            <div key={e.id} className="space-y-2">
              <h3 className="font-semibold">{e.program}</h3>
              {e.services.map((sv) => (
                <div key={sv.id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                  <span>{sv.name}<br /><span className="text-xs text-muted-foreground">Due {formatUSD(sv.due)}</span></span>
                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <Button variant="ghost" size="sm" onClick={() => setAmounts({ ...amounts, [sv.id]: sv.due })}>Pay full</Button>
                    <div className="relative"><span className="absolute left-2 top-2 text-muted-foreground">$</span>
                      <Input aria-label={`Amount for ${sv.name}`} type="number" min={0} max={sv.due} step="0.01" className="w-32 max-w-full pl-6 text-right"
                        value={amounts[sv.id] ?? ""} onChange={(ev) => { setErr(null); setAmounts({ ...amounts, [sv.id]: Math.min(sv.due, Number(ev.target.value) || 0) }); }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}
          <div className="flex justify-between border-t pt-3 font-semibold"><span>Payment total</span><span className="font-mono">{formatUSD(principal)}</span></div>
        </>)}

        {step === 1 && (
          <RadioGroup value={method} onValueChange={(v) => { setMethod(v); setErr(null); }} className="space-y-2">
            <p className="text-sm font-semibold">Saved cards (Meridian Vault)</p>
            {cards.map((c) => (
              <Label key={c.id} className="flex cursor-pointer items-center gap-3 rounded-md border p-4 font-normal">
                <RadioGroupItem value={c.id} /><CardBrand brand={c.brand} /><span className="font-mono">{mask(c.last4)}</span><span className="ml-auto text-sm text-muted-foreground">Exp {c.exp}</span>
              </Label>
            ))}
            <Label className="flex cursor-pointer items-center gap-3 rounded-md border p-4 font-normal"><RadioGroupItem value="new" /> Add New Card</Label>
            {method === "new" && (
              <div className="max-w-xl space-y-3 rounded-lg bg-gradient-to-br from-primary to-primary/80 p-5 text-primary-foreground">
                <div className="flex justify-between"><span className="text-xs uppercase opacity-70">Card number</span>{newBrand && <CardBrand brand={newBrand} />}</div>
                <Input aria-label="Card number" inputMode="numeric" placeholder="1234 5678 9012 3456" className="bg-background font-mono text-foreground"
                  value={card.number} onChange={(e) => setCard({ ...card, number: fmtCardNum(e.target.value) })} />
                <div className="grid grid-cols-3 gap-3">
                  <Input aria-label="Expiry" placeholder="MM/YY" className="bg-background text-foreground" value={card.exp} onChange={(e) => setCard({ ...card, exp: fmtExp(e.target.value) })} />
                  <Input aria-label="CVV" placeholder="CVV" type="password" inputMode="numeric" maxLength={4} className="bg-background text-foreground" value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, "") })} />
                  <Input aria-label="Billing ZIP" placeholder="ZIP" inputMode="numeric" maxLength={5} className="bg-background text-foreground" value={card.zip} onChange={(e) => setCard({ ...card, zip: e.target.value.replace(/\D/g, "") })} />
                </div>
                <Label className="flex items-center gap-2 font-normal"><Checkbox checked={save} onCheckedChange={(v) => setSave(v === true)} className="border-primary-foreground" /> Save card to vault</Label>
              </div>
            )}
          </RadioGroup>
        )}

        {step === 2 && (<>
          {items.map((i) => <div key={i.name} className="flex justify-between"><span>{i.name}</span><span className="font-mono">{formatUSD(i.amount)}</span></div>)}
          <div className="flex justify-between border-t pt-2"><span>Principal</span><span className="font-mono">{formatUSD(principal)}</span></div>
          <div className="flex justify-between"><span>Service fee</span><span className="font-mono">{formatUSD(SERVICE_FEE)}</span></div>
          <div className="flex justify-between text-lg font-bold"><span>Total charged</span><span className="font-mono">{formatUSD(principal + SERVICE_FEE)}</span></div>
          <div className="flex items-center gap-2 rounded-md bg-muted p-3 text-sm">
            {saved ? <><CardBrand brand={saved.brand} /> {mask(saved.last4)}</> : <>{newBrand && <CardBrand brand={newBrand} />} {mask(card.number.replace(/\D/g, "").slice(-4))} (new{save ? ", will be saved" : ""})</>}
          </div>
        </>)}

        {step === 3 && receipt && (
          <div className="space-y-3">
            <div className="flex items-center justify-between"><h2 className="font-display text-2xl font-bold">Payment Receipt</h2><Badge className="bg-success text-success-foreground">SUCCESS</Badge></div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="font-semibold">Authorization Code</dt><dd className="font-mono">{receipt.authCode}</dd>
              <dt className="font-semibold">Transaction ID</dt><dd className="font-mono">{receipt.txnId}</dd>
              <dt className="font-semibold">Date</dt><dd>{new Date(receipt.date).toLocaleString()}</dd>
              <dt className="font-semibold">Card</dt><dd>{receipt.brand} {mask(receipt.last4)}</dd>
              <dt className="font-semibold">Total charged</dt><dd className="font-mono">{formatUSD(receipt.principal + receipt.fee)}</dd>
            </dl>
          </div>
        )}
        {err && <p className="text-sm font-medium text-destructive">{err}</p>}
      </section>

      <div className="flex justify-between print:hidden">
        {step === 0 && <Button variant="outline" asChild><Link to="/community-financials">Cancel</Link></Button>}
        {(step === 1 || step === 2) && <Button variant="outline" disabled={busy} onClick={() => setStep(step - 1)}>Back</Button>}
        {step < 2 && <Button onClick={next}>Next</Button>}
        {step === 2 && <Button onClick={submit} disabled={busy}>{busy ? <><Loader2 className="animate-spin" /> Processing…</> : `Pay ${formatUSD(principal + SERVICE_FEE)}`}</Button>}
        {step === 3 && (<>
          <Button variant="outline" asChild><Link to="/wallet">View Wallet</Link></Button>
          <Button onClick={() => window.print()}><Printer /> Print Receipt</Button>
        </>)}
      </div>
    </div>
  );
}
