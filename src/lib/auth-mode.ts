export type AuthMode = "api" | "supabase" | "demo";

interface Env { VITE_API_BASE_URL?: string; VITE_SUPABASE_URL?: string; VITE_SUPABASE_PUBLISHABLE_KEY?: string; VITE_DEMO_MODE?: string; VITE_ALLOW_SIGNUP?: string }

/**
 * Which backend signs people in:
 * - "api": the legacy TOMREX server (VITE_API_BASE_URL is set)
 * - "supabase": Supabase Auth (its URL and key are set)
 * - "demo": built-in jdoe / demo123 login, no backend (also forced by VITE_DEMO_MODE=true)
 */
export function resolveAuthMode(env: Env): AuthMode {
  if (env.VITE_API_BASE_URL) return "api";
  if (env.VITE_DEMO_MODE === "true") return "demo";
  return env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY ? "supabase" : "demo";
}

/** Public "Create account" is on unless VITE_ALLOW_SIGNUP=false. */
export const allowSignup = (env: Env) => env.VITE_ALLOW_SIGNUP !== "false";

const env = import.meta.env as unknown as Env;
export const AUTH_MODE: AuthMode = resolveAuthMode(env);
export const ALLOW_SIGNUP = allowSignup(env);
