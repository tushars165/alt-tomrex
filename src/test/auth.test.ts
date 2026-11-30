import { describe, expect, it } from "vitest";
import { allowSignup, resolveAuthMode } from "@/lib/auth-mode";
import { profileToAuthUser } from "@/features/auth/profile-map";
import { personaFromUser } from "@/lib/session";

const supa = { VITE_SUPABASE_URL: "https://x.supabase.co", VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x" };

describe("auth mode", () => {
  it("uses Supabase when its URL and key are present", () => {
    expect(resolveAuthMode(supa)).toBe("supabase");
  });
  it("falls back to demo without Supabase keys", () => {
    expect(resolveAuthMode({})).toBe("demo");
    expect(resolveAuthMode({ VITE_SUPABASE_URL: "https://x.supabase.co" })).toBe("demo");
  });
  it("can force demo mode even when Supabase is configured", () => {
    expect(resolveAuthMode({ ...supa, VITE_DEMO_MODE: "true" })).toBe("demo");
  });
  it("prefers the legacy API when its URL is set", () => {
    expect(resolveAuthMode({ ...supa, VITE_API_BASE_URL: "https://api" })).toBe("api");
  });
  it("allows sign-up unless switched off", () => {
    expect(allowSignup({})).toBe(true);
    expect(allowSignup({ VITE_ALLOW_SIGNUP: "false" })).toBe(false);
  });
});

describe("profile to app user", () => {
  it("maps a residential profile", () => {
    const u = profileToAuthUser({ displayName: "Jane Q Public", phase: "Phase 2", financialsType: "R", balance: 0 }, "jane@x.com");
    expect([u.FirstName, u.LastName, u.PhaseDesc, u.FinancialsType]).toEqual(["Jane", "Q Public", "Phase 2", "R"]);
    expect(personaFromUser(u, null).id).toBe("resident");
  });
  it("maps a community profile with community feature flags", () => {
    const u = profileToAuthUser({ displayName: "Sam", phase: "Phase 1", financialsType: "C", balance: 0 }, "sam@x.com");
    const p = personaFromUser(u, null);
    expect(p.id).toBe("community");
    expect(p.enableAgendaRequests).toBe("N");
    expect(p.walletEnabled).toBe(true);
  });
  it("falls back to the email name when there is no profile", () => {
    const u = profileToAuthUser(null, "pat.lee@x.com");
    expect(u.FirstName).toBe("pat.lee");
    expect(u.FinancialsType).toBe("R");
  });
});
