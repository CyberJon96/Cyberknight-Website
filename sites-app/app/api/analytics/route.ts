import { getDb } from "@/db";
import { analyticsEvents } from "@/db/schema";
import { readJsonObjectBody } from "@/lib/json-body";
import { cleanInteger, cleanOptionalText, cleanText, getRequestContext } from "@/lib/request-context";

const allowedEvents = new Set([
  "page_view",
  "section_view",
  "cta_click",
  "form_start",
  "form_submit",
  "form_success",
  "form_error",
  "email_click",
]);

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "Origin not allowed." }, { status: 403 });
  }
  try {
    const body = await readJsonObjectBody(request, 24_000);
    if (body.kind === "too-large") {
      return Response.json({ error: "Payload too large." }, { status: 413 });
    }
    if (body.kind === "invalid") {
      return Response.json({ error: "Invalid JSON request." }, { status: 400 });
    }
    const payload = body.data;
    const eventType = cleanText(payload.eventType, 48);
    const sessionId = cleanText(payload.sessionId, 120);
    if (!allowedEvents.has(eventType) || !sessionId) {
      return Response.json({ error: "Invalid analytics event." }, { status: 400 });
    }

    const context = await getRequestContext(request);
    const doNotTrack = payload.doNotTrack === true;
    const db = getDb();

    await db.insert(analyticsEvents).values({
      eventType,
      path: cleanText(payload.path, 300) || "/",
      section: cleanOptionalText(payload.section, 120),
      label: cleanOptionalText(payload.label, 180),
      sessionId,
      visitorId: doNotTrack ? null : cleanOptionalText(payload.visitorId, 120),
      referrer: cleanOptionalText(payload.referrer, 600),
      utmSource: cleanOptionalText(payload.utmSource, 180),
      utmMedium: cleanOptionalText(payload.utmMedium, 180),
      utmCampaign: cleanOptionalText(payload.utmCampaign, 180),
      utmContent: cleanOptionalText(payload.utmContent, 180),
      utmTerm: cleanOptionalText(payload.utmTerm, 180),
      screenWidth: cleanInteger(payload.screenWidth, 0, 20_000),
      screenHeight: cleanInteger(payload.screenHeight, 0, 20_000),
      viewportWidth: cleanInteger(payload.viewportWidth, 0, 20_000),
      viewportHeight: cleanInteger(payload.viewportHeight, 0, 20_000),
      language: cleanOptionalText(payload.language, 80),
      clientTimezone: cleanOptionalText(payload.clientTimezone, 100),
      colorScheme: cleanOptionalText(payload.colorScheme, 20),
      connectionType: cleanOptionalText(payload.connectionType, 40),
      deviceMemory: cleanInteger(payload.deviceMemory, 0, 1_024),
      hardwareConcurrency: cleanInteger(payload.hardwareConcurrency, 0, 1_024),
      touchCapable: payload.touchCapable === true,
      doNotTrack,
      isBot: context.isBot,
      userAgent: context.userAgent,
      ipHash: context.ipHash,
      country: context.country,
      region: context.region,
      city: context.city,
      postalCode: context.postalCode,
      edgeTimezone: context.edgeTimezone,
      asn: context.asn,
      asOrganization: context.asOrganization,
      colo: context.colo,
      cfRay: context.cfRay,
    });

    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("analytics event failed", error);
    return Response.json({ error: "Unable to record analytics." }, { status: 500 });
  }
}
