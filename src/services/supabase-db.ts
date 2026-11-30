/* eslint-disable @typescript-eslint/no-explicit-any */
import { supabase } from "@/integrations/supabase/client";

/**
 * Untyped table access for tables added after the generated types (src/integrations/supabase/types.ts).
 * Rows are converted to app shapes in ./mappers, which is where their fields are checked.
 */
export const db = supabase as unknown as { from: (table: string) => any };

/** True when a table or column does not exist yet, i.e. its migration has not been applied. */
export function isMissingTable(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  return !!e && (["PGRST205", "PGRST204", "42P01", "42703"].includes(e.code ?? "") || /could not find the (table|'.*' column)|does not exist/i.test(e.message ?? ""));
}

export async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("You are signed out. Please sign in again.");
  return id;
}
