import type { AuthUser } from "@/services/apiService";
import type { Profile } from "@/features/profile/api";

/** Turns a Supabase profile row into the user shape the rest of the app already understands. */
export function profileToAuthUser(profile: Profile | null, email: string): AuthUser {
  const name = (profile?.displayName || email.split("@")[0] || "User").trim();
  const [first = name, ...rest] = name.split(/\s+/);
  const type = profile?.financialsType ?? "R";
  const flag = type === "R" ? "Y" : "N";
  return {
    ClientId: 0, FirstName: first, LastName: rest.join(" "), CompanyId: 0,
    FinancialsType: type, PhaseId: 0, PhaseDesc: profile?.phase ?? "",
    EnableAgendaRequests: flag, EnablePositiveIncidents: flag, IsTOMREXMessages: false,
  };
}
