import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { AppShell } from "@/components/AppShell";
import { meta } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/lib/session";
import { fmtDate, fmtTime } from "@/lib/portal-data";
import { markRead, threads } from "@/lib/stage5";
import * as portal from "@/services/portal";
import { useRemote } from "@/hooks/use-remote";
import { Loading } from "@/components/Loading";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/messages")({
  head: () => meta("Messages", "Two-way messaging with your case manager, treatment desk and admin."),
  component: () => <AppShell><Page /></AppShell>,
});

function Page() {
  const s = useSession();
  const list = threads.use();
  const groups = useRemote(portal.loadMessageGroups);
  const [picked, setActive] = useState<string | null>(null);
  const active = picked ?? list[0]?.id ?? "";
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const t = list.find((x) => x.id === active);
  const msgs = useRemote(() => (active ? portal.loadMessages(active) : Promise.resolve()), [active, groups.loading]);
  useEffect(() => { if (active) markRead(active); }, [active]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [t?.messages.length, active]);
  const send = () => {
    const v = text.trim(); if (!v || !active) return;
    setText(""); s.audit(`message:${active}`);
    portal.sendMessage(active, v, s.persona.impersonating?.staffName ?? s.displayName).catch((e: Error) => { toast.error(e.message); setText(v); });
  };
  if (groups.loading) return <Loading size="page" />;
  if (!t) return <EmptyState variant="page" icon={MessageSquare} title="No conversations yet" description="Messaging groups with your case team will appear here once they are available." />;

  return (
    <div className="grid h-[calc(100dvh-8rem)] min-h-[420px] grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card md:h-[calc(100vh-10rem)] md:min-h-[480px] md:grid-cols-[220px_1fr] md:grid-rows-1">
      <aside className="flex min-w-0 flex-row items-stretch overflow-x-auto border-b md:block md:overflow-visible md:border-b-0 md:border-r">
        <h1 className="shrink-0 self-center px-4 font-display text-lg font-bold md:border-b md:p-4">Messages</h1>
        {list.map((x) => (
          <button key={x.id} onClick={() => setActive(x.id)} className={cn("kiosk-target flex shrink-0 items-center justify-between gap-2 whitespace-nowrap px-4 py-3 text-left md:w-full", x.id === active ? "border-b-4 border-accent-brand bg-accent font-semibold text-accent-foreground md:border-b-0 md:border-l-4" : "hover:bg-muted/60")}>
            {x.name}{x.unread > 0 && <span className="rounded-full bg-destructive px-2 py-0.5 text-xs font-bold text-destructive-foreground">{x.unread}</span>}
          </button>
        ))}
      </aside>
      <section className="flex min-h-0 flex-col">
        <h2 className="truncate border-b p-3 font-semibold md:p-4">{t.name}</h2>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {msgs.loading && <Loading />}
          {t.messages.map((m) => (
            <div key={m.id} className={cn("flex", m.from === "me" ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] rounded-2xl md:max-w-[70%] px-4 py-2.5 shadow-card", m.from === "me" ? "rounded-br-sm bg-gradient-brand text-primary-foreground" : "rounded-bl-sm bg-muted")}>
                <p className="text-xs opacity-70">{m.author}</p><p>{m.text}</p>
                <p className="mt-1 text-right text-[10px] opacity-70">{fmtDate(m.at)} {fmtTime(m.at)}{m.pending ? " · Sending…" : m.from === "me" ? " · Sent" : ""}</p>
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <form className="flex gap-2 border-t p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <Input aria-label="Message" placeholder={`Message ${t.name}…`} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
          <Button type="submit" className="rounded-full bg-gradient-brand shadow-glow" disabled={!text.trim()}><Send /><span className="hidden sm:inline">Send</span><span className="sr-only sm:hidden">Send</span></Button>
        </form>
      </section>
    </div>
  );
}
