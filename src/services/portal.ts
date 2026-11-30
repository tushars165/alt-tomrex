/**
 * Data layer used by every screen. When IS_LIVE, calls the TOMREX server and maps
 * its field names to the app's shapes; otherwise returns the built-in demo data.
 */
import { IS_LIVE } from "./apiClient";
import { apiService as api, clientId } from "./apiService";
import * as mock from "@/lib/portal-data";
import * as fin from "@/lib/finance";
import * as s5 from "@/lib/stage5";
import { getAgendas, replaceAgendas, restoreDemoAgendas, type Agenda, type Status } from "@/lib/agenda";
import { AUTH_MODE } from "@/lib/auth-mode";
import { parseAppearance, parsePrefs, type Appearance, type Prefs } from "@/lib/settings";
import { advisoryText, compareFaces, countFaces, type Advisory } from "@/lib/face-match";
import { supabase } from "@/integrations/supabase/client";
import { currentUserId, db, isMissingTable } from "./supabase-db";
import { accountFromRow, activityFromRow, agendaFromRow, agendaToInsert, agendaToItem, agendaToUpdate, assessmentFromRow, cardFromRow, checkinFromRow, contractFromRow, enrollmentFromRow, goalFromRow, incidentFromRow, linkFromRow, paymentFromRow, profileFromRow, agendaOptionsFromRows, resourceFromRow, sanctionFromRow, surveyFromRow } from "./mappers";

// Server rows are loosely typed; fields are read defensively below.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type R = any;
const arr = (o: R, ...keys: string[]): R[] => { if (!o) return []; for (const k of keys) if (Array.isArray(o[k])) return o[k] as R[]; return []; };
const str = (v: unknown) => (v == null ? "" : String(v));
const num = (v: unknown) => Number(v ?? 0) || 0;
const id = () => ({ ClientId: clientId() });
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

// ---------- Supabase helpers ----------
/** Supabase is the backend when signed in through it and the legacy API is not configured. */
const SUPA = AUTH_MODE === "supabase" && !IS_LIVE;
const warned = new Set<string>();
/** Runs a Supabase query; if its table has not been migrated yet, warns once and uses demo data instead. */
async function supa<T>(table: string, run: () => Promise<T>, demo: () => T | Promise<T>): Promise<T> {
  try { return await run(); }
  catch (e) {
    if (!isMissingTable(e)) throw e instanceof Error ? e : new Error((e as { message?: string }).message ?? "Server error");
    if (!warned.has(table)) { warned.add(table); console.warn(`[supabase] table "${table}" is missing. Apply the latest migration; showing demo data meanwhile.`); }
    return demo();
  }
}
/** Throws PostgREST errors as real Errors so toasts show their message. */
function check<T>(r: { data: T; error: { message: string } | null }): T { if (r.error) throw Object.assign(new Error(r.error.message), r.error); return r.data; }
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

// ---------- Dashboard ----------
export async function todaysAgendas(): Promise<mock.AgendaItem[]> {
  if (SUPA) return supa("agendas", async () => {
    const from = startOfToday(), to = new Date(from.getTime() + 86400000);
    const rows = check(await db.from("agendas").select("*").gte("start_at", from.toISOString()).lt("start_at", to.toISOString()).order("start_at")) as R[];
    return rows.map(agendaFromRow).filter((a) => a.status === "Approved").map(agendaToItem);
  }, () => mock.agendaToday());
  if (!IS_LIVE) return mock.agendaToday();
  const r = await api.getTodaysAgendas(id());
  return arr(r, "TodaysAgendas").map((a) => ({
    id: str(a.Id),
    kind: a.AgendaType === "Meetings" ? "Meeting" : a.AgendaType === "TreatmentGroup" ? "Treatment Group" : "Leave",
    title: str(a.LeaveTypeDesc || a.AgendaType), start: str(a.ScheduledDeparture), end: str(a.ScheduledReturn),
    location: str(a.AgendaSource), notes: `Status: ${str(a.RequestStatusDesc)}`,
  }));
}

/** Demo-mode edits, kept in memory only (never in browser storage) so they vanish on reload. */
let demoContact: ContactDetails | null = null;
const withContact = (p: mock.ClientProfile, c: ContactDetails | null): mock.ClientProfile => !c ? p : {
  ...p, phone: c.phone, email: c.email, address: c.address, emergency: { name: c.emergencyName, relation: c.emergencyRelation, phone: c.emergencyPhone },
};

/** Profile details are static: there is no profile endpoint, so live mode shows the same placeholder. */
export async function profile(): Promise<mock.ClientProfile> {
  if (SUPA) return supa("client_details", async () => {
    const email = (await supabase.auth.getSession()).data.session?.user.email ?? "";
    return profileFromRow(check(await db.from("client_details").select("*").maybeSingle()) as R | null, email);
  }, () => withContact(mock.clientProfile(), demoContact));
  return withContact(mock.clientProfile(), demoContact);
}

/** The profile fields a client can change themselves (migration 0008); everything else is staff-managed. */
export type ContactDetails = { phone: string; email: string; address: string; emergencyName: string; emergencyRelation: string; emergencyPhone: string };
/** False on the TOMREX server, which has no profile-update endpoint. */
export const PROFILE_EDITABLE = !IS_LIVE;

export async function updateProfile(c: ContactDetails): Promise<void> {
  if (SUPA) {
    const r = await db.from("client_details").update({
      phone: c.phone, email: c.email, address: c.address, emergency_name: c.emergencyName, emergency_relation: c.emergencyRelation, emergency_phone: c.emergencyPhone,
    }).eq("user_id", await currentUserId()).select("user_id");
    if (r.error) {
      // Table missing (migrations not applied) or the 0008 grant not applied yet: say so rather than pretend it saved.
      if (isMissingTable(r.error) || r.error.code === "42501") throw new Error("Profile editing isn't switched on for this server yet. Please contact your case manager.");
      check(r);
    }
    if (!(r.data as R[] | null)?.length) throw new Error("Your profile record hasn't been set up yet. Please contact your case manager.");
    return;
  }
  if (IS_LIVE) throw new Error("Profile editing isn't available on this server yet.");
  demoContact = c;
}

// ---------- Helpful links ----------
export async function helpfulLinks(): Promise<{ name: string; category: string; url: string }[]> {
  if (SUPA) return supa("helpful_links", async () => (check(await db.from("helpful_links").select("*").order("sort").order("name")) as R[]).map(linkFromRow), () => mock.links);
  return mock.links;
}

// ---------- Saved settings ----------
/** The user's saved settings, or null if none are saved yet (or the table is not set up). */
export async function loadPreferences(): Promise<Prefs | null> {
  if (!SUPA) return null;
  return supa("user_preferences", async () => {
    const row = check(await db.from("user_preferences").select("marketing, payments, nicknames").maybeSingle()) as R | null;
    const empty = (v: unknown) => !v || Object.keys(v as object).length === 0;
    // A row that only holds appearance means no settings were ever saved: keep what is on this device.
    return row && !(empty(row.marketing) && empty(row.payments) && empty(row.nicknames)) ? parsePrefs({ marketing: row.marketing, payments: row.payments, nicknames: row.nicknames }) : null;
  }, () => null);
}

/** The user's saved appearance (theme, text size, motion), or null if none is saved yet. */
export async function loadAppearance(): Promise<Appearance | null> {
  if (!SUPA) return null;
  return supa("user_preferences", async () => {
    const row = check(await db.from("user_preferences").select("appearance").maybeSingle()) as R | null;
    return row && row.appearance && Object.keys(row.appearance as object).length > 0 ? parseAppearance(row.appearance) : null;
  }, () => null);
}
export async function saveAppearance(a: Appearance): Promise<void> {
  if (!SUPA) return;
  await supa("user_preferences", async () => {
    const exists = check(await db.from("user_preferences").select("user_id").maybeSingle()) as R | null;
    if (exists) check(await db.from("user_preferences").update({ appearance: a }).eq("user_id", await currentUserId()));
    else check(await db.from("user_preferences").insert({ user_id: await currentUserId(), appearance: a }));
  }, () => undefined);
}
export async function savePreferences(prefs: Prefs): Promise<void> {
  if (!SUPA) return;
  await supa("user_preferences", async () => {
    const fields = { marketing: prefs.marketing, payments: prefs.payments, nicknames: prefs.nicknames };
    const exists = check(await db.from("user_preferences").select("user_id").maybeSingle()) as R | null;
    if (exists) check(await db.from("user_preferences").update(fields).eq("user_id", await currentUserId()));
    else check(await db.from("user_preferences").insert({ user_id: await currentUserId(), ...fields }));
  }, () => undefined);
}

// ---------- Compliance agreement ----------
/** The current agreement and whether this user has accepted it; null when the tables are not set up (the app then remembers it per browser). */
export async function complianceStatus(): Promise<{ version: string; text: string; accepted: boolean } | null> {
  if (!SUPA) return null;
  return supa("compliance_documents", async () => {
    const doc = check(await db.from("compliance_documents").select("version, body").eq("is_current", true).maybeSingle()) as R | null;
    if (!doc) return null;
    const done = check(await db.from("compliance_acceptances").select("id").eq("version", str(doc.version)).limit(1)) as R[];
    return { version: str(doc.version), text: str(doc.body), accepted: done.length > 0 };
  }, () => null);
}
export async function recordCompliance(version: string): Promise<void> {
  if (!SUPA) return;
  const { error } = await db.from("compliance_acceptances").insert({ user_id: await currentUserId(), version });
  if (error && error.code !== "23505") throw new Error(error.message); // already accepted is fine
}

// ---------- Audit log ----------
/** Appends an entry to the server-side audit log. Never throws: logging must not break the screen. */
export async function recordAudit(action: string, staffId?: string): Promise<void> {
  if (!SUPA) return;
  try { await supa("audit_log", async () => { check(await db.from("audit_log").insert({ user_id: await currentUserId(), action: action.slice(0, 200), staff_id: staffId ?? null })); }, () => undefined); }
  catch { /* signed out or offline */ }
}

export async function announcements(): Promise<mock.Announcement[]> {
  if (SUPA) {
    const { data, error } = await supabase.from("announcements").select("id, headline, html, expires_at").gt("expires_at", new Date().toISOString()).order("expires_at");
    if (error) throw new Error(error.message);
    return data.map((a) => ({ id: a.id, headline: a.headline, html: a.html, expires: a.expires_at }));
  }
  if (!IS_LIVE) return mock.announcements();
  const r = await api.getAnnouncementDetails(id());
  return arr(r, "announcementLists").map((a) => ({ id: str(a.Id), headline: str(a.Headline), html: str(a.Announcement), expires: str(a.ExpirationDate) }))
    .filter((a) => !a.expires || new Date(a.expires).getTime() > Date.now());
}

export async function accountSummary(type: "R" | "C"): Promise<{ label: string; amount: number }[]> {
  if (SUPA) return supa("accounts", async () => (check(await db.from("accounts").select("label, balance, is_open").eq("kind", type).eq("is_open", true).order("sort")) as R[]).map((a) => ({ label: str(a.label), amount: num(a.balance) })), () => mock.accountSummary(type));
  if (!IS_LIVE) return mock.accountSummary(type);
  const r = type === "R" ? await api.getAccountSummaries(id()) : await api.getCommunityAccountSummaries(id());
  return arr(r, "AccountSummaries", "CommunityAccountSummaries").map((a) => ({ label: str(a.Description ?? a.AccountName), amount: num(a.Balance) }));
}

export async function recentActivity(): Promise<mock.Activity[]> {
  if (SUPA) return supa("activity", async () => {
    const since = new Date(Date.now() - 3 * 86400000).toISOString();
    return (check(await db.from("activity").select("*").gte("occurred_at", since).order("occurred_at", { ascending: false }).limit(20)) as R[]).map(activityFromRow);
  }, () => mock.recentActivity());
  if (!IS_LIVE) return mock.recentActivity();
  const r = await api.getNotifications({ ...id(), IncludeAck: 1, Offset: 3 });
  return arr(r, "Notifications").map((n) => ({ id: str(n.Id), at: str(n.ActivityDate), text: str(n.NotificationText), detail: `${str(n.Type)} · ${str(n.FormattedActivityDate)}` }))
    .sort((a, b) => b.at.localeCompare(a.at));
}

const seenKey = (uid: string) => `alttomrex.notif.seen.${uid}`;
/** Marks the bell's notifications as read on this device (Supabase mode keeps no read flags on the server). */
export async function markNotificationsSeen() {
  if (!SUPA) return;
  try { localStorage.setItem(seenKey(await currentUserId()), new Date().toISOString()); } catch { /* signed out */ }
}
export async function notificationCounts(): Promise<{ notifications: number; messages: number }> {
  if (SUPA) {
    const uid = await currentUserId();
    const since = localStorage.getItem(seenKey(uid)) ?? new Date(Date.now() - 3 * 86400000).toISOString();
    const [act, msg] = await Promise.all([
      supa("activity", async () => { const r = await db.from("activity").select("id", { count: "exact", head: true }).gt("occurred_at", since); if (r.error) throw r.error; return (r.count as number) ?? 0; }, () => 0),
      supabase.from("messages").select("id", { count: "exact", head: true }).eq("from_me", false).eq("read", false),
    ]);
    return { notifications: act, messages: msg.count ?? 0 };
  }
  const r = await api.getNotifications(id());
  return { notifications: arr(r, "Notifications").length, messages: num(r.MessageNotificationCount) };
}

export async function positiveIncidents(): Promise<(mock.Pir & { description?: string; staff?: string })[]> {
  if (SUPA) return supa("positive_incidents", async () => (check(await db.from("positive_incidents").select("*").order("occurred_at", { ascending: false })) as R[]).map(incidentFromRow), () => mock.pirs());
  if (!IS_LIVE) return mock.pirs();
  const r = await api.getPositiveIncidents(id());
  return arr(r, "positiveIncidentsList").map((p) => ({ id: str(p.Id), date: str(p.IncidentDateTime), award: str(p.IncidentType), points: 0, description: str(p.IncidentDescription), staff: str(p.ReportingStaff) }));
}

// ---------- Reminders ----------
export async function loadReminders(): Promise<void> {
  if (SUPA) {
    const { data, error } = await supabase.from("reminders").select("id, title, due_at, completed, modified_by").order("due_at");
    if (error) throw new Error(error.message);
    mock.setReminders(data.map((r) => ({ id: r.id, title: r.title, due: r.due_at, completed: r.completed, modifiedBy: r.modified_by ?? undefined })));
    return;
  }
  if (!IS_LIVE) return;
  const r = await api.getClientTasks(id());
  mock.setReminders(arr(r, "ClientTasks").map((t) => ({ id: str(t.Id), title: str(t.TaskDescription), due: str(t.DueDate), completed: t.Completed === "Y" })));
}
export async function toggleReminder(rid: string, staffName?: string) {
  const updated = mock.toggleReminder(rid, staffName);
  if (SUPA && updated) {
    const { error } = await supabase.from("reminders").update({ completed: updated.completed, modified_by: staffName ? `Modified by: ${staffName}` : null }).eq("id", rid);
    if (error) { mock.toggleReminder(rid, staffName); throw new Error(error.message); }
  }
  if (IS_LIVE && updated) {
    try { await api.updateClientTask({ ...id(), Id: Number(rid), Completed: updated.completed ? "Y" : "N", ModifiedBy: staffName ?? "" }); }
    catch (e) { mock.toggleReminder(rid, staffName); throw e; }
  }
  return updated;
}

// ---------- Sanctions / resources ----------
const parseSanction = (raw: unknown, i: number): mock.Sanction | null => {
  if (!raw) return null;
  try { const o = (typeof raw === "string" ? JSON.parse(raw) : raw) as R;
    return { id: `s${i}`, type: str(o.SanctionType), imposed: new Date(str(o.StartDate)).toISOString(), expires: new Date(str(o.EndDate)).toISOString() };
  } catch { return null; }
};
export async function sanctions(): Promise<{ federal: mock.Sanction[]; inHouse: mock.Sanction[] }> {
  if (SUPA) return supa("sanctions", async () => {
    const rows = check(await db.from("sanctions").select("*").order("imposed_at", { ascending: false })) as R[];
    return { federal: rows.filter((r) => r.scope === "federal").map(sanctionFromRow), inHouse: rows.filter((r) => r.scope === "in_house").map(sanctionFromRow) };
  }, () => ({ federal: mock.federalSanctions, inHouse: mock.inHouseSanctions }));
  if (!IS_LIVE) return { federal: mock.federalSanctions, inHouse: mock.inHouseSanctions };
  const rows = arr(await api.getActiveSanctions(id()), "Sanctions");
  return {
    federal: rows.map((r, i) => parseSanction(r.FedIRClientSanctions, i)).filter((x): x is mock.Sanction => !!x),
    inHouse: rows.map((r, i) => parseSanction(r.IRClientSanctions, i + 1000)).filter((x): x is mock.Sanction => !!x),
  };
}
export async function resources(): Promise<mock.ResourceFile[]> {
  if (SUPA) return supa("resources", async () => (check(await db.from("resources").select("*").order("folder").order("name")) as R[]).map(resourceFromRow), () => mock.resources);
  if (!IS_LIVE) return mock.resources;
  const r = await api.getResourceLibraries(id());
  return arr(r, "ResourceLibraries", "resourceLibraryList").map((f) => {
    const name = str(f.FileName ?? f.ResourceName ?? f.Name);
    return { id: str(f.Id ?? f.ResourceLibraryId), folder: str(f.FolderName ?? f.Folder ?? "General"), name, type: /\.docx?$/i.test(name) ? "Word" : "PDF", size: str(f.FileSize ?? "") };
  });
}
export async function downloadResource(fid: string, name: string) {
  if (SUPA) {
    const row = check(await db.from("resources").select("storage_path").eq("id", fid).maybeSingle()) as R | null;
    const path = str(row?.storage_path);
    if (!path) throw new Error("This file hasn't been uploaded yet. Please ask staff.");
    const { data, error } = await supabase.storage.from("resources").createSignedUrl(path, 60, { download: name });
    if (error || !data) throw new Error(error?.message ?? "Could not prepare the download.");
    const a = document.createElement("a"); a.href = data.signedUrl; a.download = name; a.click();
    return;
  }
  if (!IS_LIVE) return;
  const r = await api.downloadResourceLibrary({ ...id(), Id: Number(fid) });
  const b64 = str(r.FileContent ?? r.File ?? r.Data);
  if (!b64) return;
  const a = document.createElement("a"); a.href = `data:application/octet-stream;base64,${b64}`; a.download = name; a.click();
}

// ---------- Agendas ----------
const statusOf = (s: unknown): Status => (s === "Deny" || s === "Denied" ? "Denied" : s === "Pending" ? "Pending" : "Approved");
/** Loads every agenda of the signed-in user into the shared working copy used by the Agendas screens and the wizard checks. */
export async function loadAgendas(): Promise<void> {
  if (!SUPA) return;
  await supa("agendas", async () => {
    replaceAgendas((check(await db.from("agendas").select("*").order("start_at")) as R[]).map(agendaFromRow));
  }, () => restoreDemoAgendas());
}
/** Saves an agenda created or edited locally. New and copied requests insert; edits update. */
export async function saveAgenda(a: Agenda, mode: "insert" | "update"): Promise<void> {
  if (!SUPA) return;
  await supa("agendas", async () => {
    if (mode === "insert") check(await db.from("agendas").insert(agendaToInsert(a, await currentUserId())));
    else check(await db.from("agendas").update(agendaToUpdate(a)).eq("id", a.id));
  }, () => undefined);
}
export async function agendasForRange(from: Date, to: Date): Promise<Agenda[]> {
  if (SUPA) { await loadAgendas(); return getAgendas(); }
  if (!IS_LIVE) return getAgendas();
  const r = await api.getAgendaForDateRange({ ...id(), StartDate: isoDate(from), EndDate: isoDate(to) });
  return arr(r, "FilterAgendas").map((a) => ({
    id: str(a.Id), type: str(a.LeaveTypeDesc || a.Type), start: str(a.ScheduledDeparture), end: str(a.ScheduledReturn),
    status: statusOf(a.RequestStatusName ?? a.RequestStatusDesc), outbound: { mode: "", driver: "", vehicle: "" }, returnLeg: { mode: "", driver: "", vehicle: "" },
    destinations: [], comments: "", logs: [],
  }));
}
export interface WizardOptions { purposes: string[]; transports: string[]; drivers: string[]; vehicles: string[]; destinations: { id: string; name: string; address: string }[] }
export async function wizardOptions(): Promise<WizardOptions | null> {
  if (SUPA) {
    await loadAgendas(); // overlap checks in the wizard need the real schedule
    return supa("agenda_destinations", async () => {
      const rows = check(await db.from("agenda_destinations").select("id, name, address").order("name")) as R[];
      // Dropdown options are optional: if their table is not set up yet, the built-in lists stay.
      const opts = await supa("agenda_options", async () => agendaOptionsFromRows(check(await db.from("agenda_options").select("*")) as R[]), () => ({ purposes: [], transports: [], drivers: [], vehicles: [] }));
      return { ...opts, destinations: rows.map((d) => ({ id: str(d.id), name: str(d.name), address: str(d.address) })) };
    }, () => null);
  }
  if (!IS_LIVE) return null;
  const codes = async (CategoryName: string) => arr(await api.getGlobalCodes({ ...id(), CategoryName }), "GlobalCodes", "globalCodesList").map((c) => str(c.CodeName ?? c.Description));
  const [purposes, transports, d, v, dest] = await Promise.all([codes("LeaveType"), codes("TransportationMode"),
    api.getDriverDetails(id()), api.getVehicleDetails(id()), api.getDestinations(id())]);
  return {
    purposes, transports,
    drivers: arr(d, "DriverDetails", "Drivers").map((x) => str(x.DriverName ?? x.Name)),
    vehicles: arr(v, "VehicleDetails", "Vehicles").map((x) => str(x.VehicleDescription ?? x.Description)),
    destinations: arr(dest, "Destinations", "DestinationList").map((x) => ({ id: str(x.Id ?? x.DestinationId), name: str(x.DestinationName ?? x.Name), address: str(x.Address ?? x.FullAddress) })),
  };
}
export async function submitAgenda(payload: R) { if (IS_LIVE) await api.insertModifyAgenda({ ...id(), ...payload }); }

// ---------- Finance ----------
export async function residentAccounts(): Promise<fin.ResAccount[]> {
  if (SUPA) return supa("account_transactions", async () =>
    (check(await db.from("accounts").select("id, label, is_open, sort, account_transactions(id, occurred_at, description, debit, credit)").eq("kind", "R").order("sort")) as R[]).map(accountFromRow),
  () => fin.residentialAccounts);
  if (!IS_LIVE) return fin.residentialAccounts;
  const r = await api.getResidentAccounts(id());
  return arr(r, "ResidentFinancialAccounts", "ClientResidentFinancialAccounts").map((a) => ({
    id: str(a.Id ?? a.AccountId), name: str(a.AccountName ?? a.Description), open: a.IsClosed !== true && a.Status !== "Closed", txns: [],
  }));
}
export async function residentAccountTxns(aid: string): Promise<fin.Txn[] | null> {
  if (!IS_LIVE) return null;
  const r = await api.getResidentAccountDetails({ ...id(), AccountId: Number(aid) });
  return arr(r, "AccountDetails", "ResidentFinancialAccountDetails").map((t, i) => ({
    id: str(t.Id ?? i), date: str(t.TransactionDate ?? t.Date), description: str(t.Description), debit: num(t.Debit), credit: num(t.Credit),
  }));
}
export async function paymentBalances(): Promise<fin.Enrollment[]> {
  if (SUPA) return supa("enrollments", async () =>
    (check(await db.from("enrollments").select("id, program, sort, enrollment_services(id, name, due, sort)").order("sort")) as R[]).map(enrollmentFromRow),
  () => fin.enrollments);
  if (!IS_LIVE) return fin.enrollments;
  const rows = arr(await api.getPaymentBalances(id()), "ClientPaymentBalances");
  const map = new Map<string, fin.Enrollment>();
  for (const b of rows) {
    const eid = str(b.ClientProgramEnrollmentId);
    const e = map.get(eid) ?? { id: eid, program: str(b.Description), services: [] };
    e.services.push({ id: `${eid}:${str(b.ClientProgramServiceId)}`, name: str(b.Service || b.Description), due: num(b.Balance) });
    map.set(eid, e);
  }
  return [...map.values()];
}
const brand = (t: unknown): fin.Brand => (/master/i.test(str(t)) ? "Mastercard" : "Visa");
const exp = (cc: unknown) => { const s = str(cc).padStart(4, "0"); return `${s.slice(0, 2)}/${s.slice(2)}`; };
export async function loadCards(): Promise<void> {
  if (SUPA) {
    await supa("payment_methods", async () => {
      const [cards, pays] = await Promise.all([db.from("payment_methods").select("*").order("created_at"), db.from("payments").select("*").order("paid_at", { ascending: false })]);
      fin.setCards((check(cards) as R[]).map(cardFromRow)); fin.setPayments((check(pays) as R[]).map(paymentFromRow));
    }, () => fin.restoreDemoFinance());
    return;
  }
  if (!IS_LIVE) return;
  const rows = arr(await api.getPaymentMethods(id()), "ClientPaymentMethods");
  fin.setCards(rows.map((c) => ({ id: str(c.CustomerVaultId), brand: brand(c.CardType), last4: str(c.CardNumber).slice(-4), exp: exp(c.CcExp), zip: "", address: "" })));
}
/** Saves a card without making a payment. Live field names mirror makePayment's; confirm against the server. */
export async function addCard(c: { number: string; exp: string; cvv: string; zip: string }): Promise<void> {
  // Card numbers are never stored in Supabase: saving a card needs the payment provider's vault, which is not connected.
  if (SUPA) throw new Error("Saving cards isn't available yet. Online payments aren't connected.");
  if (!IS_LIVE) { fin.addCard(c); return; }
  const r = await api.addPaymentMethod({ ...id(), CcNumber: c.number.replace(/\D/g, ""), CcExp: c.exp.replace("/", ""), Cvv: c.cvv, Zip: c.zip });
  if (r && str(r.result) && str(r.result) !== "1") throw new Error(str(r.responsetext) || "Card could not be saved");
  await loadCards();
}
export async function removeCard(cid: string) {
  if (SUPA) { await supa("payment_methods", async () => { check(await db.from("payment_methods").delete().eq("id", cid)); }, () => undefined); fin.removeCard(cid); return; }
  if (IS_LIVE) await api.deletePaymentMethod({ ...id(), CustomerVaultId: cid }); fin.removeCard(cid); }
export async function updateBilling(cid: string, address: string, zip: string) {
  if (SUPA) { await supa("payment_methods", async () => { check(await db.from("payment_methods").update({ address, zip }).eq("id", cid)); }, () => undefined); fin.updateBilling(cid, address, zip); return; }
  if (IS_LIVE) await api.updatePaymentMethod({ ...id(), CustomerVaultId: cid, Address1: address, Zip: zip });
  fin.updateBilling(cid, address, zip);
}
export async function makePayment(args: { card: Pick<fin.Card, "id" | "brand" | "last4">; newCard?: { number: string; exp: string; cvv: string; zip: string; save: boolean };
  items: { id: string; name: string; amount: number }[] }): Promise<fin.Payment> {
  // Never simulate a charge against a real account.
  if (SUPA) throw new Error("Online payments aren't connected yet. Nothing was charged.");
  if (!IS_LIVE) {
    await new Promise((r) => setTimeout(r, 2000));
    const used = args.newCard?.save ? fin.addCard(args.newCard) : args.card;
    return fin.recordPayment(used, args.items);
  }
  const r = await api.makePayment({
    ...id(), Amount: args.items.reduce((a, b) => a + b.amount, 0) + fin.SERVICE_FEE,
    CustomerVaultId: args.newCard ? undefined : args.card.id,
    CcNumber: args.newCard?.number.replace(/\D/g, ""), CcExp: args.newCard?.exp.replace("/", ""), Cvv: args.newCard?.cvv, Zip: args.newCard?.zip,
    SaveCard: args.newCard?.save ?? false,
    Payments: args.items.map((i) => { const [eid, sid] = i.id.split(":"); return { ClientProgramEnrollmentId: Number(eid), ClientProgramServiceId: Number(sid), Amount: i.amount }; }),
  });
  if (str(r.result) !== "1") throw new Error(str(r.responsetext) || "Payment declined");
  const p = fin.recordPayment(args.card, args.items);
  p.authCode = str(r.authcode); p.txnId = str(r.transactionid);
  if (args.newCard?.save) void loadCards().catch(() => undefined);
  return p;
}

// ---------- Check-in ----------
/**
 * Compares the check-in photo with the user's baseline photo, on their device. The result is only a hint (see face-match.ts):
 * the check-in is still filed as "Review" and staff make the real decision.
 */
async function advisoryMatch(photo: Blob): Promise<Advisory> {
  try {
    const row = check(await db.from("client_photos").select("path").maybeSingle()) as R | null;
    if (!row?.path) return { status: "no_baseline", score: null };
    const { data } = await supabase.storage.from("baseline-photos").createSignedUrl(str(row.path), 120);
    if (!data) return { status: "error", score: null };
    const res = await fetch(data.signedUrl);
    if (!res.ok) return { status: "error", score: null };
    return await compareFaces(photo, await res.blob());
  } catch { return { status: "error", score: null }; }
}

/** Files a check-in for staff review: photo to the user's own private folder, then the GPS record, with an on-device face-match hint. */
export async function submitCheckIn(photo: Blob, geo: { lat: number; lng: number; accuracy?: number }): Promise<{ ok: boolean; message: string; advisory?: Advisory } | null> {
  if (SUPA) {
    const uid = await currentUserId(); const path = `${uid}/${Date.now()}.jpg`;
    const advisory = await advisoryMatch(photo);
    const up = await supabase.storage.from("checkin-photos").upload(path, photo, { contentType: "image/jpeg" });
    if (up.error) throw new Error(up.error.message);
    try { check(await db.from("check_ins").insert({ user_id: uid, lat: geo.lat, lng: geo.lng, accuracy: geo.accuracy ?? null, photo_path: path, advisory_status: advisory.status, advisory_score: advisory.score })); }
    catch (e) {
      // Databases from before migration 0006 have no advisory columns: save the check-in without them.
      if (!isMissingTable(e)) { await supabase.storage.from("checkin-photos").remove([path]); throw e; }
      try { check(await db.from("check_ins").insert({ user_id: uid, lat: geo.lat, lng: geo.lng, accuracy: geo.accuracy ?? null, photo_path: path })); }
      catch (e2) { await supabase.storage.from("checkin-photos").remove([path]); throw e2; }
    }
    return { ok: false, message: advisoryText(advisory), advisory };
  }
  if (!IS_LIVE) return null;
  const form = new FormData();
  form.append("file", photo, "checkin.jpg");
  form.append("data", JSON.stringify({ ClientId: clientId(), Latitude: geo.lat, Longitude: geo.lng, CreatedDate: new Date().toISOString() }));
  const r = await api.validateAndInsertLocation(form);
  return { ok: r.Success !== false, message: str(r.Message) };
}
export async function loadCheckIns(): Promise<void> {
  if (SUPA) {
    await supa("check_ins", async () => { s5.checkins.set((check(await db.from("check_ins").select("*").order("taken_at", { ascending: false })) as R[]).map(checkinFromRow)); }, () => s5.checkins.set(s5.DEMO_CHECKINS));
    return;
  }
  if (!IS_LIVE) return;
  const rows = arr(await api.getLocationDetails(id()), "LocationDetails");
  s5.checkins.set(rows.map((c, i) => ({ id: `ck${i}`, at: new Date(str(c.CreatedDate)).toISOString(), lat: num(c.Latitude), lng: num(c.Longitude), accuracy: 0, match: 0, result: "Verified" })));
}

/** Loads the signed-in user's baseline photo (a short-lived signed link) into the shared store. */
export async function loadBaselinePhoto(): Promise<void> {
  if (!SUPA) return;
  await supa("client_photos", async () => {
    const row = check(await db.from("client_photos").select("path").maybeSingle()) as R | null;
    if (!row?.path) { s5.baselinePhoto.set(null); return; }
    const { data } = await supabase.storage.from("baseline-photos").createSignedUrl(str(row.path), 3600);
    s5.baselinePhoto.set(data?.signedUrl ?? null);
  }, () => undefined);
}
/** Saves a new baseline photo (a data URL from the file picker), replacing any earlier one. */
export async function saveBaselinePhoto(dataUrl: string): Promise<void> {
  if (!SUPA) { s5.baselinePhoto.set(dataUrl); return; }
  const blob = await (await fetch(dataUrl)).blob();
  // Quality gate: the baseline must show exactly one face. If the face models cannot load, skip the check rather than block the upload.
  const faces = await countFaces(blob).catch(() => null);
  if (faces === 0) throw new Error("We couldn't find a face in that photo. Use a clear, front-facing photo with good lighting.");
  if (faces !== null && faces > 1) throw new Error("Only one person should be in your baseline photo. Please choose a photo of just you.");
  const uid = await currentUserId(); const ext = blob.type === "image/png" ? "png" : "jpg"; const path = `${uid}/baseline.${ext}`;
  const up = await supabase.storage.from("baseline-photos").upload(path, blob, { upsert: true, contentType: blob.type });
  if (up.error) throw new Error(up.error.message);
  const existing = check(await db.from("client_photos").select("path").maybeSingle()) as R | null;
  if (existing) check(await db.from("client_photos").update({ path, updated_at: new Date().toISOString() }).eq("user_id", uid));
  else check(await db.from("client_photos").insert({ user_id: uid, path }));
  s5.baselinePhoto.set(dataUrl);
}

// ---------- Contracts / surveys / assessments ----------
export async function contracts(): Promise<s5.Contract[]> {
  if (SUPA) return supa("contracts", async () =>
    (check(await db.from("contracts").select("id, name, assigned_on, contract_goals(id, description, target_date, achieved_date)").order("assigned_on")) as R[]).map(contractFromRow),
  () => s5.contracts);
  if (!IS_LIVE) return s5.contracts;
  return arr(await api.getContracts(id()), "ClientContracts", "Contracts").map((c) => ({ id: str(c.Id ?? c.ContractId), name: str(c.TreatmentPlanName ?? c.ContractName), assigned: str(c.AssignedDate).slice(0, 10), goals: [] }));
}
export async function contractGoals(cid: string): Promise<s5.Goal[] | null> {
  if (SUPA) return supa("contract_goals", async () =>
    (check(await db.from("contract_goals").select("id, description, target_date, achieved_date, goal_steps(id, text, status, sort)").eq("contract_id", cid).order("target_date")) as R[]).map(goalFromRow),
  () => null);
  if (!IS_LIVE) return null;
  return arr(await api.getContractGoals({ ...id(), ContractId: Number(cid) }), "ClientContractGoals", "Goals").map((g) => ({
    id: str(g.Id ?? g.GoalId), description: str(g.GoalDescription), target: str(g.TargetDate).slice(0, 10), achieved: g.AchievedDate ? str(g.AchievedDate).slice(0, 10) : null, steps: [] }));
}
export async function goalActions(gid: string): Promise<s5.Step[] | null> {
  if (SUPA) return supa("goal_steps", async () => (goalFromRow({ goal_steps: check(await db.from("goal_steps").select("id, text, status, sort").eq("goal_id", gid).order("sort")) }).steps), () => null);
  if (!IS_LIVE) return null;
  return arr(await api.getContractGoalActions({ ...id(), GoalId: Number(gid) }), "ClientContractGoalActions", "Actions").map((a) => {
    const st = str(a.Status ?? a.StatusDesc);
    return { id: str(a.Id), text: str(a.ActionDescription ?? a.Description), status: /complete/i.test(st) ? "Completed" : /progress/i.test(st) ? "In Progress" : "Not Started" };
  });
}
const fieldType = (t: unknown): s5.FieldType => {
  const s = str(t).toLowerCase();
  return s.includes("num") ? "numeric" : s.includes("date") ? "date" : s.includes("time") ? "time" : s.includes("check") ? "checkbox" : s.includes("drop") || s.includes("select") ? "dropdown" : "text";
};
export async function surveyList(): Promise<s5.Survey[]> {
  if (SUPA) return supa("surveys", async () => {
    const [defs, done] = await Promise.all([db.from("surveys").select("*").order("due_date"), db.from("survey_responses").select("survey_id, answers")]);
    const rows = check(defs) as R[], answered = check(done) as R[];
    s5.surveySubmissions.set(Object.fromEntries(answered.map((a) => [str(a.survey_id), JSON.stringify(a.answers, null, 2)])));
    return rows.map((r) => surveyFromRow(r).survey);
  }, () => s5.surveys);
  if (!IS_LIVE) return s5.surveys;
  return arr(await api.getSurveys(id()), "KioskClientSurveys", "Surveys").map((x) => ({ id: str(x.Id ?? x.SurveyId), title: str(x.SurveyName ?? x.Title), due: str(x.DueDate).slice(0, 10), fields: [] }));
}
export async function surveyDetail(sid: string): Promise<{ survey: s5.Survey; categories: Record<string, string[]> } | null> {
  if (SUPA) return supa("surveys", async () => {
    const row = check(await db.from("surveys").select("*").eq("id", sid).maybeSingle()) as R | null;
    return row ? surveyFromRow(row) : null;
  }, () => { const s = s5.surveys.find((x) => x.id === sid); return s ? { survey: s, categories: s5.CODE_CATEGORIES } : null; });
  if (!IS_LIVE) { const s = s5.surveys.find((x) => x.id === sid); return s ? { survey: s, categories: s5.CODE_CATEGORIES } : null; }
  const rows = arr(await api.getSurveyFields({ ...id(), SurveyId: Number(sid) }), "SurveyFieldDetails", "Fields");
  const categories: Record<string, string[]> = {};
  const fields = rows.map((f) => {
    const fid = str(f.FieldId ?? f.Id); const type = fieldType(f.FieldType);
    if (type === "dropdown") categories[fid] = str(f.Options ?? f.CodeValues).split(/[,|]/).map((o) => o.trim()).filter(Boolean);
    return { id: fid, label: str(f.FieldLabel ?? f.Label), type, required: f.Required === "Y" || f.Required === true, category: fid };
  });
  return { survey: { id: sid, title: str(rows[0]?.SurveyName ?? "Survey"), due: "", fields }, categories };
}
export async function submitSurvey(payload: R) {
  if (SUPA) { await supa("survey_responses", async () => { check(await db.from("survey_responses").insert({ user_id: await currentUserId(), survey_id: payload.surveyId, answers: payload })); }, () => undefined); return; }
  if (IS_LIVE) await api.insertSurvey(payload);
}
export async function assessmentList(): Promise<s5.Assessment[]> {
  if (SUPA) return supa("assessments", async () => {
    const [defs, done] = await Promise.all([db.from("assessments").select("*").order("title"), db.from("assessment_responses").select("assessment_id, submitted_at").order("submitted_at", { ascending: false })]);
    const latest = new Map<string, string>();
    for (const r of check(done) as R[]) if (!latest.has(str(r.assessment_id))) latest.set(str(r.assessment_id), new Date(str(r.submitted_at)).toISOString());
    return (check(defs) as R[]).map((r) => assessmentFromRow(r, latest.get(str(r.id))));
  }, () => s5.assessments);
  if (!IS_LIVE) return s5.assessments;
  return arr(await api.getAssessments(id()), "KioskClientAssessments", "Assessments").map((a) => ({
    id: str(a.Id ?? a.AssessmentId), title: str(a.AssessmentName ?? a.Title),
    questions: arr(a, "Questions").map((q) => ({ id: str(q.QuestionId ?? q.Id), text: str(q.QuestionText ?? q.Question), subscale: str(q.Subscale ?? q.Category ?? "Overall") })),
  }));
}
export async function submitAssessment(aid: string, responses: Record<string, number>) {
  if (SUPA) { await supa("assessment_responses", async () => { check(await db.from("assessment_responses").insert({ user_id: await currentUserId(), assessment_id: aid, responses })); }, () => undefined); return; }
  if (IS_LIVE) await api.insertAssessment({ ...id(), AssessmentId: Number(aid), Responses: Object.entries(responses).map(([QuestionId, Score]) => ({ QuestionId: Number(QuestionId), Score })) });
}

// ---------- Messages ----------
const CARE_TEAM = "cm";
/** True once the message_groups table exists; until then Supabase mode shows one Care Team thread. */
let groupsOn = false;
export async function loadMessageGroups(): Promise<void> {
  if (SUPA) {
    const grouped = await supa("message_groups", async () => {
      const [groups, unread] = await Promise.all([db.from("message_groups").select("id, name, sort").order("sort"), db.from("messages").select("group_id").eq("from_me", false).eq("read", false)]);
      const counts = new Map<string, number>();
      for (const m of check(unread) as R[]) counts.set(str(m.group_id), (counts.get(str(m.group_id)) ?? 0) + 1);
      s5.threads.set((check(groups) as R[]).map((g) => ({ id: str(g.id), name: str(g.name), unread: counts.get(str(g.id)) ?? 0, messages: [] })));
      return true;
    }, () => false);
    groupsOn = grouped;
    if (grouped) return;
    const { count, error } = await supabase.from("messages").select("id", { count: "exact", head: true }).eq("from_me", false).eq("read", false);
    if (error) throw new Error(error.message);
    s5.threads.set([{ id: CARE_TEAM, name: "Care Team", unread: count ?? 0, messages: [] }]);
    return;
  }
  if (!IS_LIVE) return;
  const rows = arr(await api.getMessagingGroups(id()), "kioskMessagingGroupsList");
  s5.threads.set(rows.map((g) => ({ id: str(g.KioskMessagingGroupId), name: str(g.GroupName), unread: g.NewMessageRecevied ? 1 : 0, messages: [] })));
}
export async function loadMessages(gid: string): Promise<void> {
  if (SUPA) {
    let q = db.from("messages").select("id, author, body, from_me, read, created_at").order("created_at");
    if (groupsOn) q = q.eq("group_id", gid);
    const data = check(await q) as R[];
    s5.threads.set(s5.threads.get().map((t) => t.id !== gid ? t : { ...t, messages: data.map((m) => ({
      id: str(m.id), from: m.from_me ? "me" : "them", author: m.from_me ? "You" : str(m.author), text: str(m.body), at: str(m.created_at),
    })) }));
    if (data.some((m) => !m.from_me && !m.read)) {
      let u = db.from("messages").update({ read: true }).eq("from_me", false).eq("read", false);
      if (groupsOn) u = u.eq("group_id", gid);
      void u.then(() => undefined);
    }
    return;
  }
  if (!IS_LIVE) return;
  localStorage.setItem("MessageGroupId", gid);
  const rows = arr(await api.getMessages({ ...id(), KioskMessagingGroupId: Number(gid) }), "kioskMessagesList");
  s5.threads.set(s5.threads.get().map((t) => t.id !== gid ? t : { ...t, messages: rows.map((m) => ({
    id: str(m.Id), from: m.IsClientMessage ? "me" : "them", author: m.IsClientMessage ? "You" : t.name, text: str(m.Message), at: new Date(str(m.CreatedDate)).toISOString(),
  })) }));
}
export async function sendMessage(gid: string, text: string, author: string) {
  if (SUPA) {
    const m = s5.sendMessage(gid, text, author, false);
    try {
      const row: Record<string, unknown> = { user_id: await currentUserId(), author, body: text, from_me: true, read: true };
      if (groupsOn) row['group_id'] = gid;
      check(await db.from("messages").insert(row));
      s5.confirmMessage(gid, m.id);
    } catch (e) { s5.dropMessage(gid, m.id); throw e; }
    return;
  }
  const m = s5.sendMessage(gid, text, author, !IS_LIVE);
  if (!IS_LIVE) return;
  try { await api.sendMessage({ ...id(), KioskMessagingGroupId: Number(gid), Message: text }); s5.confirmMessage(gid, m.id); }
  catch (e) { s5.dropMessage(gid, m.id); throw e; }
}
