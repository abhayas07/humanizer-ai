import { cookies } from "next/headers";
import { APP_LIMITS, type RewriteStrength, type WritingMode } from "@/lib/config/limits";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { countCharacters, countWords } from "@/lib/utils";
import {
  GUEST_QUOTA_COOKIE,
  decodeGuestQuotaCookie,
  encodeGuestQuotaCookie,
  getUtcDateKey,
} from "./guest-cookie";

export interface QuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  isGuest: boolean;
  plan: string;
}

export async function getGuestQuotaStatus(): Promise<QuotaStatus> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GUEST_QUOTA_COOKIE)?.value;
  const decoded = decodeGuestQuotaCookie(raw);
  const limit = APP_LIMITS.guestDailyRewrites;
  return {
    used: decoded.count,
    limit,
    remaining: Math.max(0, limit - decoded.count),
    isGuest: true,
    plan: "guest",
  };
}

export async function buildUpdatedGuestCookieValue(): Promise<{
  cookieValue: string;
  quota: QuotaStatus;
}> {
  const cookieStore = await cookies();
  const today = getUtcDateKey();
  const decoded = decodeGuestQuotaCookie(cookieStore.get(GUEST_QUOTA_COOKIE)?.value, today);
  const nextCount = decoded.count + 1;
  const limit = APP_LIMITS.guestDailyRewrites;

  return {
    cookieValue: encodeGuestQuotaCookie({ date: today, count: nextCount }),
    quota: {
      used: nextCount,
      limit,
      remaining: Math.max(0, limit - nextCount),
      isGuest: true,
      plan: "guest",
    },
  };
}

export async function getActiveQuotaStatus(): Promise<{
  userId: string | null;
  quota: QuotaStatus;
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { userId: null, quota: await getGuestQuotaStatus() };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { userId: null, quota: await getGuestQuotaStatus() };
  }

  const today = getUtcDateKey();
  const [{ data: profile }, { data: usageRow }] = await Promise.all([
    supabase.from("profiles").select("plan").eq("id", user.id).maybeSingle(),
    supabase
      .from("usage")
      .select("rewrite_count")
      .eq("user_id", user.id)
      .eq("usage_date", today)
      .maybeSingle(),
  ]);

  const used = usageRow?.rewrite_count ?? 0;
  const limit = APP_LIMITS.freeDailyRewrites;

  return {
    userId: user.id,
    quota: {
      used,
      limit,
      remaining: Math.max(0, limit - used),
      isGuest: false,
      plan: profile?.plan ?? "free",
    },
  };
}

export async function recordAuthenticatedRewrite(params: {
  userId: string;
  originalText: string;
  variations: string[];
  mode: WritingMode;
  strength: RewriteStrength;
  provider: string;
  model: string;
  isMock: boolean;
  plan?: string;
}): Promise<{
  savedId: string | null;
  historySaved: boolean;
  saveError?: string;
  quota: QuotaStatus;
}> {
  const supabase = await createServerSupabaseClient();
  const limit = APP_LIMITS.freeDailyRewrites;
  const today = getUtcDateKey();

  if (!supabase) {
    return {
      savedId: null,
      historySaved: false,
      saveError: "Supabase client is not configured.",
      quota: {
        used: 1,
        limit,
        remaining: Math.max(0, limit - 1),
        isGuest: false,
        plan: params.plan ?? "free",
      },
    };
  }

  const primaryOutput = params.variations[0] ?? "";
  const inputWords = countWords(params.originalText);
  const outputWords = countWords(primaryOutput);

  const { data: inserted, error: insertError } = await supabase
    .from("rewrites")
    .insert({
      user_id: params.userId,
      original_text: params.originalText,
      rewritten_text: primaryOutput,
      variations: params.variations,
      mode: params.mode,
      strength: params.strength,
      input_words: inputWords,
      output_words: outputWords,
      input_chars: countCharacters(params.originalText),
      output_chars: countCharacters(primaryOutput),
      provider: params.provider,
      model: params.model,
      is_mock: params.isMock,
    })
    .select("id")
    .single();

  if (insertError) {
    console.error("[Supabase] Failed to save rewrite history:", insertError.message);
  }

  let usedCount = 0;
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "increment_daily_usage",
    { p_words: inputWords },
  );

  if (!rpcError && Array.isArray(rpcData) && rpcData[0]) {
    usedCount = rpcData[0].rewrite_count ?? 1;
  } else {
    // Graceful fallback if RPC has not been migrated yet
    const { data: existing } = await supabase
      .from("usage")
      .select("rewrite_count, words_processed")
      .eq("user_id", params.userId)
      .eq("usage_date", today)
      .maybeSingle();

    const nextRewrites = (existing?.rewrite_count ?? 0) + 1;
    const nextWords = (existing?.words_processed ?? 0) + inputWords;

    const { error: upsertError } = await supabase.from("usage").upsert(
      {
        user_id: params.userId,
        usage_date: today,
        rewrite_count: nextRewrites,
        words_processed: nextWords,
      },
      { onConflict: "user_id,usage_date" },
    );
    if (upsertError) {
      console.error("[Supabase] Failed to update daily usage:", upsertError.message);
    }
    usedCount = nextRewrites;
  }

  return {
    savedId: inserted?.id ?? null,
    historySaved: Boolean(inserted?.id),
    saveError: insertError?.message,
    quota: {
      used: usedCount,
      limit,
      remaining: Math.max(0, limit - usedCount),
      isGuest: false,
      plan: params.plan ?? "free",
    },
  };
}
