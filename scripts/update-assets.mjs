#!/usr/bin/env node
/**
 * Brings the editor's copy of the schema up to date with the edukors_graph
 * repository, and says what to review when the code the editor mirrors moved.
 *
 *   node scripts/update-assets.mjs            copy the schema, record, warn
 *   node scripts/update-assets.mjs --check    only report what differs
 *
 * Copied verbatim: the schema, the source of truth of the format, the same in
 * every player. Nothing else: the players are independent code (EDUKORS/
 * CLAUDE.md), so the editor's player and viewer (assets/course_player.html,
 * assets/course_viewer.html) are never overwritten from the reference ones. A
 * change there is made by reading and editing the editor's own file. The
 * samples are the editor's own. Not copied but watched, because the editor
 * carries its own version of each and they must agree (plan §5.5, §8):
 *
 *   player/assets/course_player.html → assets/course_player.html
 *   player/assets/course_viewer.html → assets/course_viewer.html
 *   player/public/assets/bridge.js   → src/preview/shim.ts
 *   player/src/ai.php                → src/judge/pipeline.ts
 *   player/src/course.php            → src/course/condition.ts, src/judge/pipeline.ts
 *   Ai / JudgeView / Course in the player → src/judge/pipeline.ts, src/course/condition.ts
 *   player/src/validate.php          → src/validate/rules.ts
 *
 * What was seen last time is kept in assets/VERSIONS.json.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const GRAPH = process.env.EDUKORS_GRAPH ?? join(process.env.HOME ?? "", "Library/CloudStorage/Dropbox/EDUKORS/edukors_apps/edukors_graph");
const CHECK = process.argv.includes("--check");
const RECORD = join(ROOT, "assets", "VERSIONS.json");

if (!existsSync(GRAPH)) {
  console.error(`edukors_graph not found at ${GRAPH} (set EDUKORS_GRAPH)`);
  process.exit(2);
}

const sha = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);
const read = (path) => readFileSync(path, "utf8");

const copies = [[join(GRAPH, "schema/schema.json"), join(ROOT, "src/schema/schema.json")]];

/** A class of the player's one-line script, by name, up to the next top-level class. */
const playerSection = (html, name) => {
  const start = html.search(new RegExp(`class ${name}\\s*(extends \\w+)?\\s*\\{`));
  if (start === -1) return "";
  const rest = html.slice(start + 6);
  const end = rest.search(/class [A-Z]\w*\s*(extends \w+)?\s*\{|const StepViews/);
  return html.slice(start, end === -1 ? undefined : start + 6 + end);
};

const player = read(join(GRAPH, "player/assets/course_player.html"));
// The editor's own player: what the preview runs, and what the shim hooks into.
const ownPlayer = read(join(ROOT, "assets/course_player.html"));
const watched = {
  "player": { text: player, review: "assets/course_player.html, the editor's own player (edit it by hand; never copy over it)" },
  "viewer": { text: read(join(GRAPH, "player/assets/course_viewer.html")), review: "assets/course_viewer.html, the editor's own viewer (edit it by hand; never copy over it)" },
  "bridge.js": { text: read(join(GRAPH, "player/public/assets/bridge.js")), review: "src/preview/shim.ts" },
  "ai.php": { text: read(join(GRAPH, "player/src/ai.php")), review: "src/judge/pipeline.ts" },
  "course.php": { text: read(join(GRAPH, "player/src/course.php")), review: "src/course/condition.ts, src/judge/pipeline.ts (resolveStorage)" },
  "player Ai": { text: playerSection(player, "Ai"), review: "src/judge/pipeline.ts (judgementBlock, buildGeneration) and the shim's fetch interception" },
  "player JudgeView": { text: playerSection(player, "JudgeView"), review: "src/preview/shim.ts" },
  "player Course": { text: playerSection(player, "Course"), review: "src/course/condition.ts (holds)" },
  "validate.php": { text: read(join(GRAPH, "player/src/validate.php")), review: "src/validate/rules.ts (then: npm test)" },
};

const before = existsSync(RECORD) ? JSON.parse(read(RECORD)) : { files: {}, watched: {} };
let commit = "";
try {
  commit = execFileSync("git", ["-C", GRAPH, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
} catch {
  /* not a git checkout */
}

let changed = 0;
console.log(`edukors_graph ${commit || "(no git)"} → ${ROOT}\n`);
console.log("Copies");
for (const [from, to] of copies) {
  const name = to.slice(ROOT.length + 1);
  const now = sha(read(from));
  const mine = existsSync(to) ? sha(read(to)) : null;
  if (now === mine) {
    console.log(`  = ${name}`);
    continue;
  }
  changed++;
  console.log(`  ${CHECK ? "~" : "→"} ${name}${mine ? "" : " (new)"}`);
  if (!CHECK) {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
}

console.log("\nWatched: the editor has its own version of each");
const warnings = [];
for (const [name, { text, review }] of Object.entries(watched)) {
  const now = sha(text);
  const was = before.watched?.[name];
  if (!was) console.log(`  · ${name}: first record`);
  else if (was === now) console.log(`  = ${name}`);
  else {
    console.log(`  ! ${name} changed since ${before.date ?? "the last update"} — review ${review}`);
    warnings.push(name);
  }
}

// The shim must still find what it hooks into, in the editor's own player.
const bridge = watched["bridge.js"].text;
const hooks = [
  ["the editor's player still asks api.anthropic.com", ownPlayer.includes("https://api.anthropic.com/v1/messages")],
  ["judgements still travel as #edukors:<id>", ownPlayer.includes("#edukors:")],
  ["the boot block is still #edukors-player-boot", ownPlayer.includes('id="edukors-player-boot"')],
  ["the editor's player still saves under edukors.player.<scope>", ownPlayer.includes('"edukors.player."')],
  ["bridge.js still intercepts fetch", /window\.fetch\s*=/.test(bridge)],
];
console.log("\nHooks the shim relies on");
for (const [what, ok] of hooks) {
  console.log(`  ${ok ? "✓" : "✗"} ${what}`);
  if (!ok) warnings.push(what);
}

if (!CHECK) {
  const schemaChanged = copies.some(([, to]) => to.endsWith("schema.json")) && before.files?.["src/schema/schema.json"] !== sha(read(join(ROOT, "src/schema/schema.json")));
  if (schemaChanged) {
    console.log("\nThe schema changed: regenerating src/schema/course.generated.ts");
    execFileSync("node", [join(ROOT, "scripts/gen-types.mjs")], { cwd: ROOT, stdio: "inherit" });
    // The validators compiled from the schema (the page runs without eval: scripts/gen-validators.mjs).
    execFileSync("node", [join(ROOT, "scripts/gen-validators.mjs")], { cwd: ROOT, stdio: "inherit" });
  }
  writeFileSync(
    RECORD,
    JSON.stringify(
      {
        date: new Date().toISOString().slice(0, 10),
        source: commit,
        files: Object.fromEntries(copies.map(([, to]) => [to.slice(ROOT.length + 1), sha(read(to))])),
        watched: Object.fromEntries(Object.entries(watched).map(([k, v]) => [k, sha(v.text)])),
      },
      null,
      2,
    ) + "\n",
  );
}

console.log(
  `\n${changed} file(s) ${CHECK ? "differ" : "updated"}, ${warnings.length} warning(s).` +
    (changed || warnings.length ? " Run `npm test` before shipping." : ""),
);
process.exit(warnings.length ? 1 : 0);
