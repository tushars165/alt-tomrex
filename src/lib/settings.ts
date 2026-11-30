import { useSyncExternalStore } from "react";

/* ---------- Appearance (device-wide, applied before login too) ---------- */
export type ThemeMode = "light" | "dark" | "system";
export type TextSize = "normal" | "large";
export interface Appearance { mode: ThemeMode; textSize: TextSize; reduceMotion: boolean }
export const DEFAULT_APPEARANCE: Appearance = { mode: "light", textSize: "normal", reduceMotion: false };
export const APPEARANCE_KEY = "alttomrex.appearance";

export const isDark = (mode: ThemeMode, prefersDark: boolean) => mode === "dark" || (mode === "system" && prefersDark);

export function parseAppearance(raw: unknown): Appearance {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    mode: r["mode"] === "dark" || r["mode"] === "system" || r["mode"] === "light" ? r["mode"] : DEFAULT_APPEARANCE.mode,
    textSize: r["textSize"] === "large" ? "large" : "normal",
    reduceMotion: r["reduceMotion"] === true,
  };
}

export function applyAppearance(a: Appearance, doc: Document = document, prefersDark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches) {
  const el = doc.documentElement;
  el.classList.toggle("dark", isDark(a.mode, prefersDark));
  el.dataset["textSize"] = a.textSize;
  el.dataset["reduceMotion"] = String(a.reduceMotion);
}

/** Runs in <head> before first paint so a saved dark theme doesn't flash light. Keep in sync with applyAppearance. */
export const THEME_BOOT_SCRIPT = `try{var a=JSON.parse(localStorage.getItem("${APPEARANCE_KEY}")||"{}");var e=document.documentElement;e.classList.toggle("dark",a.mode==="dark"||(a.mode==="system"&&matchMedia("(prefers-color-scheme: dark)").matches));e.dataset.textSize=a.textSize==="large"?"large":"normal";e.dataset.reduceMotion=String(a.reduceMotion===true)}catch(_){}`;

let appearance: Appearance | null = null;
const appearanceListeners = new Set<() => void>();
export function getAppearance(): Appearance {
  if (appearance) return appearance;
  if (typeof localStorage === "undefined") return DEFAULT_APPEARANCE;
  try { appearance = parseAppearance(JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? "null")); } catch { appearance = DEFAULT_APPEARANCE; }
  return appearance;
}
type AppearanceSyncer = (a: Appearance) => void;
let appearanceSyncer: AppearanceSyncer | null = null;
/** Registers a function that also saves appearance changes to the user's account (set while signed in through Supabase). */
export const setAppearanceSyncer = (fn: AppearanceSyncer | null) => { appearanceSyncer = fn; };

/** Applies and saves appearance on this device and, unless `sync` is false, to the account. Pass sync=false for values just loaded from the account. */
export function setAppearance(next: Appearance, sync = true) {
  appearance = next;
  if (sync) appearanceSyncer?.(next);
  try { localStorage.setItem(APPEARANCE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  applyAppearance(next);
  appearanceListeners.forEach((l) => l());
}
export const useAppearance = () => useSyncExternalStore(
  (l) => { appearanceListeners.add(l); return () => appearanceListeners.delete(l); }, getAppearance, () => DEFAULT_APPEARANCE);

/* ---------- Per-user preferences (marketing, payments, card nicknames) ---------- */
export const TOPICS = [
  { id: "announcements", label: "Program announcements", hint: "Facility news, schedule changes and notices." },
  { id: "appointments", label: "Appointment reminders", hint: "Heads-up before agendas, groups and check-ins." },
  { id: "payments", label: "Payment reminders", hint: "Upcoming and overdue fees." },
  { id: "resources", label: "Tips & resources", hint: "Reentry guides, job fairs and community programs." },
  { id: "newsletter", label: "Monthly newsletter", hint: "A short roundup of what's new." },
] as const;
export type TopicId = (typeof TOPICS)[number]["id"];
export type Frequency = "instant" | "daily" | "weekly";

export interface Marketing { channels: { email: boolean; sms: boolean; push: boolean }; topics: Record<TopicId, boolean>; frequency: Frequency }
export interface PaymentPrefs { defaultCardId: string | null; receiptEmail: boolean; receiptSms: boolean; saveNewCards: boolean }
export interface Prefs { marketing: Marketing; payments: PaymentPrefs; nicknames: Record<string, string> }

export const DEFAULT_PREFS: Prefs = {
  marketing: {
    channels: { email: true, sms: false, push: true },
    topics: { announcements: true, appointments: true, payments: true, resources: false, newsletter: false },
    frequency: "instant",
  },
  payments: { defaultCardId: null, receiptEmail: true, receiptSms: false, saveNewCards: true },
  nicknames: {},
};

const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Fills gaps and drops invalid values so stale or hand-edited storage can't break the page. */
export function parsePrefs(raw: unknown): Prefs {
  const r = obj(raw), m = obj(r["marketing"]), c = obj(m["channels"]), t = obj(m["topics"]), p = obj(r["payments"]), d = DEFAULT_PREFS;
  const nicknames: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj(r["nicknames"]))) if (typeof v === "string" && v.trim()) nicknames[k] = v.trim().slice(0, 30);
  return {
    marketing: {
      channels: { email: bool(c["email"], d.marketing.channels.email), sms: bool(c["sms"], d.marketing.channels.sms), push: bool(c["push"], d.marketing.channels.push) },
      topics: Object.fromEntries(TOPICS.map((x) => [x.id, bool(t[x.id], d.marketing.topics[x.id])])) as Record<TopicId, boolean>,
      frequency: m["frequency"] === "daily" || m["frequency"] === "weekly" || m["frequency"] === "instant" ? m["frequency"] : d.marketing.frequency,
    },
    payments: {
      defaultCardId: typeof p["defaultCardId"] === "string" ? p["defaultCardId"] : null,
      receiptEmail: bool(p["receiptEmail"], d.payments.receiptEmail), receiptSms: bool(p["receiptSms"], d.payments.receiptSms),
      saveNewCards: bool(p["saveNewCards"], d.payments.saveNewCards),
    },
    nicknames,
  };
}

/** The saved default card if it still exists, otherwise null (so a removed card never stays the default). */
export const effectiveDefaultCard = (prefs: Prefs, cardIds: string[]) =>
  prefs.payments.defaultCardId && cardIds.includes(prefs.payments.defaultCardId) ? prefs.payments.defaultCardId : null;

const prefsKey = (user: string) => `alttomrex.prefs.${user || "guest"}`;
const prefsCache = new Map<string, Prefs>();
const prefsListeners = new Set<() => void>();
export function getPrefs(user: string): Prefs {
  const hit = prefsCache.get(user);
  if (hit) return hit;
  if (typeof localStorage === "undefined") return DEFAULT_PREFS;
  let p = DEFAULT_PREFS;
  try { p = parsePrefs(JSON.parse(localStorage.getItem(prefsKey(user)) ?? "null")); } catch { /* use defaults */ }
  prefsCache.set(user, p);
  return p;
}
type PrefsSyncer = (user: string, prefs: Prefs) => void;
let prefsSyncer: PrefsSyncer | null = null;
/** Registers a function that also saves changes to the user's account (set while signed in through Supabase). */
export const setPrefsSyncer = (fn: PrefsSyncer | null) => { prefsSyncer = fn; };

/** Saves preferences on this device and, unless `sync` is false, to the account. Pass sync=false when applying values just loaded from the account. */
export function setPrefs(user: string, next: Prefs, sync = true) {
  prefsCache.set(user, next);
  if (sync) prefsSyncer?.(user, next);
  try { localStorage.setItem(prefsKey(user), JSON.stringify(next)); } catch { /* storage unavailable */ }
  prefsListeners.forEach((l) => l());
}
export const usePrefs = (user: string) => useSyncExternalStore(
  (l) => { prefsListeners.add(l); return () => prefsListeners.delete(l); }, () => getPrefs(user), () => DEFAULT_PREFS);
