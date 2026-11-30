import {
  Home, Users, CalendarDays, Megaphone, ClipboardCheck, FileSignature, Link2,
  MessageSquare, Award, Bell, Library, Gavel, ListChecks, Wallet, ScanFace, Settings, UserRound, type LucideIcon,
} from "lucide-react";

export type PersonaId = "resident" | "community" | "staff";

export interface Persona {
  id: PersonaId;
  label: string;
  financialsType: "R" | "C";
  enableAgendaRequests: "Y" | "N";
  enablePositiveIncidents: "Y" | "N";
  walletEnabled: boolean;
  makePaymentEnabled: boolean;
  impersonating: { staffName: string; staffId: string } | null;
}

export const PERSONAS: Record<PersonaId, Persona> = {
  resident: {
    id: "resident", label: "Resident Client (Halfway House)",
    financialsType: "R", enableAgendaRequests: "Y", enablePositiveIncidents: "Y",
    walletEnabled: false, makePaymentEnabled: false, impersonating: null,
  },
  community: {
    id: "community", label: "Community Client (Supervised)",
    financialsType: "C", enableAgendaRequests: "N", enablePositiveIncidents: "N",
    walletEnabled: true, makePaymentEnabled: true, impersonating: null,
  },
  staff: {
    id: "staff", label: "Staff Impersonation Mode",
    financialsType: "C", enableAgendaRequests: "Y", enablePositiveIncidents: "Y",
    walletEnabled: true, makePaymentEnabled: false,
    impersonating: { staffName: "Officer Miller", staffId: "STF-4471" },
  },
};

export interface NavItem { slug: string; title: string; icon: LucideIcon }

export const NAV_ITEMS: NavItem[] = [
  { slug: "", title: "Home", icon: Home },
  { slug: "financials", title: "Accounts", icon: Users },
  { slug: "community-financials", title: "Accounts", icon: Users },
  { slug: "agendas", title: "Agendas", icon: CalendarDays },
  { slug: "announcements", title: "Announcements", icon: Megaphone },
  { slug: "assessments", title: "Assessments", icon: ClipboardCheck },
  { slug: "checkin", title: "Check-In", icon: ScanFace },
  { slug: "contracts", title: "Contracts", icon: FileSignature },
  { slug: "links", title: "Helpful Links", icon: Link2 },
  { slug: "messages", title: "Messages", icon: MessageSquare },
  { slug: "positive-incidents", title: "Positive Incidents", icon: Award },
  { slug: "reminders", title: "Reminders", icon: Bell },
  { slug: "resources", title: "Resource Library", icon: Library },
  { slug: "sanctions", title: "Sanctions", icon: Gavel },
  { slug: "surveys", title: "Surveys", icon: ListChecks },
  { slug: "wallet", title: "Wallet", icon: Wallet },
  { slug: "profile", title: "My Profile", icon: UserRound },
  { slug: "settings", title: "Settings", icon: Settings },
];

/** Wallet hidden for Residential ("R"); Positive Incidents hidden unless enabled. */
export function visibleNav(p: Persona): NavItem[] {
  return NAV_ITEMS.filter((i) => {
    if (i.slug === "wallet") return p.financialsType !== "R";
    if (i.slug === "financials") return p.financialsType === "R";
    if (i.slug === "community-financials") return p.financialsType === "C";
    if (i.slug === "positive-incidents") return p.enablePositiveIncidents === "Y";
    return true;
  });
}

export const NAV_GROUPS: { label: string; slugs: string[] }[] = [
  { label: "Overview", slugs: ["", "messages", "announcements", "reminders"] },
  { label: "My Program", slugs: ["agendas", "checkin", "assessments", "surveys", "contracts", "sanctions", "positive-incidents"] },
  { label: "Money", slugs: ["financials", "community-financials", "wallet"] },
  { label: "Resources", slugs: ["resources", "links"] },
  { label: "Account", slugs: ["profile", "settings"] },
];

/** Splits the visible nav into labelled groups, dropping empty ones. */
export function navGroups(items: NavItem[]): { label: string; items: NavItem[] }[] {
  return NAV_GROUPS
    .map((g) => ({ label: g.label, items: g.slugs.map((sl) => items.find((i) => i.slug === sl)).filter((i): i is NavItem => !!i) }))
    .filter((g) => g.items.length > 0);
}

/** 0 (empty) to 4 (strong): length plus a mix of lower/upper case, digits and symbols. Advice only; validatePassword is the rule. */
export function passwordStrength(pw: string): 0 | 1 | 2 | 3 | 4 {
  if (!pw) return 0;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  const score = (pw.length >= 6 ? 1 : 0) + (pw.length >= 10 ? 1 : 0) + (classes >= 3 ? 1 : 0) + (classes === 4 && pw.length >= 8 ? 1 : 0);
  return Math.max(1, score) as 1 | 2 | 3 | 4;
}

export function validatePassword(pw: string, confirm: string): string | null {
  if (pw.length < 6) return "Password must be at least 6 characters.";
  if (pw !== confirm) return "Passwords do not match.";
  return null;
}
