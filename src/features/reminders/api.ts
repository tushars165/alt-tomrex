import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Reminder {
  id: string;
  title: string;
  due: string;
  completed: boolean;
  modifiedBy?: string | undefined;
}

export function useRemindersQuery(enabled = true) {
  return useQuery({
    queryKey: ["reminders"],
    enabled,
    queryFn: async (): Promise<Reminder[]> => {
      const { data, error } = await supabase
        .from("reminders")
        .select("id, title, due_at, completed, modified_by")
        .order("due_at", { ascending: true });
      if (error) throw error;
      return data.map((r) => ({
        id: r.id,
        title: r.title,
        due: r.due_at,
        completed: r.completed,
        modifiedBy: r.modified_by ?? undefined,
      }));
    },
  });
}

export function useToggleReminder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, completed, modifiedBy }: { id: string; completed: boolean; modifiedBy?: string }) => {
      const { error } = await supabase
        .from("reminders")
        .update({ completed, modified_by: modifiedBy ?? null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reminders"] }),
  });
}
