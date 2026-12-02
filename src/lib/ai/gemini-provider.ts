import { GoogleGenAI } from "@google/genai";
import { APP_LIMITS } from "@/lib/config/limits";
import { buildSystemInstruction, buildUserPrompt } from "./prompts";
import { AiProviderError, type HumanizeParams, type HumanizeResult, type HumanizerProvider } from "./types";

function extractJsonVariations(rawText: string): string[] {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as { variations?: unknown };
    if (Array.isArray(parsed?.variations)) {
      const valid = parsed.variations
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim())
        .filter((v) => v.length > 0);
      if (valid.length > 0) {
        return Array.from(new Set(valid)).slice(0, APP_LIMITS.maxVariations);
      }
    }
  } catch {
    // Fallback if model returned plain text despite JSON schema
    if (cleaned.length > 0 && !cleaned.startsWith("{")) {
      return [cleaned];
    }
  }

  throw new AiProviderError(
    "The AI model returned an unexpected response format. Please try again.",
    502,
    "INVALID_AI_RESPONSE",
  );
}

const FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite";

export class GeminiHumanizerProvider implements HumanizerProvider {
  public readonly name = "gemini";
  public readonly model: string;
  public readonly isMock = false;
  private readonly apiKey: string;

  constructor(apiKey: string, model = APP_LIMITS.defaultGeminiModel) {
    this.apiKey = apiKey;
    this.model = model;
  }

  private async requestModel(
    client: GoogleGenAI,
    targetModel: string,
    params: HumanizeParams,
  ): Promise<HumanizeResult> {
    const interaction = await client.interactions.create({
      model: targetModel,
      system_instruction: buildSystemInstruction(params.mode, params.strength),
      input: buildUserPrompt(params.text, params.mode, params.strength),
      store: false,
      generation_config: {
        thinking_level: "low",
        max_output_tokens: 32768,
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            variations: {
              type: "array",
              items: { type: "string" },
              minItems: 1,
              maxItems: APP_LIMITS.maxVariations,
            },
          },
          required: ["variations"],
        },
      },
    });

    const outputText = interaction.output_text?.trim();
    if (!outputText) {
      throw new AiProviderError(
        "The AI model returned an empty response. Please try again.",
        502,
        "EMPTY_AI_RESPONSE",
      );
    }

    const variations = extractJsonVariations(outputText);

    return {
      variations,
      provider: this.name,
      model: targetModel,
      isMock: false,
    };
  }

  async humanize(params: HumanizeParams): Promise<HumanizeResult> {
    const client = new GoogleGenAI({ apiKey: this.apiKey });

    try {
      return await this.requestModel(client, this.model, params);
    } catch (error) {
      if (error instanceof AiProviderError) {
        throw error;
      }

      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const message = errObj?.message ?? "Unknown Gemini API error";

      // Automatic fallback to gemini-3.5-flash-lite if primary model hits temporary 503 demand spikes
      if (
        (status === 503 || /high demand|unavailable/i.test(message)) &&
        this.model !== FALLBACK_GEMINI_MODEL
      ) {
        try {
          return await this.requestModel(client, FALLBACK_GEMINI_MODEL, params);
        } catch (fallbackError) {
          if (fallbackError instanceof AiProviderError) {
            throw fallbackError;
          }
          const fbObj = fallbackError as { status?: number; message?: string };
          if (fbObj?.status === 429) {
            throw new AiProviderError(
              "The Gemini API rate limit was reached. Please wait a moment and try again.",
              429,
              "GEMINI_RATE_LIMIT",
            );
          }
        }
      }

      if (status === 429 || /rate limit|quota|resource_exhausted/i.test(message)) {
        throw new AiProviderError(
          "The Gemini API rate limit was reached. Please wait a moment and try again.",
          429,
          "GEMINI_RATE_LIMIT",
        );
      }

      if (status === 401 || status === 403 || /api key/i.test(message)) {
        throw new AiProviderError(
          "Gemini API authentication failed. Please verify the server GEMINI_API_KEY configuration.",
          502,
          "GEMINI_AUTH_ERROR",
        );
      }

      if (status === 503 || /unavailable|timeout|network|fetch/i.test(message)) {
        throw new AiProviderError(
          "The Gemini AI service is temporarily unavailable. Please try again shortly.",
          503,
          "GEMINI_UNAVAILABLE",
        );
      }

      throw new AiProviderError(
        "Failed to generate rewrite from Gemini AI. Please try again.",
        502,
        "GEMINI_REQUEST_FAILED",
      );
    }
  }
}
