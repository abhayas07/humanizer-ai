"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  FileText,
  History,
  Settings,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { formatRelativeTime, truncateText } from "@/lib/utils";

export interface RewriteRecord {
  id: string;
  original_text: string;
  rewritten_text: string;
  variations: string[];
  mode: string;
  strength: string;
  input_words: number;
  output_words: number;
  provider: string;
  model: string;
  is_mock: boolean;
  created_at: string;
}

interface DashboardClientProps {
  displayName: string;
  plan: string;
  usedToday: number;
  dailyLimit: number;
  wordsToday: number;
  totalRewrites: number;
  recentRewrites: RewriteRecord[];
}

export function DashboardClient({
  displayName,
  plan,
  usedToday,
  dailyLimit,
  wordsToday,
  totalRewrites,
  recentRewrites,
}: DashboardClientProps) {
  const { toast } = useToast();
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const remaining = Math.max(0, dailyLimit - usedToday);
  const pct = dailyLimit > 0 ? Math.min(100, Math.round((usedToday / dailyLimit) * 100)) : 0;

  const handleCopy = async (item: RewriteRecord) => {
    try {
      await navigator.clipboard.writeText(item.rewritten_text);
      setCopiedId(item.id);
      toast({ title: "Copied rewritten text", type: "success" });
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast({ title: "Copy failed", type: "error" });
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Welcome, {displayName}
            </h1>
            <Badge variant="success" className="capitalize">
              100% {plan}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            Track your daily writing allowance and recent refinement sessions.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/settings"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.1] bg-[#101016] px-4 text-sm font-medium text-zinc-200 transition-colors hover:bg-[#171721]"
          >
            <Settings className="h-4 w-4 text-zinc-400" aria-hidden="true" />
            Settings
          </Link>
          <Link
            href="/humanizer"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-4 text-sm font-medium text-white shadow-sm transition-all hover:brightness-110"
          >
            <Wand2 className="h-4 w-4" aria-hidden="true" />
            New Rewrite
          </Link>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Daily Quota Remaining</span>
              <Sparkles className="h-4 w-4 text-[#9B82FF]" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="text-2xl">
              {remaining}{" "}
              <span className="text-sm font-normal text-zinc-400">
                / {dailyLimit} left today
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C5CFF] to-[#4F7CFF] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-2.5 text-xs text-zinc-500">
              {usedToday} rewrite{usedToday === 1 ? "" : "s"} used today (resets 00:00 UTC)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Words Refined Today</span>
              <FileText className="h-4 w-4 text-zinc-400" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="text-2xl">
              {wordsToday.toLocaleString()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500">
              Total input words processed across your rewrites today.
            </p>
          </CardContent>
        </Card>

        <Card className="sm:col-span-2 lg:col-span-1">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Saved Rewrites</span>
              <History className="h-4 w-4 text-zinc-400" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="text-2xl">
              {totalRewrites.toLocaleString()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/history"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A58EFF] hover:text-[#C5B5FF]"
            >
              Browse full rewrite history
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Recent Activity</h2>
          {recentRewrites.length > 0 && (
            <Link
              href="/history"
              className="text-xs font-medium text-[#A58EFF] hover:text-[#C5B5FF]"
            >
              View all
            </Link>
          )}
        </div>

        {recentRewrites.length === 0 ? (
          <Card className="p-10 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#161621] text-zinc-400">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-semibold text-white">No rewrites yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-zinc-400">
              Your saved rewrites will appear here once you process your first draft in
              the Humanizer Studio.
            </p>
            <Link
              href="/humanizer"
              className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5674FF] px-4 text-xs font-medium text-white"
            >
              Open Humanizer Studio
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Card>
        ) : (
          <div className="space-y-3">
            {recentRewrites.map((item) => (
              <Card key={item.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent" className="capitalize">
                      {item.mode}
                    </Badge>
                    <Badge variant="default" className="capitalize">
                      {item.strength}
                    </Badge>
                    {item.is_mock && <Badge variant="warning">Mock</Badge>}
                    <span className="text-xs text-zinc-500">
                      {item.input_words}w → {item.output_words}w
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-500">
                      {formatRelativeTime(item.created_at)}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopy(item)}
                      aria-label="Copy rewritten text"
                    >
                      {copiedId === item.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Copy
                    </Button>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-zinc-200">
                  {truncateText(item.rewritten_text, 220)}
                </p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
