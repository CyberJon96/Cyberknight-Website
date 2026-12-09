import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

const projectRoot = new URL("../", import.meta.url);

async function render(t) {
  const server = await preview({
    root: fileURLToPath(projectRoot),
    logLevel: "error",
    preview: { host: "127.0.0.1", port: 0, strictPort: true },
  });
  t.after(() => server.close());

  const { port } = server.httpServer.address();
  return fetch(`http://127.0.0.1:${port}/`, {
    headers: { accept: "text/html" },
  });
}

test("server-renders the complete mirrored Sentinel Keep site at the root", async (t) => {
  const response = await render(t);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Sentinel Keep Cybersecurity/);
  assert.match(html, /Cybersecurity compliance guidance for small teams/);
  assert.match(html, /Practical support/);
  assert.match(html, /id="packages-heading"/);
  assert.match(html, /Jonathan Rothe/);
  assert.match(html, /id="requestForm"/);
  assert.match(html, /Send readiness request/);
  assert.match(html, /assets\/og\.png/);
  assert.match(html, /assets\/founder\.jpg/);
  assert.match(html, /assets\/favicon\.png/);
  assert.match(html, /brand-mark brand-mark-image/);
  assert.match(html, /Jonathan Rothe\. Sentinel Keep Cybersecurity/);
  assert.match(html, /\/css\/styles\.css/);
  assert.match(html, /\/js\/main\.js/);
  assert.match(
    html,
    /https:\/\/sentinel-keep-cybersecurity\.cyberjon\.chatgpt\.site\/assets\/og\.png/,
  );
  assert.ok((html.match(/<section\b/g) ?? []).length >= 10);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape/);
  assert.doesNotMatch(html, /Sentinel Keep Cyber Advisory/);
  assert.doesNotMatch(html, /docs\.google\.com\/forms/);
  assert.doesNotMatch(html, /IT Innovation/);
});

test("packages the original site assets", async () => {
  const [css, script, founder, socialCard, favicon, migration] = await Promise.all([
    readFile(new URL("../dist/client/css/styles.css", import.meta.url)),
    readFile(new URL("../dist/client/js/main.js", import.meta.url)),
    readFile(new URL("../dist/client/assets/founder.jpg", import.meta.url)),
    readFile(new URL("../dist/client/assets/og.png", import.meta.url)),
    readFile(new URL("../dist/client/assets/favicon.png", import.meta.url)),
    readFile(new URL("../dist/.openai/drizzle/0000_zippy_prowler.sql", import.meta.url), "utf8"),
  ]);

  for (const asset of [css, script, founder, socialCard, favicon]) {
    assert.ok(asset.length > 0);
  }
  assert.match(migration, /CREATE TABLE `analytics_events`/);
  assert.match(migration, /CREATE TABLE `lead_requests`/);
});
