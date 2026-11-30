import { createFileRoute, Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { Building2, CalendarDays, CalendarCheck, HeartHandshake, IdCard, Info, KeyRound, Layers, Loader2, ShieldCheck, Mail, MapPin, MessageSquare, Pencil, Phone, Save, Settings, Stethoscope, UserRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { CARD, IconTile, PageHero, StatChip } from "@/components/premium";
import { meta } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loading } from "@/components/Loading";
import type { ClientProfile } from "@/lib/portal-data";
import type { ContactDetails } from "@/services/portal";
import { useSession } from "@/lib/session";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";

export const Route = createFileRoute("/profile")({
  head: () => meta("My Profile", "Your personal details, program information and care team."),
  component: () => <AppShell><Page /></AppShell>,
});

function Card({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <section className={CARD}>
      <h2 className="flex items-center gap-3 border-b border-border/60 p-4 font-display text-base font-bold sm:px-5">
        <IconTile icon={Icon} tone="brand" size="sm" />{title}
      </h2>
      <dl className="divide-y divide-border/60">{children}</dl>
    </section>
  );
}

function Row({ icon: Icon, label, children }: { icon?: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
      <dt className="flex items-center gap-2 text-sm text-muted-foreground sm:w-44 sm:shrink-0">{Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />}{label}</dt>
      <dd className="min-w-0 break-words text-[15px] font-medium">{children === "" || children == null || children === false ? <span className="font-normal text-muted-foreground">Not on file</span> : children}</dd>
    </div>
  );
}

type Form = ContactDetails;
const FIELDS: { key: keyof Form; label: string; type?: string; placeholder: string; wide?: boolean; group: "contact" | "emergency" }[] = [
  { key: "phone", label: "Phone", type: "tel", placeholder: "(555) 123-4567", group: "contact" },
  { key: "email", label: "Email", type: "email", placeholder: "name@example.com", group: "contact" },
  { key: "address", label: "Home address", placeholder: "Street, city, state, ZIP", wide: true, group: "contact" },
  { key: "emergencyName", label: "Contact name", placeholder: "Full name", group: "emergency" },
  { key: "emergencyRelation", label: "Relationship", placeholder: "e.g. Sister", group: "emergency" },
  { key: "emergencyPhone", label: "Contact phone", type: "tel", placeholder: "(555) 123-4567", wide: true, group: "emergency" },
];
const formOf = (p: ClientProfile): Form => ({ phone: p.phone, email: p.email, address: p.address, emergencyName: p.emergency.name, emergencyRelation: p.emergency.relation, emergencyPhone: p.emergency.phone });

function fieldError(key: keyof Form, v: string): string | null {
  const t = v.trim();
  if (!t) return null;
  if ((key === "phone" || key === "emergencyPhone") && t.replace(/\D/g, "").length < 10) return "Enter a phone number with at least 10 digits.";
  if (key === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return "Enter a valid email address.";
  if (t.length > 200) return "Keep this under 200 characters.";
  return null;
}

function EditProfileDialog({ open, onOpenChange, profile, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; profile: ClientProfile; onSaved: () => void }) {
  const s = useSession();
  const initial = formOf(profile);
  const [f, setF] = useState<Form>(initial);
  const [touched, setTouched] = useState<Partial<Record<keyof Form, boolean>>>({});
  const [sending, setSending] = useState(false);
  useEffect(() => { if (open) { setF(formOf(profile)); setTouched({}); } }, [open, profile]);

  const changed = FIELDS.filter((x) => f[x.key].trim() !== initial[x.key].trim());
  const errors = Object.fromEntries(FIELDS.map((x) => [x.key, fieldError(x.key, f[x.key])])) as Record<keyof Form, string | null>;
  const invalid = changed.some((x) => errors[x.key]);

  const submit = async () => {
    setTouched(Object.fromEntries(FIELDS.map((x) => [x.key, true])));
    if (!changed.length || invalid) return;
    setSending(true);
    try {
      await portal.updateProfile(Object.fromEntries(FIELDS.map((x) => [x.key, f[x.key].trim()])) as Form);
      s.audit("profile:update");
      toast.success("Profile updated", { description: `${changed.map((x) => x.label).join(", ")} saved.` });
      onSaved();
      onOpenChange(false);
    } catch (e) {
      toast.error("Couldn't save your profile", { description: e instanceof Error ? e.message : "Please try again." });
    } finally { setSending(false); }
  };

  const group = (g: "contact" | "emergency") => (
    <div className="grid gap-4 sm:grid-cols-2">
      {FIELDS.filter((x) => x.group === g).map((x) => {
        const err = touched[x.key] ? errors[x.key] : null;
        const dirty = f[x.key].trim() !== initial[x.key].trim();
        return (
          <div key={x.key} className={`space-y-1.5 ${x.wide ? "sm:col-span-2" : ""}`}>
            <Label htmlFor={`pf-${x.key}`} className="flex items-center gap-2">{x.label}{dirty && <span className="rounded-full bg-accent-brand/10 px-2 py-0.5 text-[10px] font-semibold text-accent-brand">Changed</span>}</Label>
            <Input id={`pf-${x.key}`} type={x.type ?? "text"} value={f[x.key]} placeholder={x.placeholder} disabled={sending} aria-invalid={!!err} aria-describedby={err ? `pf-${x.key}-err` : undefined}
              onChange={(e) => setF((v) => ({ ...v, [x.key]: e.target.value }))} onBlur={() => setTouched((t) => ({ ...t, [x.key]: true }))} />
            {err && <p id={`pf-${x.key}-err`} className="text-xs font-medium text-destructive">{err}</p>}
          </div>
        );
      })}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !sending && onOpenChange(o)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader icon={Pencil}>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Update your contact details and emergency contact.</DialogDescription>
        </DialogHeader>
        <div className="space-y-6">
          <fieldset className="space-y-3"><legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contact details</legend>{group("contact")}</fieldset>
          <fieldset className="space-y-3"><legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Emergency contact</legend>{group("emergency")}</fieldset>
          <p className="flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground"><Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />Name, date of birth and program details are managed by staff. Message your case manager if any of those are wrong.</p>
        </div>
        <DialogFooter className="gap-2 sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">{changed.length ? `${changed.length} change${changed.length > 1 ? "s" : ""}` : "No changes yet"}</span>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" disabled={sending} onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button disabled={!changed.length || invalid || sending} aria-busy={sending} onClick={submit}>
              {sending ? <><Loader2 className="animate-spin" /> Saving…</> : <><Save /> Save changes</>}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Page() {
  const s = useSession();
  const data = useRemote(portal.profile);
  const p = data.data;
  const [editing, setEditing] = useState(false);
  const initials = s.displayName.split(" ").map((w) => w[0]).join("").slice(0, 2);
  const program = s.persona.financialsType === "R" ? "Residential" : "Community supervision";
  if (data.loading) return <Loading size="page" />;
  if (!p) return <p role="alert" className="text-destructive">Couldn't load your profile.</p>;

  return (
    <div className="rise-stagger space-y-6">

      <PageHero
        eyebrow="My profile"
        title={s.displayName}
        subtitle={`@${s.username || "jdoe"}${s.user?.ClientId || p.clientId ? ` · Client ID ${s.user?.ClientId || p.clientId}` : ""}`}
        aside={portal.PROFILE_EDITABLE && <Button variant="secondary" className="kiosk-target gap-2 rounded-full bg-white/95 text-foreground shadow-sm hover:bg-white max-sm:w-full" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" aria-hidden />Edit profile</Button>}
        lead={<span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-white/30 bg-white/15 font-display text-base font-bold backdrop-blur sm:h-20 sm:w-20 sm:border-4 sm:text-3xl">{initials}</span>}
        stats={<>
          <StatChip icon={Layers} label="Current phase" value={s.user?.PhaseDesc ?? "Phase 2"} />
          <StatChip icon={Building2} label="Program" value={program === "Residential" ? "Residential" : "Community"} />
          <StatChip icon={ShieldCheck} label="Status" value="Active" />
        </>}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card title="Personal information" icon={UserRound}>
            <Row icon={IdCard} label="Full name">{s.displayName}</Row>
            <Row icon={CalendarDays} label="Date of birth">{p.dob}</Row>
            <Row icon={Phone} label="Phone">{p.phone}</Row>
            <Row icon={Mail} label="Email">{p.email}</Row>
            <Row icon={MapPin} label="Home address">{p.address}</Row>
          </Card>
          <Card title="Program details" icon={Building2}>
            <Row icon={Building2} label="Facility">{p.facility}</Row>
            <Row label="Program type">{program}</Row>
            <Row label="Current phase">{s.user?.PhaseDesc ?? "Phase 2"}</Row>
            <Row icon={CalendarCheck} label="Start date">{p.startDate}</Row>
            <Row icon={CalendarCheck} label="Expected completion">{p.expectedEnd}</Row>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Your care team" icon={Stethoscope}>
            <Row label="Case manager">{p.caseManager}</Row>
            <Row label="Treatment counselor">{p.counselor}</Row>
          </Card>
          <Card title="Emergency contact" icon={HeartHandshake}>
            <Row label="Name">{p.emergency.name ? <>{p.emergency.name}{p.emergency.relation && <span className="font-normal text-muted-foreground"> ({p.emergency.relation})</span>}</> : ""}</Row>
            <Row icon={Phone} label="Phone">{p.emergency.phone}</Row>
          </Card>
          <section className={`${CARD} space-y-2 p-4 sm:p-5`}>
            <h2 className="mb-1 font-display text-base font-bold">Quick links</h2>
            <Button asChild variant="outline" className="kiosk-target w-full justify-start gap-2"><Link to="/settings"><Settings className="h-4 w-4" aria-hidden />Settings</Link></Button>
            <Button asChild variant="outline" className="kiosk-target w-full justify-start gap-2"><Link to="/change-password"><KeyRound className="h-4 w-4" aria-hidden />Change password</Link></Button>
            <Button asChild variant="outline" className="kiosk-target w-full justify-start gap-2"><Link to="/messages"><MessageSquare className="h-4 w-4" aria-hidden />Message my case manager</Link></Button>
          </section>
        </div>
      </div>
      <p className="px-1 text-xs text-muted-foreground">
        {portal.PROFILE_EDITABLE ? "You can update your contact details and emergency contact with Edit profile. Contact your case manager to correct anything else." : "Need to correct something? Contact your case manager."}
      </p>
      {portal.PROFILE_EDITABLE && <EditProfileDialog open={editing} onOpenChange={setEditing} profile={p} onSaved={() => void data.reload()} />}
    </div>
  );
}
