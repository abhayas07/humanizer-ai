import crypto from "node:crypto";

export const GUEST_QUOTA_COOKIE = "humanly_guest_quota";

interface GuestQuotaPayload {
  date: string;
  count: number;
}

function getSigningSecret(): string {
  return (
    process.env.GUEST_QUOTA_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "humanly-local-dev-guest-quota-secret"
  );
}

export function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function signPayload(encoded: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
}

export function encodeGuestQuotaCookie(payload: GuestQuotaPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function decodeGuestQuotaCookie(
  rawCookie: string | undefined,
  today = getUtcDateKey(),
): GuestQuotaPayload {
  if (!rawCookie) {
    return { date: today, count: 0 };
  }

  const parts = rawCookie.split(".");
  if (parts.length !== 2) {
    return { date: today, count: 0 };
  }

  const [encoded, signature] = parts;
  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);

  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return { date: today, count: 0 };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<GuestQuotaPayload>;
    if (parsed.date !== today || typeof parsed.count !== "number" || parsed.count < 0) {
      return { date: today, count: 0 };
    }
    return { date: today, count: Math.floor(parsed.count) };
  } catch {
    return { date: today, count: 0 };
  }
}
