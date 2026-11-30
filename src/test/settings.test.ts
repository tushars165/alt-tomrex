import { beforeEach, describe, expect, it } from "vitest";
import {
  APPEARANCE_KEY, DEFAULT_APPEARANCE, DEFAULT_PREFS, TOPICS, applyAppearance, effectiveDefaultCard, setPrefsSyncer, setAppearanceSyncer, getPrefs, isDark, parseAppearance, parsePrefs, setAppearance, setPrefs,
} from "@/lib/settings";
import { NAV_ITEMS, PERSONAS, navGroups, visibleNav } from "@/lib/personas";

beforeEach(() => { localStorage.clear(); document.documentElement.className = ""; document.documentElement.removeAttribute("data-text-size"); });

describe("appearance", () => {
  it("defaults to light and ignores junk values", () => {
    expect(parseAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance({ mode: "neon", textSize: 5, reduceMotion: "yes" })).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance({ mode: "dark", textSize: "large", reduceMotion: true })).toEqual({ mode: "dark", textSize: "large", reduceMotion: true });
  });
  it("resolves system mode from the OS preference", () => {
    expect(isDark("system", true)).toBe(true);
    expect(isDark("system", false)).toBe(false);
    expect(isDark("light", true)).toBe(false);
    expect(isDark("dark", false)).toBe(true);
  });
  it("applies the dark class and data attributes to the document", () => {
    applyAppearance({ mode: "dark", textSize: "large", reduceMotion: true }, document, false);
    const el = document.documentElement;
    expect(el.classList.contains("dark")).toBe(true);
    expect(el.dataset["textSize"]).toBe("large");
    expect(el.dataset["reduceMotion"]).toBe("true");
    applyAppearance({ mode: "light", textSize: "normal", reduceMotion: false }, document, true);
    expect(el.classList.contains("dark")).toBe(false);
  });
  it("persists the choice and applies it", () => {
    setAppearance({ mode: "dark", textSize: "normal", reduceMotion: false });
    expect(JSON.parse(localStorage.getItem(APPEARANCE_KEY)!).mode).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});

describe("preferences", () => {
  it("fills missing fields from the defaults", () => {
    expect(parsePrefs(undefined)).toEqual(DEFAULT_PREFS);
    const p = parsePrefs({ marketing: { channels: { sms: true } } });
    expect(p.marketing.channels).toEqual({ email: true, sms: true, push: true });
    expect(Object.keys(p.marketing.topics)).toEqual(TOPICS.map((t) => t.id));
  });
  it("rejects invalid frequency, non-boolean flags and blank or long nicknames", () => {
    const p = parsePrefs({ marketing: { frequency: "hourly", topics: { tips: "yes" } }, nicknames: { a: "  Work  ", b: "  ", c: "x".repeat(50), d: 7 } });
    expect(p.marketing.frequency).toBe("instant");
    expect(p.nicknames).toEqual({ a: "Work", c: "x".repeat(30) });
  });
  it("keeps each user's preferences separate", () => {
    setPrefs("jdoe", { ...DEFAULT_PREFS, nicknames: { c1: "Mine" } });
    expect(getPrefs("jdoe").nicknames).toEqual({ c1: "Mine" });
    expect(getPrefs("someone-else").nicknames).toEqual({});
  });
  it("only honours a default card that still exists", () => {
    const prefs = { ...DEFAULT_PREFS, payments: { ...DEFAULT_PREFS.payments, defaultCardId: "c2" } };
    expect(effectiveDefaultCard(prefs, ["c1", "c2"])).toBe("c2");
    expect(effectiveDefaultCard(prefs, ["c1"])).toBeNull();
    expect(effectiveDefaultCard(DEFAULT_PREFS, ["c1"])).toBeNull();
  });
});

describe("settings navigation", () => {
  it("is available to every persona and sits in its own group", () => {
    for (const id of Object.keys(PERSONAS) as (keyof typeof PERSONAS)[]) {
      expect(visibleNav(PERSONAS[id]).map((i) => i.slug)).toContain("settings");
      const g = navGroups(visibleNav(PERSONAS[id])).find((x) => x.items.some((i) => i.slug === "settings"));
      expect(g?.label).toBe("Account");
    }
    expect(NAV_ITEMS.find((i) => i.slug === "settings")?.title).toBe("Settings");
  });
});

describe("preferences account sync", () => {
  it("passes saved changes to the account syncer", () => {
    const calls: [string, unknown][] = [];
    setPrefsSyncer((user, prefs) => calls.push([user, prefs]));
    const next = { ...DEFAULT_PREFS, nicknames: { c1: "Work" } };
    setPrefs("sync-user", next);
    expect(calls).toEqual([["sync-user", next]]);
    expect(getPrefs("sync-user").nicknames).toEqual({ c1: "Work" });
    setPrefsSyncer(null);
  });
  it("does not write back values that were just loaded from the account", () => {
    const calls: unknown[] = [];
    setPrefsSyncer(() => calls.push(1));
    setPrefs("loaded-user", { ...DEFAULT_PREFS, nicknames: { c2: "From server" } }, false);
    expect(calls).toEqual([]);
    expect(getPrefs("loaded-user").nicknames).toEqual({ c2: "From server" });
    setPrefsSyncer(null);
  });
  it("still saves on this device when no syncer is registered (demo mode)", () => {
    setPrefsSyncer(null);
    setPrefs("local-user", { ...DEFAULT_PREFS, nicknames: { c3: "Local" } });
    expect(getPrefs("local-user").nicknames).toEqual({ c3: "Local" });
  });
});

describe("appearance account sync", () => {
  it("passes appearance changes to the syncer and applies them", () => {
    const calls: unknown[] = [];
    setAppearanceSyncer((a) => calls.push(a));
    const next = { mode: "dark" as const, textSize: "large" as const, reduceMotion: true };
    setAppearance(next);
    expect(calls).toEqual([next]);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    setAppearanceSyncer(null);
  });
  it("does not write back an appearance just loaded from the account, but still applies it", () => {
    const calls: unknown[] = [];
    setAppearanceSyncer((a) => calls.push(a));
    setAppearance({ mode: "light", textSize: "normal", reduceMotion: false }, false);
    expect(calls).toEqual([]);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    setAppearanceSyncer(null);
  });
});
