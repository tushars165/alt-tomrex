import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ChatMessage {
  id: string;
  author: string;
  text: string;
  at: string;
  fromMe: boolean;
  read: boolean;
}

export function useMessages(enabled = true) {
  return useQuery({
    queryKey: ["messages"],
    enabled,
    queryFn: async (): Promise<ChatMessage[]> => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, author, body, from_me, read, created_at")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data.map((m) => ({
        id: m.id,
        author: m.author,
        text: m.body,
        at: m.created_at,
        fromMe: m.from_me,
        read: m.read,
      }));
    },
  });
}

export function useUnreadMessageCount(enabled = true) {
  return useQuery({
    queryKey: ["messages", "unread"],
    enabled,
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("from_me", false)
        .eq("read", false);
      if (error) throw error;
      return count ?? 0;
    },
  });
}

export function useSendMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ body, author }: { body: string; author: string }) => {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw new Error("Not signed in");
      const { error } = await supabase.from("messages").insert({
        user_id: userData.user.id,
        author,
        body,
        from_me: true,
        read: true,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["messages"] }),
  });
}

export function useMarkMessagesRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("messages")
        .update({ read: true })
        .eq("from_me", false)
        .eq("read", false);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["messages"] }),
  });
}
