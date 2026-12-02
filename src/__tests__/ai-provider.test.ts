import { afterEach, describe, expect, it } from "vitest";
import { getAiRuntimeInfo, getHumanizerProvider } from "@/lib/ai/provider";
import { MockHumanizerProvider } from "@/lib/ai/mock-provider";

const originalApiKey = process.env.GEMINI_API_KEY;
const originalProvider = process.env.AI_PROVIDER;

afterEach(() => {
  process.env.GEMINI_API_KEY = originalApiKey;
  process.env.AI_PROVIDER = originalProvider;
});

describe("AI provider selection & mock mode honesty", () => {
  it("uses MockHumanizerProvider in non-production when GEMINI_API_KEY is unset", () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.AI_PROVIDER;

    const info = getAiRuntimeInfo();
    expect(info.aiMode).toBe("mock");

    const provider = getHumanizerProvider();
    expect(provider.isMock).toBe(true);
    expect(provider.name).toBe("mock");
  });

  it("returns up to 3 variations and never pretends mock output is real AI", async () => {
    const provider = new MockHumanizerProvider();
    const result = await provider.humanize({
      text: "In order to ensure Q4 alignment, all 12 team leads are kindly requested to submit reports prior to October 15.",
      mode: "professional",
      strength: "balanced",
    });

    expect(result.isMock).toBe(true);
    expect(result.provider).toBe("mock");
    expect(result.variations.length).toBeGreaterThanOrEqual(1);
    expect(result.variations.length).toBeLessThanOrEqual(3);
    expect(result.variations[0]).toContain("Q4");
    expect(result.variations[0]).toContain("12");
    expect(result.variations[0]).toContain("October 15");
  });
});
