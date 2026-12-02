import { z } from "zod";
import { APP_LIMITS } from "@/lib/config/limits";
import { countWords } from "@/lib/utils";

export const writingModeSchema = z.enum([
  "casual",
  "professional",
  "academic",
  "simple",
  "creative",
]);

export const rewriteStrengthSchema = z.enum([
  "light",
  "balanced",
  "strong",
]);

export const humanizeRequestSchema = z.object({
  text: z
    .string({ error: "Text is required." })
    .trim()
    .min(
      APP_LIMITS.minInputChars,
      `Please enter at least ${APP_LIMITS.minInputChars} characters.`,
    )
    .max(
      APP_LIMITS.maxInputChars,
      `Text exceeds the maximum limit of ${APP_LIMITS.maxInputChars.toLocaleString()} characters.`,
    )
    .refine(
      (val) => countWords(val) <= APP_LIMITS.freeMaxWordsPerRequest,
      `Text exceeds the maximum limit of ${APP_LIMITS.freeMaxWordsPerRequest.toLocaleString()} words per request.`,
    ),
  mode: writingModeSchema,
  strength: rewriteStrengthSchema,
});

export type HumanizeRequestInput = z.infer<typeof humanizeRequestSchema>;

export const profileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Name cannot be empty.")
    .max(80, "Name must be 80 characters or fewer."),
  defaultMode: writingModeSchema,
  defaultStrength: rewriteStrengthSchema,
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const historyQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(""),
  mode: z.enum(["all", "casual", "professional", "academic", "simple", "creative"]).optional().default("all"),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});
