import { NextResponse } from "next/server";
import { getAiRuntimeInfo } from "@/lib/ai/provider";
import { getActiveQuotaStatus } from "@/lib/quota/quota-service";

export async function GET() {
  const runtime = getAiRuntimeInfo();
  const { quota } = await getActiveQuotaStatus();

  return NextResponse.json({
    ...quota,
    aiMode: runtime.aiMode,
    model: runtime.model,
  });
}
