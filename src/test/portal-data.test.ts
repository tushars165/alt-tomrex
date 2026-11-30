import { describe, expect, it } from "vitest";
import { dueWithin7, formatUSD, getReminders, toggleReminder } from "@/lib/portal-data";

describe("portal data rules", () => {
  it("formats USD as $#,##0.00", () => {
    expect(formatUSD(1234.5)).toBe("$1,234.50");
  });
  it("dashboard reminders only include pending tasks due within 7 days", () => {
    const titles = dueWithin7(getReminders()).map((r) => r.title);
    expect(titles).not.toContain("Renew state ID");
    expect(titles).not.toContain("Complete intake survey");
  });
  it("staff toggles are logged as Modified by staff name", () => {
    const r = toggleReminder("r1", "Officer Miller");
    expect(r?.completed).toBe(true);
    expect(r?.modifiedBy).toBe("Modified by: Officer Miller");
  });
});
