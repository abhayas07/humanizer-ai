import type { RewriteStrength, WritingMode } from "@/lib/config/limits";

export interface HumanizeParams {
  text: string;
  mode: WritingMode;
  strength: RewriteStrength;
}

export interface HumanizeResult {
  variations: string[];
  provider: string;
  model: string;
  isMock: boolean;
}

export interface HumanizerProvider {
  readonly name: string;
  readonly model: string;
  readonly isMock: boolean;
  humanize(params: HumanizeParams): Promise<HumanizeResult>;
}

export class AiProviderError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 500, code = "AI_PROVIDER_ERROR") {
    super(message);
    this.name = "AiProviderError";
    this.statusCode = statusCode;
    this.code = code;
  }
}
