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

  let { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    const fallbackName =
      (typeof user.user_metadata?.full_name === "string" &&
        user.user_metadata.full_name.trim()) ||
      user.email?.split("@")[0] ||
      "Writer";

    const { data: created } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          email: user.email ?? null,
          full_name: fallbackName,
        },
        { onConflict: "id" },
      )
      .select("*")
      .maybeSingle();

    profile = created;
  }

  return {
    user,
    profile: (profile as UserProfile | null) ?? null,
  };
}
