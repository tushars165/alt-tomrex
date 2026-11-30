import { describe, expect, it } from "vitest";
import { DAY, canEdit, computeArrival, copyAgenda, earliestActivityStart, emptyWizard, placeStop, stopOrderIssue, getAgendas, inRangeBounds, reviewIssues, validateStep, type Agenda } from "@/lib/agenda";

const future = (days: number, h: number) => { const d = new Date(Date.now() + days * DAY); d.setHours(h, 0, 0, 0); return d; };
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

describe("agenda rules", () => {
  it("edit allowed only for Pending/Denied with future departure", () => {
    const base = { start: future(2, 9).toISOString() } as Agenda;
    expect(canEdit({ ...base, status: "Pending" })).toBe(true);
    expect(canEdit({ ...base, status: "Denied" })).toBe(true);
    expect(canEdit({ ...base, status: "Approved" })).toBe(false);
    expect(canEdit({ ...base, status: "Pending", start: future(-1, 9).toISOString() })).toBe(false);
  });
  it("date range bounds are -7 to +30 days", () => {
    expect(inRangeBounds(new Date(Date.now() - 8 * DAY))).toBe(false);
    expect(inRangeBounds(new Date(Date.now() + 29 * DAY))).toBe(true);
    expect(inRangeBounds(new Date(Date.now() + 32 * DAY))).toBe(false);
  });
  it("copy rejects overlapping schedule", () => {
    const past = getAgendas().find((a) => a.id === "g1")!;
    const clashDay = new Date(getAgendas().find((a) => a.id === "g7")!.start);
    expect(typeof copyAgenda(past.id, clashDay, "John Doe")).toBe("string");
    expect(typeof copyAgenda(past.id, future(20, 0), "John Doe")).toBe("object");
  });
  it("arrival = last activity end + return travel; curfew and phase hours flagged", () => {
    const w = { ...emptyWizard(), departure: local(future(25, 8)), returnMinutes: 30,
      first: { destinationId: "d1", activityStart: "09:00", activityEnd: "21:45", travelMinutes: 0 } };
    expect(computeArrival(w)!.getHours()).toBe(22);
    expect(computeArrival(w)!.getMinutes()).toBe(15);
    const issues = reviewIssues(w).join(" ");
    expect(issues).toMatch(/curfew/);
    expect(issues).toMatch(/at most 10 hours/);
  });
  it("hours and curfew are flagged on the step that causes them, not only at review", () => {
    const base = { ...emptyWizard(), purpose: "Court", departure: local(future(25, 8)), outboundMinutes: 0 };
    const long = { ...base, first: { destinationId: "d1", activityStart: "09:00", activityEnd: "19:00", travelMinutes: 0 } };
    expect(validateStep(3, long)).toMatch(/at most 10 hours/);
    const ok = { ...base, first: { destinationId: "d1", activityStart: "09:00", activityEnd: "17:30", travelMinutes: 0 } };
    expect(validateStep(3, ok)).toBeNull();
    expect(validateStep(7, { ...ok, returnMinutes: 60 })).toMatch(/Including return travel.*10\.5 hours.*Keep return travel to 30 min or less/);
    expect(validateStep(7, { ...ok, returnMinutes: 30 })).toBeNull();
    const late = { ...emptyWizard(), purpose: "Court", departure: local(future(25, 14)), outboundMinutes: 0,
      first: { destinationId: "d1", activityStart: "15:00", activityEnd: "22:30", travelMinutes: 0 } };
    expect(validateStep(3, late)).toMatch(/curfew/);
  });
  it("activity starting before arrival suggests the earliest workable start", () => {
    const w = { ...emptyWizard(), purpose: "Court", departure: local(future(25, 9)), outboundMinutes: 30,
      first: { destinationId: "d1", activityStart: "09:15", activityEnd: "11:00", travelMinutes: 0 } };
    expect(earliestActivityStart(w)).toBe("09:30");
    expect(validateStep(3, w)).toMatch(/can't get there before 9:30.*\+ 30 min travel/);
    expect(earliestActivityStart({ ...w, first: { ...w.first, activityStart: "09:30" } })).toBeNull();
  });
  it("step 0 requires purpose and future departure", () => {
    expect(validateStep(0, emptyWizard())).not.toBeNull();
    expect(validateStep(0, { ...emptyWizard(), purpose: "Court", departure: local(future(2, 9)) })).toBeNull();
  });
});

describe("return or add stop", () => {
  const stop = (destinationId: string, activityStart: string, activityEnd: string) => ({ destinationId, activityStart, activityEnd, travelMinutes: 0 });
  it("keeps stops in time order, so a new stop can go in between", () => {
    const stops = placeStop([stop("a", "13:00", "14:00"), stop("c", "17:00", "18:00")], stop("b", "15:00", "16:00"), -1);
    expect(stops.map((s) => s.destinationId)).toEqual(["a", "b", "c"]);
    expect(placeStop(stops, stop("c", "12:00", "12:30"), 2).map((s) => s.destinationId)).toEqual(["c", "a", "b"]);
  });
  it("flags a stop that starts before the previous one ends", () => {
    const w = { ...emptyWizard(), departure: local(future(2, 9)), first: stop("d1", "10:00", "12:00") };
    expect(stopOrderIssue({ ...w, stops: [stop("d2", "12:30", "13:00")] })).toBeNull();
    expect(stopOrderIssue({ ...w, stops: [stop("d2", "11:00", "13:00")] })).toMatch(/before .* ends/);
    expect(validateStep(4, { ...w, stops: [stop("d2", "11:00", "13:00")] })).toMatch(/overlap/);
  });
});
