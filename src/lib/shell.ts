import type { Reminder } from "@/lib/portal-data";
import type { Persona } from "@/lib/personas";

const DAY = 86400000;

/** Maps a notification's text to the nav slug of the page it relates to (null when unknown). */
export function notificationSlug(text: string, persona: Pick<Persona, "financialsType">): string | null {
  const t = text.toLowerCase();
  if (/message/.test(t)) return "messages";
  if (/deposit|payment|balance|fee|account|wallet/.test(t)) return persona.financialsType === "R" ? "financials" : "community-financials";
  if (/sanction/.test(t)) return "sanctions";
  if (/announce/.test(t)) return "announcements";
  if (/survey/.test(t)) return "surveys";
  if (/assess/.test(t)) return "assessments";
  if (/contract|agreement|goal/.test(t)) return "contracts";
  if (/check-?in/.test(t)) return "checkin";
  if (/award|incident|point/.test(t)) return "positive-incidents";
  if (/reminder|task|due/.test(t)) return "reminders";
  if (/agenda|appointment|leave|meeting|group|attend|session/.test(t)) return "agendas";
  return null;
}

/** The server only reports how many notifications are unread, so the newest `count` are treated as unread. */
export function markUnread<T extends { at: string }>(items: T[], count: number): (T & { unread: boolean })[] {
  const newest = [...items].sort((a, b) => b.at.localeCompare(a.at));
  return newest.map((n, i) => ({ ...n, unread: i < count }));
}

export interface TaskPriorities { overdue: Reminder[]; dueSoon: Reminder[] }

/** Open reminders split into overdue and due within `days` (default 7), each soonest first. */
export function taskPriorities(list: Reminder[], now = Date.now(), days = 7): TaskPriorities {
  const open = list.filter((r) => !r.completed).sort((a, b) => a.due.localeCompare(b.due));
  const t = (r: Reminder) => new Date(r.due).getTime();
  return {
    overdue: open.filter((r) => t(r) < now),
    dueSoon: open.filter((r) => t(r) >= now && t(r) - now <= days * DAY),
  };
}
