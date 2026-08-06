import { getRuntimeEnv } from "@/db";

type CloudflareRequest = Request & {
  cf?: Record<string, unknown>;
};

function stringValue(value: unknown, max = 180): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function integerValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.trunc(value) : null;
}

async function hashIp(ip: string | null): Promise<string | null> {
  const salt = getRuntimeEnv().ANALYTICS_SALT;
  if (!ip || !salt) return null;
  const bytes = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function getRequestContext(request: Request) {
  const cf = (request as CloudflareRequest).cf ?? {};
  const ip = stringValue(request.headers.get("cf-connecting-ip"), 80);
  const userAgent = stringValue(request.headers.get("user-agent"), 600);
  const botPattern = /bot|crawler|spider|slurp|headless|preview|facebookexternalhit|linkedinbot/i;

  return {
    userAgent,
    ipHash: await hashIp(ip),
    country: stringValue(cf.country ?? request.headers.get("cf-ipcountry"), 80),
    region: stringValue(cf.region, 120),
    city: stringValue(cf.city, 120),
    postalCode: stringValue(cf.postalCode, 32),
    edgeTimezone: stringValue(cf.timezone, 80),
    asn: integerValue(cf.asn),
    asOrganization: stringValue(cf.asOrganization, 220),
    colo: stringValue(cf.colo, 24),
    cfRay: stringValue(request.headers.get("cf-ray"), 120),
    isBot: botPattern.test(userAgent ?? ""),
  };
}

export function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function cleanOptionalText(value: unknown, max: number): string | null {
  const cleaned = cleanText(value, max);
  return cleaned || null;
}

export function cleanInteger(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}
