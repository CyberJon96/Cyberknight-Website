import { and, count, eq, gte } from "drizzle-orm";
import { getDb } from "@/db";
import { leadRequests } from "@/db/schema";
import { readJsonObjectBody } from "@/lib/json-body";
import { sendLeadEmail } from "@/lib/email";
import { cleanOptionalText, cleanText, getRequestContext } from "@/lib/request-context";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "Origin not allowed." }, { status: 403 });
  }
  try {
    const body = await readJsonObjectBody(request, 40_000);
    if (body.kind === "too-large") {
      return Response.json({ error: "Request is too large." }, { status: 413 });
    }
    if (body.kind === "invalid") {
      return Response.json({ error: "Invalid JSON request." }, { status: 400 });
    }
    const payload = body.data;

    // Quietly accept bot-filled honeypots without creating a lead.
    if (cleanText(payload.websiteConfirm, 200)) {
      return Response.json({ ok: true }, { status: 202 });
    }

    const startedAt = typeof payload.startedAt === "number" ? payload.startedAt : 0;
    const elapsed = Date.now() - startedAt;
    if (!startedAt || elapsed < 2_000 || elapsed > 7_200_000) {
      return Response.json({ error: "Please refresh the page and try again." }, { status: 400 });
    }

    const name = cleanText(payload.name, 120);
    const email = cleanText(payload.email, 254).toLowerCase();
    const company = cleanText(payload.company, 180);
    const website = cleanOptionalText(payload.website, 300);
    const helpType = cleanText(payload.helpType, 180);
    const trigger = cleanText(payload.trigger, 3_000);
    const deadline = cleanOptionalText(payload.deadline, 180);
    const consent = payload.consent === true;

    if (!name || !emailPattern.test(email) || !company || !helpType || trigger.length < 20 || !consent) {
      return Response.json(
        { error: "Please complete the required fields and provide a little more detail." },
        { status: 400 },
      );
    }

    if (website) {
      try {
        const parsed = new URL(website.startsWith("http") ? website : `https://${website}`);
        if (!/^https?:$/.test(parsed.protocol)) throw new Error("Unsupported protocol");
      } catch {
        return Response.json({ error: "Please enter a valid company website." }, { status: 400 });
      }
    }

    const context = await getRequestContext(request);
    const db = getDb();
    if (context.ipHash) {
      const cutoff = new Date(Date.now() - 15 * 60 * 1_000).toISOString().replace("T", " ").slice(0, 19);
      const [{ value: recentCount }] = await db
        .select({ value: count() })
        .from(leadRequests)
        .where(and(eq(leadRequests.ipHash, context.ipHash), gte(leadRequests.createdAt, cutoff)));
      if (recentCount >= 5) {
        return Response.json({ error: "Too many requests. Please try again later." }, { status: 429 });
      }
    }

    const [lead] = await db
      .insert(leadRequests)
      .values({
        name,
        email,
        company,
        website,
        helpType,
        trigger,
        deadline,
        consent,
        sourcePath: cleanText(payload.sourcePath, 300) || "/",
        sessionId: cleanOptionalText(payload.sessionId, 120),
        visitorId: cleanOptionalText(payload.visitorId, 120),
        referrer: cleanOptionalText(payload.referrer, 600),
        utmSource: cleanOptionalText(payload.utmSource, 180),
        utmMedium: cleanOptionalText(payload.utmMedium, 180),
        utmCampaign: cleanOptionalText(payload.utmCampaign, 180),
        userAgent: context.userAgent,
        ipHash: context.ipHash,
        country: context.country,
        region: context.region,
        city: context.city,
      })
      .returning();

    const delivery = await sendLeadEmail(lead);
    await db
      .update(leadRequests)
      .set({ emailStatus: delivery.status, emailError: delivery.error })
      .where(eq(leadRequests.id, lead.id));

    return Response.json({ ok: true, requestId: lead.id }, { status: 201 });
  } catch (error) {
    console.error("contact request failed", error);
    return Response.json(
      { error: "We could not save your request. Please email Jonathan directly." },
      { status: 500 },
    );
  }
}
