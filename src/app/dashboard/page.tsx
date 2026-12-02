import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Lock } from "lucide-react";
import { DashboardClient, type RewriteRecord } from "@/components/dashboard/DashboardClient";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { APP_LIMITS } from "@/lib/config/limits";
import { getUtcDateKey } from "@/lib/quota/guest-cookie";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Monitor your daily Humanly AI quota and recent writing refinements.",
};

function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <Skeleton className="h-12 w-64" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

async function DashboardContent() {
  const supabase = await createServerSupabaseClient();
  const { data: userData } = supabase
    ? await supabase.auth.getUser()
    : { data: { user: null } };

  const user = userData.user;

  if (!supabase || !user) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16">
        <Card className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-[#161621] text-[#9B82FF]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold text-white">
            Sign in to view your Dashboard
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-zinc-400">
            Create a free account or sign in to track daily usage, save your rewrite
            history, and sync writing preferences.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-5 text-sm font-medium text-white"
            >
              Sign in
            </Link>
            <Link
              href="/humanizer"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-white/[0.1] bg-[#14141c] px-5 text-sm font-medium text-zinc-200 hover:bg-[#1a1a25]"
            >
              Continue as Guest
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const today = getUtcDateKey();
  const [{ data: profile }, { data: usageRow }, { data: recent }, { count }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("usage")
        .select("rewrite_count, words_processed")
        .eq("user_id", user.id)
        .eq("usage_date", today)
        .maybeSingle(),
      supabase
        .from("rewrites")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("rewrites")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
    ]);

  const displayName =
    profile?.full_name?.trim() || user.email?.split("@")[0] || "Writer";

  return (
    <DashboardClient
      displayName={displayName}
      plan={profile?.plan ?? "free"}
      usedToday={usageRow?.rewrite_count ?? 0}
      dailyLimit={APP_LIMITS.freeDailyRewrites}
      wordsToday={usageRow?.words_processed ?? 0}
      totalRewrites={count ?? 0}
      recentRewrites={(recent as RewriteRecord[]) ?? []}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
