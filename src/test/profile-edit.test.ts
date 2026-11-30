import { describe, expect, it, vi } from "vitest";

// Keep this test off any real backend, whatever .env says.
vi.mock("@/lib/auth-mode", async (orig) => ({ ...(await orig<typeof import("@/lib/auth-mode")>()), AUTH_MODE: "demo" }));
const { PROFILE_EDITABLE, profile, updateProfile } = await import("@/services/portal");

describe("profile editing (demo mode)", () => {
  it("saves contact details straight away and shows them on the next load", async () => {
    expect(PROFILE_EDITABLE).toBe(true);
    const before = await profile();
    await updateProfile({ phone: "(555) 010-0000", email: "new@example.com", address: "1 Test Street", emergencyName: "Sam Test", emergencyRelation: "Friend", emergencyPhone: "(555) 010-1111" });
    const after = await profile();
    expect(after.phone).toBe("(555) 010-0000");
    expect(after.emergency).toEqual({ name: "Sam Test", relation: "Friend", phone: "(555) 010-1111" });
    // Staff-managed fields are untouched.
    expect(after.dob).toBe(before.dob);
    expect(after.facility).toBe(before.facility);
  });
});
