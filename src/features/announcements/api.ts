import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Announcement {
  id: string;
  headline: string;
  html: string;
  expires: string;
}

export function useAnnouncements(enabled = true) {
  return useQuery({
    queryKey: ["announcements"],
    enabled,
    queryFn: async (): Promise<Announcement[]> => {
      const { data, error } = await supabase
        .from("announcements")
        .select("id, headline, html, expires_at")
        .gt("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: true });
      if (error) throw error;
      return data.map((a) => ({ id: a.id, headline: a.headline, html: a.html, expires: a.expires_at }));
    },
  });
}
