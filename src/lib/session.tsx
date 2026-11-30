import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { PERSONAS, type Persona, type PersonaId } from "./personas";
import { IS_LIVE } from "@/services/apiClient";
import { apiService, type AuthUser, type LoginResponse } from "@/services/apiService";
import { complianceStatus, loadAppearance, loadPreferences, saveAppearance, markNotificationsSeen, notificationCounts, recordAudit, recordCompliance, savePreferences } from "@/services/portal";
import { setAppearance, setAppearanceSyncer, setPrefs, setPrefsSyncer } from "@/lib/settings";
import { toast } from "sonner";
import { replaceAgendas } from "@/lib/agenda";
import { setReminders } from "@/lib/portal-data";
import { baselinePhoto, checkins, clearAllSurveyDrafts } from "@/lib/stage5";
import { setCards, setPayments } from "@/lib/finance";
import { AUTH_MODE, type AuthMode } from "@/lib/auth-mode";
import { supabase } from "@/integrations/supabase/client";
import { signInWithEmail } from "@/features/auth/api";
import { fetchProfile } from "@/features/profile/api";
import { profileToAuthUser } from "@/features/auth/profile-map";

interface AuditEntry { at: string; action: string; staffId?: string | undefined }

interface SessionState {
  loggedIn: boolean;
  username: string;
  personaId: PersonaId;
  compliancePending: boolean;
  complianceText: string;
  complianceVersion: string | null;
  user: AuthUser | null;
  staffName: string | null;
}

export interface LoginResult { error: string | null; passwordExpired: boolean }

interface SessionCtx extends SessionState {
  hydrated: boolean;
  live: boolean;
  authMode: AuthMode;
  persona: Persona;
  displayName: string;
  notifications: number;
  unreadMessages: number;
  login: (u: string, p: string, remember: boolean) => Promise<LoginResult>;
  staffLogin: (token: string) => Promise<LoginResult>;
  logout: () => void;
  setPersona: (id: PersonaId) => void;
  acceptCompliance: () => Promise<void>;
  audit: (action: string) => void;
  clearNotifications: () => void;
}

const KEY = "alttomrex.session";
const SUPA = AUTH_MODE === "supabase";
let lastUid: string | null = null; // user whose data is currently cached in the in-memory stores
const complianceKey = (email: string) => `alttomrex.compliance.${email.toLowerCase()}`;
const DEFAULT: SessionState = { loggedIn: false, username: "", personaId: "resident", compliancePending: true, complianceText: "", complianceVersion: null, user: null, staffName: null };
const Ctx = createContext<SessionCtx | null>(null);

/** Builds the active persona from the server login response. */
/** `paymentsConnected` is false when no payment gateway is wired up, so nobody is offered a payment that cannot be taken. */
export function personaFromUser(u: AuthUser, staffName: string | null, paymentsConnected = true): Persona {
  return {
    id: staffName ? "staff" : u.FinancialsType === "R" ? "resident" : "community",
    label: u.PhaseDesc || (u.FinancialsType === "R" ? "Resident Client" : "Community Client"),
    financialsType: u.FinancialsType, enableAgendaRequests: u.EnableAgendaRequests, enablePositiveIncidents: u.EnablePositiveIncidents,
    walletEnabled: u.FinancialsType === "C", makePaymentEnabled: paymentsConnected && !staffName,
    impersonating: staffName ? { staffName, staffId: "STAFF" } : null,
  };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>(DEFAULT);
  const [hydrated, setHydrated] = useState(false);
  const queryClient = useQueryClient();
  const [notifications, setNotifications] = useState(IS_LIVE || SUPA ? 0 : 3);
  const [unreadMessages, setUnread] = useState(IS_LIVE || SUPA ? 0 : 2);

  /** Loads the signed-in user's profile and turns it into app state (or clears state when signed out). */
  const applySession = useCallback(async (session: Session | null) => {
    // Different person (or signed out): drop everything cached for the previous one.
    const uid = session?.user.id ?? null;
    if (uid !== lastUid) { lastUid = uid; queryClient.clear(); replaceAgendas([]); setReminders([]); checkins.set([]); baselinePhoto.set(null); setCards([]); setPayments([]); }
    if (!session) { setState({ ...DEFAULT, compliancePending: false }); return; }
    const email = session.user.email ?? "";
    let profile = null;
    try { profile = await fetchProfile(); } catch { /* fall back to email-derived name */ }
    // The agreement and its acceptance live in the database; if that is not set up yet, remember acceptance per browser instead.
    const status = await complianceStatus().catch(() => null);
    const pending = status ? !status.accepted : localStorage.getItem(complianceKey(email)) !== "1";
    setState((s) => ({ ...s, loggedIn: true, username: email, user: profileToAuthUser(profile, email), staffName: null, complianceText: status?.text ?? "", complianceVersion: status?.version ?? null, compliancePending: pending }));
    // Saved settings follow the account: apply them here without writing them straight back.
    void loadPreferences().then((p) => { if (p) setPrefs(email, p, false); }).catch(() => undefined);
    void loadAppearance().then((a) => { if (a) setAppearance(a, false); }).catch(() => undefined);
  }, [queryClient]);

  useEffect(() => {
    if (!SUPA) {
      const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
      if (raw) try { setState({ ...DEFAULT, ...JSON.parse(raw) }); } catch { /* ignore */ }
      setHydrated(true);
      return;
    }
    // Supabase keeps the session itself; follow it instead of our own storage.
    supabase.auth.getSession().then(({ data }) => applySession(data.session)).catch(() => undefined).finally(() => setHydrated(true));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") return;
      // Defer: supabase calls made inside this callback can deadlock the auth client.
      setTimeout(() => void applySession(event === "SIGNED_OUT" ? null : session), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [applySession, queryClient]);

  useEffect(() => {
    if (!hydrated || SUPA) return;
    const store = localStorage.getItem("alttomrex.remember") === "1" ? localStorage : sessionStorage;
    store.setItem(KEY, JSON.stringify(state));
  }, [state, hydrated]);

  // Notification polling every 30s
  useEffect(() => {
    if (!state.loggedIn) return;
    const tick = () => {
      if (!IS_LIVE && !SUPA) { setNotifications((n) => n + (Math.random() > 0.5 ? 1 : 0)); return; }
      notificationCounts().then((c) => { setNotifications(c.notifications); setUnread(c.messages); }).catch(() => undefined);
    };
    if (IS_LIVE || SUPA) tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [state.loggedIn]);

  const persona = state.user ? personaFromUser(state.user, state.staffName, !SUPA) : PERSONAS[state.personaId];

  // While signed in through Supabase, settings changes are also saved to the account.
  useEffect(() => {
    if (!SUPA) return;
    setPrefsSyncer((_user, prefs) => { savePreferences(prefs).catch(() => toast.error("Couldn't save your settings to your account. They are saved on this device.")); });
    setAppearanceSyncer((a) => { saveAppearance(a).catch(() => toast.error("Couldn't save your appearance to your account. It is saved on this device.")); });
    return () => { setPrefsSyncer(null); setAppearanceSyncer(null); };
  }, []);

  const audit = useCallback((action: string) => {
    if (SUPA) void recordAudit(action, persona.impersonating?.staffId);
    const entry: AuditEntry = { at: new Date().toISOString(), action, staffId: persona.impersonating?.staffId };
    const log = JSON.parse(localStorage.getItem("alttomrex.audit") ?? "[]") as AuditEntry[];
    localStorage.setItem("alttomrex.audit", JSON.stringify([...log.slice(-199), entry]));
  }, [persona]);

  const finishLive = async (r: LoginResponse, username: string, staffName: string | null): Promise<LoginResult> => {
    if (!r.Success) return { error: r.Message || "Invalid username or password.", passwordExpired: false };
    const { Success: _s, Token, PasswordExpiration, Message: _m, ...user } = r;
    localStorage.setItem("AuthToken", Token);
    localStorage.setItem("AuthUser", JSON.stringify(user));
    let complianceText = "";
    try { complianceText = (await apiService.getCompliance(user.ClientId)).ComplianceText ?? ""; } catch { /* treat as none */ }
    setState((s) => ({ ...s, loggedIn: true, username, user, staffName, complianceText, compliancePending: !!complianceText }));
    return { error: null, passwordExpired: !!PasswordExpiration };
  };

  const login = async (u: string, p: string, remember: boolean): Promise<LoginResult> => {
    if (SUPA) {
      if (!u.trim() || !p) return { error: "Please enter your email and password.", passwordExpired: false };
      try { await applySession(await signInWithEmail(u.trim(), p)); return { error: null, passwordExpired: false }; }
      catch (e) { return { error: e instanceof Error ? e.message : "Sign-in failed.", passwordExpired: false }; }
    }
    if (!u.trim() || !p) return { error: "Please enter your username and password.", passwordExpired: false };
    localStorage.setItem("alttomrex.remember", remember ? "1" : "0");
    if (!remember) localStorage.removeItem(KEY);
    if (IS_LIVE) {
      try { return await finishLive(await apiService.login(u, p), u, null); }
      catch (e) { return { error: e instanceof Error ? e.message : "Sign-in failed.", passwordExpired: false }; }
    }
    if (u !== "jdoe" || p !== "demo123") return { error: "Invalid username or password.", passwordExpired: false };
    setState((s) => ({ ...s, loggedIn: true, username: u, compliancePending: true }));
    return { error: null, passwordExpired: false };
  };

  const staffLogin = async (token: string): Promise<LoginResult> => {
    if (SUPA) return { error: "Staff sign-in isn't available yet.", passwordExpired: false };
    if (!IS_LIVE) {
      setState((s) => ({ ...s, loggedIn: true, username: "staff", personaId: "staff", compliancePending: false }));
      return { error: null, passwordExpired: false };
    }
    try {
      const r = await apiService.staffLogin(token);
      const staff = (r as unknown as { StaffName?: string }).StaffName ?? "Staff";
      return await finishLive(r, "staff", staff);
    } catch (e) { return { error: e instanceof Error ? e.message : "Staff sign-in failed.", passwordExpired: false }; }
  };

  const logout = () => {
    clearAllSurveyDrafts();
    if (SUPA) { void supabase.auth.signOut(); queryClient.clear(); setState({ ...DEFAULT, compliancePending: false }); return; }
    ["AuthToken", "AuthUser", "MessageGroupId", KEY].forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem(KEY);
    setState(DEFAULT);
  };

  const acceptCompliance = async () => {
    if (SUPA) {
      if (state.complianceVersion) await recordCompliance(state.complianceVersion); else localStorage.setItem(complianceKey(state.username), "1");
      setState((s) => ({ ...s, compliancePending: false })); return;
    }
    if (IS_LIVE && state.user) await apiService.recordCompliance(state.user.ClientId);
    setState((s) => ({ ...s, compliancePending: false }));
  };

  const displayName = state.user ? `${state.user.FirstName} ${state.user.LastName}` : "John Doe";

  return (
    <Ctx.Provider value={{
      ...state, hydrated, live: IS_LIVE, authMode: AUTH_MODE, persona, displayName, notifications, unreadMessages, login, staffLogin, logout, audit, acceptCompliance,
      setPersona: (id) => setState((s) => ({ ...s, personaId: id })),
      clearNotifications: () => { setNotifications(0); void markNotificationsSeen(); },
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSession outside provider");
  return c;
}
