import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Bell, ChevronDown, KeyRound, LogOut, Mail, Menu, Settings, UserRound, PanelLeftClose, PanelLeftOpen, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Loading } from "@/components/Loading";
import { useSession } from "@/lib/session";
import { useRemote } from "@/hooks/use-remote";
import * as portal from "@/services/portal";
import { fmtDate, fmtTime } from "@/lib/portal-data";
import { markUnread, notificationSlug } from "@/lib/shell";
import { PERSONAS, navGroups, visibleNav, type NavItem, type PersonaId } from "@/lib/personas";
import { cn } from "@/lib/utils";

const isActive = (path: string, slug: string) => {
  const href = slug ? `/${slug}` : "/";
  return href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
};

function NavLinks({ nav, path, collapsed, onNavigate }: { nav: NavItem[]; path: string; collapsed: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-3 p-2">
      {navGroups(nav).map((g) => (
        <div key={g.label} className="flex flex-col gap-1">
          {collapsed
            ? <div className="mx-2 my-1 h-px bg-sidebar-border" aria-hidden />
            : <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">{g.label}</p>}
          {g.items.map((item) => {
            const active = isActive(path, item.slug);
            const cls = cn("kiosk-target flex items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar",
              active ? "bg-gradient-brand text-primary-foreground shadow-glow" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground");
            const inner = (<><item.icon className="h-5 w-5 shrink-0" aria-hidden />{collapsed ? <span className="sr-only">{item.title}</span> : <span>{item.title}</span>}</>);
            return item.slug
              ? <Link key={item.slug} to="/$section" params={{ section: item.slug }} className={cls} title={item.title} aria-current={active ? "page" : undefined} onClick={onNavigate}>{inner}</Link>
              : <Link key="home" to="/" className={cls} title={item.title} aria-current={active ? "page" : undefined} onClick={onNavigate}>{inner}</Link>;
          })}
        </div>
      ))}
    </nav>
  );
}

function NotificationList({ unread, financialsType, onNavigate }: { unread: number; financialsType: "R" | "C"; onNavigate: () => void }) {
  const items = useRemote(portal.recentActivity);
  if (items.loading) return <Loading size="inline" label="Loading notifications…" />;
  if (items.error) return <div role="alert" className="space-y-2 p-4 text-sm"><p>Couldn't load notifications.</p><Button size="sm" variant="outline" onClick={() => void items.reload()}>Try again</Button></div>;
  if (!items.data?.length) return <p className="p-4 text-sm text-muted-foreground">You're all caught up.</p>;
  return (
    <ul className="max-h-80 divide-y overflow-y-auto">
      {markUnread(items.data, unread).map((n) => {
        const slug = notificationSlug(n.text, { financialsType });
        const body = (
          <>
            <span aria-hidden className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.unread ? "bg-accent-brand" : "bg-transparent")} />
            <span className="min-w-0 flex-1">
              <span className={cn("block text-sm", n.unread ? "font-semibold" : "font-medium")}>{n.unread && <span className="sr-only">Unread: </span>}{n.text}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{fmtDate(n.at)} {fmtTime(n.at)}</span>
            </span>
          </>
        );
        const cls = "flex w-full gap-3 px-4 py-3 text-left";
        return (
          <li key={n.id}>
            {slug
              ? <Link to="/$section" params={{ section: slug }} className={cn(cls, "transition-colors hover:bg-muted/60")} onClick={onNavigate}>{body}</Link>
              : <div className={cls}>{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const s = useSession();
  const navigate = useNavigate();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => {
    if (s.hydrated && !s.loggedIn) navigate({ to: "/login" });
  }, [s.hydrated, s.loggedIn, navigate]);

  useEffect(() => { setMobileNav(false); }, [path]);

  if (!s.hydrated) return <Loading size="screen" label="Signing you in…" />;
  if (!s.loggedIn) return null;
  const nav = visibleNav(s.persona);
  const imp = s.persona.impersonating;

  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <a href="#main-content" className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-2 focus:top-2">Skip to main content</a>
      {imp && (
        <div className="sticky top-0 z-40 flex h-9 items-center justify-center gap-2 bg-warning text-sm font-semibold text-warning-foreground">
          <ShieldAlert className="h-4 w-4" /> Staff Impersonation Active: {imp.staffName} ({imp.staffId})
        </div>
      )}
      <header className={cn("sticky z-30 flex h-14 items-center gap-1.5 glass border-b px-2 sm:gap-3 sm:px-3 text-foreground", imp ? "top-9" : "top-0")}>
        <Button variant="ghost" size="icon" className="kiosk-target shrink-0 text-foreground hover:bg-muted lg:hidden" onClick={() => setMobileNav(true)} aria-label="Open navigation menu">
          <Menu />
        </Button>
        <Button variant="ghost" size="icon" className="kiosk-target hidden text-foreground hover:bg-muted lg:inline-flex" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        </Button>
        <Link to="/" aria-label="ALT-TOMREX home" className="flex shrink-0 items-center gap-2 font-display text-base font-bold tracking-wide">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-brand shadow-glow"><ShieldCheck className="h-5 w-5 text-primary-foreground" /></span><span className="hidden bg-gradient-brand bg-clip-text text-transparent sm:inline dark:bg-none dark:text-accent-brand">ALT-TOMREX</span>
        </Link>

        {s.authMode === "demo" && <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="kiosk-target ml-4 hidden gap-2 rounded-full border text-foreground hover:bg-muted lg:flex">
              <span className="text-xs uppercase opacity-70">Persona</span> {s.persona.label} <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            <DropdownMenuLabel>Switch persona</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {(Object.keys(PERSONAS) as PersonaId[]).map((id) => (
              <DropdownMenuItem key={id} className="min-h-11" onClick={() => { s.setPersona(id); s.audit(`persona:${id}`); }}>
                {PERSONAS[id].label}{s.personaId === id && " ✓"}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>}

        <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
          <Popover open={bellOpen} onOpenChange={setBellOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="relative h-10 w-9 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground min-[340px]:w-10" aria-label={s.notifications > 0 ? `Notifications, ${s.notifications} new` : "Notifications"}>
                <Bell className="h-[18px] w-[18px]" />
                {s.notifications > 0 && <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground ring-2 ring-background">{s.notifications}</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[min(22rem,calc(100vw-1.5rem))] p-0">
              <div className="flex items-center justify-between border-b px-4 py-3">
                <h2 className="font-display text-sm font-bold">Notifications{s.notifications > 0 && <span className="ml-2 rounded-full bg-accent-brand px-2 py-0.5 text-xs font-bold text-accent-brand-foreground">{s.notifications} new</span>}</h2>
                <Button variant="ghost" size="sm" disabled={s.notifications === 0} onClick={s.clearNotifications}>Mark all read</Button>
              </div>
              <NotificationList unread={s.notifications} financialsType={s.persona.financialsType} onNavigate={() => setBellOpen(false)} />
              <div className="border-t p-2">
                <Button asChild variant="ghost" className="w-full justify-between">
                  <Link to="/$section" params={{ section: "messages" }} onClick={() => setBellOpen(false)}><span>Open messages</span>{s.unreadMessages > 0 && <span className="rounded-full bg-accent-brand px-2 text-xs font-bold text-accent-brand-foreground">{s.unreadMessages} unread</span>}</Link>
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <Button asChild variant="ghost" size="icon" className="relative h-10 w-9 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground min-[340px]:w-10" aria-label={s.unreadMessages > 0 ? `Messages, ${s.unreadMessages} unread` : "Messages"}>
            <Link to="/$section" params={{ section: "messages" }}>
              <Mail className="h-[18px] w-[18px]" />
              {s.unreadMessages > 0 && <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-brand px-1 text-[10px] font-bold leading-none text-accent-brand-foreground ring-2 ring-background">{s.unreadMessages}</span>}
            </Link>
          </Button>
          <div className="mx-1 hidden h-6 w-px bg-border sm:block" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button aria-label="Account menu" className="flex h-10 items-center gap-2 rounded-full border border-border/60 bg-card py-1 pl-1 pr-1.5 text-left sm:pr-2.5 transition-colors hover:bg-muted/60">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-brand text-xs font-bold text-primary-foreground">{s.displayName.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
                <span className="hidden flex-col leading-tight lg:flex">
                  <span className="text-xs font-semibold text-foreground">{s.displayName}</span>
                  <span className="text-[11px] text-muted-foreground">{s.user ? s.user.PhaseDesc : "Phase 2"}</span>
                </span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground min-[340px]:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="min-h-11" onClick={() => navigate({ to: "/profile" })}><UserRound className="mr-2 h-4 w-4" />My profile</DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" onClick={() => navigate({ to: "/settings" })}><Settings className="mr-2 h-4 w-4" />Settings</DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" onClick={() => navigate({ to: "/change-password" })}><KeyRound className="mr-2 h-4 w-4" />Change password</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" aria-label="Logout" className="ml-1 h-10 w-10 gap-1.5 rounded-full border-border/60 p-0 text-xs sm:ml-0 sm:w-auto sm:px-3 font-medium hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive" onClick={() => { s.audit("logout"); s.logout(); }}>
            <LogOut className="h-3.5 w-3.5" /><span className="hidden sm:inline">Logout</span>
          </Button>
        </div>
      </header>

      <div className="flex overflow-y-clip">
        <aside className={cn("scroll-dark sticky hidden shrink-0 overflow-y-auto bg-gradient-sidebar text-sidebar-foreground transition-all lg:block", imp ? "top-23 h-[calc(100vh-5.75rem)]" : "top-14 h-[calc(100vh-3.5rem)]", collapsed ? "w-16" : "w-64")}>
          <NavLinks nav={nav} path={path} collapsed={collapsed} />
        </aside>
        <main id="main-content" tabIndex={-1} className="animate-rise min-w-0 flex-1 p-4 outline-none sm:p-6 md:p-8">{children}</main>
      </div>

      <Sheet open={mobileNav} onOpenChange={setMobileNav}>
        <SheetContent side="left" className="scroll-dark w-72 max-w-[85vw] overflow-y-auto border-sidebar-border bg-gradient-sidebar p-0 text-sidebar-foreground [&>button]:text-sidebar-foreground">
          <SheetTitle className="px-4 pt-4 font-display text-base font-bold text-sidebar-foreground">Menu</SheetTitle>
          <SheetDescription className="sr-only">Site navigation</SheetDescription>
          {s.authMode === "demo" && (
            <div className="px-3 pt-2">
              <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">Persona</p>
              <select aria-label="Switch persona" className="kiosk-target w-full rounded-lg border border-sidebar-border bg-sidebar-accent px-3 text-sm text-sidebar-accent-foreground" value={s.personaId} onChange={(e) => { const id = e.target.value as PersonaId; s.setPersona(id); s.audit(`persona:${id}`); }}>
                {(Object.keys(PERSONAS) as PersonaId[]).map((id) => <option key={id} value={id}>{PERSONAS[id].label}</option>)}
              </select>
            </div>
          )}
          <NavLinks nav={nav} path={path} collapsed={false} onNavigate={() => setMobileNav(false)} />
        </SheetContent>
      </Sheet>

      <Dialog open={s.compliancePending}>
        <DialogContent className="max-w-xl [&>button]:hidden" onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
          <DialogHeader icon={ShieldCheck}>
            <DialogTitle>Facility Agreement &amp; Compliance Acknowledgment</DialogTitle>
            <DialogDescription>You must accept before accessing the portal.</DialogDescription>
          </DialogHeader>
          {s.complianceText ? <div className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted p-4 text-sm leading-relaxed">{s.complianceText}</div> :
          <div className="max-h-72 space-y-3 overflow-y-auto rounded-md border bg-muted p-4 text-sm leading-relaxed">
            <p>By using this kiosk and web portal, I acknowledge that all activity is monitored and recorded for supervision and security purposes.</p>
            <p>I agree to abide by all facility rules, program requirements, and conditions of supervision. I understand that misuse of this system, including sharing credentials, may result in sanctions.</p>
            <p>I consent to electronic communication with my case manager and supervising officer through this portal.</p>
          </div>}
          <DialogFooter>
            <Button size="lg" className="kiosk-target w-full" onClick={() => { s.acceptCompliance().then(() => s.audit("compliance:accepted")).catch((e: Error) => toast.error(e.message)); }}>I Agree &amp; Accept</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
