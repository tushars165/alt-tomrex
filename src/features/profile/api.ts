import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Profile {
  displayName: string;
  phase: string;
  financialsType: "R" | "C";
  balance: number;
}

/** Loads the signed-in user's profile row (row-level security limits it to their own). */
export async function fetchProfile(): Promise<Profile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, phase, financials_type, balance")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    displayName: data.display_name,
    phase: data.phase,
    financialsType: data.financials_type === "C" ? "C" : "R",
    balance: Number(data.balance),
  };
}

export function useProfile(enabled = true) {
  return useQuery({ queryKey: ["profile"], enabled, queryFn: fetchProfile });
}
