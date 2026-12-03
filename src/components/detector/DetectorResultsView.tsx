"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Info,
  Layers,
  ListChecks,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import type {
  DetectionAnalysisResult,
  PatternRiskLevel,
} from "@/lib/detector/types";
import { cn } from "@/lib/utils";

function levelLabel(level: PatternRiskLevel): string {
  if (level === "elevated") return "Elevated Predictable Patterns";
  if (level === "moderate") return "Moderate Pattern Uniformity";
  return "Low AI-Pattern Signal";
}

function levelBadgeVariant(
  level: PatternRiskLevel,
): "success" | "warning" | "danger" {
  if (level === "elevated") return "danger";
  if (level === "moderate") return "warning";
  return "success";
}

function blockTypeLabel(type: string): string {
  switch (type) {
    case "bullet_list":
      return "Bullet List";
    case "numbered_list":
      return "Numbered List";
    case "heading":
      return "Heading";
    case "short_text":
      return "Short Segment";
    default:
      return "Paragraph";
  }
}

export function formatDetectionReportText(result: DetectionAnalysisResult): string {
  const lines = [
    "HUMANLY AI — WRITING PATTERN & DETECTION REPORT",
    "================================================",
    `Mode: ${result.mode.toUpperCase()} (${result.provider} / ${result.model})`,
    `Verified External Detector: ${result.isVerifiedDetector ? "Yes" : "No (Heuristic / Simulated)"}`,
    `Estimated AI-Pattern Likelihood: ${result.estimatedAiLikelihood}% (${levelLabel(result.overallLevel)})`,
  ];

  if (result.showHumanScore && result.estimatedHumanLikelihood !== null) {
    lines.push(`Estimated Human-Likelihood: ${result.estimatedHumanLikelihood}%`);
  }

  lines.push(
    "",
    "UNCERTAINTY NOTICE:",
    result.uncertaintyWarning,
    "",
    "WHOLE-DOCUMENT SUMMARY:",
    result.documentSummary,
    "",
    `METRICS: ${result.metrics.wordCount} words | ${result.metrics.characterCount} chars | ${result.metrics.sentenceCount} sentences | ${result.metrics.paragraphCount} blocks | Burstiness ${result.metrics.sentenceLengthBurstiness}% | Lexical Diversity ${result.metrics.lexicalDiversity}%`,
    "",
    "PARAGRAPH & BLOCK SUMMARIES:",
    ...result.paragraphSummaries.map(
      (p) =>
        `- Block ${p.index + 1} (${blockTypeLabel(p.blockType)}, ${p.wordCount}w): ${p.aiLikelihood}% — ${p.summary}`,
    ),
    "",
    "SENTENCE-BY-SENTENCE ANALYSIS:",
    ...result.sentences.map(
      (s) =>
        `[${s.index + 1}] (${s.aiLikelihood}% - ${s.level.toUpperCase()}) "${s.text}"\n    -> ${s.explanation}`,
    ),
  );

  return lines.join("\n");
}

export function DetectorResultsView({
  result,
}: {
  result: DetectionAnalysisResult;
}) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = React.useState<"sentences" | "paragraphs">(
    "sentences",
  );
  const [selectedSentenceIdx, setSelectedSentenceIdx] = React.useState<
    number | null
  >(null);
  const [copiedReport, setCopiedReport] = React.useState(false);

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(formatDetectionReportText(result));
      setCopiedReport(true);
      toast({ title: "Copied analysis report", type: "success" });
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      toast({ title: "Copy failed", type: "error" });
    }
  };

  const scoreBarColor =
    result.overallLevel === "elevated"
      ? "from-amber-400 to-rose-400"
      : result.overallLevel === "moderate"
        ? "from-[#7C5CFF] to-amber-400"
        : "from-emerald-400 to-[#4F7CFF]";

  return (
    <div className="space-y-4">
      {/* Mode / Provider Banner */}
      {result.isMock ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-200"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
            aria-hidden="true"
          />
          <div>
            <span className="font-semibold text-amber-100">
              Development Mock Mode:
            </span>{" "}
            {result.methodologyNote}
          </div>
        </div>
      ) : !result.isVerifiedDetector ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#7C5CFF]/30 bg-[#7C5CFF]/10 p-3.5 text-xs leading-relaxed text-zinc-200"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[#A58EFF]"
            aria-hidden="true"
          />
          <div>
            <span className="font-semibold text-white">
              Heuristic Writing-Pattern Analysis:
            </span>{" "}
            {result.methodologyNote}
          </div>
        </div>
      ) : (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 text-xs leading-relaxed text-emerald-100"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
            aria-hidden="true"
          />
          <div>
            <span className="font-semibold">External Detector Active:</span>{" "}
            {result.methodologyNote}
          </div>
        </div>
      )}

      {/* Score Overview Card */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Estimated AI-Pattern Likelihood
            </p>
            <div className="mt-1.5 flex items-baseline gap-3">
              <span className="text-3xl font-semibold tracking-tight text-white">
                {result.estimatedAiLikelihood}%
              </span>
              <Badge variant={levelBadgeVariant(result.overallLevel)}>
                {levelLabel(result.overallLevel)}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-zinc-400">{result.confidenceNote}</p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleCopyReport}
            aria-label="Copy detection report"
          >
            {copiedReport ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedReport ? "Copied Report" : "Copy Report"}
          </Button>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className={cn(
              "h-full rounded-full bg-gradient-to-r transition-all",
              scoreBarColor,
            )}
            style={{ width: `${Math.max(4, result.estimatedAiLikelihood)}%` }}
          />
        </div>

        {/* Calibrated complementary human score ONLY when supported */}
        {result.showHumanScore && result.estimatedHumanLikelihood !== null ? (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0b0b10] px-3.5 py-2.5 text-xs">
            <span className="text-zinc-300">
              Estimated Human-Likelihood (calibrated model output)
            </span>
            <span className="font-semibold text-emerald-300">
              {result.estimatedHumanLikelihood}%
            </span>
          </div>
        ) : (
          <p className="mt-3 text-[11px] text-zinc-500">
            Complementary human-likelihood score is omitted because only calibrated
            two-class external detectors report verified complementary probabilities.
          </p>
        )}

        {/* Uncertainty Warning */}
        <div
          role="note"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#0b0b10] p-3 text-xs leading-relaxed text-zinc-300"
        >
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
            aria-hidden="true"
          />
          <span>{result.uncertaintyWarning}</span>
        </div>
      </Card>

      {/* Whole-Document Summary & Structural Metrics */}
      <Card className="p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Whole-Document Summary
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
            {result.documentSummary}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-white/[0.07] bg-[#0b0b10] p-3">
            <p className="text-[11px] text-zinc-500">Blocks</p>
            <p className="mt-0.5 text-sm font-semibold text-white">
              {result.metrics.paragraphCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-[#0b0b10] p-3">
            <p className="text-[11px] text-zinc-500">Sentences</p>
            <p className="mt-0.5 text-sm font-semibold text-white">
              {result.metrics.sentenceCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-[#0b0b10] p-3">
            <p className="text-[11px] text-zinc-500">Length Variance</p>
            <p className="mt-0.5 text-sm font-semibold text-white">
              {result.metrics.sentenceLengthBurstiness}%
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-[#0b0b10] p-3">
            <p className="text-[11px] text-zinc-500">Lexical Diversity</p>
            <p className="mt-0.5 text-sm font-semibold text-white">
              {result.metrics.lexicalDiversity}%
            </p>
          </div>
        </div>

        {result.flaggedPatterns.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium text-zinc-400">
              Observed Patterns
            </p>
            <div className="flex flex-wrap gap-1.5">
              {result.flaggedPatterns.map((flag) => (
                <Badge key={flag.code + flag.label} variant="warning">
                  {flag.label}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Sentence-by-Sentence & Paragraph-Level Breakdown */}
      <Card className="overflow-hidden">
        <div
          role="tablist"
          aria-label="Detailed analysis views"
          className="flex items-center gap-2 border-b border-white/[0.08] bg-[#0c0c12] px-4 py-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "sentences"}
            onClick={() => setActiveTab("sentences")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              activeTab === "sentences"
                ? "border-[#7C5CFF]/50 bg-[#7C5CFF]/20 text-white"
                : "border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200",
            )}
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            Sentence Analysis ({result.sentences.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "paragraphs"}
            onClick={() => setActiveTab("paragraphs")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              activeTab === "paragraphs"
                ? "border-[#7C5CFF]/50 bg-[#7C5CFF]/20 text-white"
                : "border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200",
            )}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Paragraph & Block Summaries ({result.paragraphSummaries.length})
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[520px] overflow-y-auto">
          {activeTab === "sentences" ? (
            <>
              <div className="flex flex-wrap items-center gap-3 pb-1 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                  Low pattern signal
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  Moderate predictability
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/85" />
                  Elevated repetitive/boilerplate pattern
                </span>
              </div>

              {result.sentences.map((sentence) => {
                const isSelected = selectedSentenceIdx === sentence.index;
                const highlightClass =
                  sentence.level === "elevated"
                    ? "border-rose-400/35 bg-rose-500/[0.09] hover:bg-rose-500/[0.13]"
                    : sentence.level === "moderate"
                      ? "border-amber-400/30 bg-amber-500/[0.08] hover:bg-amber-500/[0.12]"
                      : "border-emerald-400/20 bg-emerald-500/[0.04] hover:bg-emerald-500/[0.08]";

                return (
                  <div
                    key={sentence.index}
                    className={cn(
                      "rounded-xl border p-3.5 transition-colors",
                      highlightClass,
                    )}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedSentenceIdx(isSelected ? null : sentence.index)
                      }
                      aria-expanded={isSelected}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm leading-relaxed text-zinc-100">
                          <span className="mr-2 font-mono text-xs text-zinc-400">
                            [{sentence.index + 1}]
                          </span>
                          {sentence.text}
                        </p>
                        <Badge
                          variant={levelBadgeVariant(sentence.level)}
                          className="shrink-0"
                        >
                          {sentence.aiLikelihood}%
                        </Badge>
                      </div>
                    </button>

                    <div className="mt-2 border-t border-white/[0.07] pt-2 text-xs leading-relaxed text-zinc-300">
                      {sentence.explanation}
                    </div>
                  </div>
                );
              })}
            </>
          ) : (
            result.paragraphSummaries.map((para) => (
              <div
                key={para.index}
                className="rounded-xl border border-white/[0.08] bg-[#0b0b10] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="default">
                      Block {para.index + 1} · {blockTypeLabel(para.blockType)}
                    </Badge>
                    <span className="text-xs text-zinc-500">
                      {para.wordCount} words · {para.sentenceCount} sentence(s)
                    </span>
                  </div>
                  <Badge variant={levelBadgeVariant(para.level)}>
                    {para.aiLikelihood}% pattern signal
                  </Badge>
                </div>
                <p className="text-xs italic text-zinc-400">{para.textPreview}</p>
                <p className="text-xs leading-relaxed text-zinc-200">{para.summary}</p>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
