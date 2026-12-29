import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { extractCanonicalBody } from "../scripts/canonical-body.mjs";

const script = '<script src="js/main.js"></script>';

test("preserves the canonical checked-in body and excludes its behavior script", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const body = extractCanonicalBody(html);
  assert.match(body, /id="requestForm"/);
  assert.match(body, /<footer\b/);
  assert.doesNotMatch(body, /<script\b/i);
});

test("keeps ordinary body markup intact", () => {
  assert.equal(extractCanonicalBody(`<body>\n<main><p>Safe &amp; sound.</p></main>\n${script}\n</body>`),
    "<main><p>Safe &amp; sound.</p></main>");
});

test("rejects missing, moved, and unexpected scripts rather than rewriting HTML", () => {
  for (const html of [
    "<main>Missing body</main>",
    "<body><p>No script</p></body>",
    `<body>${script}<p>Trailing content</p></body>`,
    `<body><script>unexpected()</script>${script}</body>`,
    `<body>${script}${script}</body>`,
    `<body><scr${script}ipt>unexpected()</script>${script}</body>`,
    `<body><SCRIPT src="unexpected.js"></SCRIPT>${script}</body>`,
  ]) assert.throws(() => extractCanonicalBody(html));
});
