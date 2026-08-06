import { copyFile, cp, mkdir, rm } from "node:fs/promises";

const sourceRoot = new URL("../../", import.meta.url);
const publicRoot = new URL("../public/", import.meta.url);

await mkdir(publicRoot, { recursive: true });

for (const directory of ["assets", "css", "js"]) {
  const target = new URL(`${directory}/`, publicRoot);
  await rm(target, { recursive: true, force: true });
  await cp(new URL(`${directory}/`, sourceRoot), target, { recursive: true });
}

await copyFile(new URL("index.html", sourceRoot), new URL("sentinel-keep.html", publicRoot));
