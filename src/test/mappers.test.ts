import { describe, expect, it } from "vitest";
import { accountFromRow, activityFromRow, agendaFromRow, agendaToInsert, agendaToItem, agendaToUpdate, assessmentFromRow, cardFromRow, checkinFromRow, contractFromRow, enrollmentFromRow, goalFromRow, incidentFromRow, paymentFromRow, resourceFromRow, sanctionFromRow, surveyFromRow, linkFromRow, profileFromRow, agendaOptionsFromRows } from "@/services/mappers";
import { stepProgress } from "@/lib/stage5";
import { personaFromUser } from "@/lib/session";
import { ledger, accountBalance } from "@/lib/finance";
import { isMissingTable } from "@/services/supabase-db";
import { profileToAuthUser } from "@/features/auth/profile-map";
import { replaceAgendas, getAgendas, type Agenda } from "@/lib/agenda";

const row = {
  id: "a1", type: "Medical", start_at: "2026-11-02T13:00:00+00:00", end_at: "2026-11-02T15:00:00+00:00", status: "Approved",
  outbound: { mode: "Facility Driver", driver: "R. Alvarez", vehicle: "" }, return_leg: { mode: "Walk" }, destinations: ["St. Mary's Clinic"],
  comments: "Bring ID", logs: [{ at: "2026-10-30T10:00:00Z", by: "You", action: "Request created" }],
};

describe("agenda rows", () => {
  it("maps a database row to the app shape", () => {
    const a = agendaFromRow(row);
    expect(a).toMatchObject({ id: "a1", type: "Medical", status: "Approved", comments: "Bring ID", destinations: ["St. Mary's Clinic"] });
    expect(a.start).toBe("2026-11-02T13:00:00.000Z");
    expect(a.outbound).toEqual({ mode: "Facility Driver", driver: "R. Alvarez", vehicle: "" });
    expect(a.returnLeg).toEqual({ mode: "Walk", driver: "", vehicle: "" });
    expect(a.logs).toHaveLength(1);
  });
  it("tolerates missing json and unknown status", () => {
    const a = agendaFromRow({ id: "x", type: "T", start_at: "2026-11-02T10:00:00Z", end_at: "2026-11-02T11:00:00Z", status: "weird" });
    expect(a.status).toBe("Pending");
    expect(a.outbound.mode).toBe("");
    expect(a.destinations).toEqual([]);
    expect(a.logs).toEqual([]);
  });
  it("always writes new and edited requests as Pending (users cannot approve themselves)", () => {
    const a = { ...agendaFromRow(row), status: "Approved" as const };
    expect(agendaToInsert(a, "u1")["status"]).toBe("Pending");
    expect(agendaToInsert(a, "u1")["user_id"]).toBe("u1");
    expect(agendaToUpdate(a)["status"]).toBe("Pending");
  });
  it("never sends columns the user may not update", () => {
    const keys = Object.keys(agendaToUpdate(agendaFromRow(row)));
    expect(keys).not.toContain("id");
    expect(keys).not.toContain("user_id");
    expect(keys.sort()).toEqual(["comments", "destinations", "end_at", "logs", "outbound", "return_leg", "start_at", "status", "type"]);
  });
  it("shapes an approved leave for the dashboard", () => {
    const item = agendaToItem(agendaFromRow(row));
    expect(item).toMatchObject({ id: "a1", kind: "Leave", title: "Approved Leave — Medical", location: "St. Mary's Clinic" });
  });
});

describe("other rows", () => {
  it("maps activity and incidents", () => {
    expect(activityFromRow({ id: "1", text: "Deposit", detail: "$50", occurred_at: "2026-10-30T10:00:00Z" })).toEqual({ id: "1", at: "2026-10-30T10:00:00.000Z", text: "Deposit", detail: "$50" });
    expect(incidentFromRow({ id: "2", award: "Great", points: "10", description: "d", staff: "s", occurred_at: "2026-10-30T10:00:00Z" })).toMatchObject({ points: 10, award: "Great" });
  });
});

describe("missing table detection", () => {
  it("recognises PostgREST and Postgres errors", () => {
    expect(isMissingTable({ code: "PGRST205", message: "Could not find the table 'public.agendas'" })).toBe(true);
    expect(isMissingTable({ code: "42P01" })).toBe(true);
    expect(isMissingTable({ code: "42501", message: "permission denied" })).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });
  it("also treats a missing column as a pending migration", () => {
    expect(isMissingTable({ code: "42703", message: 'column accounts.is_open does not exist' })).toBe(true);
    expect(isMissingTable({ code: "PGRST204", message: "Could not find the 'is_open' column of 'accounts' in the schema cache" })).toBe(true);
  });
});

describe("sanctions and ledger", () => {
  it("maps a sanction row", () => {
    expect(sanctionFromRow({ id: "s", type: "Extra Duty", imposed_at: "2026-10-01T00:00:00Z", expires_at: "2026-11-01T00:00:00Z" })).toEqual({ id: "s", type: "Extra Duty", imposed: "2026-10-01T00:00:00.000Z", expires: "2026-11-01T00:00:00.000Z" });
  });
  it("maps an account with its ledger and the running balance matches", () => {
    const a = accountFromRow({ id: "a", label: "Resident Trust", is_open: true, account_transactions: [
      { id: "t2", occurred_at: "2026-10-12T00:00:00Z", description: "Commissary", debit: "45.5", credit: "0" },
      { id: "t1", occurred_at: "2026-10-01T00:00:00Z", description: "Opening deposit", debit: 0, credit: "1000" },
    ] });
    expect(a).toMatchObject({ id: "a", name: "Resident Trust", open: true });
    expect(a.txns).toHaveLength(2);
    expect(accountBalance(a)).toBe(954.5);
    expect(ledger(a.txns)[0]!.description).toBe("Opening deposit"); // sorted oldest first
  });
  it("treats an account as open unless is_open is false, and copes with no transactions", () => {
    expect(accountFromRow({ id: "a", label: "x" }).open).toBe(true);
    expect(accountFromRow({ id: "a", label: "x", is_open: false }).open).toBe(false);
    expect(accountFromRow({ id: "a", label: "x" }).txns).toEqual([]);
  });
});

describe("surveys and assessments", () => {
  const row = { id: "sv9", title: "Check", due_date: "2026-12-05", fields: [
    { id: "mood", label: "Mood", type: "text", required: true },
    { id: "pick", label: "Pick", type: "dropdown", options: ["A", "B"] },
    { id: "odd", label: "Odd", type: "banana" },
  ] };
  it("builds fields and dropdown options keyed by field id", () => {
    const { survey, categories } = surveyFromRow(row);
    expect(survey).toMatchObject({ id: "sv9", title: "Check", due: "2026-12-05" });
    expect(survey.fields.map((f) => f.type)).toEqual(["text", "dropdown", "text"]); // unknown type falls back to text
    expect(survey.fields[0]!.required).toBe(true);
    expect(survey.fields[1]!.category).toBe("pick");
    expect(categories).toEqual({ pick: ["A", "B"] });
  });
  it("maps an assessment with and without a completion date", () => {
    const r = { id: "as1", title: "Inventory", questions: [{ id: "q1", text: "I cope", subscale: "Coping" }, { id: "q2", text: "No scale" }] };
    expect(assessmentFromRow(r).completedAt).toBeUndefined();
    const a = assessmentFromRow(r, "2026-10-30T10:00:00.000Z");
    expect(a.completedAt).toBe("2026-10-30T10:00:00.000Z");
    expect(a.questions.map((q) => q.subscale)).toEqual(["Coping", "Overall"]);
  });
});

describe("agenda working copy", () => {
  it("replaceAgendas swaps the list and ignores identical lists", () => {
    const before = getAgendas();
    const list: Agenda[] = [agendaFromRow(row)];
    replaceAgendas(list);
    expect(getAgendas()).toBe(list);
    replaceAgendas([agendaFromRow(row)]);
    expect(getAgendas()).toBe(list); // same content: not replaced
    replaceAgendas(before);
  });
});

describe("contracts", () => {
  const goalRow = { id: "g1", description: "Stay sober", target_date: "2026-12-01", achieved_date: null, goal_steps: [
    { id: "s3", text: "Third", status: "Completed", sort: 3 }, { id: "s1", text: "First", status: "Completed", sort: 1 }, { id: "s2", text: "Second", status: "bogus", sort: 2 }] };
  it("orders steps, defaults unknown status and computes progress", () => {
    const g = goalFromRow(goalRow);
    expect(g.steps.map((x) => x.text)).toEqual(["First", "Second", "Third"]);
    expect(g.steps[1]!.status).toBe("Not Started");
    expect(g.achieved).toBeNull();
    expect(stepProgress(g)).toBe(67);
  });
  it("maps a contract with its goals and date-only fields", () => {
    const c = contractFromRow({ id: "c1", name: "Recovery Plan", assigned_on: "2026-08-01", contract_goals: [{ id: "g2", description: "Done", target_date: "2026-09-30", achieved_date: "2026-09-22" }] });
    expect(c).toMatchObject({ id: "c1", name: "Recovery Plan", assigned: "2026-08-01" });
    expect(c.goals[0]).toMatchObject({ target: "2026-09-30", achieved: "2026-09-22", steps: [] });
  });
});

describe("community accounts and wallet", () => {
  it("maps enrollments with services in order", () => {
    const e = enrollmentFromRow({ id: "e1", program: "Supervision", enrollment_services: [{ id: "b", name: "Second", due: "25", sort: 2 }, { id: "a", name: "First", due: 60, sort: 1 }] });
    expect(e.services.map((x) => [x.name, x.due])).toEqual([["First", 60], ["Second", 25]]);
  });
  it("maps a card to display fields only", () => {
    const c = cardFromRow({ id: "k1", brand: "Mastercard", last4: "5100", exp: "11/27", zip: "62702", address: "12 Main St", user_id: "u", created_at: "x" });
    expect(Object.keys(c).sort()).toEqual(["address", "brand", "exp", "id", "last4", "zip"]);
    expect(cardFromRow({ id: "k", brand: "Amex" }).brand).toBe("Visa");
  });
  it("maps a payment with items and keeps card details if the card is gone", () => {
    const p = paymentFromRow({ id: "p1", paid_at: "2026-10-01T00:00:00Z", principal: "130", fee: 1.5, card_id: null, brand: "Visa", last4: "4242", auth_code: "A1", txn_id: "T1", items: [{ name: "Fee", amount: "105" }] });
    expect(p).toMatchObject({ principal: 130, fee: 1.5, brand: "Visa", last4: "4242", authCode: "A1", txnId: "T1", cardId: "" });
    expect(p.items).toEqual([{ name: "Fee", amount: 105 }]);
  });
  it("turns payments off in the persona when no gateway is connected", () => {
    const u = profileToAuthUser({ displayName: "A B", phase: "P", financialsType: "C", balance: 0 }, "a@b.c");
    expect(personaFromUser(u, null).makePaymentEnabled).toBe(true);
    expect(personaFromUser(u, null, false).makePaymentEnabled).toBe(false);
  });
});

describe("check-ins and resources", () => {
  it("maps a check-in; a missing score is 0 and anything but Verified is Review", () => {
    const c = checkinFromRow({ id: "c1", taken_at: "2026-10-30T10:00:00Z", lat: "39.78", lng: "-89.65", accuracy: 12.4, match_score: null, result: "Review" });
    expect(c).toMatchObject({ lat: 39.78, lng: -89.65, accuracy: 12, match: 0, result: "Review" });
    expect(checkinFromRow({ id: "c2", taken_at: "2026-10-30T10:00:00Z", lat: 1, lng: 2, match_score: 97, result: "Verified" })).toMatchObject({ match: 97, result: "Verified" });
    expect(checkinFromRow({ id: "c3", taken_at: "2026-10-30T10:00:00Z", lat: 1, lng: 2, result: "weird" }).result).toBe("Review");
  });
  it("maps a resource and defaults folder and type", () => {
    expect(resourceFromRow({ id: "r1", folder: "Housing", name: "Guide.docx", file_type: "Word", size_label: "1 MB" })).toEqual({ id: "r1", folder: "Housing", name: "Guide.docx", type: "Word", size: "1 MB" });
    expect(resourceFromRow({ id: "r2", name: "x" })).toMatchObject({ folder: "General", type: "PDF" });
  });
});

describe("links, profile and dropdown options", () => {
  it("maps a link and defaults the category", () => {
    expect(linkFromRow({ name: "211", category: "Community Center", url: "https://www.211.org" })).toEqual({ name: "211", category: "Community Center", url: "https://www.211.org" });
    expect(linkFromRow({ name: "x", url: "https://x.org" }).category).toBe("General");
  });
  it("builds a profile from staff-entered details and leaves gaps empty", () => {
    const p = profileFromRow({ client_code: "TX-9", date_of_birth: "1991-03-14", phone: "555-0100", case_manager: "Officer Miller", program_start: "2026-08-04", emergency_name: "Maria", emergency_relation: "Sister" }, "jane@x.org");
    expect(p).toMatchObject({ clientId: "TX-9", dob: "March 14, 1991", phone: "555-0100", caseManager: "Officer Miller", startDate: "August 4, 2026" });
    expect(p.email).toBe("jane@x.org"); // falls back to the sign-in email
    expect(p.address).toBe(""); expect(p.counselor).toBe(""); expect(p.expectedEnd).toBe("");
    expect(p.emergency).toEqual({ name: "Maria", relation: "Sister", phone: "" });
  });
  it("gives a blank profile (all 'Not on file') when staff have entered nothing", () => {
    const p = profileFromRow(null, "jane@x.org");
    expect([p.dob, p.phone, p.facility, p.caseManager, p.emergency.name, p.clientId]).toEqual(["", "", "", "", "", ""]);
    expect(p.email).toBe("jane@x.org");
  });
  it("groups wizard options by kind in staff order", () => {
    const o = agendaOptionsFromRows([{ kind: "purpose", label: "B", sort: 2 }, { kind: "purpose", label: "A", sort: 1 }, { kind: "driver", label: "D1", sort: 1 }, { kind: "transport", label: "Walk", sort: 1 }]);
    expect(o).toEqual({ purposes: ["A", "B"], transports: ["Walk"], drivers: ["D1"], vehicles: [] });
  });
});

describe("check-in advisory", () => {
  it("carries the device-check hint through, and leaves it out when absent", () => {
    const withHint = checkinFromRow({ id: "c1", taken_at: "2026-10-30T10:00:00Z", lat: 1, lng: 2, result: "Review", advisory_status: "match", advisory_score: 93 });
    expect(withHint.advisory).toEqual({ status: "match", score: 93 });
    expect(withHint.result).toBe("Review"); // the hint never changes the official result
    expect(withHint.match).toBe(0);
    expect(checkinFromRow({ id: "c2", taken_at: "2026-10-30T10:00:00Z", lat: 1, lng: 2, advisory_status: "no_face", advisory_score: null }).advisory).toEqual({ status: "no_face", score: null });
    expect(checkinFromRow({ id: "c3", taken_at: "2026-10-30T10:00:00Z", lat: 1, lng: 2 }).advisory).toBeUndefined();
  });
});
