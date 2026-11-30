import { useSyncExternalStore } from "react";

function store<T>(initial: T) {
  let v = initial; const ls = new Set<() => void>();
  return {
    get: () => v,
    set: (n: T) => { v = n; ls.forEach((l) => l()); },
    use: () => useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l); }, () => v, () => v),
  };
}
const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString();

// ---------- Check-ins ----------
export const FRESH_MS = 5 * 60 * 1000;
export const MAX_PHOTO_BYTES = 6 * 1024 * 1024;
export const isFresh = (takenAt: number, now = Date.now()) => now - takenAt <= FRESH_MS && takenAt <= now + 60000;
export function validateBaseline(f: { type: string; size: number }): string | null {
  if (!["image/jpeg", "image/png"].includes(f.type)) return "Photo must be a JPEG or PNG.";
  if (f.size > MAX_PHOTO_BYTES) return "Photo must be 6 MB or smaller.";
  return null;
}
export const mapsUrl = (lat: number, lng: number) => `https://www.google.com/maps/place/${lat},${lng}`;

export interface CheckIn { id: string; at: string; lat: number; lng: number; accuracy: number; match: number; result: "Verified" | "Review"; advisory?: { status: string; score: number | null } | undefined }
export const DEMO_CHECKINS: CheckIn[] = [
  { id: "ck1", at: ago(60 * 26), lat: 39.7817, lng: -89.6501, accuracy: 12, match: 97, result: "Verified" },
  { id: "ck2", at: ago(60 * 50), lat: 39.799, lng: -89.644, accuracy: 30, match: 94, result: "Verified" },
];
export const checkins = store<CheckIn[]>(DEMO_CHECKINS);
export const baselinePhoto = store<string | null>(null);

// ---------- Contracts ----------
export interface Step { id: string; text: string; status: "Not Started" | "In Progress" | "Completed" }
export interface Goal { id: string; description: string; target: string; achieved: string | null; steps: Step[] }
export interface Contract { id: string; name: string; assigned: string; goals: Goal[] }
export const contracts: Contract[] = [
  { id: "ct1", name: "Substance Use Recovery Plan", assigned: "2026-08-01", goals: [
    { id: "g1", description: "Maintain sobriety for 90 days", target: "2026-11-01", achieved: null, steps: [
      { id: "s1", text: "Attend 3 NA meetings per week", status: "In Progress" },
      { id: "s2", text: "Submit to random testing", status: "In Progress" },
      { id: "s3", text: "Identify a sponsor", status: "Completed" }] },
    { id: "g2", description: "Complete relapse-prevention workbook", target: "2026-09-30", achieved: "2026-09-22", steps: [
      { id: "s4", text: "Finish chapters 1–8", status: "Completed" }, { id: "s5", text: "Review with counselor", status: "Completed" }] },
  ] },
  { id: "ct2", name: "Employment Readiness Plan", assigned: "2026-09-10", goals: [
    { id: "g3", description: "Secure full-time employment", target: "2026-12-15", achieved: null, steps: [
      { id: "s6", text: "Update résumé", status: "Completed" }, { id: "s7", text: "Apply to 5 jobs weekly", status: "In Progress" },
      { id: "s8", text: "Mock interview with job coach", status: "Not Started" }] },
  ] },
];
export const stepProgress = (g: Goal) => Math.round((g.steps.filter((s) => s.status === "Completed").length / Math.max(1, g.steps.length)) * 100);

// ---------- Surveys ----------
export const CODE_CATEGORIES: Record<string, string[]> = {
  HOUSING: ["Facility", "Family", "Rental", "Shelter"],
  SATISFACTION: ["Very satisfied", "Satisfied", "Neutral", "Dissatisfied"],
};
export type FieldType = "text" | "numeric" | "date" | "time" | "checkbox" | "dropdown";
export interface SurveyField { id: string; label: string; type: FieldType; required?: boolean; category?: string }
export interface Survey { id: string; title: string; due: string; fields: SurveyField[] }
export const surveys: Survey[] = [
  { id: "sv1", title: "Monthly Wellness Check", due: "2026-11-05", fields: [
    { id: "mood", label: "Describe your week", type: "text", required: true },
    { id: "sleep", label: "Average hours of sleep", type: "numeric", required: true },
    { id: "lastVisit", label: "Last doctor visit", type: "date" },
    { id: "wake", label: "Usual wake-up time", type: "time" },
    { id: "meds", label: "Taking prescribed medication", type: "checkbox" },
    { id: "satisfaction", label: "Satisfaction with program", type: "dropdown", category: "SATISFACTION", required: true },
  ] },
  { id: "sv2", title: "Housing Plan Survey", due: "2026-11-12", fields: [
    { id: "housing", label: "Planned housing after release", type: "dropdown", category: "HOUSING", required: true },
    { id: "moveDate", label: "Planned move date", type: "date", required: true },
    { id: "rent", label: "Expected monthly rent ($)", type: "numeric" },
  ] },
];
export type Answers = Record<string, string | boolean>;
/** Error for one answer, or null if it's fine. */
export function surveyFieldError(f: SurveyField, v: string | boolean | undefined): string | null {
  if (f.required && f.type !== "checkbox" && (v === undefined || v === "")) return "This question is required.";
  if (f.type === "numeric" && v !== undefined && v !== "" && Number.isNaN(Number(v))) return "Enter a number.";
  if (f.type === "numeric" && v !== undefined && v !== "" && Number(v) < 0) return "Enter zero or more.";
  return null;
}
export function surveyErrors(s: Survey, a: Answers): Record<string, string> {
  const e: Record<string, string> = {};
  for (const f of s.fields) { const m = surveyFieldError(f, a[f.id]); if (m) e[f.id] = m; }
  return e;
}
/** Questions with an answer; a ticked checkbox counts, an unticked one doesn't. */
export const answeredCount = (s: Survey, a: Answers) => s.fields.filter((f) => { const v = a[f.id]; return f.type === "checkbox" ? v === true : v !== undefined && v !== ""; }).length;

/** An answer as the client should read it back. */
export function formatAnswer(f: Pick<SurveyField, "type">, v: unknown): string {
  if (f.type === "checkbox") return v === true ? "Yes" : "No";
  if (v === null || v === undefined || v === "") return "Not answered";
  if (f.type === "date" && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T12:00`).toLocaleDateString([], { dateStyle: "medium" });
  if (f.type === "time" && typeof v === "string" && /^\d{2}:\d{2}/.test(v)) { const [h, m] = v.split(":").map(Number); return new Date(2000, 0, 1, h ?? 0, m ?? 0).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  return String(v);
}

/** A stored submission (the JSON in surveySubmissions) read back for the confirmation screen. */
export function parseSubmission(json: string | undefined): { submittedAt: string | null; values: Record<string, unknown> } | null {
  if (!json) return null;
  try {
    const p = JSON.parse(json) as { submittedAt?: unknown; responses?: { fieldId?: unknown; value?: unknown }[] };
    const values: Record<string, unknown> = {};
    for (const r of Array.isArray(p.responses) ? p.responses : []) if (typeof r.fieldId === "string") values[r.fieldId] = r.value;
    return { submittedAt: typeof p.submittedAt === "string" ? p.submittedAt : null, values };
  } catch { return null; }
}

// Drafts hold health answers, so they live in sessionStorage (gone when the browser tab closes), are keyed per
// user, and are cleared on submit and on logout. That matters on shared kiosks.
const DRAFT_PREFIX = "alttomrex.surveyDraft.";
const draftKey = (user: string, sid: string) => `${DRAFT_PREFIX}${user || "me"}.${sid}`;
export function loadSurveyDraft(user: string, sid: string): Answers | null {
  try { const raw = sessionStorage.getItem(draftKey(user, sid)); return raw ? (JSON.parse(raw) as Answers) : null; } catch { return null; }
}
export function saveSurveyDraft(user: string, sid: string, a: Answers) {
  try { if (Object.keys(a).length) sessionStorage.setItem(draftKey(user, sid), JSON.stringify(a)); else sessionStorage.removeItem(draftKey(user, sid)); } catch { /* storage blocked */ }
}
export function clearSurveyDraft(user: string, sid: string) { try { sessionStorage.removeItem(draftKey(user, sid)); } catch { /* storage blocked */ } }
/** Removes every survey draft on this device (used on logout). */
export function clearAllSurveyDrafts() {
  try { for (const k of Object.keys(sessionStorage)) if (k.startsWith(DRAFT_PREFIX)) sessionStorage.removeItem(k); } catch { /* storage blocked */ }
}
export function surveyPayload(s: Survey, a: Answers, clientId: string) {
  return {
    surveyId: s.id, clientId, submittedAt: new Date().toISOString(),
    responses: s.fields.map((f) => ({
      fieldId: f.id, type: f.type,
      value: f.type === "checkbox" ? a[f.id] === true : f.type === "numeric" && a[f.id] !== undefined && a[f.id] !== "" ? Number(a[f.id]) : (a[f.id] ?? null),
    })),
  };
}
export const surveySubmissions = store<Record<string, string>>({});

// ---------- Assessments ----------
export const LIKERT = ["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"];
export interface Question { id: string; text: string; subscale: string }
export interface Assessment { id: string; title: string; questions: Question[]; completedAt?: string | undefined }
const q = (id: string, text: string, subscale: string): Question => ({ id, text, subscale });
export const assessments: Assessment[] = [
  { id: "as1", title: "Reentry Readiness Inventory", questions: [
    q("q1", "I feel confident handling stress without substances.", "Coping"),
    q("q2", "I can calm myself when I get angry.", "Coping"),
    q("q3", "I have healthy ways to deal with problems.", "Coping"),
    q("q4", "I have people I can rely on for support.", "Support"),
    q("q5", "My family encourages my progress.", "Support"),
    q("q6", "I can ask for help when I need it.", "Support"),
    q("q7", "I have a clear plan for employment.", "Readiness"),
    q("q8", "I know where I will live after release.", "Readiness"),
    q("q9", "I understand my supervision conditions.", "Readiness"),
    q("q10", "I believe I can avoid reoffending.", "Readiness"),
    q("q11", "I avoid people who pressure me into trouble.", "Coping"),
    q("q12", "I feel hopeful about my future.", "Support"),
  ] },
];
export const isComplete = (a: Assessment, r: Record<string, number>) => a.questions.every((x) => (r[x.id] ?? 0) >= 1 && (r[x.id] ?? 0) <= 5);
export function subscaleAverages(a: Assessment, r: Record<string, number>): Record<string, number> {
  const g: Record<string, number[]> = {};
  for (const x of a.questions) if (r[x.id]) (g[x.subscale] ??= []).push(r[x.id]!);
  return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, Math.round((v.reduce((s, n) => s + n, 0) / v.length) * 100) / 100]));
}

// ---------- Messages ----------
export interface Msg { id: string; from: "me" | "them"; author: string; text: string; at: string; pending?: boolean }
export interface Thread { id: string; name: string; unread: number; messages: Msg[] }
export const threads = store<Thread[]>([
  { id: "cm", name: "Case Manager", unread: 2, messages: [
    { id: "m1", from: "them", author: "Officer Miller", text: "Please bring your pay stub Friday.", at: ago(180) },
    { id: "m2", from: "them", author: "Officer Miller", text: "Also confirm your new work schedule.", at: ago(30) }] },
  { id: "td", name: "Treatment Desk", unread: 1, messages: [
    { id: "m3", from: "me", author: "John Doe", text: "Can I move my CBT session?", at: ago(60 * 24) },
    { id: "m4", from: "them", author: "Dr. Patel", text: "Yes — Thursday at 2 PM works.", at: ago(60 * 20) }] },
  { id: "ad", name: "Admin", unread: 0, messages: [
    { id: "m5", from: "them", author: "Front Desk", text: "Your ID card is ready for pickup.", at: ago(60 * 48) }] },
]);
export function markRead(id: string) { threads.set(threads.get().map((t) => t.id === id ? { ...t, unread: 0 } : t)); }
export function confirmMessage(threadId: string, mid: string) {
  threads.set(threads.get().map((t) => t.id !== threadId ? t : { ...t, messages: t.messages.map((x) => x.id === mid ? { ...x, pending: false } : x) }));
}
export function dropMessage(threadId: string, mid: string) {
  threads.set(threads.get().map((t) => t.id !== threadId ? t : { ...t, messages: t.messages.filter((x) => x.id !== mid) }));
}
/** Optimistically appends a message; autoConfirm simulates delivery in demo mode. */
export function sendMessage(threadId: string, text: string, author: string, autoConfirm = true): Msg {
  const m: Msg = { id: `m${Date.now()}`, from: "me", author, text, at: new Date().toISOString(), pending: true };
  threads.set(threads.get().map((t) => t.id === threadId ? { ...t, messages: [...t.messages, m] } : t));
  if (autoConfirm) setTimeout(() => confirmMessage(threadId, m.id), 800);
  return m;
}
