import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";

const sourceRoot = new URL("../../", import.meta.url);
const publicRoot = new URL("../public/", import.meta.url);

await mkdir(publicRoot, { recursive: true });

for (const directory of ["assets", "css", "js"]) {
  const target = new URL(`${directory}/`, publicRoot);
  await rm(target, { recursive: true, force: true });
  await cp(new URL(`${directory}/`, sourceRoot), target, { recursive: true });
}

const sourceHtml = await readFile(new URL("index.html", sourceRoot), "utf8");
const bodyMatch = sourceHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

if (!bodyMatch) {
  throw new Error("Unable to extract the canonical site body from index.html");
}

const siteBodyHtml = bodyMatch[1]
  .replace(/<script\s+src=["']js\/main\.js["']><\/script>\s*/i, "")
  .trim();

await writeFile(
  new URL("../app/generated-site.ts", import.meta.url),
  `// Generated from ../index.html by scripts/sync-static.mjs.\nexport const siteBodyHtml = ${JSON.stringify(siteBodyHtml)};\n`,
);
