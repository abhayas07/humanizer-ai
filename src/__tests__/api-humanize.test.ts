import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { encodeGuestQuotaCookie, getUtcDateKey, GUEST_QUOTA_COOKIE } from "@/lib/quota/guest-cookie";
import { APP_LIMITS } from "@/lib/config/limits";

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

describe("POST /api/humanize", () => {
  beforeEach(() => {
    cookieStore.clear();
    delete process.env.GEMINI_API_KEY;
    delete process.env.AI_PROVIDER;
  });

  it("returns 400 for invalid JSON", async () => {
    const { POST } = await import("@/app/api/humanize/route");
    const req = new NextRequest("http://localhost:3000/api/humanize", {
      method: "POST",
      body: "{bad-json",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 when text is empty", async () => {
    const { POST } = await import("@/app/api/humanize/route");
    const req = new NextRequest("http://localhost:3000/api/humanize", {
      method: "POST",
      body: JSON.stringify({ text: "", mode: "casual", strength: "balanced" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 200 with explicit mock flag and decremented quota in dev mock mode", async () => {
    const { POST } = await import("@/app/api/humanize/route");
    const req = new NextRequest("http://localhost:3000/api/humanize", {
      method: "POST",
      body: JSON.stringify({
        text: "In order to deliver our Q3 milestone on schedule, we must utilize clear communication.",
        mode: "professional",
        strength: "balanced",
      }),
      headers: {
        "Content-Type": "application/json",
        "x-real-ip": "127.0.0.10",
      },
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.isMock).toBe(true);
    expect(data.provider).toBe("mock");
    expect(Array.isArray(data.variations)).toBe(true);
    expect(data.variations.length).toBeGreaterThanOrEqual(1);
    expect(data.quota.used).toBe(1);
    expect(data.quota.remaining).toBe(APP_LIMITS.guestDailyRewrites - 1);
  });

  it("returns 429 when guest daily quota is exhausted", async () => {
    const today = getUtcDateKey();
    cookieStore.set(
      GUEST_QUOTA_COOKIE,
      encodeGuestQuotaCookie({
        date: today,
        count: APP_LIMITS.guestDailyRewrites,
      }),
    );

    const { POST } = await import("@/app/api/humanize/route");
    const req = new NextRequest("http://localhost:3000/api/humanize", {
      method: "POST",
      body: JSON.stringify({
        text: "This is a valid test sentence that should hit the guest quota limit.",
        mode: "simple",
        strength: "light",
      }),
      headers: {
        "Content-Type": "application/json",
        "x-real-ip": "127.0.0.11",
      },
    });
    const res = await POST(req);
    expect(res.status).toBe(429);
  });
});
