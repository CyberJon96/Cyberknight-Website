import { getRuntimeEnv } from "@/db";

type LeadEmail = {
  id: number;
  name: string;
  email: string;
  company: string;
  website: string | null;
  helpType: string;
  trigger: string;
  deadline: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  })[char] ?? char);
}

export async function sendLeadEmail(lead: LeadEmail): Promise<{
  status: "sent" | "pending" | "failed";
  error: string | null;
}> {
  const runtimeEnv = getRuntimeEnv();
  const to = runtimeEnv.CONTACT_TO ?? "jonathan.e.j.rothe@gmail.com";

  if (!runtimeEnv.RESEND_API_KEY || !runtimeEnv.RESEND_FROM) {
    return {
      status: "pending",
      error: "Email delivery is waiting for the Resend API key and verified sender.",
    };
  }

  const location = [lead.city, lead.region, lead.country].filter(Boolean).join(", ") || "Not available";
  const subject = `New Sentinel Keep request from ${lead.name} at ${lead.company}`;
  const html = `
    <h1>New readiness review request</h1>
    <p><strong>Lead ID:</strong> ${lead.id}</p>
    <p><strong>Name:</strong> ${escapeHtml(lead.name)}</p>
    <p><strong>Email:</strong> ${escapeHtml(lead.email)}</p>
    <p><strong>Company:</strong> ${escapeHtml(lead.company)}</p>
    <p><strong>Website:</strong> ${escapeHtml(lead.website ?? "Not provided")}</p>
    <p><strong>Help needed:</strong> ${escapeHtml(lead.helpType)}</p>
    <p><strong>Deadline:</strong> ${escapeHtml(lead.deadline ?? "Not specified")}</p>
    <p><strong>Approximate request location:</strong> ${escapeHtml(location)}</p>
    <h2>What prompted the request</h2>
    <p>${escapeHtml(lead.trigger).replace(/\n/g, "<br>")}</p>
    <p><a href="mailto:${encodeURIComponent(lead.email)}">Reply to ${escapeHtml(lead.name)}</a></p>
  `;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${runtimeEnv.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: runtimeEnv.RESEND_FROM,
        to: [to],
        reply_to: lead.email,
        subject,
        html,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      return { status: "failed", error: `Resend returned ${response.status}: ${detail.slice(0, 300)}` };
    }

    return { status: "sent", error: null };
  } catch (error) {
    return {
      status: "failed",
      error: error instanceof Error ? error.message.slice(0, 300) : "Email delivery failed.",
    };
  }
}
