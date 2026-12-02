"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eraser,
  FileText,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import {
  APP_LIMITS,
  REWRITE_STRENGTHS,
  WRITING_MODES,
  type RewriteStrength,
  type WritingMode,
} from "@/lib/config/limits";
import { cn, countCharacters, countWords } from "@/lib/utils";

export interface QuotaSnapshot {
  used: number;
  limit: number;
  remaining: number;
  isGuest: boolean;
  plan: string;
  aiMode: "gemini" | "mock";
  model: string;
}

interface HumanizeApiResponse {
  variations: string[];
  mode: WritingMode;
  strength: RewriteStrength;
  provider: string;
  model: string;
  isMock: boolean;
  savedId?: string | null;
  quota: {
    used: number;
    limit: number;
    remaining: number;
    isGuest: boolean;
  };
}

const SAMPLE_TEXT =
  "In order to ensure optimal cross-departmental alignment during the Q4 product rollout, all engineering and marketing stakeholders are kindly requested to submit their finalized deliverables prior to November 18. Furthermore, it is imperative that we maintain a 99.9% uptime benchmark throughout the migration window so that enterprise clients experience zero disruption to their daily operations.";

const LOADING_STAGES = [
  "Reading structure & key facts…",
  "Improving cadence & clarity…",
  "Generating clean variations…",
];

interface HumanizerWorkspaceProps {
  initialMode?: WritingMode;
  initialStrength?: RewriteStrength;
  initialText?: string;
}

export function HumanizerWorkspace({
  initialMode = "professional",
  initialStrength = "balanced",
  initialText = "",
}: HumanizerWorkspaceProps) {
  const { toast } = useToast();

  const [inputText, setInputText] = React.useState(initialText);
  const [mode, setMode] = React.useState<WritingMode>(initialMode);
  const [strength, setStrength] = React.useState<RewriteStrength>(initialStrength);

  const [variations, setVariations] = React.useState<string[]>([]);
  const [activeVariationIdx, setActiveVariationIdx] = React.useState(0);
  const [isMockOutput, setIsMockOutput] = React.useState(false);
  const [activeProvider, setActiveProvider] = React.useState<string | null>(null);

  const [isLoading, setIsLoading] = React.useState(false);
  const [loadingStageIdx, setLoadingStageIdx] = React.useState(0);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const [quota, setQuota] = React.useState<QuotaSnapshot | null>(null);
  const [quotaLoading, setQuotaLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    fetch("/api/quota", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<QuotaSnapshot>) : null))
      .then((data) => {
        if (active && data) {
          setQuota(data);
        }
      })
      .catch(() => {
        // Non-fatal: workspace remains usable and server enforces quota on POST
      })
      .finally(() => {
        if (active) setQuotaLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!isLoading) return;
    const timer = setInterval(() => {
      setLoadingStageIdx((prev) => (prev + 1) % LOADING_STAGES.length);
    }, 1400);
    return () => clearInterval(timer);
  }, [isLoading]);

  const inputWords = countWords(inputText);
  const inputChars = countCharacters(inputText);
  const isOversized = inputChars > APP_LIMITS.maxInputChars;
  const activeOutput = variations[activeVariationIdx] ?? "";
  const outputWords = countWords(activeOutput);
  const outputChars = countCharacters(activeOutput);

  const activeModeObj = WRITING_MODES.find((m) => m.id === mode);
  const activeStrengthObj = REWRITE_STRENGTHS.find((s) => s.id === strength);

  const handleHumanize = async () => {
    setErrorMessage(null);

    const trimmed = inputText.trim();
    if (!trimmed) {
      const msg = "Please paste or type some text before clicking Humanize.";
      setErrorMessage(msg);
      toast({ title: "Input required", description: msg, type: "error" });
      return;
    }

    if (trimmed.length < APP_LIMITS.minInputChars) {
      const msg = `Please enter at least ${APP_LIMITS.minInputChars} characters so there is enough context to rewrite cleanly.`;
      setErrorMessage(msg);
      toast({ title: "Input too short", description: msg, type: "error" });
      return;
    }

    if (inputChars > APP_LIMITS.maxInputChars) {
      const msg = `Input exceeds the ${APP_LIMITS.maxInputChars.toLocaleString()}-character limit. Please shorten your text.`;
      setErrorMessage(msg);
      toast({ title: "Text too long", description: msg, type: "error" });
      return;
    }

    setLoadingStageIdx(0);
    setIsLoading(true);
    try {
      const res = await fetch("/api/humanize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          mode,
          strength,
        }),
      });

      const payload = (await res.json().catch(() => null)) as
        | HumanizeApiResponse
        | { error?: string; code?: string; quota?: QuotaSnapshot }
        | null;

      if (!res.ok) {
        const message =
          (payload && "error" in payload && payload.error) ||
          (res.status === 429
            ? "You have reached your current request or daily quota limit."
            : "Unable to rewrite text right now. Please try again.");
        setErrorMessage(message);
        if (payload && "quota" in payload && payload.quota) {
          setQuota((prev) =>
            prev
              ? {
                  ...prev,
                  used: payload.quota!.used,
                  limit: payload.quota!.limit,
                  remaining: payload.quota!.remaining,
                }
              : null,
          );
        }
        toast({ title: "Rewrite failed", description: message, type: "error" });
        return;
      }

      const data = payload as HumanizeApiResponse;
      setVariations(data.variations ?? []);
      setActiveVariationIdx(0);
      setIsMockOutput(Boolean(data.isMock));
      setActiveProvider(`${data.provider} (${data.model})`);
      setQuota((prev) => ({
        used: data.quota.used,
        limit: data.quota.limit,
        remaining: data.quota.remaining,
        isGuest: data.quota.isGuest,
        plan: prev?.plan ?? (data.quota.isGuest ? "guest" : "free"),
        aiMode: data.isMock ? "mock" : "gemini",
        model: data.model,
      }));

      toast({
        title: data.isMock ? "Mock rewrite generated" : "Text refined",
        description: data.isMock
          ? "Development Mock Mode is active because no Gemini API key is configured."
          : `Generated ${data.variations.length} variation${data.variations.length === 1 ? "" : "s"} in ${mode} mode.`,
        type: data.isMock ? "info" : "success",
      });
    } catch {
      const msg = "Network error while contacting the server. Check your connection and try again.";
      setErrorMessage(msg);
      toast({ title: "Network error", description: msg, type: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!activeOutput) return;
    try {
      await navigator.clipboard.writeText(activeOutput);
      setCopied(true);
      toast({ title: "Copied to clipboard", type: "success" });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({
        title: "Copy failed",
        description: "Clipboard permission was denied by your browser.",
        type: "error",
      });
    }
  };

  const handleDownloadTxt = () => {
    if (!activeOutput) return;
    const blob = new Blob([activeOutput], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `humanly-ai-${mode}-${strength}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast({ title: "Downloaded TXT file", type: "success" });
  };

  const handleClear = () => {
    setInputText("");
    setVariations([]);
    setActiveVariationIdx(0);
    setErrorMessage(null);
    setIsMockOutput(false);
    setActiveProvider(null);
  };

  const quotaReached = quota !== null && quota.remaining <= 0;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Top Header & Quota Bar */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Humanizer Studio
            </h1>
            {quota?.aiMode === "mock" && (
              <Badge variant="warning">Dev Mock Mode</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            Refine clarity, tone, and rhythm while keeping your facts and names intact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {quotaLoading ? (
            <Skeleton className="h-9 w-48 rounded-xl" />
          ) : quota ? (
            <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#101016] px-3.5 py-2 text-xs">
              <div>
                <span className="text-zinc-400">Daily quota: </span>
                <span
                  className={cn(
                    "font-semibold",
                    quotaReached ? "text-rose-400" : "text-white",
                  )}
                >
                  {quota.remaining} / {quota.limit} left
                </span>
              </div>
              {quota.isGuest && (
                <Link
                  href="/signup"
                  className="rounded-lg bg-[#7C5CFF]/20 px-2.5 py-1 font-medium text-[#C0B0FF] transition-colors hover:bg-[#7C5CFF]/30"
                >
                  Get {APP_LIMITS.freeDailyRewrites}/day free
                </Link>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Explicit Mock Mode Notice (Never pretends mock output is real AI) */}
      {(isMockOutput || quota?.aiMode === "mock") && (
        <div
          role="status"
          className="mt-5 flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <div>
            <span className="font-semibold text-amber-100">
              Development Mock Mode Active:
            </span>{" "}
            <span className="text-amber-200/90">
              <code className="rounded bg-black/30 px-1 py-0.5 font-mono text-[11px]">
                GEMINI_API_KEY
              </code>{" "}
              is not configured on the server. Outputs are deterministic local mock
              transformations for development testing and are not real AI-generated rewrites.
            </span>
          </div>
        </div>
      )}

      {/* Controls Bar: Mode & Strength */}
      <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-white/[0.08] bg-[#101016] p-4 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Writing Mode
            </span>
            <span className="hidden text-xs text-zinc-500 sm:inline">
              {activeModeObj?.description}
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Writing Mode"
            className="flex flex-wrap gap-1.5"
          >
            {WRITING_MODES.map((item) => {
              const selected = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMode(item.id)}
                  className={cn(
                    "rounded-xl border px-3.5 py-2 text-xs font-medium transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7c5cff]",
                    selected
                      ? "border-[#7C5CFF]/60 bg-[#7C5CFF]/15 text-white"
                      : "border-white/[0.07] bg-[#0b0b10] text-zinc-400 hover:border-white/[0.15] hover:text-zinc-200",
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 lg:border-l lg:border-white/[0.08] lg:pl-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Rewriting Strength
            </span>
            <span className="text-xs text-zinc-500">
              {activeStrengthObj?.label}
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Rewriting Strength"
            className="grid grid-cols-3 gap-1.5"
          >
            {REWRITE_STRENGTHS.map((item) => {
              const selected = strength === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setStrength(item.id)}
                  title={item.description}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-medium transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7c5cff]",
                    selected
                      ? "border-[#4F7CFF]/60 bg-[#4F7CFF]/15 text-white"
                      : "border-white/[0.07] bg-[#0b0b10] text-zinc-400 hover:border-white/[0.15] hover:text-zinc-200",
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 sm:flex-row sm:items-center"
        >
          <span>{errorMessage}</span>
          {quotaReached && quota?.isGuest && (
            <Link
              href="/signup"
              className="shrink-0 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500/30"
            >
              Sign up for {APP_LIMITS.freeDailyRewrites} daily rewrites
            </Link>
          )}
        </div>
      )}

      {/* Side-by-Side Editors */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Input Editor Panel */}
        <section
          aria-label="Original text editor"
          className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#101016]"
        >
          <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-zinc-400" aria-hidden="true" />
              <label htmlFor="humanizer-input" className="text-sm font-medium text-white">
                Original Text
              </label>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setInputText(SAMPLE_TEXT);
                  setErrorMessage(null);
                }}
              >
                Load sample
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                disabled={!inputText && variations.length === 0}
                aria-label="Clear input and output"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </Button>
            </div>
          </div>

          <textarea
            id="humanizer-input"
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Paste your draft, paragraph, email, or notes here..."
            rows={13}
            aria-describedby="input-stats"
            className="min-h-[300px] w-full flex-1 resize-y bg-transparent p-4 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] px-4 py-3">
            <div id="input-stats" className="flex items-center gap-3 text-xs text-zinc-400">
              <span>{inputWords} words</span>
              <span className="text-zinc-600">•</span>
              <span className={cn(isOversized && "font-medium text-rose-400")}>
                {inputChars.toLocaleString()} / {APP_LIMITS.maxInputChars.toLocaleString()} chars
              </span>
            </div>

            <Button
              variant="primary"
              size="md"
              onClick={handleHumanize}
              loading={isLoading}
              disabled={isOversized || quotaReached}
            >
              {!isLoading && <Wand2 className="h-4 w-4" aria-hidden="true" />}
              {isLoading ? LOADING_STAGES[loadingStageIdx] : "Humanize"}
            </Button>
          </div>
        </section>

        {/* Output Editor Panel */}
        <section
          aria-label="Rewritten text output"
          className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#101016]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#9B82FF]" aria-hidden="true" />
              <span className="text-sm font-medium text-white">Refined Output</span>
              {isMockOutput && (
                <Badge variant="warning" className="text-[11px]">
                  Mock
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopy}
                disabled={!activeOutput || isLoading}
                aria-label="Copy rewritten text"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleDownloadTxt}
                disabled={!activeOutput || isLoading}
                aria-label="Download rewritten text as TXT"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                TXT
              </Button>
            </div>
          </div>

          {/* Variation Tabs */}
          {variations.length > 1 && !isLoading && (
            <div
              role="tablist"
              aria-label="Rewrite variations"
              className="flex items-center gap-1.5 border-b border-white/[0.06] bg-[#0c0c12] px-4 py-2"
            >
              {variations.map((_, idx) => {
                const active = activeVariationIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveVariationIdx(idx)}
                    className={cn(
                      "rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "bg-[#7C5CFF]/20 text-white border border-[#7C5CFF]/40"
                        : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200 border border-transparent",
                    )}
                  >
                    Variation {idx + 1}
                  </button>
                );
              })}
            </div>
          )}

          <div className="min-h-[300px] flex-1 p-4">
            {isLoading ? (
              <div className="space-y-3" aria-live="polite">
                <div className="flex items-center justify-between text-xs text-[#A58EFF]">
                  <span>{LOADING_STAGES[loadingStageIdx]}</span>
                  <span className="font-mono">
                    {mode} · {strength}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-[#7C5CFF] to-[#4F7CFF]" />
                </div>
                <div className="space-y-2.5 pt-3">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-[94%]" />
                  <Skeleton className="h-4 w-[88%]" />
                  <Skeleton className="h-4 w-[92%]" />
                  <Skeleton className="h-4 w-[70%]" />
                </div>
              </div>
            ) : activeOutput ? (
              <div
                tabIndex={0}
                aria-label="Rewritten text result"
                className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-100 focus:outline-none"
              >
                {activeOutput}
              </div>
            ) : (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center px-4">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#151520] text-zinc-400">
                  <Wand2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-zinc-300">
                  Your refined text will appear here
                </p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-zinc-500">
                  Paste text on the left, select your writing mode and strength, and click
                  Humanize.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] px-4 py-3 text-xs text-zinc-400">
            <div className="flex items-center gap-3">
              <span>{outputWords} words</span>
              <span className="text-zinc-600">•</span>
              <span>{outputChars.toLocaleString()} chars</span>
            </div>
            {activeProvider && (
              <span className="font-mono text-[11px] text-zinc-500">
                {activeProvider}
              </span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
