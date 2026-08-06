import { and, count, countDistinct, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import Link from "next/link";
import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { getDb } from "@/db";
import { analyticsEvents, leadRequests } from "@/db/schema";

export const dynamic = "force-dynamic";

const OWNER_EMAIL = "jonathan.e.j.rothe@gmail.com";

function formatDate(value: string): string {
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Chicago",
  }).format(new Date(normalized));
}

async function AdminContent() {
  const user = await requireChatGPTUser("/admin");
  if (user.email.toLowerCase() !== OWNER_EMAIL) {
    return (
      <main className="admin-shell">
        <section className="admin-panel admin-empty">
          <p className="eyebrow">Private area</p>
          <h1>Owner access only</h1>
          <p>This analytics dashboard is restricted to the Sentinel Keep owner.</p>
          <Link className="btn btn-secondary" href="/">Return to the website</Link>
        </section>
      </main>
    );
  }

  const db = getDb();
  const cutoff = sql<string>`datetime('now', '-30 days')`;
  const humanViews = and(
    eq(analyticsEvents.eventType, "page_view"),
    eq(analyticsEvents.isBot, false),
    gte(analyticsEvents.createdAt, cutoff),
  );

  const [summary, leads, recentEvents, topCountries, topSources, topSections] = await Promise.all([
    Promise.all([
      db.select({ value: count() }).from(analyticsEvents).where(humanViews),
      db.select({ value: countDistinct(analyticsEvents.sessionId) }).from(analyticsEvents).where(humanViews),
      db.select({ value: countDistinct(analyticsEvents.visitorId) }).from(analyticsEvents).where(and(humanViews, isNotNull(analyticsEvents.visitorId))),
      db.select({ value: count() }).from(leadRequests),
    ]),
    db.select().from(leadRequests).orderBy(desc(leadRequests.createdAt), desc(leadRequests.id)).limit(50),
    db.select().from(analyticsEvents).orderBy(desc(analyticsEvents.createdAt), desc(analyticsEvents.id)).limit(100),
    db
      .select({ label: analyticsEvents.country, value: count() })
      .from(analyticsEvents)
      .where(humanViews)
      .groupBy(analyticsEvents.country)
      .orderBy(desc(count()))
      .limit(8),
    db
      .select({ label: sql<string>`coalesce(${analyticsEvents.utmSource}, ${analyticsEvents.referrer}, 'Direct')`, value: count() })
      .from(analyticsEvents)
      .where(humanViews)
      .groupBy(sql`coalesce(${analyticsEvents.utmSource}, ${analyticsEvents.referrer}, 'Direct')`)
      .orderBy(desc(count()))
      .limit(8),
    db
      .select({ label: analyticsEvents.section, value: count() })
      .from(analyticsEvents)
      .where(and(eq(analyticsEvents.eventType, "section_view"), eq(analyticsEvents.isBot, false), gte(analyticsEvents.createdAt, cutoff)))
      .groupBy(analyticsEvents.section)
      .orderBy(desc(count()))
      .limit(10),
  ]);

  const [pageViews, sessions, visitors, inquiries] = summary.map((rows) => rows[0]?.value ?? 0);

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="eyebrow">Private command center</p>
          <h1>Sentinel Keep traffic &amp; requests</h1>
          <p>First-party analytics. Last 30 days unless noted.</p>
        </div>
        <div className="admin-header-actions">
          <Link className="btn btn-secondary" href="/">View public site</Link>
          <a className="admin-signout" href="/signout-with-chatgpt?return_to=/">Sign out</a>
        </div>
      </header>

      <section className="admin-metrics" aria-label="Traffic summary">
        <article><span>Human page views</span><strong>{pageViews}</strong></article>
        <article><span>Sessions</span><strong>{sessions}</strong></article>
        <article><span>Known visitors</span><strong>{visitors}</strong></article>
        <article><span>Total requests</span><strong>{inquiries}</strong></article>
      </section>

      <section className="admin-grid">
        <article className="admin-panel">
          <h2>Top locations</h2>
          <ol className="admin-ranking">
            {topCountries.map((row, index) => <li key={`${row.label}-${index}`}><span>{row.label || "Unknown"}</span><strong>{row.value}</strong></li>)}
          </ol>
        </article>
        <article className="admin-panel">
          <h2>Top sources</h2>
          <ol className="admin-ranking">
            {topSources.map((row, index) => <li key={`${row.label}-${index}`}><span title={row.label ?? "Direct"}>{row.label || "Direct"}</span><strong>{row.value}</strong></li>)}
          </ol>
        </article>
        <article className="admin-panel">
          <h2>Most-viewed sections</h2>
          <ol className="admin-ranking">
            {topSections.map((row, index) => <li key={`${row.label}-${index}`}><span>{row.label || "Unknown"}</span><strong>{row.value}</strong></li>)}
          </ol>
        </article>
      </section>

      <section className="admin-panel admin-table-panel">
        <div className="admin-section-heading">
          <div><p className="eyebrow">Lead inbox</p><h2>Readiness requests</h2></div>
          <span>{leads.length} most recent</span>
        </div>
        {leads.length === 0 ? <p className="admin-muted">No requests yet.</p> : (
          <div className="admin-leads">
            {leads.map((lead) => (
              <article className="admin-lead" key={lead.id}>
                <div className="admin-lead-heading">
                  <div><h3>{lead.name}</h3><p>{lead.company} · <a href={`mailto:${lead.email}`}>{lead.email}</a></p></div>
                  <div><span className={`admin-status admin-status-${lead.emailStatus}`}>{lead.emailStatus}</span><time>{formatDate(lead.createdAt)}</time></div>
                </div>
                <dl>
                  <div><dt>Help needed</dt><dd>{lead.helpType}</dd></div>
                  <div><dt>Deadline</dt><dd>{lead.deadline || "Not specified"}</dd></div>
                  <div><dt>Location</dt><dd>{[lead.city, lead.region, lead.country].filter(Boolean).join(", ") || "Unknown"}</dd></div>
                  <div><dt>Source</dt><dd>{lead.utmSource || lead.referrer || "Direct"}</dd></div>
                </dl>
                <p className="admin-lead-message">{lead.trigger}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="admin-panel admin-table-panel">
        <div className="admin-section-heading">
          <div><p className="eyebrow">Live detail</p><h2>Recent events</h2></div>
          <span>Latest 100</span>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Time</th><th>Event</th><th>Detail</th><th>Location</th><th>Source</th><th>Device</th></tr></thead>
            <tbody>
              {recentEvents.map((event) => (
                <tr key={event.id}>
                  <td>{formatDate(event.createdAt)}</td>
                  <td>{event.eventType}{event.isBot ? " · bot" : ""}</td>
                  <td>{event.section || event.label || event.path}</td>
                  <td>{[event.city, event.region, event.country].filter(Boolean).join(", ") || "Unknown"}</td>
                  <td title={event.referrer ?? ""}>{event.utmSource || event.referrer || "Direct"}</td>
                  <td title={event.userAgent ?? ""}>{event.viewportWidth ? `${event.viewportWidth}×${event.viewportHeight}` : "Unknown"} · {event.language || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

export default function AdminPage() {
  return <AdminContent />;
}
