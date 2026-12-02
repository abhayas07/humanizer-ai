import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./config";

export function createBrowserSupabaseClient() {
  const { url, anonKey, configured } = getSupabaseConfig();
  if (!configured) {
    return null;
  }
  return createBrowserClient(url, anonKey);
}
