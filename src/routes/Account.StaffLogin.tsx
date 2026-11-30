import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Loading } from "@/components/Loading";
import { useSession } from "@/lib/session";

export const Route = createFileRoute("/Account/StaffLogin")({
  validateSearch: (s: Record<string, unknown>) => ({ StaffToken: String(s['StaffToken'] ?? ""), MessageGroupId: String(s['MessageGroupId'] ?? "") }),
  head: () => ({ meta: [{ title: "Staff sign-in — ALT-TOMREX" }, { name: "robots", content: "noindex" }] }),
  component: StaffLogin,
});

function StaffLogin() {
  const { StaffToken, MessageGroupId } = Route.useSearch();
  const s = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    if (!s.hydrated || ran.current) return;
    ran.current = true;
    if (!StaffToken) { setError("Missing staff token."); return; }
    let token: string;
    try { token = atob(StaffToken); } catch { setError("Invalid staff token."); return; }
    if (MessageGroupId) localStorage.setItem("MessageGroupId", MessageGroupId);
    s.staffLogin(token).then((r) => {
      if (r.error) setError(r.error);
      else navigate({ to: MessageGroupId ? "/messages" : "/" });
    });
  }, [s.hydrated, StaffToken, MessageGroupId, s, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      {error ? <p role="alert" className="rounded-md bg-destructive/10 p-4 font-medium text-destructive">{error}</p> : <Loading label="Signing in as staff…" />}
    </div>
  );
}
