import { cookies } from "next/headers";
import { APP_LIMITS } from "@/lib/config/limits";
import {
  decodeGuestQuotaCookie,
  encodeGuestQuotaCookie,
  getUtcDateKey,
} from "@/lib/quota/guest-cookie";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { DetectionAnalysisResult } from "./types";

export const GUEST_DETECT_QUOTA_COOKIE = "humanly_guest_detect_quota";

export interface DetectionQuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  isGuest: boolean;
  plan: string;
}

export async function getGuestDetectionQuotaStatus(): Promise<DetectionQuotaStatus> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GUEST_DETECT_QUOTA_COOKIE)?.value;
  const decoded = decodeGuestQuotaCookie(raw);
  const limit = APP_LIMITS.guestDailyDetections;
  return {
    used: decoded.count,
    limit,
    remaining: Math.max(0, limit - decoded.count),
    isGuest: true,
    plan: "guest",
  };
}

export async function buildUpdatedGuestDetectCookieValue(): Promise<{
  cookieValue: string;
  quota: DetectionQuotaStatus;
}> {
  const cookieStore = await cookies();
  const today = getUtcDateKey();
  const decoded = decodeGuestQuotaCookie(
    cookieStore.get(GUEST_DETECT_QUOTA_COOKIE)?.value,
    today,
  );
  const nextCount = decoded.count + 1;
  const limit = APP_LIMITS.guestDailyDetections;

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

export async function getActiveDetectionQuotaStatus(): Promise<{
  userId: string | null;
  quota: DetectionQuotaStatus;
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { userId: null, quota: await getGuestDetectionQuotaStatus() };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { userId: null, quota: await getGuestDetectionQuotaStatus() };
  }

  const today = getUtcDateKey();
  const [{ data: profile }, { data: usageRow }] = await Promise.all([
    supabase.from("profiles").select("plan").eq("id", user.id).maybeSingle(),
    supabase
      .from("usage")
      .select("detection_count")
      .eq("user_id", user.id)
      .eq("usage_date", today)
      .maybeSingle(),
  ]);

  const used =
    usageRow && typeof (usageRow as { detection_count?: number }).detection_count === "number"
      ? (usageRow as { detection_count: number }).detection_count
      : 0;
  const limit = APP_LIMITS.freeDailyDetections;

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

export async function recordAuthenticatedDetection(params: {
  userId: string;
  inputText: string;
  analysis: DetectionAnalysisResult;
  sourceType: "text" | "txt" | "docx";
  fileName?: string | null;
  saveToHistory: boolean;
  plan?: string;
}): Promise<{
  savedId: string | null;
  reportSaved: boolean;
  saveError?: string;
  quota: DetectionQuotaStatus;
}> {
  const supabase = await createServerSupabaseClient();
  const limit = APP_LIMITS.freeDailyDetections;
  const today = getUtcDateKey();

  if (!supabase) {
    return {
      savedId: null,
      reportSaved: false,
      quota: {
        used: 1,
        limit,
        remaining: Math.max(0, limit - 1),
        isGuest: false,
        plan: params.plan ?? "free",
      },
    };
  }

  let savedId: string | null = null;
  let reportSaved = false;
  let saveError: string | undefined;

  // Never store submitted text unless the user explicitly consented
  if (params.saveToHistory) {
    const { data: inserted, error: insertError } = await supabase
      .from("detection_reports")
      .insert({
        user_id: params.userId,
        input_text: params.inputText,
        analysis_result: params.analysis,
        detector_provider: params.analysis.provider,
        detector_mode: params.analysis.mode,
        word_count: params.analysis.metrics.wordCount,
        source_type: params.sourceType,
        file_name: params.fileName ?? null,
      })
      .select("id")
      .single();

    if (insertError) {
      saveError = insertError.message;
      console.error("[Supabase] Failed to save detection report:", insertError.message);
    } else if (inserted?.id) {
      savedId = inserted.id;
      reportSaved = true;
    }
  }

  let usedCount = 0;
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "increment_daily_detection_usage",
    { p_words: params.analysis.metrics.wordCount },
  );

  if (!rpcError && Array.isArray(rpcData) && rpcData[0]) {
    usedCount = rpcData[0].detection_count ?? 1;
  } else {
    const { data: existing } = await supabase
      .from("usage")
      .select("rewrite_count, detection_count, words_processed")
      .eq("user_id", params.userId)
      .eq("usage_date", today)
      .maybeSingle();

    const prevDetect =
      existing && typeof (existing as { detection_count?: number }).detection_count === "number"
        ? (existing as { detection_count: number }).detection_count
        : 0;
    const nextDetect = prevDetect + 1;
    const nextWords = (existing?.words_processed ?? 0) + params.analysis.metrics.wordCount;

    const { error: upsertError } = await supabase.from("usage").upsert(
      {
        user_id: params.userId,
        usage_date: today,
        rewrite_count: existing?.rewrite_count ?? 0,
        detection_count: nextDetect,
        words_processed: nextWords,
      },
      { onConflict: "user_id,usage_date" },
    );

    if (upsertError) {
      console.error("[Supabase] Failed to update detection usage:", upsertError.message);
    }
    usedCount = nextDetect;
  }

  return {
    savedId,
    reportSaved,
    saveError,
    quota: {
      used: usedCount,
      limit,
      remaining: Math.max(0, limit - usedCount),
      isGuest: false,
      plan: params.plan ?? "free",
    },
  };
}
