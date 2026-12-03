import { NextRequest, NextResponse } from "next/server";
import { APP_LIMITS } from "@/lib/config/limits";
import {
  DocumentParseError,
  parseUploadedDocument,
} from "@/lib/detector/document-parser";
import { getDetectorProvider, getDetectorRuntimeInfo } from "@/lib/detector/provider";
import {
  GUEST_DETECT_QUOTA_COOKIE,
  buildUpdatedGuestDetectCookieValue,
  getActiveDetectionQuotaStatus,
  recordAuthenticatedDetection,
} from "@/lib/detector/quota-service";
import { DetectorProviderError } from "@/lib/detector/types";
import { checkBurstRateLimit } from "@/lib/quota/rate-limit";
import { countWords } from "@/lib/utils";
import { detectRequestSchema } from "@/lib/validation/detect";

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "local";
}

export async function GET() {
  const runtime = getDetectorRuntimeInfo();
  const { userId, quota } = await getActiveDetectionQuotaStatus();

  return NextResponse.json({
    ...quota,
    isAuthenticated: Boolean(userId),
    ...runtime,
  });
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";
  let rawBody: Record<string, unknown> = {};
  let extractOnly = false;

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Invalid multipart form upload.", code: "INVALID_FORM_DATA" },
        { status: 400 },
      );
    }

    extractOnly = formData.get("extractOnly") === "true";
    const saveToHistory = formData.get("saveToHistory") === "true";
    const fileEntry = formData.get("file");

    if (fileEntry && fileEntry instanceof File) {
      try {
        const arrayBuf = await fileEntry.arrayBuffer();
        const parsedDoc = await parseUploadedDocument({
          fileName: fileEntry.name,
          mimeType: fileEntry.type,
          buffer: Buffer.from(arrayBuf),
        });

        if (extractOnly) {
          if (parsedDoc.text.length > APP_LIMITS.detectorMaxChars) {
            return NextResponse.json(
              {
                error: `Extracted document text exceeds ${APP_LIMITS.detectorMaxChars.toLocaleString()} characters.`,
                code: "DOCUMENT_TOO_LONG",
              },
              { status: 400 },
            );
          }
          if (countWords(parsedDoc.text) > APP_LIMITS.detectorMaxWords) {
            return NextResponse.json(
              {
                error: `Extracted document text exceeds ${APP_LIMITS.detectorMaxWords.toLocaleString()} words.`,
                code: "DOCUMENT_TOO_MANY_WORDS",
              },
              { status: 400 },
            );
          }
          return NextResponse.json({
            extractedText: parsedDoc.text,
            sourceType: parsedDoc.sourceType,
            fileName: parsedDoc.fileName,
          });
        }

        rawBody = {
          text: parsedDoc.text,
          saveToHistory,
          sourceType: parsedDoc.sourceType,
          fileName: parsedDoc.fileName,
        };
      } catch (error) {
        if (error instanceof DocumentParseError) {
          return NextResponse.json(
            { error: error.message, code: error.code },
            { status: error.statusCode },
          );
        }
        return NextResponse.json(
          { error: "Could not read the uploaded file.", code: "FILE_READ_ERROR" },
          { status: 400 },
        );
      }
    } else {
      rawBody = {
        text: typeof formData.get("text") === "string" ? formData.get("text") : "",
        saveToHistory,
        sourceType: "text",
      };
    }
  } else {
    try {
      rawBody = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body.", code: "INVALID_JSON" },
        { status: 400 },
      );
    }
  }

  const parsed = detectRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message || "Invalid input for analysis.",
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const { userId, quota: currentQuota } = await getActiveDetectionQuotaStatus();
  const clientKey = userId
    ? `detect:user:${userId}`
    : `detect:guest:${getClientIp(request)}`;

  const rateCheck = checkBurstRateLimit(clientKey);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: `Too many analysis requests. Please wait ${rateCheck.retryAfterSeconds}s and try again.`,
        code: "RATE_LIMIT_EXCEEDED",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
      },
    );
  }

  if (currentQuota.remaining <= 0) {
    const msg = currentQuota.isGuest
      ? `Guest daily analysis limit of ${currentQuota.limit} checks reached. Sign up for a free account for ${APP_LIMITS.freeDailyDetections} daily checks.`
      : `Daily analysis limit of ${currentQuota.limit} checks reached. Your quota resets at 00:00 UTC.`;
    return NextResponse.json(
      {
        error: msg,
        code: "QUOTA_EXCEEDED",
        quota: currentQuota,
      },
      { status: 429 },
    );
  }

  try {
    const provider = getDetectorProvider();
    const analysis = await provider.analyze(parsed.data.text);

    if (userId) {
      const saved = await recordAuthenticatedDetection({
        userId,
        inputText: parsed.data.text,
        analysis,
        sourceType: parsed.data.sourceType,
        fileName: parsed.data.fileName,
        saveToHistory: parsed.data.saveToHistory,
        plan: currentQuota.plan,
      });

      return NextResponse.json({
        analysis,
        savedId: saved.savedId,
        reportSaved: saved.reportSaved,
        saveWarning:
          parsed.data.saveToHistory && !saved.reportSaved
            ? "Analysis succeeded, but report history could not be saved. Confirm the detection_reports table migration has been applied."
            : undefined,
        quota: saved.quota,
      });
    }

    const updated = await buildUpdatedGuestDetectCookieValue();
    const response = NextResponse.json({
      analysis,
      savedId: null,
      reportSaved: false,
      quota: updated.quota,
    });

    response.cookies.set({
      name: GUEST_DETECT_QUOTA_COOKIE,
      value: updated.cookieValue,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return response;
  } catch (error) {
    if (error instanceof DetectorProviderError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      {
        error: "An unexpected server error occurred during analysis.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 },
    );
  }
}
