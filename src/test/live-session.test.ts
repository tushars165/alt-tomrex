import { describe, expect, it } from "vitest";
import { personaFromUser } from "@/lib/session";
import type { AuthUser } from "@/services/apiService";

const user: AuthUser = { ClientId: 1024, FirstName: "John", LastName: "Doe", CompanyId: 12, FinancialsType: "C", PhaseId: 2,
  PhaseDesc: "Phase 2 - Work Release", EnableAgendaRequests: "N", EnablePositiveIncidents: "Y", IsTOMREXMessages: false };

describe("server login persona", () => {
  it("uses the server's feature flags", () => {
    const p = personaFromUser(user, null);
    expect(p.financialsType).toBe("C");
    expect(p.enableAgendaRequests).toBe("N");
    expect(p.makePaymentEnabled).toBe(true);
  });
  it("staff sign-in disables payments and shows impersonation", () => {
    const p = personaFromUser(user, "Officer Miller");
    expect(p.makePaymentEnabled).toBe(false);
    expect(p.impersonating?.staffName).toBe("Officer Miller");
  });
});
