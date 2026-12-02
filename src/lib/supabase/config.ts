export function getSupabaseConfig(): {
  url: string;
  anonKey: string;
  configured: boolean;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const isValidUrl = /^https?:\/\/.+/.test(url);

  return {
    url,
    anonKey,
    configured: isValidUrl && anonKey.length > 0,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig().configured;
}
