"use client";

import * as React from "react";
import Link from "next/link";
import {
  Eraser,
  FileText,
  History,
  ScanSearch,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { APP_LIMITS } from "@/lib/config/limits";
import type { DetectionAnalysisResult, DetectorMode } from "@/lib/detector/types";
import { cn, countCharacters, countWords } from "@/lib/utils";
import { DetectorResultsView } from "./DetectorResultsView";

interface DetectorQuotaSnapshot {
  used: number;
  limit: number;
  remaining: number;
  isGuest: boolean;
  isAuthenticated: boolean;
  plan: string;
  detectorMode: DetectorMode;
  provider: string;
  model: string;
  isVerifiedDetector: boolean;
  isMock: boolean;
}

const SAMPLE_ESSAY = `In today's fast-paced digital landscape, organizations must leverage innovative communication strategies to navigate the complexities of remote collaboration. Furthermore, it is important to note that clear documentation plays a pivotal role in ensuring alignment across distributed teams.

Moreover, structured feedback loops facilitate continuous improvement and foster accountability. Ultimately, adopting transparent workflows underscores the importance of shared goals across every department.`;

const SAMPLE_BULLETS = `Key project risks observed in Q3:
- Vendor onboarding slipped by 12 days because security questionnaires arrived incomplete.
- Our staging database ran out of connections during Tuesday's load test, so Sarah bumped the pool size to 40.
- Mobile checkout still feels slightly cramped on 375px screens—needs one more design pass before Friday.`;

export function DetectorWorkspace() {
  const { toast } = useToast();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [inputText, setInputText] = React.useState("");
  const [sourceType, setSourceType] = React.useState<"text" | "txt" | "docx">("text");
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [saveToHistory, setSaveToHistory] = React.useState(false);

  const [analyzing, setAnalyzing] = React.useState(false);
  const [extractingFile, setExtractingFile] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<DetectionAnalysisResult | null>(null);

  const [quota, setQuota] = React.useState<DetectorQuotaSnapshot | null>(null);
  const [quotaLoading, setQuotaLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    fetch("/api/detect", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<DetectorQuotaSnapshot>) : null))
      .then((data) => {
        if (active && data) {
          setQuota(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setQuotaLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const wordCount = countWords(inputText);
  const charCount = countCharacters(inputText);
  const isOversized =
    charCount > APP_LIMITS.detectorMaxChars ||
    wordCount > APP_LIMITS.detectorMaxWords;
  const quotaReached = quota !== null && quota.remaining <= 0;

  const handleFileUpload = async (file: File) => {
    setErrorMessage(null);

    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".txt") && !lower.endsWith(".docx")) {
      const msg = "Unsupported file format. Please upload a .txt or .docx document.";
      setErrorMessage(msg);
      toast({ title: "Unsupported file", description: msg, type: "error" });
      return;
    }

    if (file.size > APP_LIMITS.detectorMaxFileBytes) {
      const maxMb = (APP_LIMITS.detectorMaxFileBytes / (1024 * 1024)).toFixed(1);
      const msg = `File exceeds the ${maxMb} MB maximum file size.`;
      setErrorMessage(msg);
      toast({ title: "File too large", description: msg, type: "error" });
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("extractOnly", "true");

    setExtractingFile(true);
    try {
      const res = await fetch("/api/detect", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json().catch(() => null)) as {
        extractedText?: string;
        sourceType?: "txt" | "docx";
        fileName?: string;
        error?: string;
      } | null;

      if (!res.ok || !payload?.extractedText) {
        const msg = payload?.error || "Failed to read text from uploaded file.";
        setErrorMessage(msg);
        toast({ title: "Upload failed", description: msg, type: "error" });
        return;
      }

      setInputText(payload.extractedText);
      setSourceType(payload.sourceType ?? "txt");
      setFileName(payload.fileName ?? file.name);
      setResult(null);
      toast({
        title: "Document loaded",
        description: `Extracted text from ${file.name} with structure preserved.`,
        type: "success",
      });
    } catch {
      const msg = "Network error while reading the uploaded document.";
      setErrorMessage(msg);
      toast({ title: "Upload error", description: msg, type: "error" });
    } finally {
      setExtractingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleAnalyze = async () => {
    setErrorMessage(null);
    const trimmed = inputText.trim();

    if (!trimmed) {
      const msg = "Please paste text or upload a TXT/DOCX document before analyzing.";
      setErrorMessage(msg);
      toast({ title: "Input required", description: msg, type: "error" });
      return;
    }

    if (trimmed.length < APP_LIMITS.detectorMinChars) {
      const msg = `Please enter at least ${APP_LIMITS.detectorMinChars} characters to analyze.`;
      setErrorMessage(msg);
      toast({ title: "Text too short", description: msg, type: "error" });
      return;
    }

    if (isOversized) {
      const msg = `Input exceeds the limit of ${APP_LIMITS.detectorMaxChars.toLocaleString()} characters or ${APP_LIMITS.detectorMaxWords.toLocaleString()} words.`;
      setErrorMessage(msg);
      toast({ title: "Input too long", description: msg, type: "error" });
      return;
    }

    setAnalyzing(true);
    try {
      const res = await fetch("/api/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          saveToHistory: Boolean(quota?.isAuthenticated && saveToHistory),
          sourceType,
          fileName,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        analysis?: DetectionAnalysisResult;
        reportSaved?: boolean;
        saveWarning?: string;
        quota?: DetectorQuotaSnapshot;
        error?: string;
      } | null;

      if (!res.ok || !payload?.analysis) {
        const msg = payload?.error || "Unable to complete analysis right now.";
        setErrorMessage(msg);
        if (payload?.quota) {
          setQuota((prev) => (prev ? { ...prev, ...payload.quota } : prev));
        }
        toast({ title: "Analysis failed", description: msg, type: "error" });
        return;
      }

      setResult(payload.analysis);
      if (payload.quota) {
        setQuota((prev) => (prev ? { ...prev, ...payload.quota } : prev));
      }

      if (payload.saveWarning) {
        toast({
          title: "Analysis complete (history not saved)",
          description: payload.saveWarning,
          type: "info",
        });
      } else {
        toast({
          title: payload.reportSaved
            ? "Analysis complete & saved"
            : "Analysis complete",
          description: payload.analysis.isVerifiedDetector
            ? `Analyzed via ${payload.analysis.provider}.`
            : payload.analysis.isMock
              ? "Development Mock Mode active — simulated results."
              : "Heuristic writing-pattern report generated.",
          type: payload.analysis.isMock ? "info" : "success",
        });
      }
    } catch {
      const msg = "Network error while analyzing text. Please try again.";
      setErrorMessage(msg);
      toast({ title: "Network error", description: msg, type: "error" });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleClear = () => {
    setInputText("");
    setSourceType("text");
    setFileName(null);
    setResult(null);
    setErrorMessage(null);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              AI Content Detector
            </h1>
            {quota?.isMock ? (
              <Badge variant="warning">Dev Mock Mode</Badge>
            ) : quota?.isVerifiedDetector ? (
              <Badge variant="success">External Detector</Badge>
            ) : (
              <Badge variant="accent">Heuristic Pattern Analysis</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            Inspect sentence-by-sentence predictability, repetitive transitions, and
            paragraph structure across text, TXT, and DOCX documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {quotaLoading ? (
            <Skeleton className="h-9 w-44 rounded-xl" />
          ) : quota ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#101016] px-3.5 py-2 text-xs">
              <span className="text-zinc-400">Daily checks: </span>
              <span
                className={cn(
                  "font-semibold",
                  quotaReached ? "text-rose-400" : "text-white",
                )}
              >
                {quota.remaining} / {quota.limit} left
              </span>
            </div>
          ) : null}

          <Link
            href="/detector/history"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#101016] px-3.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-[#171721]"
          >
            <History className="h-3.5 w-3.5 text-[#9B82FF]" aria-hidden="true" />
            Detection History
          </Link>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {errorMessage}
        </div>
      )}

      {/* Split Workspace: Left Input, Right Analysis Results */}
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Side: Text & Document Input */}
        <section
          aria-label="Document input panel"
          className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#101016] lg:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-zinc-400" aria-hidden="true" />
              <label htmlFor="detector-input" className="text-sm font-medium text-white">
                Input Text or Document
              </label>
              {fileName && (
                <Badge variant="default" className="max-w-[160px] truncate">
                  {fileName}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setInputText(SAMPLE_ESSAY);
                  setSourceType("text");
                  setFileName(null);
                  setErrorMessage(null);
                }}
              >
                Essay sample
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setInputText(SAMPLE_BULLETS);
                  setSourceType("text");
                  setFileName(null);
                  setErrorMessage(null);
                }}
              >
                Bullets sample
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                disabled={!inputText && !result}
                aria-label="Clear input and results"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </Button>
            </div>
          </div>

          <textarea
            id="detector-input"
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (sourceType !== "text") {
                setSourceType("text");
                setFileName(null);
              }
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Paste paragraphs, essays, bullet points, numbered lists, or individual sentences here..."
            rows={15}
            aria-describedby="detector-input-stats"
            className="min-h-[340px] w-full resize-y bg-transparent p-4 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />

          {/* File Upload Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] bg-[#0c0c12] px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="sr-only"
                id="detector-file-upload"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file);
                }}
              />
              <Button
                variant="secondary"
                size="sm"
                loading={extractingFile}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Upload TXT / DOCX
              </Button>
              <span className="text-[11px] text-zinc-500">
                Max {(APP_LIMITS.detectorMaxFileBytes / (1024 * 1024)).toFixed(0)} MB
              </span>
            </div>

            <div id="detector-input-stats" className="flex items-center gap-2.5 text-xs text-zinc-400">
              <span>{wordCount} words</span>
              <span className="text-zinc-600">•</span>
              <span className={cn(isOversized && "font-medium text-rose-400")}>
                {charCount.toLocaleString()} / {APP_LIMITS.detectorMaxChars.toLocaleString()} chars
              </span>
            </div>
          </div>

          {/* Consent & Analyze Footer */}
          <div className="flex flex-col gap-3 border-t border-white/[0.07] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            {quota?.isAuthenticated ? (
              <label className="inline-flex items-start gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveToHistory}
                  onChange={(e) => setSaveToHistory(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-white/20 bg-[#0b0b10] accent-[#7C5CFF]"
                />
                <span>Save report to my private Detection History (opt-in)</span>
              </label>
            ) : (
              <p className="text-[11px] text-zinc-500">
                Submitted text is never stored for guest checks.{" "}
                <Link href="/login" className="text-[#A58EFF] hover:underline">
                  Sign in
                </Link>{" "}
                to save reports optionally.
              </p>
            )}

            <Button
              variant="primary"
              size="md"
              onClick={handleAnalyze}
              loading={analyzing}
              disabled={isOversized || quotaReached || extractingFile}
              className="shrink-0"
            >
              {!analyzing && <ScanSearch className="h-4 w-4" aria-hidden="true" />}
              {analyzing ? "Analyzing Text..." : "Analyze Text"}
            </Button>
          </div>
        </section>

        {/* Right Side: Analysis Results */}
        <section
          aria-label="Analysis results panel"
          className="lg:col-span-6"
        >
          {analyzing ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#101016] p-6 space-y-4">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          ) : result ? (
            <DetectorResultsView result={result} />
          ) : (
            <div className="flex min-h-[480px] flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#101016] px-6 py-12 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#161622] text-[#9B82FF]">
                <ScanSearch className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-white">
                Ready to inspect writing patterns
              </h2>
              <p className="mt-2 max-w-sm text-xs leading-relaxed text-zinc-400">
                Paste text or upload a TXT/DOCX file on the left, then click{" "}
                <strong className="text-zinc-200">Analyze Text</strong> to review
                sentence-level highlights, paragraph summaries, and pattern explanations.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
