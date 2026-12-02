import { NextRequest, NextResponse } from "next/server";
import { getHumanizerProvider } from "@/lib/ai/provider";
import { AiProviderError } from "@/lib/ai/types";
import { humanizeRequestSchema } from "@/lib/validation/humanize";
import { checkBurstRateLimit } from "@/lib/quota/rate-limit";
import { GUEST_QUOTA_COOKIE } from "@/lib/quota/guest-cookie";
import {
  buildUpdatedGuestCookieValue,
  getActiveQuotaStatus,
  recordAuthenticatedRewrite,
} from "@/lib/quota/quota-service";

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "local";
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      { status: 400 },
    );
  }

  const parsed = humanizeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message || "Invalid input parameters.",
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const { userId, quota: currentQuota } = await getActiveQuotaStatus();
  const clientKey = userId ? `user:${userId}` : `guest:${getClientIp(request)}`;

  const rateCheck = checkBurstRateLimit(clientKey);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: `Too many requests in a short window. Please wait ${rateCheck.retryAfterSeconds}s and try again.`,
        code: "RATE_LIMIT_EXCEEDED",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
      },
    );
  }

  if (currentQuota.remaining <= 0) {
    const message = currentQuota.isGuest
      ? `Guest daily limit of ${currentQuota.limit} rewrites reached. Sign up for a free account for a higher daily allowance.`
      : `Daily free plan limit of ${currentQuota.limit} rewrites reached. Your quota resets tomorrow at 00:00 UTC.`;
    return NextResponse.json(
      {
        error: message,
        code: "QUOTA_EXCEEDED",
        quota: currentQuota,
      },
      { status: 429 },
    );
  }

  try {
    const provider = getHumanizerProvider();
    const result = await provider.humanize(parsed.data);

    if (userId) {
      const saved = await recordAuthenticatedRewrite({
        userId,
        originalText: parsed.data.text,
        variations: result.variations,
        mode: parsed.data.mode,
        strength: parsed.data.strength,
        provider: result.provider,
        model: result.model,
        isMock: result.isMock,
        plan: currentQuota.plan,
      });

      return NextResponse.json({
        variations: result.variations,
        mode: parsed.data.mode,
        strength: parsed.data.strength,
        provider: result.provider,
        model: result.model,
        isMock: result.isMock,
        savedId: saved.savedId,
        historySaved: saved.historySaved,
        quota: saved.quota,
      });
    }

    const updated = await buildUpdatedGuestCookieValue();
    const response = NextResponse.json({
      variations: result.variations,
      mode: parsed.data.mode,
      strength: parsed.data.strength,
      provider: result.provider,
      model: result.model,
      isMock: result.isMock,
      savedId: null,
      quota: updated.quota,
    });

    response.cookies.set({
      name: GUEST_QUOTA_COOKIE,
      value: updated.cookieValue,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return response;
  } catch (error) {
    if (error instanceof AiProviderError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      {
        error: "An unexpected server error occurred while refining your text.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 },
    );
  }
}
