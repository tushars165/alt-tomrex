import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.message === "Invalid login credentials") throw new Error("Invalid email or password.");
    if (/email not confirmed/i.test(error.message)) throw new Error("Please confirm your email first. Check your inbox for the link.");
    throw new Error(error.message);
  }
  return data.session;
}

/** Sends a password-reset email whose link opens /reset-password. */
export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
  if (error) throw new Error(error.message);
}

/** Sets a new password for the signed-in (or recovering) user. */
export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(error.message);
}

export async function currentEmail(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  return data.user?.email ?? "";
}

/** Returns true when the user must confirm their email before signing in. */
export async function signUpWithEmail(email: string, password: string, fullName: string): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin },
  });
  if (error) throw new Error(error.message);
  return data.session === null;
}

export async function signInWithGoogle() {
  const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
  if (result.error) throw new Error(result.error.message ?? "Google sign-in failed.");
  return result;
}

export async function signOut() {
  await supabase.auth.signOut();
}
