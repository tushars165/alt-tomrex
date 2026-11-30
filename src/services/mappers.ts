import type { Agenda, Leg, LogEntry, Status } from "@/lib/agenda";
import type { Activity, AgendaItem, Pir, Sanction } from "@/lib/portal-data";
import type { Card, Enrollment, Payment, ResAccount } from "@/lib/finance";
import type { Assessment, CheckIn, Contract, FieldType, Goal, Step, Survey, SurveyField } from "@/lib/stage5";
import type { ClientProfile, ResourceFile } from "@/lib/portal-data";

type Row = Record<string, unknown>;
const str = (v: unknown) => (v == null ? "" : String(v));
const leg = (v: unknown): Leg => { const o = (v ?? {}) as Row; return { mode: str(o["mode"]), driver: str(o["driver"]), vehicle: str(o["vehicle"]) }; };
const status = (v: unknown): Status => (v === "Approved" || v === "Denied" ? v : "Pending");
const logs = (v: unknown): LogEntry[] => (Array.isArray(v) ? v.map((l) => { const o = l as Row; return { at: str(o["at"]), by: str(o["by"]), action: str(o["action"]) }; }) : []);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.map(str) : []);

export function agendaFromRow(r: Row): Agenda {
  return {
    id: str(r["id"]), type: str(r["type"]), start: new Date(str(r["start_at"])).toISOString(), end: new Date(str(r["end_at"])).toISOString(),
    status: status(r["status"]), outbound: leg(r["outbound"]), returnLeg: leg(r["return_leg"]), destinations: strings(r["destinations"]),
    comments: str(r["comments"]), logs: logs(r["logs"]),
  };
}

/** Fields written when a user creates a request (status is forced to Pending by the database too). */
export function agendaToInsert(a: Agenda, userId: string): Row {
  return { id: a.id, user_id: userId, type: a.type, start_at: a.start, end_at: a.end, status: "Pending", outbound: a.outbound, return_leg: a.returnLeg, destinations: a.destinations, comments: a.comments, logs: a.logs };
}

/** Fields a user may change when editing; matches the column grants on the agendas table. */
export function agendaToUpdate(a: Agenda): Row {
  return { type: a.type, start_at: a.start, end_at: a.end, status: "Pending", outbound: a.outbound, return_leg: a.returnLeg, destinations: a.destinations, comments: a.comments, logs: a.logs };
}

/** An approved leave today, shaped for the dashboard's agenda widget. */
export function agendaToItem(a: Agenda): AgendaItem {
  return { id: a.id, kind: "Leave", title: `${a.status === "Approved" ? "Approved " : ""}Leave — ${a.type}`, start: a.start, end: a.end, location: a.destinations.join(", "), notes: `Status: ${a.status}` };
}

export const activityFromRow = (r: Row): Activity => ({ id: str(r["id"]), at: new Date(str(r["occurred_at"])).toISOString(), text: str(r["text"]), detail: str(r["detail"]) });

export const incidentFromRow = (r: Row): Pir & { description: string; staff: string } => ({
  id: str(r["id"]), date: new Date(str(r["occurred_at"])).toISOString(), award: str(r["award"]), points: Number(r["points"] ?? 0) || 0, description: str(r["description"]), staff: str(r["staff"]),
});

const iso = (v: unknown) => new Date(str(v)).toISOString();
const num = (v: unknown) => Number(v ?? 0) || 0;

export const sanctionFromRow = (r: Row): Sanction => ({ id: str(r["id"]), type: str(r["type"]), imposed: iso(r["imposed_at"]), expires: iso(r["expires_at"]) });

/** An account with its embedded ledger rows (account_transactions). */
export function accountFromRow(r: Row): ResAccount {
  const txns = Array.isArray(r["account_transactions"]) ? (r["account_transactions"] as Row[]) : [];
  return {
    id: str(r["id"]), name: str(r["label"]), open: r["is_open"] !== false,
    txns: txns.map((t) => ({ id: str(t["id"]), date: iso(t["occurred_at"]), description: str(t["description"]), debit: num(t["debit"]), credit: num(t["credit"]) })),
  };
}

const FIELD_TYPES: FieldType[] = ["text", "numeric", "date", "time", "checkbox", "dropdown"];

/** A survey definition plus the dropdown options keyed by field id (the screen looks options up through `category`). */
export function surveyFromRow(r: Row): { survey: Survey; categories: Record<string, string[]> } {
  const categories: Record<string, string[]> = {};
  const raw = Array.isArray(r["fields"]) ? (r["fields"] as Row[]) : [];
  const fields: SurveyField[] = raw.map((f) => {
    const type = FIELD_TYPES.includes(f["type"] as FieldType) ? (f["type"] as FieldType) : "text";
    const field: SurveyField = { id: str(f["id"]), label: str(f["label"]), type, required: f["required"] === true };
    if (type === "dropdown") { categories[field.id] = strings(f["options"]); field.category = field.id; }
    return field;
  });
  return { survey: { id: str(r["id"]), title: str(r["title"]), due: str(r["due_date"]).slice(0, 10), fields }, categories };
}

export function assessmentFromRow(r: Row, completedAt?: string): Assessment {
  const qs = Array.isArray(r["questions"]) ? (r["questions"] as Row[]) : [];
  return {
    id: str(r["id"]), title: str(r["title"]), completedAt,
    questions: qs.map((q) => ({ id: str(q["id"]), text: str(q["text"]), subscale: str(q["subscale"]) || "Overall" })),
  };
}

const date10 = (v: unknown) => str(v).slice(0, 10);
const STEP_STATUS: Step["status"][] = ["Not Started", "In Progress", "Completed"];
const bySort = (a: Row, b: Row) => num(a["sort"]) - num(b["sort"]);

export function goalFromRow(r: Row): Goal {
  const steps = (Array.isArray(r["goal_steps"]) ? (r["goal_steps"] as Row[]) : []).slice().sort(bySort).map((x): Step => ({
    id: str(x["id"]), text: str(x["text"]), status: STEP_STATUS.includes(x["status"] as Step["status"]) ? (x["status"] as Step["status"]) : "Not Started",
  }));
  return { id: str(r["id"]), description: str(r["description"]), target: date10(r["target_date"]), achieved: r["achieved_date"] ? date10(r["achieved_date"]) : null, steps };
}
export function contractFromRow(r: Row): Contract {
  const goals = Array.isArray(r["contract_goals"]) ? (r["contract_goals"] as Row[]) : [];
  return { id: str(r["id"]), name: str(r["name"]), assigned: date10(r["assigned_on"]), goals: goals.map(goalFromRow) };
}

export function enrollmentFromRow(r: Row): Enrollment {
  const services = (Array.isArray(r["enrollment_services"]) ? (r["enrollment_services"] as Row[]) : []).slice().sort(bySort);
  return { id: str(r["id"]), program: str(r["program"]), services: services.map((s) => ({ id: str(s["id"]), name: str(s["name"]), due: num(s["due"]) })) };
}

export const cardFromRow = (r: Row): Card => ({
  id: str(r["id"]), brand: r["brand"] === "Mastercard" ? "Mastercard" : "Visa", last4: str(r["last4"]), exp: str(r["exp"]), zip: str(r["zip"]), address: str(r["address"]),
});
export const paymentFromRow = (r: Row): Payment => ({
  id: str(r["id"]), date: iso(r["paid_at"]), principal: num(r["principal"]), fee: num(r["fee"]), cardId: str(r["card_id"]),
  brand: r["brand"] === "Mastercard" ? "Mastercard" : "Visa", last4: str(r["last4"]), authCode: str(r["auth_code"]), txnId: str(r["txn_id"]),
  items: (Array.isArray(r["items"]) ? (r["items"] as Row[]) : []).map((i) => ({ name: str(i["name"]), amount: num(i["amount"]) })),
});

export const checkinFromRow = (r: Row): CheckIn => ({
  id: str(r["id"]), at: iso(r["taken_at"]), lat: num(r["lat"]), lng: num(r["lng"]), accuracy: Math.round(num(r["accuracy"])), match: num(r["match_score"]),
  result: r["result"] === "Verified" ? "Verified" : "Review",
  advisory: r["advisory_status"] ? { status: str(r["advisory_status"]), score: r["advisory_score"] == null ? null : num(r["advisory_score"]) } : undefined,
});

export const resourceFromRow = (r: Row): ResourceFile => ({
  id: str(r["id"]), folder: str(r["folder"]) || "General", name: str(r["name"]), type: r["file_type"] === "Word" ? "Word" : "PDF", size: str(r["size_label"]),
});

export const linkFromRow = (r: Row) => ({ name: str(r["name"]), category: str(r["category"]) || "General", url: str(r["url"]) });

const longDate = (v: unknown) => (v ? new Date(`${str(v).slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "");

/** Profile details from client_details. Anything staff haven't filled in is an empty string (the screen shows "Not on file"). */
export function profileFromRow(r: Row | null, email: string): ClientProfile {
  const o: Row = r ?? {};
  return {
    clientId: str(o["client_code"]), dob: longDate(o["date_of_birth"]), phone: str(o["phone"]), email: str(o["email"]) || email, address: str(o["address"]),
    facility: str(o["facility"]), startDate: longDate(o["program_start"]), expectedEnd: longDate(o["expected_end"]),
    caseManager: str(o["case_manager"]), counselor: str(o["counselor"]),
    emergency: { name: str(o["emergency_name"]), relation: str(o["emergency_relation"]), phone: str(o["emergency_phone"]) },
  };
}

/** Wizard dropdown options grouped by kind, in the order staff set. */
export function agendaOptionsFromRows(rows: Row[]) {
  const pick = (kind: string) => rows.filter((r) => r["kind"] === kind).sort((a, b) => num(a["sort"]) - num(b["sort"])).map((r) => str(r["label"]));
  return { purposes: pick("purpose"), transports: pick("transport"), drivers: pick("driver"), vehicles: pick("vehicle") };
}
