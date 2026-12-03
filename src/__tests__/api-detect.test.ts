import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { encodeGuestQuotaCookie, getUtcDateKey } from "@/lib/quota/guest-cookie";
import { APP_LIMITS } from "@/lib/config/limits";
import { GUEST_DETECT_QUOTA_COOKIE } from "@/lib/detector/quota-service";

const cookieStore = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStore.get(name);
      return value ? { name, value } : undefined;
    },
    getAll: () =>
      Array.from(cookieStore.entries()).map(([name, value]) => ({ name, value })),
    set: () => {},
  }),
}));

import { GET, POST } from "@/app/api/detect/route";
import { GET as GET_HISTORY } from "@/app/api/detect/history/route";

describe("/api/detect", () => {
  beforeEach(() => {
    cookieStore.clear();
    delete process.env.DETECTOR_PROVIDER;
    delete process.env.DETECTOR_API_URL;
    delete process.env.DETECTOR_API_KEY;
    delete process.env.HUGGINGFACE_API_KEY;
    delete process.env.HUGGINGFACE_DETECTOR_MODEL;
  });

  it("GET returns active quota and heuristic runtime metadata", async () => {
    const res = await GET();
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.detectorMode).toBe("heuristic");
    expect(data.isVerifiedDetector).toBe(false);
    expect(data.limit).toBe(APP_LIMITS.guestDailyDetections);
  });

  it("POST returns 400 on empty text and oversized text", async () => {
    const emptyReq = new NextRequest("http://localhost:3000/api/detect", {
      method: "POST",
      body: JSON.stringify({ text: "   " }),
      headers: { "Content-Type": "application/json" },
    });
    expect((await POST(emptyReq)).status).toBe(400);

    const bigReq = new NextRequest("http://localhost:3000/api/detect", {
      method: "POST",
      body: JSON.stringify({ text: "x".repeat(APP_LIMITS.detectorMaxChars + 5) }),
      headers: { "Content-Type": "application/json" },
    });
    expect((await POST(bigReq)).status).toBe(400);
  });

  it("POST rejects unsupported uploaded file formats with 415", async () => {
    const form = new FormData();
    form.append("extractOnly", "true");
    form.append(
      "file",
      new File([new Uint8Array([1, 2, 3])], "malware.exe", {
        type: "application/octet-stream",
      }),
    );

    const req = new NextRequest("http://localhost:3000/api/detect", {
      method: "POST",
      body: form,
    });
    const res = await POST(req);
    expect(res.status).toBe(415);
  });

  it("POST analyzes valid text without storing guest text and decrements quota", async () => {
    const req = new NextRequest("http://localhost:3000/api/detect", {
      method: "POST",
      body: JSON.stringify({
        text: "Furthermore, it is important to note that clear structure improves reader comprehension across complex reports.",
        saveToHistory: true,
      }),
      headers: {
        "Content-Type": "application/json",
        "x-real-ip": "127.0.0.50",
      },
    });

    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.reportSaved).toBe(false);
    expect(data.analysis.mode).toBe("heuristic");
    expect(data.analysis.showHumanScore).toBe(false);
    expect(data.quota.used).toBe(1);
    expect(data.quota.remaining).toBe(APP_LIMITS.guestDailyDetections - 1);
  });

  it("POST returns 429 when guest daily detection quota is exhausted", async () => {
    const today = getUtcDateKey();
    cookieStore.set(
      GUEST_DETECT_QUOTA_COOKIE,
      encodeGuestQuotaCookie({
        date: today,
        count: APP_LIMITS.guestDailyDetections,
      }),
    );

    const req = new NextRequest("http://localhost:3000/api/detect", {
      method: "POST",
      body: JSON.stringify({
        text: "This valid input paragraph should be blocked by the daily guest detection limit.",
      }),
      headers: {
        "Content-Type": "application/json",
        "x-real-ip": "127.0.0.51",
      },
    });
    const res = await POST(req);
    expect(res.status).toBe(429);
  });

  it("GET /api/detect/history rejects unauthenticated access", async () => {
    const req = new NextRequest("http://localhost:3000/api/detect/history");
    const res = await GET_HISTORY(req);
    expect(res.status === 401 || res.status === 503).toBe(true);
  });
});
