import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const projectRoot = new URL("../", import.meta.url);

async function fetchAsset(request) {
  const pathname = new URL(request.url).pathname.replace(/^\//, "");
  try {
    const body = await readFile(new URL(`dist/client/${pathname}`, projectRoot));
    return new Response(body, { status: 200 });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`https://sentinel-keep-command-center.cyberjon.chatgpt.site${pathname}`, {
      headers: { accept: "text/html" },
    }),
    { ASSETS: { fetch: fetchAsset } },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the complete mirrored Sentinel Keep site at the root", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Sentinel Keep Cybersecurity/);
  assert.match(html, /Cybersecurity compliance guidance for small teams/);
  assert.match(html, /Practical support/);
  assert.match(html, /id="packages-heading"/);
  assert.match(html, /Jonathan Rothe/);
  assert.match(html, /Open the Readiness Request Form/);
  assert.match(html, /assets\/logo\.png/);
  assert.match(html, /assets\/founder\.jpg/);
  assert.match(html, /\/css\/styles\.css/);
  assert.match(html, /\/js\/main\.js/);
  assert.match(
    html,
    /https:\/\/sentinel-keep-command-center\.cyberjon\.chatgpt\.site\/assets\/og\.png/,
  );
  assert.ok((html.match(/<section\b/g) ?? []).length >= 10);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape/);
  assert.doesNotMatch(html, /Sentinel Keep Cyber Advisory/);
});

test("packages the original site assets", async () => {
  const [css, script, logo, founder, socialCard] = await Promise.all([
    readFile(new URL("../dist/client/css/styles.css", import.meta.url)),
    readFile(new URL("../dist/client/js/main.js", import.meta.url)),
    readFile(new URL("../dist/client/assets/logo.png", import.meta.url)),
    readFile(new URL("../dist/client/assets/founder.jpg", import.meta.url)),
    readFile(new URL("../dist/client/assets/og.png", import.meta.url)),
  ]);

  for (const asset of [css, script, logo, founder, socialCard]) {
    assert.ok(asset.length > 0);
  }
});
