#!/usr/bin/env node
// Writes the course's resource resolver (src/course/resources.ts) into the player and the map viewer, as JavaScript,
// between its two marks. The two pages stand alone, so they carry their own copy; there is one source for it.
//
//   node scripts/sync-player-resources.mjs           write
//   node scripts/sync-player-resources.mjs --check   only say whether a copy is behind
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { transformSync } from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const PAGES = ["assets/course_player.html", "assets/course_viewer.html"];
const OPEN = "/* resources: from src/course/resources.ts, by scripts/sync-player-resources.mjs */";
const CLOSE = "/* end of resources */";

/** The resolver as the pages carry it: one global, Resources. */
export const resolver = () => {
  const source = readFileSync(join(ROOT, "src/course/resources.ts"), "utf8").replace(/\r\n/g, "\n");
  const { code } = transformSync(source, { loader: "ts", format: "iife", globalName: "Resources", target: "es2022", minify: true, charset: "ascii" });
  // Inside a <script>: neither of these may appear, or the page would end the script early or run past its end.
  if (/<!--|<\/script/i.test(code)) throw new Error("the resolver holds a text that breaks a <script>");
  return code.trim();
};

/** A page's text with the resolver of today between its marks. */
export const synced = (html, code = resolver()) => {
  const start = html.indexOf(OPEN);
  const end = html.indexOf(CLOSE, start);
  if (start === -1 || end === -1) throw new Error("the page has no place for the resolver");
  return `${html.slice(0, start + OPEN.length)}\n${code}\n${html.slice(end)}`;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = resolver();
  let behind = 0;
  for (const page of PAGES) {
    const path = join(ROOT, page);
    const html = readFileSync(path, "utf8");
    const next = synced(html, code);
    if (next === html) console.log(`= ${page}`);
    else if (process.argv.includes("--check")) (behind += 1), console.log(`~ ${page} is behind`);
    else writeFileSync(path, next), console.log(`→ ${page}`);
  }
  process.exit(behind ? 1 : 0);
}
