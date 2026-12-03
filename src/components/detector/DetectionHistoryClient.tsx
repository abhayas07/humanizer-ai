"use client";

import * as React from "react";
import Link from "next/link";
import {
  FileText,
  ScanSearch,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import type { DetectionAnalysisResult } from "@/lib/detector/types";
import { formatRelativeTime, truncateText } from "@/lib/utils";
import { DetectorResultsView } from "./DetectorResultsView";

export interface DetectionReportRecord {
  id: string;
  input_text: string;
  analysis_result: DetectionAnalysisResult;
  detector_provider: string;
  detector_mode: "external" | "heuristic" | "mock";
  word_count: number;
  source_type: "text" | "txt" | "docx";
  file_name: string | null;
  created_at: string;
}

export function DetectionHistoryClient({
  initialItems,
}: {
  initialItems: DetectionReportRecord[];
}) {
  const { toast } = useToast();

  const [items, setItems] = React.useState<DetectionReportRecord[]>(initialItems);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [clearingAll, setClearingAll] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(
    initialItems[0]?.id ?? null,
  );

  const fetchReports = React.useCallback(
    async (q: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        const res = await fetch(`/api/detect/history?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as { items: DetectionReportRecord[] };
          setItems(data.items ?? []);
        }
      } catch {
        toast({ title: "Failed to load detection reports", type: "error" });
      } finally {
        setLoading(false);
      }
    },
    [toast],
  );

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/detect/history/${id}`, { method: "DELETE" });
      if (!res.ok) {
        toast({ title: "Delete failed", type: "error" });
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      if (openId === id) setOpenId(null);
      toast({ title: "Detection report deleted", type: "success" });
    } catch {
      toast({ title: "Network error deleting report", type: "error" });
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearAll = async () => {
    if (
      !window.confirm(
        "Delete all saved detection reports? This cannot be undone.",
      )
    ) {
      return;
    }
    setClearingAll(true);
    try {
      const res = await fetch("/api/detect/history", { method: "DELETE" });
      if (!res.ok) {
        toast({ title: "Could not clear history", type: "error" });
        return;
      }
      setItems([]);
      setOpenId(null);
      toast({ title: "Detection history cleared", type: "success" });
    } catch {
      toast({ title: "Network error", type: "error" });
    } finally {
      setClearingAll(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Detection History
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Reports saved with your consent. Open full breakdowns or delete anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/history"
            className="inline-flex h-10 items-center rounded-xl border border-white/[0.1] bg-[#101016] px-4 text-xs font-medium text-zinc-200 hover:bg-[#171721]"
          >
            Rewrite History
          </Link>
          {items.length > 0 && (
            <Button
              variant="danger"
              size="md"
              onClick={handleClearAll}
              loading={clearingAll}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Clear all
            </Button>
          )}
          <Link
            href="/detector"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-4 text-sm font-medium text-white shadow-sm hover:brightness-110"
          >
            <ScanSearch className="h-4 w-4" aria-hidden="true" />
            New Analysis
          </Link>
        </div>
      </div>

      {/* Search */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fetchReports(searchQuery);
        }}
        className="mt-6 flex gap-2 rounded-2xl border border-white/[0.08] bg-[#101016] p-4"
      >
        <div className="relative flex-1">
          <Input
            aria-label="Search detection reports"
            placeholder="Search saved report text or filename..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
          <Search
            className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-zinc-500"
            aria-hidden="true"
          />
        </div>
        <Button type="submit" variant="secondary" size="md">
          Search
        </Button>
      </form>

      {/* List */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
        ) : items.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#161621] text-zinc-400">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-white">
              {searchQuery
                ? "No matching detection reports"
                : "No saved detection reports yet"}
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-zinc-400">
              {searchQuery
                ? "Try a different search term or reset your search."
                : "Reports are only stored when you opt in on the AI Content Detector page."}
            </p>
            {searchQuery ? (
              <Button
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearchQuery("");
                  void fetchReports("");
                }}
              >
                Reset search
              </Button>
            ) : (
              <Link
                href="/detector"
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-4 text-xs font-medium text-white"
              >
                Open AI Detector
              </Link>
            )}
          </Card>
        ) : (
          items.map((item) => {
            const isOpen = openId === item.id;
            const score = item.analysis_result?.estimatedAiLikelihood ?? 0;

            return (
              <Card key={item.id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        item.detector_mode === "external"
                          ? "success"
                          : item.detector_mode === "mock"
                            ? "warning"
                            : "accent"
                      }
                    >
                      {item.detector_mode === "external"
                        ? "External"
                        : item.detector_mode === "mock"
                          ? "Mock"
                          : "Heuristic"}
                    </Badge>
                    <Badge variant="default">{score}% pattern score</Badge>
                    {item.file_name && (
                      <Badge variant="default">{item.file_name}</Badge>
                    )}
                    <span className="text-xs text-zinc-500">
                      {item.word_count} words · {formatRelativeTime(item.created_at)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                    >
                      {isOpen ? "Hide Report" : "Open Report"}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={deletingId === item.id}
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete detection report"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="p-5">
                  {isOpen ? (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-white/[0.07] bg-[#09090d] p-4">
                        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                          Analyzed Input
                        </p>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">
                          {item.input_text}
                        </p>
                      </div>
                      {item.analysis_result && (
                        <DetectorResultsView result={item.analysis_result} />
                      )}
                    </div>
                  ) : (
                    <p className="text-sm leading-relaxed text-zinc-300">
                      {truncateText(item.input_text, 220)}
                    </p>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
