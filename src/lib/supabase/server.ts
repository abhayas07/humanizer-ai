import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import type { RewriteStrength, WritingMode } from "@/lib/config/limits";
import { getSupabaseConfig } from "./config";

export interface UserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  plan: string;
  default_mode: WritingMode;
  default_strength: RewriteStrength;
  created_at: string;
  updated_at: string;
}

export async function createServerSupabaseClient() {
  const { url, anonKey, configured } = getSupabaseConfig();
  if (!configured) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Safe to ignore in Server Components where response cookies are read-only
        }
      },
    },
  });
}

export async function getServerUserContext(): Promise<{
  user: User;
  profile: UserProfile | null;
} | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return {
    user,
    profile: (profile as UserProfile | null) ?? null,
  };
}
