import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Lock } from "lucide-react";
import { SettingsClient } from "@/components/settings/SettingsClient";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { getServerUserContext } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your Humanly AI profile and default writing preferences.",
};

function SettingsSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <Skeleton className="h-12 w-56" />
      <Skeleton className="h-80 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  );
}

async function SettingsContent() {
  const ctx = await getServerUserContext();

  if (!ctx) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16">
        <Card className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-[#161621] text-[#9B82FF]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold text-white">
            Sign in to manage Settings
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-zinc-400">
            Customize your default mode, rewriting strength, and account profile once
            signed in.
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
              Back to Studio
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <SettingsClient
      email={ctx.user.email ?? ""}
      initialFullName={
        ctx.profile?.full_name || ctx.user.email?.split("@")[0] || ""
      }
      plan={ctx.profile?.plan ?? "free"}
      initialMode={ctx.profile?.default_mode ?? "professional"}
      initialStrength={ctx.profile?.default_strength ?? "balanced"}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}
