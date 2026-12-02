import { describe, expect, it } from "vitest";
import { APP_LIMITS } from "@/lib/config/limits";
import { humanizeRequestSchema, profileUpdateSchema } from "@/lib/validation/humanize";

describe("humanizeRequestSchema", () => {
  it("accepts valid text, mode, and strength", () => {
    const parsed = humanizeRequestSchema.safeParse({
      text: "This is a completely valid draft paragraph for refinement.",
      mode: "professional",
      strength: "balanced",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty or whitespace-only text", () => {
    const parsed = humanizeRequestSchema.safeParse({
      text: "     ",
      mode: "casual",
      strength: "light",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects oversized text exceeding maxInputChars", () => {
    const oversized = "a".repeat(APP_LIMITS.maxInputChars + 1);
    const parsed = humanizeRequestSchema.safeParse({
      text: oversized,
      mode: "simple",
      strength: "strong",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects invalid writing modes and strengths", () => {
    const parsed = humanizeRequestSchema.safeParse({
      text: "Valid text with enough characters to test validation.",
      mode: "robotic",
      strength: "extreme",
    });
    expect(parsed.success).toBe(false);
  });
});

describe("profileUpdateSchema", () => {
  it("validates profile update payloads", () => {
    const parsed = profileUpdateSchema.safeParse({
      fullName: "Jordan Lee",
      defaultMode: "academic",
      defaultStrength: "light",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects blank names", () => {
    const parsed = profileUpdateSchema.safeParse({
      fullName: "   ",
      defaultMode: "casual",
      defaultStrength: "balanced",
    });
    expect(parsed.success).toBe(false);
  });
});
