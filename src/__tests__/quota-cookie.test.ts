import { describe, expect, it } from "vitest";
import {
  decodeGuestQuotaCookie,
  encodeGuestQuotaCookie,
  getUtcDateKey,
} from "@/lib/quota/guest-cookie";
import { checkBurstRateLimit } from "@/lib/quota/rate-limit";

describe("guest quota cookie signing", () => {
  it("round-trips valid signed guest quota payload", () => {
    const today = getUtcDateKey();
    const encoded = encodeGuestQuotaCookie({ date: today, count: 3 });
    const decoded = decodeGuestQuotaCookie(encoded, today);
    expect(decoded).toEqual({ date: today, count: 3 });
  });

  it("resets count to 0 when signature is tampered with", () => {
    const today = getUtcDateKey();
    const encoded = encodeGuestQuotaCookie({ date: today, count: 4 });
    const tampered = `${encoded}tamper`;
    expect(decodeGuestQuotaCookie(tampered, today)).toEqual({
      date: today,
      count: 0,
    });
  });

  it("resets count on a new UTC day", () => {
    const encoded = encodeGuestQuotaCookie({ date: "2025-01-01", count: 5 });
    expect(decodeGuestQuotaCookie(encoded, "2026-12-02")).toEqual({
      date: "2026-12-02",
      count: 0,
    });
  });
});

describe("checkBurstRateLimit", () => {
  it("enforces max requests per minute", () => {
    const key = `test-client-${Date.now()}`;
    expect(checkBurstRateLimit(key, 2).allowed).toBe(true);
    expect(checkBurstRateLimit(key, 2).allowed).toBe(true);
    const third = checkBurstRateLimit(key, 2);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});
