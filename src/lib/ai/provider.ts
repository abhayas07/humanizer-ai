import { APP_LIMITS } from "@/lib/config/limits";
import { GeminiHumanizerProvider } from "./gemini-provider";
import { MockHumanizerProvider } from "./mock-provider";
import { AiProviderError, type HumanizerProvider } from "./types";

export interface AiRuntimeInfo {
  aiMode: "gemini" | "mock";
  model: string;
}

function shouldUseMockMode(): boolean {
  const forcedProvider = process.env.AI_PROVIDER?.toLowerCase();
  if (forcedProvider === "mock") return true;

  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  if (hasGeminiKey) return false;

  const isDev = process.env.NODE_ENV !== "production";
  const allowMockInProd = process.env.ALLOW_MOCK_AI === "true";
  return isDev || allowMockInProd;
}

export function getAiRuntimeInfo(): AiRuntimeInfo {
  if (shouldUseMockMode()) {
    return {
      aiMode: "mock",
      model: "mock-dev-simulator",
    };
  }
  return {
    aiMode: "gemini",
    model: APP_LIMITS.defaultGeminiModel,
  };
}

export function getHumanizerProvider(): HumanizerProvider {
  if (shouldUseMockMode()) {
    return new MockHumanizerProvider();
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiProviderError(
      "AI service is not configured. Please set GEMINI_API_KEY in server environment variables.",
      503,
      "MISSING_GEMINI_KEY",
    );
  }

  return new GeminiHumanizerProvider(apiKey, APP_LIMITS.defaultGeminiModel);
}
