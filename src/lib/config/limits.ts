export const WRITING_MODES = [
  {
    id: "casual",
    label: "Casual",
    description: "Warm, conversational phrasing suited for emails, blogs, and everyday notes.",
  },
  {
    id: "professional",
    label: "Professional",
    description: "Clear, polished executive tone for reports, proposals, and client updates.",
  },
  {
    id: "academic",
    label: "Academic",
    description: "Precise, measured prose that keeps analytical rigor and technical accuracy.",
  },
  {
    id: "simple",
    label: "Simple",
    description: "Plain-language clarity with shorter sentences and zero unnecessary jargon.",
  },
  {
    id: "creative",
    label: "Creative",
    description: "Expressive rhythm and varied sentence cadence for storytelling and essays.",
  },
] as const;

export type WritingMode = (typeof WRITING_MODES)[number]["id"];

export const REWRITE_STRENGTHS = [
  {
    id: "light",
    label: "Light",
    description: "Subtle flow and grammar smoothing while staying closest to your original phrasing.",
  },
  {
    id: "balanced",
    label: "Balanced",
    description: "Natural sentence restructuring and rhythm improvements with full meaning preserved.",
  },
  {
    id: "strong",
    label: "Strong",
    description: "Deeper stylistic rework for clearer structure while keeping all facts and names intact.",
  },
] as const;

export type RewriteStrength = (typeof REWRITE_STRENGTHS)[number]["id"];

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Single source of truth for plan quotas, input bounds, and model defaults.
 * Both server API routes and UI components read from this module.
 */
export const APP_LIMITS = {
  maxInputChars: parsePositiveInt(process.env.NEXT_PUBLIC_MAX_INPUT_CHARS, 8000),
  minInputChars: 10,
  maxVariations: 3,
  guestDailyRewrites: parsePositiveInt(
    process.env.GUEST_DAILY_REWRITE_LIMIT ?? process.env.NEXT_PUBLIC_GUEST_DAILY_LIMIT,
    20,
  ),
  freeDailyRewrites: parsePositiveInt(
    process.env.FREE_DAILY_REWRITE_LIMIT ?? process.env.NEXT_PUBLIC_FREE_DAILY_LIMIT,
    100,
  ),
  freeMaxWordsPerRequest: parsePositiveInt(
    process.env.FREE_MAX_WORDS_PER_REQUEST ?? process.env.NEXT_PUBLIC_FREE_MAX_WORDS,
    1500,
  ),
  rateLimitPerMinute: parsePositiveInt(process.env.RATE_LIMIT_PER_MINUTE, 20),
  defaultGeminiModel: process.env.GEMINI_MODEL || "gemini-4-hydrogen",
  detectorMaxChars: parsePositiveInt(process.env.NEXT_PUBLIC_DETECTOR_MAX_CHARS, 20000),
  detectorMinChars: 20,
  detectorMaxWords: parsePositiveInt(process.env.DETECTOR_MAX_WORDS, 3500),
  detectorMaxFileBytes: parsePositiveInt(
    process.env.NEXT_PUBLIC_DETECTOR_MAX_FILE_BYTES,
    2 * 1024 * 1024,
  ),
  guestDailyDetections: parsePositiveInt(process.env.GUEST_DAILY_DETECTION_LIMIT, 20),
  freeDailyDetections: parsePositiveInt(process.env.FREE_DAILY_DETECTION_LIMIT, 100),
} as const;

export const APP_META = {
  name: "Humanly AI",
  tagline: "Write clearly. Sound unmistakably human.",
  description:
    "Humanly AI refines clarity, rhythm, and natural flow while preserving your exact meaning, facts, and voice.",
} as const;
