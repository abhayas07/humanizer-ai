import { runHeuristicAnalysis, scoreToLevel } from "./heuristic-provider";
import {
  DetectorProviderError,
  type DetectionAnalysisResult,
  type DetectorProvider,
} from "./types";

interface ExternalDetectorConfig {
  kind: "custom" | "huggingface";
  endpointUrl: string;
  apiKey: string;
  providerName: string;
  modelName: string;
}

function clampPct(value: number): number {
  const normalized = value <= 1 ? value * 100 : value;
  return Math.max(0, Math.min(100, Math.round(normalized)));
}

export class ExternalDetectorProvider implements DetectorProvider {
  public readonly name: string;
  public readonly model: string;
  public readonly mode = "external" as const;
  public readonly isVerifiedDetector = true;
  public readonly isMock = false;
  private readonly config: ExternalDetectorConfig;

  constructor(config: ExternalDetectorConfig) {
    this.config = config;
    this.name = config.providerName;
    this.model = config.modelName;
  }

  async analyze(text: string): Promise<DetectionAnalysisResult> {
    // Run local structural breakdown for sentence/paragraph highlighting and metrics
    const structuralBase = runHeuristicAnalysis(text);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(this.config.endpointUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body:
          this.config.kind === "huggingface"
            ? JSON.stringify({ inputs: text })
            : JSON.stringify({ text }),
        signal: controller.signal,
      });

      if (response.status === 429) {
        throw new DetectorProviderError(
          "External AI detector rate limit reached. Please try again shortly.",
          429,
          "DETECTOR_RATE_LIMIT",
        );
      }

      if (response.status === 401 || response.status === 403) {
        throw new DetectorProviderError(
          "External AI detector authentication failed. Check server detector API credentials.",
          502,
          "DETECTOR_AUTH_ERROR",
        );
      }

      if (!response.ok) {
        throw new DetectorProviderError(
          `External AI detector service is unavailable (HTTP ${response.status}).`,
          503,
          "DETECTOR_UNAVAILABLE",
        );
      }

      const payload = (await response.json()) as unknown;
      let aiScore: number | null = null;
      let humanScore: number | null = null;

      if (this.config.kind === "huggingface") {
        // Hugging Face text-classification returns [[{ label, score }, ...]] or [{ label, score }, ...]
        const entries = Array.isArray(payload)
          ? Array.isArray(payload[0])
            ? (payload[0] as Array<{ label?: string; score?: number }>)
            : (payload as Array<{ label?: string; score?: number }>)
          : [];

        for (const item of entries) {
          const label = (item.label ?? "").toLowerCase();
          if (typeof item.score !== "number") continue;
          if (/fake|ai|generated|gpt|machine|label_1/.test(label)) {
            aiScore = clampPct(item.score);
          } else if (/real|human|original|label_0/.test(label)) {
            humanScore = clampPct(item.score);
          }
        }
      } else if (payload && typeof payload === "object") {
        const obj = payload as Record<string, unknown>;
        if (typeof obj.aiScore === "number") aiScore = clampPct(obj.aiScore);
        else if (typeof obj.ai_likelihood === "number") aiScore = clampPct(obj.ai_likelihood);
        else if (typeof obj.score === "number") aiScore = clampPct(obj.score);

        if (typeof obj.humanScore === "number") humanScore = clampPct(obj.humanScore);
        else if (typeof obj.human_likelihood === "number") {
          humanScore = clampPct(obj.human_likelihood);
        }
      }

      if (aiScore === null) {
        throw new DetectorProviderError(
          "External detector returned an unrecognized payload format.",
          502,
          "INVALID_DETECTOR_RESPONSE",
        );
      }

      const hasCalibratedComplementaryScore =
        humanScore !== null && Math.abs(aiScore + humanScore - 100) <= 5;

      return {
        ...structuralBase,
        provider: this.name,
        model: this.model,
        mode: "external",
        isVerifiedDetector: true,
        isMock: false,
        estimatedAiLikelihood: aiScore,
        estimatedHumanLikelihood: hasCalibratedComplementaryScore ? humanScore : null,
        showHumanScore: hasCalibratedComplementaryScore,
        overallLevel: scoreToLevel(aiScore),
        confidenceNote: hasCalibratedComplementaryScore
          ? `Scored by external classifier (${this.name} / ${this.model}) with calibrated two-class output.`
          : `Scored by external classifier (${this.name} / ${this.model}).`,
        methodologyNote: `Overall likelihood comes from external validated detector "${this.name}" (${this.model}). Sentence-level and paragraph-level pattern highlights show local structural signals to help inspect where repetitive or formulaic phrasing appears.`,
      };
    } catch (error) {
      if (error instanceof DetectorProviderError) {
        throw error;
      }
      throw new DetectorProviderError(
        "Failed to reach the external AI detection service. Please try again.",
        503,
        "DETECTOR_NETWORK_ERROR",
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}
