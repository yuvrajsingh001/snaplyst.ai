import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { friendlyAnonymousError } from "./guestCredits";

export async function continueAsGuest() {
  if (!isSupabaseConfigured()) throw new Error("Guest access is unavailable.");
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session) return;
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.session)
    throw new Error(
      friendlyAnonymousError(
        error?.message || "Could not start a guest session",
      ),
    );
}
