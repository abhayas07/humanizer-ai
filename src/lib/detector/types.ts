export type DetectorMode = "external" | "heuristic" | "mock";

export type PatternRiskLevel = "low" | "moderate" | "elevated";

export type DocumentBlockType =
  | "paragraph"
  | "bullet_list"
  | "numbered_list"
  | "heading"
  | "short_text";

export interface PatternFlag {
  code: string;
  label: string;
  explanation: string;
}

export interface SentenceAnalysis {
  index: number;
  paragraphIndex: number;
  text: string;
  wordCount: number;
  aiLikelihood: number; // 0-100 estimated pattern/model score
  level: PatternRiskLevel;
  flags: PatternFlag[];
  explanation: string;
}

export interface ParagraphSummary {
  index: number;
  blockType: DocumentBlockType;
  textPreview: string;
  wordCount: number;
  sentenceCount: number;
  aiLikelihood: number;
  level: PatternRiskLevel;
  summary: string;
}

export interface DocumentMetrics {
  wordCount: number;
  characterCount: number;
  sentenceCount: number;
  paragraphCount: number;
  bulletItemCount: number;
  numberedItemCount: number;
  averageSentenceWords: number;
  sentenceLengthBurstiness: number; // 0-100 (higher = more varied sentence rhythm)
  lexicalDiversity: number; // 0-100 unique/total token ratio
  repetitivePatternCount: number;
}

export interface DetectionAnalysisResult {
  provider: string;
  model: string;
  mode: DetectorMode;
  isVerifiedDetector: boolean;
  isMock: boolean;
  estimatedAiLikelihood: number; // 0-100
  /**
   * Calibrated complementary human-likelihood score is ONLY populated when
   * an external validated model explicitly supports calibrated two-class output.
   */
  estimatedHumanLikelihood: number | null;
  showHumanScore: boolean;
  overallLevel: PatternRiskLevel;
  confidenceNote: string;
  uncertaintyWarning: string;
  methodologyNote: string;
  documentSummary: string;
  flaggedPatterns: PatternFlag[];
  paragraphSummaries: ParagraphSummary[];
  sentences: SentenceAnalysis[];
  metrics: DocumentMetrics;
}

export interface DetectorProvider {
  readonly name: string;
  readonly model: string;
  readonly mode: DetectorMode;
  readonly isVerifiedDetector: boolean;
  readonly isMock: boolean;
  analyze(text: string): Promise<DetectionAnalysisResult>;
}

export class DetectorProviderError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 500, code = "DETECTOR_ERROR") {
    super(message);
    this.name = "DetectorProviderError";
    this.statusCode = statusCode;
    this.code = code;
  }
}
