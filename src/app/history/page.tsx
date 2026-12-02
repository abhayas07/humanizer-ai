import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Lock } from "lucide-react";
import { HistoryClient } from "@/components/history/HistoryClient";
import type { RewriteRecord } from "@/components/dashboard/DashboardClient";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Rewrite History",
  description: "Search, compare, export, and manage your saved Humanly AI rewrites.",
};

function HistorySkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-5">
      <Skeleton className="h-12 w-60" />
      <Skeleton className="h-16 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
    </div>
  );
}

async function HistoryContent() {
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
            Sign in to access Rewrite History
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-zinc-400">
            Authenticated accounts automatically store rewrites privately with search
            and one-click TXT export.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-5 text-sm font-medium text-white"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-white/[0.1] bg-[#14141c] px-5 text-sm font-medium text-zinc-200 hover:bg-[#1a1a25]"
            >
              Create Free Account
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const { data } = await supabase
    .from("rewrites")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return <HistoryClient initialItems={(data as RewriteRecord[]) ?? []} />;
}

export default function HistoryPage() {
  return (
    <Suspense fallback={<HistorySkeleton />}>
      <HistoryContent />
    </Suspense>
  );
}
