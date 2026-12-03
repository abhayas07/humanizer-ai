"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  History as HistoryIcon,
  Search,
  Trash2,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { WRITING_MODES } from "@/lib/config/limits";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { RewriteRecord } from "@/components/dashboard/DashboardClient";

export function HistoryClient({ initialItems }: { initialItems: RewriteRecord[] }) {
  const { toast } = useToast();

  const [items, setItems] = React.useState<RewriteRecord[]>(initialItems);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedMode, setSelectedMode] = React.useState<string>("all");
  const [loading, setLoading] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [clearingAll, setClearingAll] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [expandedId, setExpandedId] = React.useState<string | null>(
    initialItems[0]?.id ?? null,
  );

  const fetchHistory = React.useCallback(async (q: string, mode: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (mode !== "all") params.set("mode", mode);
      const res = await fetch(`/api/history?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { items: RewriteRecord[] };
        setItems(data.items ?? []);
      }
    } catch {
      toast({
        title: "Could not refresh history",
        description: "Please try again.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchHistory(searchQuery, selectedMode);
  };

  const handleModeChange = (nextMode: string) => {
    setSelectedMode(nextMode);
    void fetchHistory(searchQuery, nextMode);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/history/${id}`, { method: "DELETE" });
      if (!res.ok) {
        toast({ title: "Delete failed", type: "error" });
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      toast({ title: "Rewrite deleted", type: "success" });
    } catch {
      toast({ title: "Network error deleting entry", type: "error" });
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm("Delete all saved rewrite history? This cannot be undone.")) {
      return;
    }
    setClearingAll(true);
    try {
      const res = await fetch("/api/history", { method: "DELETE" });
      if (!res.ok) {
        toast({ title: "Failed to clear history", type: "error" });
        return;
      }
      setItems([]);
      toast({ title: "History cleared", type: "success" });
    } catch {
      toast({ title: "Network error clearing history", type: "error" });
    } finally {
      setClearingAll(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast({ title: "Copied to clipboard", type: "success" });
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast({ title: "Copy failed", type: "error" });
    }
  };

  const handleDownload = (item: RewriteRecord) => {
    const blob = new Blob([item.rewritten_text], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `humanly-${item.mode}-${item.id.slice(0, 8)}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Rewrite History
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Search, compare, export, or delete your saved writing refinements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/detector/history"
            className="inline-flex h-10 items-center rounded-xl border border-white/[0.1] bg-[#101016] px-4 text-xs font-medium text-zinc-200 hover:bg-[#171721]"
          >
            Detection History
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
            href="/humanizer"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-4 text-sm font-medium text-white shadow-sm hover:brightness-110"
          >
            <Wand2 className="h-4 w-4" aria-hidden="true" />
            New Rewrite
          </Link>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#101016] p-4 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Input
              aria-label="Search rewrite history"
              placeholder="Search original or rewritten text..."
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

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by writing mode">
          <button
            type="button"
            onClick={() => handleModeChange("all")}
            className={cn(
              "rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              selectedMode === "all"
                ? "border-[#7C5CFF]/60 bg-[#7C5CFF]/15 text-white"
                : "border-white/[0.07] bg-[#0b0b10] text-zinc-400 hover:text-zinc-200",
            )}
          >
            All
          </button>
          {WRITING_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleModeChange(m.id)}
              className={cn(
                "rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                selectedMode === m.id
                  ? "border-[#7C5CFF]/60 bg-[#7C5CFF]/15 text-white"
                  : "border-white/[0.07] bg-[#0b0b10] text-zinc-400 hover:text-zinc-200",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
        ) : items.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#161621] text-zinc-400">
              <HistoryIcon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-white">
              {searchQuery || selectedMode !== "all"
                ? "No matching rewrites found"
                : "Your rewrite history is empty"}
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-zinc-400">
              {searchQuery || selectedMode !== "all"
                ? "Try clearing your search filter or switching writing modes."
                : "Every rewrite you generate while signed in is automatically saved here."}
            </p>
            {(searchQuery || selectedMode !== "all") && (
              <Button
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedMode("all");
                  void fetchHistory("", "all");
                }}
              >
                Reset filters
              </Button>
            )}
          </Card>
        ) : (
          items.map((item) => {
            const expanded = expandedId === item.id;
            return (
              <Card key={item.id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent" className="capitalize">
                      {item.mode}
                    </Badge>
                    <Badge variant="default" className="capitalize">
                      {item.strength}
                    </Badge>
                    {item.is_mock && <Badge variant="warning">Mock</Badge>}
                    <span className="text-xs text-zinc-500">
                      {item.input_words}w → {item.output_words}w ·{" "}
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setExpandedId(expanded ? null : item.id)
                      }
                    >
                      {expanded ? "Collapse" : "Compare"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleCopy(item.id, item.rewritten_text)}
                      aria-label="Copy rewritten text"
                    >
                      {copiedId === item.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Copy
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDownload(item)}
                      aria-label="Download rewrite as TXT"
                    >
                      <Download className="h-3.5 w-3.5" />
                      TXT
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={deletingId === item.id}
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete rewrite"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="p-5">
                  {expanded ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-xl border border-white/[0.06] bg-[#09090d] p-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                          Original
                        </p>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-400">
                          {item.original_text}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#7C5CFF]/25 bg-[#12121b] p-4 space-y-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#A58EFF]">
                          Refined Output
                        </p>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-100">
                          {item.rewritten_text}
                        </p>
                        {Array.isArray(item.variations) && item.variations.length > 1 && (
                          <div className="border-t border-white/[0.08] pt-3 space-y-2">
                            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                              Other Saved Variations ({item.variations.length - 1})
                            </p>
                            {item.variations.slice(1).map((variant, vIdx) => (
                              <div
                                key={vIdx}
                                className="rounded-lg border border-white/[0.06] bg-[#0b0b12] p-3 text-xs leading-relaxed text-zinc-300"
                              >
                                <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-500">
                                  <span>Variation {vIdx + 2}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(`${item.id}-v${vIdx}`, variant)}
                                    className="text-[#A58EFF] hover:text-white cursor-pointer"
                                  >
                                    {copiedId === `${item.id}-v${vIdx}` ? "Copied" : "Copy"}
                                  </button>
                                </div>
                                <p className="whitespace-pre-wrap">{variant}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="line-clamp-3 text-sm leading-relaxed text-zinc-200">
                      {item.rewritten_text}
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
