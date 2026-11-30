import { describe, expect, it } from "vitest";
import { NAV_ITEMS, PERSONAS, navGroups, visibleNav } from "@/lib/personas";
import { markUnread, notificationSlug, taskPriorities } from "@/lib/shell";
import type { Reminder } from "@/lib/portal-data";

const DAY = 86400000;
const NOW = new Date("2026-10-30T12:00:00Z").getTime();
const rem = (id: string, offsetDays: number, completed = false): Reminder => ({
  id, title: id, due: new Date(NOW + offsetDays * DAY).toISOString(), completed,
});

describe("nav groups", () => {
  it("places every visible destination in exactly one group", () => {
    for (const id of Object.keys(PERSONAS) as (keyof typeof PERSONAS)[]) {
      const visible = visibleNav(PERSONAS[id]).map((i) => i.slug).sort();
      const grouped = navGroups(visibleNav(PERSONAS[id])).flatMap((g) => g.items.map((i) => i.slug)).sort();
      expect(grouped).toEqual(visible);
    }
  });
  it("keeps persona visibility rules inside groups", () => {
    const slugs = (id: keyof typeof PERSONAS) => navGroups(visibleNav(PERSONAS[id])).flatMap((g) => g.items.map((i) => i.slug));
    expect(slugs("resident")).not.toContain("wallet");
    expect(slugs("resident")).toContain("financials");
    expect(slugs("community")).not.toContain("positive-incidents");
    expect(slugs("community")).toContain("community-financials");
  });
  it("covers every nav item so none is dropped from the menu", () => {
    const grouped = navGroups(NAV_ITEMS).flatMap((g) => g.items.map((i) => i.slug));
    expect(grouped.sort()).toEqual(NAV_ITEMS.map((i) => i.slug).sort());
  });
});

describe("notification links", () => {
  it("routes by topic", () => {
    expect(notificationSlug("Message from case manager", { financialsType: "R" })).toBe("messages");
    expect(notificationSlug("Attended CBT group", { financialsType: "R" })).toBe("agendas");
    expect(notificationSlug("Signed facility agreement", { financialsType: "R" })).toBe("contracts");
    expect(notificationSlug("New sanction imposed", { financialsType: "R" })).toBe("sanctions");
  });
  it("sends money topics to the persona's accounts page", () => {
    expect(notificationSlug("Deposit posted $50.00", { financialsType: "R" })).toBe("financials");
    expect(notificationSlug("Deposit posted $50.00", { financialsType: "C" })).toBe("community-financials");
  });
  it("returns null when nothing matches", () => {
    expect(notificationSlug("Something happened", { financialsType: "R" })).toBeNull();
  });
});

describe("unread state", () => {
  const items = [{ id: "a", at: "2026-10-28" }, { id: "b", at: "2026-10-30" }, { id: "c", at: "2026-10-29" }];
  it("marks the newest N as unread", () => {
    const out = markUnread(items, 2);
    expect(out.map((n) => [n.id, n.unread])).toEqual([["b", true], ["c", true], ["a", false]]);
  });
  it("marks nothing unread at zero and tolerates a count above the list size", () => {
    expect(markUnread(items, 0).every((n) => !n.unread)).toBe(true);
    expect(markUnread(items, 99).every((n) => n.unread)).toBe(true);
  });
});

describe("task priorities", () => {
  it("splits overdue from due soon, soonest first, ignoring completed and far-off tasks", () => {
    const out = taskPriorities([rem("far", 20), rem("soon2", 5), rem("late", -2), rem("done", -1, true), rem("soon1", 1)], NOW);
    expect(out.overdue.map((r) => r.id)).toEqual(["late"]);
    expect(out.dueSoon.map((r) => r.id)).toEqual(["soon1", "soon2"]);
  });
});
