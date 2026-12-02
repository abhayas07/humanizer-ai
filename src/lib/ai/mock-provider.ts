import type { RewriteStrength, WritingMode } from "@/lib/config/limits";
import type { HumanizeParams, HumanizeResult, HumanizerProvider } from "./types";

function cleanClauses(text: string): string {
  return text
    .replace(/\bIn order to\b/gi, "To")
    .replace(/\bit is imperative that\b/gi, "we need to")
    .replace(/\bit is of utmost importance that\b/gi, "it matters that")
    .replace(/\bFurthermore,\s*/gi, "Also, ")
    .replace(/\bAdditionally,\s*/gi, "On top of that, ")
    .replace(/\bprior to\b/gi, "before")
    .replace(/\butilize\b/gi, "use")
    .replace(/\bleverage\b/gi, "use")
    .replace(/\bcommence\b/gi, "start")
    .replace(/\bfinalized\b/gi, "final")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function buildVariation(
  text: string,
  mode: WritingMode,
  strength: RewriteStrength,
  variantIndex: number,
): string {
  const base = cleanClauses(text);

  if (mode === "simple") {
    const sentences = base
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (variantIndex === 0) return sentences.join(" ");
    if (variantIndex === 1) {
      return sentences
        .map((s) => s.replace(/,\s+and\s+/i, ". "))
        .join(" ");
    }
    return base.replace(/\bkindly requested to\b/gi, "asked to");
  }

  if (mode === "casual") {
    if (variantIndex === 0) {
      return base
        .replace(/\bwe are\b/gi, "we're")
        .replace(/\bit is\b/gi, "it's")
        .replace(/\bdo not\b/gi, "don't");
    }
    if (variantIndex === 1) {
      return base.replace(/\bkindly requested to\b/gi, "please");
    }
    return `${base.replace(/\bensure\b/gi, "make sure")}`;
  }

  if (mode === "academic") {
    if (variantIndex === 0) return text.trim().replace(/\s{2,}/g, " ");
    if (variantIndex === 1) {
      return base.replace(/\bAlso,\s*/gi, "In addition, ");
    }
    return base.replace(/\bOn top of that,\s*/gi, "Moreover, ");
  }

  if (mode === "creative") {
    if (variantIndex === 0) return base;
    if (variantIndex === 1) {
      return base
        .replace(/\bthroughout the\b/gi, "across the")
        .replace(/\bdeliverables\b/gi, "work");
    }
    return strength === "strong"
      ? base.replace(/\bensure\b/gi, "guarantee").replace(/\bmaintain\b/gi, "hold")
      : base.replace(/\ball\b/gi, "every");
  }

  // Professional
  if (variantIndex === 0) return base;
  if (variantIndex === 1) {
    return base.replace(/\bAlso,\s*/gi, "In addition, ");
  }
  return base.replace(/\bkindly requested to\b/gi, "asked to");
}

export class MockHumanizerProvider implements HumanizerProvider {
  public readonly name = "mock";
  public readonly model = "mock-dev-simulator";
  public readonly isMock = true;

  async humanize(params: HumanizeParams): Promise<HumanizeResult> {
    // Brief realistic async yield
    await new Promise((resolve) => setTimeout(resolve, 250));

    const candidates = [0, 1, 2].map((idx) =>
      buildVariation(params.text, params.mode, params.strength, idx),
    );

    const unique = Array.from(new Set(candidates.filter((c) => c.trim().length > 0)));
    if (unique.length === 0) {
      unique.push(params.text.trim());
    }

    return {
      variations: unique.slice(0, 3),
      provider: this.name,
      model: this.model,
      isMock: true,
    };
  }
}
