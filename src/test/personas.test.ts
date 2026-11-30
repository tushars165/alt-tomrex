import { describe, expect, it } from "vitest";
import { PERSONAS, passwordStrength, validatePassword, visibleNav } from "@/lib/personas";

const slugs = (id: keyof typeof PERSONAS) => visibleNav(PERSONAS[id]).map((i) => i.slug);

describe("persona rules", () => {
  it("hides Wallet for residential clients", () => {
    expect(slugs("resident")).not.toContain("wallet");
    expect(slugs("community")).toContain("wallet");
  });
  it("hides Positive Incidents when not enabled", () => {
    expect(slugs("community")).not.toContain("positive-incidents");
    expect(slugs("resident")).toContain("positive-incidents");
  });
  it("staff impersonation disables payments", () => {
    expect(PERSONAS.staff.makePaymentEnabled).toBe(false);
  });
  it("password needs 6+ chars and must match", () => {
    expect(validatePassword("12345", "12345")).not.toBeNull();
    expect(validatePassword("123456", "123457")).not.toBeNull();
    expect(validatePassword("123456", "123456")).toBeNull();
  });
});

describe("password strength", () => {
  it("scores length and character variety from 0 to 4", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("abc")).toBe(1);
    expect(passwordStrength("abcdef")).toBe(1);
    expect(passwordStrength("abcdefghij")).toBe(2);
    expect(passwordStrength("Abcdefghi1")).toBe(3);
    expect(passwordStrength("Abcdefg1!x")).toBe(4);
  });
});
