import { z } from "zod";
import { APP_LIMITS } from "@/lib/config/limits";
import { countWords } from "@/lib/utils";

export const detectRequestSchema = z.object({
  text: z
    .string({ error: "Text is required for analysis." })
    .transform((v) => v.replace(/\r\n/g, "\n").trim())
    .refine(
      (val) => val.length >= APP_LIMITS.detectorMinChars,
      `Please provide at least ${APP_LIMITS.detectorMinChars} characters to run an analysis.`,
    )
    .refine(
      (val) => val.length <= APP_LIMITS.detectorMaxChars,
      `Text exceeds the maximum limit of ${APP_LIMITS.detectorMaxChars.toLocaleString()} characters.`,
    )
    .refine(
      (val) => countWords(val) <= APP_LIMITS.detectorMaxWords,
      `Text exceeds the maximum limit of ${APP_LIMITS.detectorMaxWords.toLocaleString()} words per request.`,
    ),
  saveToHistory: z.boolean().optional().default(false),
  sourceType: z.enum(["text", "txt", "docx"]).optional().default("text"),
  fileName: z.string().trim().max(255).optional().nullable(),
});

export type DetectRequestInput = z.infer<typeof detectRequestSchema>;

export const detectionHistoryQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(""),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});
