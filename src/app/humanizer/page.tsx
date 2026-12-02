import type { Metadata } from "next";
import { Suspense } from "react";
import { HumanizerWorkspace } from "@/components/humanizer/HumanizerWorkspace";
import { Skeleton } from "@/components/ui/Skeleton";
import { getServerUserContext } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Humanizer Studio",
  description:
    "Side-by-side AI writing humanizer with Casual, Professional, Academic, Simple, and Creative modes.",
};

function WorkspaceSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-5">
      <Skeleton className="h-12 w-72" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-96 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    </div>
  );
}

async function HumanizerLoader() {
  const ctx = await getServerUserContext();

  return (
    <HumanizerWorkspace
      initialMode={ctx?.profile?.default_mode ?? "professional"}
      initialStrength={ctx?.profile?.default_strength ?? "balanced"}
    />
  );
}

export default function HumanizerPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <HumanizerLoader />
    </Suspense>
  );
}
