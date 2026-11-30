import { describe, expect, it } from "vitest";
import { PERSONAS, visibleNav } from "@/lib/personas";
import { ledger, mask, validateAmounts, validateNewCard } from "@/lib/finance";

describe("finance rules", () => {
  it("minimum payment is $5.00", () => {
    expect(validateAmounts({ a: 4.99 })).not.toBeNull();
    expect(validateAmounts({})).not.toBeNull();
    expect(validateAmounts({ a: 5 })).toBeNull();
  });
  it("ledger computes running balance", () => {
    const rows = ledger([
      { id: "1", date: "2026-01-01", description: "", debit: 0, credit: 100 },
      { id: "2", date: "2026-01-02", description: "", debit: 30.25, credit: 0 },
    ]);
    expect(rows.map((r) => r.balance)).toEqual([100, 69.75]);
  });
  it("masks card numbers", () => { expect(mask("1234")).toBe("**** **** **** 1234"); });
  it("validates new cards", () => {
    const now = new Date(2026, 9, 1);
    expect(validateNewCard({ number: "4242 4242 4242 4242", exp: "12/28", cvv: "123", zip: "62701" }, now)).toBeNull();
    expect(validateNewCard({ number: "4242 4242 4242 4241", exp: "12/28", cvv: "123", zip: "62701" }, now)).not.toBeNull();
    expect(validateNewCard({ number: "4242 4242 4242 4242", exp: "01/25", cvv: "123", zip: "62701" }, now)).not.toBeNull();
  });
  it("account views follow financials type", () => {
    const r = visibleNav(PERSONAS.resident).map((i) => i.slug);
    const c = visibleNav(PERSONAS.community).map((i) => i.slug);
    expect(r).toContain("financials"); expect(r).not.toContain("community-financials");
    expect(c).toContain("community-financials"); expect(c).not.toContain("financials");
  });
});
