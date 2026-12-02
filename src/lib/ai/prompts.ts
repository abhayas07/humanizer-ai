import type { RewriteStrength, WritingMode } from "@/lib/config/limits";

const MODE_INSTRUCTIONS: Record<WritingMode, string> = {
  casual:
    "Write in a relaxed, natural, conversational voice suitable for everyday communication. Keep contractions where natural and avoid stiff corporate phrasing.",
  professional:
    "Write in a clear, confident, polished business voice. Be direct, respectful, and concise without sounding robotic or overusing corporate buzzwords.",
  academic:
    "Write in a measured, precise scholarly tone. Maintain analytical clarity, accurate terminology, and smooth logical transitions without pretentious filler.",
  simple:
    "Write in plain, straightforward English. Prefer shorter sentences and familiar words so any reader can grasp the point immediately.",
  creative:
    "Write with vivid rhythm, varied sentence openings, and expressive flow while staying faithful to the source material.",
};

const STRENGTH_INSTRUCTIONS: Record<RewriteStrength, string> = {
  light:
    "Make light refinements: smooth awkward transitions, fix clunky phrasing, and remove repetitive wording while keeping sentence structure close to the original.",
  balanced:
    "Make balanced improvements: restructure stiff or wordy sentences for natural flow, vary sentence lengths, and clarify ideas while keeping the original voice intact.",
  strong:
    "Perform a thorough stylistic rewrite: reshape sentence architecture and cadence substantially for crisp readability while strictly preserving every underlying fact and intent.",
};

export function buildSystemInstruction(
  mode: WritingMode,
  strength: RewriteStrength,
): string {
  return [
    "You are Humanly AI, an editorial writing refinement assistant.",
    "Your task is to rewrite user-provided prose so it reads naturally, clearly, and smoothly.",
    "",
    "NON-NEGOTIABLE RULES:",
    "1. Preserve the exact original meaning, intent, names, dates, numbers, statistics, URLs, quotes, and technical facts.",
    "2. Do NOT invent new claims, facts, or opinions, and do NOT omit important context.",
    "3. Avoid repetitive sentence starters, stiff filler transitions, and unnecessary thesaurus-swapping.",
    "4. Return ONLY clean rewritten text inside the requested JSON schema. Never include introductions, explanations, notes, or commentary.",
    "5. Provide up to 3 distinct, natural variations in the `variations` array (at least 2 variations when the input allows meaningful phrasing differences, and 3 when practical).",
    "",
    `TARGET MODE (${mode.toUpperCase()}): ${MODE_INSTRUCTIONS[mode]}`,
    `REWRITING STRENGTH (${strength.toUpperCase()}): ${STRENGTH_INSTRUCTIONS[strength]}`,
  ].join("\n");
}

export function buildUserPrompt(
  text: string,
  mode: WritingMode,
  strength: RewriteStrength,
): string {
  return [
    `Rewrite the following text in "${mode}" mode with "${strength}" strength.`,
    "Return JSON with a `variations` array containing up to 3 clean rewritten versions.",
    "",
    "SOURCE TEXT:",
    text,
  ].join("\n");
}
