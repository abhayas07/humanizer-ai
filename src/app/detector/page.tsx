import type { Metadata } from "next";
import { Suspense } from "react";
import { DetectorWorkspace } from "@/components/detector/DetectorWorkspace";
import { Skeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = {
  title: "AI Content Detector",
  description:
    "Analyze paragraphs, essays, lists, and TXT/DOCX documents for predictable writing patterns with transparent uncertainty notices.",
};

function DetectorSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-5">
      <Skeleton className="h-12 w-72" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Skeleton className="h-[460px] w-full rounded-2xl" />
        <Skeleton className="h-[460px] w-full rounded-2xl" />
      </div>
    </div>
  );
}

export default function DetectorPage() {
  return (
    <Suspense fallback={<DetectorSkeleton />}>
      <DetectorWorkspace />
    </Suspense>
  );
}
