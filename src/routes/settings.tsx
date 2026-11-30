import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { BellRing, CreditCard, Info, Lock, Palette, Pencil, Plus, Star, Trash2, Wallet } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { AddCardForm, BillingForm } from "@/components/CardForms";
import { CardBrand } from "@/components/CardBrand";
import { PageHeader, meta } from "@/components/PageHeader";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/lib/session";
import { mask, useFinance, type Card } from "@/lib/finance";
import {
  TOPICS, effectiveDefaultCard, setAppearance, setPrefs, useAppearance, usePrefs,
  type Appearance, type Frequency, type Marketing, type PaymentPrefs, type ThemeMode,
} from "@/lib/settings";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";
import { cn } from "@/lib/utils";

const TABS = ["appearance", "marketing", "payments", "cards"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/settings")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } => ({ tab: TABS.find((t) => t === s["tab"]) }),
  head: () => meta("Settings", "Theme, marketing preferences, payment methods and saved cards."),
  component: () => <AppShell><Page /></AppShell>,
});

function Section({ title, description, children, footer }: { title: string; description?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card shadow-card">
      <div className="border-b border-border/60 p-4 sm:p-5">
        <h2 className="font-display text-base font-bold">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
      {footer && <div className="flex flex-wrap items-center justify-end gap-2 rounded-b-2xl border-t border-border/60 bg-muted/30 p-3 sm:px-5">{footer}</div>}
    </section>
  );
}

function ToggleRow({ id, label, hint, checked, onChange, disabled }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <Label htmlFor={id} className="min-w-0 flex-1 cursor-pointer space-y-0.5 font-normal">
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  );
}

function Notice({ icon: Icon, title, children }: { icon: typeof Lock; title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-card p-5 shadow-card">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"><Icon className="h-5 w-5" aria-hidden /></span>
      <div><h2 className="font-display text-base font-bold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{children}</p></div>
    </div>
  );
}

function Page() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/settings" });
  const s = useSession();
  const canPay = s.persona.walletEnabled;
  const tab: Tab = search.tab ?? "appearance";
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Choose how the portal looks, what we send you, and how you pay." />
      <Tabs value={tab} onValueChange={(v) => void navigate({ search: { tab: v as Tab }, replace: true })}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 sm:w-auto">
          <TabsTrigger value="appearance" className="gap-2"><Palette className="h-4 w-4" aria-hidden />Appearance</TabsTrigger>
          <TabsTrigger value="marketing" className="gap-2"><BellRing className="h-4 w-4" aria-hidden />Marketing</TabsTrigger>
          <TabsTrigger value="payments" className="gap-2"><Wallet className="h-4 w-4" aria-hidden />Payment methods</TabsTrigger>
          <TabsTrigger value="cards" className="gap-2"><CreditCard className="h-4 w-4" aria-hidden />Saved cards</TabsTrigger>
        </TabsList>
        <TabsContent value="appearance"><AppearanceTab /></TabsContent>
        <TabsContent value="marketing"><MarketingTab user={s.username} /></TabsContent>
        <TabsContent value="payments">{canPay ? <PaymentsTab user={s.username} /> : <NoPayments />}</TabsContent>
        <TabsContent value="cards">{canPay ? <CardsTab user={s.username} /> : <NoPayments />}</TabsContent>
      </Tabs>
    </div>
  );
}

const NoPayments = () => (
  <Notice icon={Lock} title="Payment settings aren't available for your account">
    Cards and online payments are only available to community clients. Residential accounts are paid through the facility.
  </Notice>
);

/* ---------------- Appearance ---------------- */
const MODES: { id: ThemeMode; label: string; preview: string }[] = [
  { id: "light", label: "Light", preview: "bg-[oklch(0.975_0.008_210)]" },
  { id: "dark", label: "Dark", preview: "bg-[oklch(0.2_0.035_225)]" },
  { id: "system", label: "System", preview: "bg-[linear-gradient(90deg,oklch(0.975_0.008_210)_50%,oklch(0.2_0.035_225)_50%)]" },
];

function AppearanceTab() {
  const a = useAppearance();
  const update = (patch: Partial<Appearance>) => setAppearance({ ...a, ...patch });
  return (
    <div className="space-y-5">
      <Section title="Theme" description="Applies immediately on this device, including the sign-in screen.">
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2 sm:gap-3">
          {MODES.map((m) => (
            <label key={m.id} className="cursor-pointer">
              <input type="radio" name="theme" value={m.id} checked={a.mode === m.id} onChange={() => update({ mode: m.id })} className="peer sr-only" />
              <span className="flex flex-col gap-2 rounded-2xl border-2 border-border/60 p-2 transition-all sm:p-3 hover:border-accent-brand/50 peer-checked:border-accent-brand peer-checked:bg-accent peer-checked:shadow-glow peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
                <span aria-hidden className={cn("flex h-14 flex-col justify-center gap-1.5 rounded-xl border border-border/60 px-2 sm:h-20 sm:px-3", m.preview)}>
                  <span className="h-2 w-2/3 rounded-full bg-[oklch(0.6_0.13_200)]" /><span className="h-2 w-1/2 rounded-full bg-[oklch(0.6_0.03_225_/_0.5)]" />
                </span>
                <span className="text-sm font-medium">{m.label}</span>
              </span>
            </label>
          ))}
        </div>
      </Section>
      <Section title="Readability">
        <RadioGroup value={a.textSize} onValueChange={(v) => update({ textSize: v === "large" ? "large" : "normal" })} className="mb-4 grid gap-3 sm:grid-cols-2" aria-label="Text size">
          {(["normal", "large"] as const).map((v) => (
            <Label key={v} className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 font-normal has-[[data-state=checked]]:border-accent-brand has-[[data-state=checked]]:bg-accent">
              <RadioGroupItem value={v} />
              <span><span className="block text-sm font-medium">{v === "normal" ? "Standard text" : "Large text"}</span><span className="block text-xs text-muted-foreground">{v === "normal" ? "The default size." : "Everything about 12% bigger."}</span></span>
            </Label>
          ))}
        </RadioGroup>
        <ToggleRow id="reduce-motion" label="Reduce motion" hint="Turns off page transitions and animations." checked={a.reduceMotion} onChange={(v) => update({ reduceMotion: v })} />
      </Section>
    </div>
  );
}

/* ---------------- Marketing ---------------- */
function MarketingTab({ user }: { user: string }) {
  const saved = usePrefs(user);
  const [draft, setDraft] = useState<Marketing>(saved.marketing);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved.marketing);
  const none = !Object.values(draft.channels).some(Boolean);
  const ch = (k: keyof Marketing["channels"], v: boolean) => setDraft({ ...draft, channels: { ...draft.channels, [k]: v } });
  return (
    <div className="space-y-5">
      <Section title="Where should we reach you?" description="Account, security and compliance messages are always sent, whatever you choose here.">
        <div className="divide-y divide-border/60">
          <ToggleRow id="m-email" label="Email" hint="Updates sent to the email on your account." checked={draft.channels.email} onChange={(v) => ch("email", v)} />
          <ToggleRow id="m-sms" label="Text messages" hint="Short alerts to your phone. Message and data rates may apply." checked={draft.channels.sms} onChange={(v) => ch("sms", v)} />
          <ToggleRow id="m-push" label="In-portal notifications" hint="Shown under the bell when you're signed in." checked={draft.channels.push} onChange={(v) => ch("push", v)} />
        </div>
      </Section>
      <Section title="What would you like to hear about?">
        <div className="divide-y divide-border/60">
          {TOPICS.map((t) => (
            <ToggleRow key={t.id} id={`t-${t.id}`} label={t.label} hint={t.hint} checked={draft.topics[t.id]} disabled={none}
              onChange={(v) => setDraft({ ...draft, topics: { ...draft.topics, [t.id]: v } })} />
          ))}
        </div>
        {none && <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><Info className="h-3.5 w-3.5" aria-hidden />Turn on at least one channel to choose topics.</p>}
      </Section>
      <Section title="How often?" footer={<>
        <Button variant="ghost" className="mr-auto text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setDraft({ ...draft, channels: { email: false, sms: false, push: false } })} disabled={none}>Turn off all marketing</Button>
        <Button variant="outline" disabled={!dirty} onClick={() => setDraft(saved.marketing)}>Discard</Button>
        <Button disabled={!dirty} onClick={() => { setPrefs(user, { ...saved, marketing: draft }); toast.success("Marketing preferences saved"); }}>Save preferences</Button>
      </>}>
        <RadioGroup value={draft.frequency} onValueChange={(v) => setDraft({ ...draft, frequency: v as Frequency })} className="grid gap-3 sm:grid-cols-3" aria-label="Frequency">
          {([["instant", "As it happens", "Each update right away."], ["daily", "Daily digest", "One summary each morning."], ["weekly", "Weekly digest", "One summary every Monday."]] as const).map(([v, l, h]) => (
            <Label key={v} className="flex cursor-pointer items-start gap-3 rounded-xl border p-3 font-normal has-[[data-state=checked]]:border-accent-brand has-[[data-state=checked]]:bg-accent">
              <RadioGroupItem value={v} className="mt-0.5" /><span><span className="block text-sm font-medium">{l}</span><span className="block text-xs text-muted-foreground">{h}</span></span>
            </Label>
          ))}
        </RadioGroup>
      </Section>
      <p className="px-1 text-xs text-muted-foreground">Saved on this device for your account.</p>
    </div>
  );
}

/* ---------------- Payment methods ---------------- */
function PaymentsTab({ user }: { user: string }) {
  const saved = usePrefs(user);
  const { cards } = useFinance();
  const cardsLoad = useRemote(portal.loadCards);
  const def = effectiveDefaultCard(saved, cards.map((c) => c.id));
  const base: PaymentPrefs = { ...saved.payments, defaultCardId: def };
  const [draft, setDraft] = useState<PaymentPrefs>(base);
  // Cards load after mount in live mode; keep the draft's default in step with what's actually saved.
  useEffect(() => { setDraft((d) => (d.defaultCardId === null && def ? { ...d, defaultCardId: def } : d)); }, [def]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(base);
  const set = <K extends keyof PaymentPrefs>(k: K, v: PaymentPrefs[K]) => setDraft({ ...draft, [k]: v });
  if (cardsLoad.loading) return <Loading />;
  return (
    <div className="space-y-5">
      <Section title="Default payment method" description="Pre-selected when you make a payment. You can still choose another card each time.">
        <RadioGroup value={draft.defaultCardId ?? "ask"} onValueChange={(v) => set("defaultCardId", v === "ask" ? null : v)} className="space-y-2" aria-label="Default payment method">
          {cards.map((c) => (
            <Label key={c.id} className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 font-normal has-[[data-state=checked]]:border-accent-brand has-[[data-state=checked]]:bg-accent">
              <RadioGroupItem value={c.id} /><CardBrand brand={c.brand} />
              <span className="min-w-0 flex-1 truncate text-sm"><span className="font-medium">{saved.nicknames[c.id] ?? c.brand}</span> <span className="font-mono text-muted-foreground">•••• {c.last4}</span></span>
              <span className="text-xs text-muted-foreground">Exp {c.exp}</span>
            </Label>
          ))}
          <Label className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 font-normal has-[[data-state=checked]]:border-accent-brand has-[[data-state=checked]]:bg-accent">
            <RadioGroupItem value="ask" /><span className="text-sm font-medium">Ask me each time</span>
          </Label>
        </RadioGroup>
        {cards.length === 0 && <p className="mt-3 text-sm text-muted-foreground">You have no saved cards yet. Add one under the Saved cards tab.</p>}
      </Section>
      <Section title="Receipts">
        <div className="divide-y divide-border/60">
          <ToggleRow id="r-email" label="Email me a receipt" hint="Sent after every successful payment." checked={draft.receiptEmail} onChange={(v) => set("receiptEmail", v)} />
          <ToggleRow id="r-sms" label="Text me a receipt" checked={draft.receiptSms} onChange={(v) => set("receiptSms", v)} />
        </div>
      </Section>
      <Section title="New cards" footer={<>
        <Button variant="outline" disabled={!dirty} onClick={() => setDraft(base)}>Discard</Button>
        <Button disabled={!dirty} onClick={() => { setPrefs(user, { ...saved, payments: draft }); toast.success("Payment preferences saved"); }}>Save preferences</Button>
      </>}>
        <div className="divide-y divide-border/60">
          <ToggleRow id="p-save" label="Offer to save new cards" hint="Tick “save card” by default when you pay with a new card." checked={draft.saveNewCards} onChange={(v) => set("saveNewCards", v)} />
        </div>
      </Section>
      <p className="px-1 text-xs text-muted-foreground">Saved on this device for your account. Card numbers are never stored here.</p>
    </div>
  );
}

/* ---------------- Saved cards ---------------- */
const monthsLeft = (exp: string, now = new Date()) => {
  const [m, y] = exp.split("/").map(Number);
  return !m || !y ? 99 : (2000 + y - now.getFullYear()) * 12 + (m - 1 - now.getMonth());
};

function CardsTab({ user }: { user: string }) {
  const saved = usePrefs(user);
  const { cards } = useFinance();
  const s = useSession();
  const cardsLoad = useRemote(portal.loadCards);
  const def = effectiveDefaultCard(saved, cards.map((c) => c.id));
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<Card | null>(null);
  const [billing, setBilling] = useState<Card | null>(null);
  const [removing, setRemoving] = useState<Card | null>(null);
  const [name, setName] = useState("");
  if (cardsLoad.loading) return <Loading />;

  return (
    <div className="space-y-5">
      <Section title="Your saved cards" description={`${cards.length} ${cards.length === 1 ? "card" : "cards"} on file. The default card is pre-selected at checkout.`}
        footer={<><Button className="gap-2" disabled={!s.persona.makePaymentEnabled} onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden />Add a card</Button>{!s.persona.makePaymentEnabled && <span className="mr-auto text-xs text-muted-foreground">Adding cards isn't available right now.</span>}</>}>
        {cards.length === 0 ? <EmptyState variant="compact" icon={CreditCard} title="No saved cards yet" description="Use “Add a card” below to save one." /> : (
          <ul className="space-y-3">
            {cards.map((c) => {
              const left = monthsLeft(c.exp);
              const nick = saved.nicknames[c.id];
              return (
                <li key={c.id} className="rounded-xl border border-border/60 bg-muted/20 p-3 sm:p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <CardBrand brand={c.brand} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        <span className="truncate">{nick ?? `${c.brand} ending ${c.last4}`}</span>
                        {def === c.id && <Badge className="gap-1"><Star className="h-3 w-3" aria-hidden />Default</Badge>}
                        {left < 0 ? <Badge variant="destructive">Expired</Badge> : left <= 2 && <Badge variant="secondary">Expires soon</Badge>}
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground">{mask(c.last4)} · Exp {c.exp}{c.zip && ` · ZIP ${c.zip}`}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {def !== c.id && <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { setPrefs(user, { ...saved, payments: { ...saved.payments, defaultCardId: c.id } }); toast.success("Default card updated"); }}><Star className="h-4 w-4" aria-hidden />Make default</Button>}
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { setName(nick ?? ""); setRenaming(c); }}><Pencil className="h-4 w-4" aria-hidden />Rename</Button>
                    <Button size="sm" variant="outline" onClick={() => setBilling(c)}>Billing address</Button>
                    <Button size="sm" variant="ghost" className="ml-auto gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setRemoving(c)}><Trash2 className="h-4 w-4" aria-hidden />Remove</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Dialog open={adding} onOpenChange={setAdding}><DialogContent><AddCardForm onDone={() => setAdding(false)} /></DialogContent></Dialog>
      <Dialog open={!!billing} onOpenChange={(o) => !o && setBilling(null)}><DialogContent>{billing && <BillingForm card={billing} onDone={() => setBilling(null)} />}</DialogContent></Dialog>
      <Dialog open={!!renaming} onOpenChange={(o) => !o && setRenaming(null)}>
        <DialogContent>
          <DialogHeader icon={Pencil}><DialogTitle>Rename card</DialogTitle><DialogDescription>Give {renaming && `${renaming.brand} ${mask(renaming.last4)}`} a name you'll recognise, like “Work card”. Leave blank to use the default name.</DialogDescription></DialogHeader>
          <div className="space-y-1.5"><Label htmlFor="nick">Card name</Label><Input id="nick" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <DialogFooter><DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose><Button onClick={() => {
            if (!renaming) return;
            const nicknames = { ...saved.nicknames }; const v = name.trim();
            if (v) nicknames[renaming.id] = v; else delete nicknames[renaming.id];
            setPrefs(user, { ...saved, nicknames }); setRenaming(null); toast.success("Card renamed");
          }}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader icon={Trash2} tone="danger"><AlertDialogTitle>Remove this card?</AlertDialogTitle>
            <AlertDialogDescription>{removing && `${removing.brand} ${mask(removing.last4)} will be removed from your vault.`}{removing && def === removing.id && " It is your default card, so you'll be asked to choose one at checkout."}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (removing) portal.removeCard(removing.id).then(() => toast.success("Card removed")).catch((e: Error) => toast.error(e.message)); }}>Remove</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
