import { segmentDocument, type SegmentedBlock, type SegmentedSentence } from "./segmenter";
import type {
  DetectionAnalysisResult,
  DetectorProvider,
  DocumentMetrics,
  ParagraphSummary,
  PatternFlag,
  PatternRiskLevel,
  SentenceAnalysis,
} from "./types";

const BOILERPLATE_PHRASES: Array<{ regex: RegExp; label: string; weight: number }> = [
  {
    regex: /\bin today['’]?s fast-paced\b/i,
    label: "Formulaic opening phrase",
    weight: 18,
  },
  {
    regex: /\bit is (?:important|worth noting|crucial|essential|imperative) to (?:note|recognize|remember|understand)\b/i,
    label: "Stock hedging / framing clause",
    weight: 16,
  },
  {
    regex: /\b(?:delve|delving) into\b/i,
    label: "Overused LLM transition verb ('delve')",
    weight: 16,
  },
  {
    regex: /\b(?:tapestry|testament to|paramount importance|multifaceted|ever-evolving)\b/i,
    label: "Formulaic high-frequency descriptor",
    weight: 15,
  },
  {
    regex: /\b(?:furthermore|moreover|additionally|consequently|in conclusion|ultimately)\b/i,
    label: "Formal sequential transition marker",
    weight: 9,
  },
  {
    regex: /\b(?:leverage|utilize|facilitate|streamline|optimize|foster|underscores? the)\b/i,
    label: "Generic corporate/synthetic phrasing",
    weight: 10,
  },
  {
    regex: /\bplays a (?:pivotal|crucial|vital|key) role\b/i,
    label: "Stock emphasis template",
    weight: 16,
  },
  {
    regex: /\bnavigating the complexities\b/i,
    label: "Formulaic metaphor",
    weight: 16,
  },
];

export function scoreToLevel(score: number): PatternRiskLevel {
  if (score >= 62) return "elevated";
  if (score >= 36) return "moderate";
  return "low";
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getStarterKey(sentenceText: string): string {
  const words = sentenceText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.slice(0, 2).join(" ");
}

function computeBurstiness(lengths: number[]): number {
  if (lengths.length < 2) return 50;
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  if (mean === 0) return 50;
  const variance =
    lengths.reduce((sum, len) => sum + (len - mean) ** 2, 0) / lengths.length;
  const cv = Math.sqrt(variance) / mean; // coefficient of variation
  // Typical varied human prose has CV ~ 0.35 - 0.70+; uniform prose is < 0.22
  return clampScore((cv / 0.65) * 100);
}

function computeLexicalDiversity(text: string): number {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (tokens.length === 0) return 100;
  const unique = new Set(tokens).size;
  return clampScore((unique / tokens.length) * 100);
}

export function buildUncertaintyWarning(wordCount: number): string {
  if (wordCount < 40) {
    return "Low-sample uncertainty: Very short texts (< 40 words) cannot be reliably assessed for AI-writing patterns. Treat this estimate purely as a rough structural indicator, never as proof of authorship.";
  }
  return "Uncertainty notice: Automated text analysis cannot definitively prove whether human or AI authorship produced a document. False positives and false negatives happen regularly—especially on formal, edited, ESL, or template-structured writing.";
}

function analyzeSingleSentence(
  sentence: SegmentedSentence,
  repeatedStarters: Set<string>,
  avgWords: number,
  sentenceCount: number,
  isUniformPacing: boolean,
): SentenceAnalysis {
  const flags: PatternFlag[] = [];
  let score = 18;

  for (const rule of BOILERPLATE_PHRASES) {
    if (rule.regex.test(sentence.text)) {
      score += rule.weight;
      flags.push({
        code: "BOILERPLATE_PHRASING",
        label: rule.label,
        explanation: `Matched common stock phrasing (${rule.label.toLowerCase()}) often overrepresented in template-style AI drafts.`,
      });
    }
  }

  const starter = getStarterKey(sentence.text);
  if (starter && repeatedStarters.has(starter)) {
    score += 15;
    flags.push({
      code: "REPETITIVE_OPENING",
      label: "Repeated sentence opening",
      explanation: `Multiple sentences begin with "${starter}", creating a predictable structural cadence.`,
    });
  }

  if (
    sentenceCount >= 3 &&
    isUniformPacing &&
    sentence.wordCount >= 12 &&
    Math.abs(sentence.wordCount - avgWords) <= 4
  ) {
    score += 14;
    flags.push({
      code: "UNIFORM_CADENCE",
      label: "Uniform sentence length",
      explanation: `Sentence length (${sentence.wordCount} words) closely tracks the surrounding average (${Math.round(avgWords)} words) with low rhythm variance.`,
    });
  }

  if (/^[^:]{2,42}:\s+\S+/.test(sentence.text)) {
    score += 10;
    flags.push({
      code: "STRUCTURED_LABEL_PATTERN",
      label: "Label-colon list pattern",
      explanation:
        "Uses a 'Topic: explanation' structure commonly generated in structured AI summaries (also frequent in technical documentation).",
    });
  }

  const uniqueFlags = Array.from(
    new Map(flags.map((f) => [f.code + f.label, f])).values(),
  );

  const bounded = clampScore(score);
  const level = scoreToLevel(bounded);

  const explanation =
    uniqueFlags.length > 0
      ? uniqueFlags.map((f) => f.explanation).join(" ")
      : "Sentence shows natural variation without strong stock transition templates or repetitive openings.";

  return {
    index: sentence.index,
    paragraphIndex: sentence.paragraphIndex,
    text: sentence.text,
    wordCount: sentence.wordCount,
    aiLikelihood: bounded,
    level,
    flags: uniqueFlags,
    explanation,
  };
}

function summarizeParagraph(
  block: SegmentedBlock,
  sentenceResults: SentenceAnalysis[],
): ParagraphSummary {
  const localSentences = sentenceResults.filter(
    (s) => s.paragraphIndex === block.index,
  );
  const avgScore =
    localSentences.length > 0
      ? clampScore(
          localSentences.reduce((sum, s) => sum + s.aiLikelihood, 0) /
            localSentences.length,
        )
      : 20;

  const flaggedCount = localSentences.filter((s) => s.flags.length > 0).length;
  const level = scoreToLevel(avgScore);

  const blockLabel =
    block.blockType === "bullet_list"
      ? "Bullet list"
      : block.blockType === "numbered_list"
        ? "Numbered list"
        : block.blockType === "heading"
          ? "Heading"
          : block.blockType === "short_text"
            ? "Short segment"
            : "Paragraph";

  const summary =
    flaggedCount > 0
      ? `${blockLabel} with ${flaggedCount} of ${localSentences.length} sentence(s) exhibiting predictable transitions, repeated openings, or uniform pacing.`
      : `${blockLabel} reads with low pattern repetition across ${localSentences.length} sentence(s).`;

  const preview =
    block.rawText.length > 140
      ? `${block.rawText.slice(0, 140).trimEnd()}...`
      : block.rawText;

  return {
    index: block.index,
    blockType: block.blockType,
    textPreview: preview,
    wordCount: block.wordCount,
    sentenceCount: localSentences.length,
    aiLikelihood: avgScore,
    level,
    summary,
  };
}

export function runHeuristicAnalysis(text: string): DetectionAnalysisResult {
  const doc = segmentDocument(text);
  const lengths = doc.sentences.map((s) => s.wordCount);
  const totalWords = lengths.reduce((sum, len) => sum + len, 0);
  const avgWords = lengths.length > 0 ? totalWords / lengths.length : 0;
  const burstiness = computeBurstiness(lengths);
  const lexicalDiversity = computeLexicalDiversity(doc.normalizedText);
  const isUniformPacing = doc.sentences.length >= 3 && burstiness < 38;

  const starterCounts = new Map<string, number>();
  for (const s of doc.sentences) {
    const key = getStarterKey(s.text);
    if (key) {
      starterCounts.set(key, (starterCounts.get(key) ?? 0) + 1);
    }
  }

  const repeatedStarters = new Set<string>();
  for (const [key, count] of starterCounts.entries()) {
    if (count >= 2) repeatedStarters.add(key);
  }

  const sentences = doc.sentences.map((s) =>
    analyzeSingleSentence(
      s,
      repeatedStarters,
      avgWords,
      doc.sentences.length,
      isUniformPacing,
    ),
  );

  const paragraphSummaries = doc.blocks.map((block) =>
    summarizeParagraph(block, sentences),
  );

  const avgSentenceScore =
    sentences.length > 0
      ? sentences.reduce((sum, s) => sum + s.aiLikelihood, 0) / sentences.length
      : 20;

  let docScore = avgSentenceScore;
  if (doc.sentences.length >= 4 && burstiness < 35) docScore += 10;
  if (totalWords >= 80 && lexicalDiversity < 48) docScore += 8;
  if (repeatedStarters.size >= 2) docScore += 6;
  if (totalWords < 40) {
    // Pull extreme heuristic scores back toward neutral on very short samples
    docScore = Math.min(docScore, 58);
  }

  const estimatedAiLikelihood = clampScore(docScore);
  const overallLevel = scoreToLevel(estimatedAiLikelihood);

  const allFlags = sentences.flatMap((s) => s.flags);
  const uniqueDocFlags = Array.from(
    new Map(allFlags.map((f) => [f.code + f.label, f])).values(),
  ).slice(0, 8);

  const metrics: DocumentMetrics = {
    wordCount: totalWords,
    characterCount: doc.normalizedText.length,
    sentenceCount: doc.sentences.length,
    paragraphCount: doc.blocks.length,
    bulletItemCount: doc.bulletItemCount,
    numberedItemCount: doc.numberedItemCount,
    averageSentenceWords: Math.round(avgWords * 10) / 10,
    sentenceLengthBurstiness: burstiness,
    lexicalDiversity,
    repetitivePatternCount: allFlags.length,
  };

  const confidenceNote =
    totalWords < 40
      ? "Very low sample size (< 40 words) — heuristic signal only."
      : "Heuristic writing-pattern analysis (not a calibrated external AI detector).";

  const documentSummary =
    overallLevel === "elevated"
      ? `Analyzed ${metrics.sentenceCount} sentence(s) across ${metrics.paragraphCount} block(s). Found elevated formulaic transitions or uniform sentence pacing (${allFlags.length} pattern flag(s)), which can occur in AI-assisted drafts as well as heavily edited formal prose.`
      : overallLevel === "moderate"
        ? `Analyzed ${metrics.sentenceCount} sentence(s) across ${metrics.paragraphCount} block(s). Detected moderate structural predictability (${allFlags.length} pattern flag(s)) alongside natural variation.`
        : `Analyzed ${metrics.sentenceCount} sentence(s) across ${metrics.paragraphCount} block(s). Writing shows varied cadence and few stock transitional templates (${allFlags.length} pattern flag(s)).`;

  return {
    provider: "heuristic-stylometry",
    model: "local-pattern-analyzer-v1",
    mode: "heuristic",
    isVerifiedDetector: false,
    isMock: false,
    estimatedAiLikelihood,
    estimatedHumanLikelihood: null,
    showHumanScore: false,
    overallLevel,
    confidenceNote,
    uncertaintyWarning: buildUncertaintyWarning(totalWords),
    methodologyNote:
      "No external validated AI-detection model is configured, so this result uses transparent local heuristic writing-pattern analysis (sentence length variance, boilerplate transition density, repeated openings, and lexical diversity). It is not verified AI detection.",
    documentSummary,
    flaggedPatterns: uniqueDocFlags,
    paragraphSummaries,
    sentences,
    metrics,
  };
}

export class HeuristicPatternProvider implements DetectorProvider {
  public readonly name = "heuristic-stylometry";
  public readonly model = "local-pattern-analyzer-v1";
  public readonly mode = "heuristic" as const;
  public readonly isVerifiedDetector = false;
  public readonly isMock = false;

  async analyze(text: string): Promise<DetectionAnalysisResult> {
    return runHeuristicAnalysis(text);
  }
}
