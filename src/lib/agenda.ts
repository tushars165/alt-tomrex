import { useSyncExternalStore } from "react";

export const DAY = 86400000;
export let PURPOSES: string[] = ["Employment", "Medical", "Court", "Religious", "Education"];
export let TRANSPORTS: string[] = ["Personal Vehicle", "Facility Driver", "Public Transit", "Walk"];
export type Transport = string;
export type Status = "Approved" | "Pending" | "Denied";

export let DRIVERS = ["Facility Driver — R. Alvarez", "Facility Driver — T. Nguyen", "Sponsor — Mary Doe"];
export let VEHICLES = ["2016 Honda Civic (ABC-1234)", "2019 Ford F-150 (XYZ-9876)"];
export let DESTINATIONS = [
  { id: "d1", name: "Riverside Logistics", address: "1200 Riverside Dr, Springfield, IL 62701" },
  { id: "d2", name: "St. Mary's Clinic", address: "45 Oak St, Springfield, IL 62702" },
  { id: "d3", name: "County Courthouse", address: "200 S 9th St, Springfield, IL 62701" },
  { id: "d4", name: "Grace Community Church", address: "88 Elm Ave, Springfield, IL 62703" },
  { id: "d5", name: "Lincoln Land Community College", address: "5250 Shepherd Rd, Springfield, IL 62794" },
];

/** Facility rules used by the review step. */
export const CURFEW_HOUR = 22;
export const PHASE_MAX_HOURS = 10;

export interface Stop { destinationId: string; activityStart: string; activityEnd: string; travelMinutes: number }
export interface Leg { mode: Transport | ""; driver: string; vehicle: string }
export interface LogEntry { at: string; by: string; action: string }
export interface Agenda {
  id: string; type: string; start: string; end: string; status: Status;
  outbound: Leg; returnLeg: Leg; destinations: string[]; comments: string; logs: LogEntry[];
}

export const needsDriver = (m: Transport | "") => /driver/i.test(m);
export const needsVehicle = (m: Transport | "") => /vehicle|personal/i.test(m);

/** Replaces dropdown options with values loaded from the server. */
export function setWizardOptions(o: { purposes: string[]; transports: string[]; drivers: string[]; vehicles: string[]; destinations: { id: string; name: string; address: string }[] }) {
  if (o.purposes.length) PURPOSES = o.purposes;
  if (o.transports.length) TRANSPORTS = o.transports;
  if (o.drivers.length) DRIVERS = o.drivers;
  if (o.vehicles.length) VEHICLES = o.vehicles;
  if (o.destinations.length) DESTINATIONS = o.destinations;
}

const at = (offsetDays: number, h: number, m = 0) => {
  const d = new Date(Date.now() + offsetDays * DAY); d.setHours(h, m, 0, 0); return d.toISOString();
};
const leg = (mode: Transport, driver = "", vehicle = ""): Leg => ({ mode, driver, vehicle });
const seed = (id: string, type: string, day: number, sh: number, eh: number, status: Status, mode: Transport, dests: string[]): Agenda => ({
  id, type, start: at(day, sh), end: at(day, eh), status, outbound: leg(mode), returnLeg: leg(mode), destinations: dests, comments: "",
  logs: [
    { at: at(day - 3, 10), by: "John Doe", action: "Request created" },
    ...(status === "Pending" ? [] : [{ at: at(day - 2, 14), by: "Officer Miller", action: `Request ${status.toLowerCase()}` }]),
  ],
});

let agendas: Agenda[] = [
  seed("g1", "Employment", -5, 8, 17, "Approved", "Public Transit", ["Riverside Logistics"]),
  seed("g2", "Medical", -2, 13, 15, "Approved", "Facility Driver", ["St. Mary's Clinic"]),
  seed("g3", "Employment", 0, 13, 18, "Approved", "Public Transit", ["Riverside Logistics"]),
  seed("g4", "Religious", 1, 9, 12, "Pending", "Walk", ["Grace Community Church"]),
  seed("g5", "Court", 2, 8, 11, "Denied", "Facility Driver", ["County Courthouse"]),
  seed("g6", "Education", 3, 17, 20, "Pending", "Personal Vehicle", ["Lincoln Land Community College"]),
  seed("g7", "Employment", 12, 8, 17, "Approved", "Public Transit", ["Riverside Logistics"]),
];
const DEMO_AGENDAS = agendas;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const useAgendas = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => agendas, () => agendas);
export const getAgendas = () => agendas;
/** Puts the built-in demo agendas back (used when the backend table is not set up yet). */
export const restoreDemoAgendas = () => replaceAgendas(DEMO_AGENDAS);

/** Replaces the working copy with rows loaded from the backend (skipped when nothing changed, to avoid re-render loops). */
export function replaceAgendas(list: Agenda[]) {
  if (JSON.stringify(list) === JSON.stringify(agendas)) return;
  agendas = list; emit();
}

export function overlaps(start: Date, end: Date, ignoreId?: string, list = agendas): Agenda | undefined {
  return list.find((a) => a.id !== ignoreId && a.status !== "Denied"
    && new Date(a.start) < end && new Date(a.end) > start);
}

export function addAgenda(a: Omit<Agenda, "id" | "logs" | "status">, by: string): Agenda {
  const created: Agenda = { ...a, id: `g${Date.now()}`, status: "Pending", logs: [{ at: new Date().toISOString(), by, action: "Request created" }] };
  agendas = [...agendas, created]; emit(); return created;
}
export function updateAgenda(id: string, patch: Partial<Agenda>, by: string, action: string) {
  agendas = agendas.map((a) => a.id !== id ? a : { ...a, ...patch, logs: [...a.logs, { at: new Date().toISOString(), by, action }] });
  emit();
}

/** Copy a past approved leave to a new date, keeping times of day. Returns an error string or the new agenda. */
export function copyAgenda(id: string, newDate: Date, by: string): string | Agenda {
  const src = agendas.find((a) => a.id === id);
  if (!src || src.status !== "Approved") return "Only approved leaves can be copied.";
  const s = new Date(src.start), e = new Date(src.end);
  const start = new Date(newDate); start.setHours(s.getHours(), s.getMinutes(), 0, 0);
  const end = new Date(start.getTime() + (e.getTime() - s.getTime()));
  if (start.getTime() <= Date.now()) return "The new date must be in the future.";
  const clash = overlaps(start, end);
  if (clash) return `Overlaps with ${clash.type} agenda on ${start.toLocaleDateString()}.`;
  const { id: _i, logs: _l, status: _s, ...rest } = src;
  const created = addAgenda({ ...rest, start: start.toISOString(), end: end.toISOString() }, by);
  created.logs[0]!.action = `Copied from agenda ${src.id}`;
  return created;
}

export const canEdit = (a: Agenda, now = Date.now()) =>
  (a.status === "Pending" || a.status === "Denied") && new Date(a.start).getTime() > now;

export function inRangeBounds(d: Date, now = new Date()) {
  const min = new Date(now); min.setHours(0, 0, 0, 0); min.setTime(min.getTime() - 7 * DAY);
  const max = new Date(now); max.setHours(23, 59, 59, 999); max.setTime(max.getTime() + 30 * DAY);
  return d >= min && d <= max;
}

// ---------- Wizard ----------
export interface WizardData {
  purpose: string; departure: string; outboundMinutes: number; outbound: Leg;
  first: Stop; stops: Stop[]; intermediateMinutes: number; returnLeg: Leg; returnMinutes: number; comments: string;
}
export const emptyWizard = (): WizardData => ({
  purpose: "", departure: "", outboundMinutes: 30, outbound: { mode: "", driver: "", vehicle: "" },
  first: { destinationId: "", activityStart: "", activityEnd: "", travelMinutes: 0 }, stops: [],
  intermediateMinutes: 15, returnLeg: { mode: "", driver: "", vehicle: "" }, returnMinutes: 30, comments: "",
});

/** Combine departure date with an "HH:MM" time. */
export function atTime(departure: string, hhmm: string): Date {
  const d = new Date(departure); const [h, m] = hhmm.split(":").map(Number);
  d.setHours(h ?? 0, m ?? 0, 0, 0); return d;
}

/** Expected return arrival: last activity end + intermediate travel per extra stop + return buffer. */
export function computeArrival(w: WizardData): Date | null {
  if (!w.departure || !w.first.activityEnd) return null;
  const ends = [w.first, ...w.stops].map((s) => atTime(w.departure, s.activityEnd).getTime());
  const last = Math.max(...ends);
  return new Date(last + w.returnMinutes * 60000);
}

/** Latest time the leave is known to run to once `step` is filled in: departure, then activity ends, then return travel. */
function knownEnd(step: number, w: WizardData): Date | null {
  if (!w.departure) return null;
  const dep = new Date(w.departure);
  if (step < 3) return dep;
  const ends = (step >= 4 ? [w.first, ...w.stops] : [w.first]).filter((s) => s.activityEnd).map((s) => atTime(w.departure, s.activityEnd).getTime());
  if (!ends.length) return dep;
  return new Date(Math.max(...ends) + (step >= 7 ? w.returnMinutes * 60000 : 0));
}

const when = (d: Date) => d.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const clock = (d: Date) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Earliest the first activity can start (departure + outbound travel), as "HH:MM"; null if it's already fine. */
export function earliestActivityStart(w: WizardData): string | null {
  if (!w.departure || !w.first.activityStart) return null;
  const arrive = new Date(new Date(w.departure).getTime() + w.outboundMinutes * 60000);
  return atTime(w.departure, w.first.activityStart) < arrive ? hhmm(arrive) : null;
}

/**
 * Phase-hours, curfew and overlap checks on the schedule entered so far, so they are
 * reported on the step that causes them instead of only at review. The known end only
 * grows as later steps are filled in, so anything flagged here would also fail review.
 * Each message ends with the times that would fit.
 */
export function scheduleIssue(step: number, w: WizardData): string | null {
  const end = knownEnd(step, w);
  if (!end) return null;
  const dep = new Date(w.departure);
  const curfew = new Date(dep); curfew.setHours(CURFEW_HOUR, 0, 0, 0);
  // Latest the leave may end: whichever comes first of the phase-hours limit and curfew.
  const latest = new Date(Math.min(dep.getTime() + PHASE_MAX_HOURS * 3600000, curfew.getTime()));
  const lastActivity = new Date(end.getTime() - (step >= 7 ? w.returnMinutes * 60000 : 0));
  const fix = () => {
    if (step < 3) return `Choose a departure before ${CURFEW_HOUR}:00.`;
    if (step < 7) return `Make your last activity end by ${clock(latest)} or earlier, and leave time for the trip back.`;
    const room = Math.floor((latest.getTime() - lastActivity.getTime()) / 60000);
    return room >= 0
      ? `Keep return travel to ${room} min or less, or end your last activity earlier.`
      : `End your last activity before ${clock(latest)}; even with no return travel it runs too late.`;
  };

  const hours = (end.getTime() - dep.getTime()) / 3600000;
  if (hours > PHASE_MAX_HOURS) {
    return `${step >= 7 ? "Including return travel, the leave" : "The leave"} runs ${hours.toFixed(1)} hours (${clock(dep)} – ${clock(end)}); your phase allows at most ${PHASE_MAX_HOURS} hours. ${fix()}`;
  }
  if (end > curfew) return `${step < 3 ? "Departure" : step >= 7 ? "Your return" : "The activity end"} at ${clock(end)} is after the ${CURFEW_HOUR}:00 curfew. ${fix()}`;
  const clash = overlaps(dep, end);
  if (clash) {
    const cs = new Date(clash.start), ce = new Date(clash.end);
    const hint = cs > dep ? `Be back by ${clock(cs)}, depart after ${when(ce)}, or choose another day.` : `Depart after ${when(ce)} or choose another day.`;
    return `This overlaps your ${clash.type} agenda (${when(cs)} – ${when(ce)}). ${hint}`;
  }
  return null;
}

/** Stops run in time order after the first destination; each must start once the one before it has ended. */
export function stopOrderIssue(w: WizardData): string | null {
  const all = [w.first, ...w.stops];
  for (let i = 1; i < all.length; i++) {
    const prev = all[i - 1]!, cur = all[i]!;
    if (cur.activityStart < prev.activityEnd) {
      return `${destName(cur.destinationId)} starts at ${clock(atTime(w.departure, cur.activityStart))}, before ${destName(prev.destinationId)} ends at `
        + `${clock(atTime(w.departure, prev.activityEnd))}. Change one of the times so the stops don't overlap.`;
    }
  }
  return null;
}

/** Adds or replaces a stop (index -1 adds) and keeps stops in time order, so a stop can go in between others. */
export function placeStop(stops: Stop[], stop: Stop, index: number): Stop[] {
  const next = index === -1 ? [...stops, stop] : stops.map((s, i) => (i === index ? stop : s));
  return next.sort((a, b) => a.activityStart.localeCompare(b.activityStart));
}

const legOk = (l: Leg) => !!l.mode && (!needsDriver(l.mode) || !!l.driver) && (!needsVehicle(l.mode) || !!l.vehicle);

export function validateStep(step: number, w: WizardData): string | null {
  switch (step) {
    case 0:
      if (!w.purpose) return "Choose a purpose.";
      if (!w.departure) return "Choose a departure date and time.";
      if (new Date(w.departure).getTime() <= Date.now()) return "Departure must be in the future.";
      return scheduleIssue(0, w);
    case 1: return w.outboundMinutes >= 0 && w.outboundMinutes <= 180 ? null : "Travel time must be 0–180 minutes.";
    case 2: return legOk(w.outbound) ? null : "Choose a transport mode and any required driver or vehicle.";
    case 3: {
      if (!w.first.destinationId) return "Choose a destination.";
      if (!w.first.activityStart || !w.first.activityEnd) return "Enter the activity start and end time.";
      if (w.first.activityEnd <= w.first.activityStart) return "Activity must end after it starts.";
      const earliest = earliestActivityStart(w);
      if (earliest) {
        const dep = new Date(w.departure), arrive = atTime(w.departure, earliest);
        return `The activity starts at ${clock(atTime(w.departure, w.first.activityStart))}, but you can't get there before ${clock(arrive)} `
          + `(departure ${clock(dep)} + ${w.outboundMinutes} min travel). Start the activity at ${clock(arrive)} or later, or choose an earlier departure.`;
      }
      return scheduleIssue(3, w);
    }
    case 4: {
      if (!w.stops.every((s) => s.destinationId && s.activityStart && s.activityEnd > s.activityStart)) return "Each stop needs a destination and a valid time window.";
      return stopOrderIssue(w) ?? scheduleIssue(4, w);
    }
    case 5: return w.intermediateMinutes >= 0 && w.intermediateMinutes <= 120 ? null : "Travel time must be 0–120 minutes.";
    case 6: return legOk(w.returnLeg) ? null : "Choose a return transport mode and any required driver or vehicle.";
    case 7: return w.returnMinutes >= 0 && w.returnMinutes <= 180 ? scheduleIssue(7, w) : "Travel time must be 0–180 minutes.";
    case 8: return computeArrival(w) ? null : "Arrival time could not be calculated.";
    case 9: return w.comments.length <= 500 ? null : "Comments must be 500 characters or fewer.";
    default: return null;
  }
}

/** Final checks: phase hours limit and curfew. */
export function reviewIssues(w: WizardData): string[] {
  const issues: string[] = [];
  const arrival = computeArrival(w);
  if (!arrival || !w.departure) return ["Incomplete request."];
  const hours = (arrival.getTime() - new Date(w.departure).getTime()) / 3600000;
  if (hours > PHASE_MAX_HOURS) issues.push(`Leave is ${hours.toFixed(1)} hours; your phase allows at most ${PHASE_MAX_HOURS} hours.`);
  const curfew = new Date(w.departure); curfew.setHours(CURFEW_HOUR, 0, 0, 0);
  if (arrival > curfew) issues.push(`Return at ${arrival.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} is after the ${CURFEW_HOUR}:00 curfew.`);
  if (overlaps(new Date(w.departure), arrival)) issues.push("This request overlaps an existing agenda.");
  return issues;
}

export const destName = (id: string) => DESTINATIONS.find((d) => d.id === id)?.name ?? "";
