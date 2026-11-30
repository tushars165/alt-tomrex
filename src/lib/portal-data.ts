import { useSyncExternalStore } from "react";

export const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
export function formatUSD(n: number): string { return usd.format(n); }

const day = 86400000;
const now = () => Date.now();
const iso = (offsetDays: number, h = 9) => {
  const d = new Date(now() + offsetDays * day); d.setHours(h, 0, 0, 0); return d.toISOString();
};
export const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
export const fmtTime = (s: string) => new Date(s).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export interface AgendaItem { id: string; kind: "Leave" | "Meeting" | "Treatment Group"; title: string; start: string; end: string; location: string; notes: string }
export const agendaToday = (): AgendaItem[] => [
  { id: "a1", kind: "Treatment Group", title: "Cognitive Behavioral Therapy", start: iso(0, 9), end: iso(0, 10), location: "Room 204", notes: "Bring workbook, chapter 6." },
  { id: "a2", kind: "Meeting", title: "Case Manager Check-in", start: iso(0, 11), end: iso(0, 12), location: "Office B", notes: "Review employment search log." },
  { id: "a3", kind: "Leave", title: "Approved Leave — Employment", start: iso(0, 13), end: iso(0, 18), location: "Riverside Logistics", notes: "Approved by Officer Miller. Call in on arrival." },
];

export interface Announcement { id: string; headline: string; expires: string; html: string }
export const announcements = (): Announcement[] => [
  { id: "n1", headline: "Visitation hours updated", expires: iso(14), html: "<p>Weekend visitation now runs <strong>10:00 AM – 3:00 PM</strong>. Visitors must be pre-registered.</p>" },
  { id: "n2", headline: "Job fair this Thursday", expires: iso(5), html: "<p>Over <strong>20 employers</strong> will attend in the main hall.</p><ul><li>Bring your résumé</li><li>Dress professionally</li></ul>" },
  { id: "n3", headline: "Kiosk maintenance window", expires: iso(2), html: "<p>Kiosks will be offline Sunday 1–3 AM.</p>" },
  { id: "n4", headline: "Holiday schedule", expires: iso(-3), html: "<p>Expired notice.</p>" },
].filter((a) => new Date(a.expires).getTime() > now());

export interface Reminder { id: string; title: string; due: string; completed: boolean; modifiedBy?: string | undefined; modifiedAt?: string | undefined }
let reminders: Reminder[] = [
  { id: "r1", title: "Submit weekly pay stub", due: iso(1), completed: false },
  { id: "r2", title: "Urinalysis appointment", due: iso(3), completed: false },
  { id: "r3", title: "Pay supervision fee", due: iso(6), completed: false },
  { id: "r4", title: "Renew state ID", due: iso(20), completed: false },
  { id: "r5", title: "Complete intake survey", due: iso(-2), completed: true },
];
const listeners = new Set<() => void>();
export function useReminders(): Reminder[] {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => reminders, () => reminders);
}
export function toggleReminder(id: string, staffName?: string): Reminder | undefined {
  reminders = reminders.map((r) => r.id !== id ? r : {
    ...r, completed: !r.completed, modifiedAt: new Date().toISOString(),
    modifiedBy: staffName ? `Modified by: ${staffName}` : undefined,
  });
  listeners.forEach((l) => l());
  return reminders.find((r) => r.id === id);
}
export function getReminders() { return reminders; }
export function setReminders(list: Reminder[]) { reminders = list; listeners.forEach((l) => l()); }
export const dueWithin7 = (list: Reminder[]) =>
  list.filter((r) => !r.completed && new Date(r.due).getTime() - now() <= 7 * day);

export interface Activity { id: string; at: string; text: string; detail: string }
export const recentActivity = (): Activity[] => [
  { id: "x1", at: iso(0, 8), text: "Signed facility agreement", detail: "Agreement v3 accepted at kiosk K-02." },
  { id: "x2", at: iso(-1, 16), text: "Deposit posted $50.00", detail: "Family deposit via lobby kiosk." },
  { id: "x3", at: iso(-1, 10), text: "Attended CBT group", detail: "Attendance recorded by facilitator." },
  { id: "x4", at: iso(-2, 14), text: "Message from case manager", detail: "Reminder about pay stub submission." },
].sort((a, b) => b.at.localeCompare(a.at));

export interface Pir { id: string; date: string; award: string; points: number }
export const pirs = (): Pir[] => [
  { id: "p1", date: iso(-1), award: "Helped staff with orientation", points: 10 },
  { id: "p2", date: iso(-4), award: "Perfect group attendance", points: 15 },
];

export const accountSummary = (type: "R" | "C") => type === "R"
  ? [{ label: "Resident Trust", amount: 1234.5 }, { label: "Savings", amount: 320 }, { label: "Subsistence Owed", amount: -85.25 }]
  : [{ label: "Supervision Fees Due", amount: -60 }, { label: "Restitution Balance", amount: -2450.75 }, { label: "Wallet", amount: 42.1 }];

export interface ResourceFile { id: string; folder: string; name: string; type: "PDF" | "Word"; size: string }
export const resources: ResourceFile[] = [
  { id: "f1", folder: "Housing", name: "Transitional Housing Guide", type: "PDF", size: "1.2 MB" },
  { id: "f2", folder: "Housing", name: "Rental Application Template", type: "Word", size: "48 KB" },
  { id: "f3", folder: "Employment", name: "Résumé Template", type: "Word", size: "36 KB" },
  { id: "f4", folder: "Employment", name: "Interview Tips", type: "PDF", size: "640 KB" },
  { id: "f5", folder: "Health", name: "Medicaid Enrollment Steps", type: "PDF", size: "880 KB" },
];

export const links = [
  { name: "988 Suicide & Crisis Lifeline", category: "Hotline", url: "https://988lifeline.org" },
  { name: "SAMHSA National Helpline", category: "Hotline", url: "https://www.samhsa.gov/find-help/national-helpline" },
  { name: "CareerOneStop Job Search", category: "Employment", url: "https://www.careeronestop.org" },
  { name: "Indeed Second-Chance Jobs", category: "Employment", url: "https://www.indeed.com" },
  { name: "211 Community Resources", category: "Community Center", url: "https://www.211.org" },
];

export interface Sanction { id: string; type: string; imposed: string; expires: string }
export const federalSanctions: Sanction[] = [
  { id: "s1", type: "Loss of Pass Privileges", imposed: iso(-10), expires: iso(20) },
  { id: "s2", type: "Extra Duty", imposed: iso(-40), expires: iso(-10) },
];
export const inHouseSanctions: Sanction[] = [
  { id: "h1", type: "Curfew Restriction", imposed: iso(-5), expires: iso(9) },
  { id: "h2", type: "Phone Privileges Suspended", imposed: iso(-2), expires: iso(5) },
];

export const matches = (q: string, ...fields: string[]) =>
  !q.trim() || fields.some((f) => f.toLowerCase().includes(q.trim().toLowerCase()));

export interface ClientProfile {
  clientId: string; dob: string; phone: string; email: string; address: string;
  facility: string; startDate: string; expectedEnd: string;
  caseManager: string; counselor: string;
  emergency: { name: string; relation: string; phone: string };
}
/** Static demo profile; the TOMREX API has no profile endpoint. */
export const clientProfile = (): ClientProfile => ({
  clientId: "TX-204817", dob: "March 14, 1991", phone: "(555) 014-2290", email: "john.doe@example.com",
  address: "418 Maple Avenue, Apt 3B, Springfield, IL 62701",
  facility: "Riverside Community Reentry Center", startDate: "August 4, 2026", expectedEnd: "February 4, 2027",
  caseManager: "Officer Miller", counselor: "Dr. Patel",
  emergency: { name: "Maria Doe", relation: "Sister", phone: "(555) 014-7733" },
});
