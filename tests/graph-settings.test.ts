/**
 * Settings → This course (kept by the editor, never in the course): the test context, read as the player reads a
 * context, and the state a new student starts with; and the validator on 'ctx.' keys.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contextKeys, contextVars, firstNodeId, formatJson, missingContext, parseTestContext, startState, testContextValue } from "../src/course/graphSettings";
import { diagnose } from "../src/validate";
import { GRAPH, SAMPLES, clone, loadSample } from "./helpers";

const sample = () => clone(loadSample(SAMPLES[0].path));

/** Player.contextVars, taken out of the editor's own player, to hold the port to it. */
const playerContextVars = (() => {
  const html = readFileSync(join(__dirname, "..", "assets", "course_player.html"), "utf8");
  const start = html.indexOf("static contextVars(");
  const end = html.indexOf("static#withoutKeysOf", start);
  if (start === -1 || end === -1) throw new Error("Player.contextVars not found in assets/course_player.html");
  const source = html.slice(start, end).replace(/^static contextVars/, "function contextVars");
  return new Function(`${source}; return contextVars;`)() as (value: unknown, warn?: (path: string, reason: string) => void) => Record<string, unknown>;
})();

const CASES: unknown[] = [
  { name: "Ana", prev: { level: 2 } },
  { Name: "Ana", "School Year": 7, prev_course: { Level: 2, done: true } },
  { tags: ["a", "b"], empty: [], mixed: ["a", 1], nested: [["a"]], nothing: null, inf: Infinity, "é": 1, "-x": 1 },
  { a: { b: { c: "deep" } }, d: {} },
  {},
];

describe("the test context", () => {
  it("reads like the player's context: the same keys, the same values", () => {
    for (const value of CASES) expect(contextVars(value).vars, JSON.stringify(value)).toEqual(playerContextVars(value, () => {}));
  });

  it("names the values it leaves out, as the player warns of them", () => {
    const { vars, dropped } = contextVars(CASES[2]);
    expect(vars).toEqual({ "ctx.tags": ["a", "b"] });
    expect(dropped.map((d) => `${d.path}: ${d.reason}`)).toEqual([
      "empty: list",
      "mixed: list",
      "nested: list",
      "nothing: null",
      "inf: number",
      "é: name",
      "-x: name",
    ]);
    const warned: string[] = [];
    playerContextVars(CASES[2], (path) => warned.push(path));
    expect(warned).toEqual(dropped.map((d) => d.path));
  });

  it("is a JSON object, or nothing", () => {
    expect(parseTestContext("")).toMatchObject({ ok: true, value: null, vars: {} });
    expect(parseTestContext('{"Name": "Ana"}')).toMatchObject({ ok: true, vars: { "ctx.name": "Ana" } });
    expect(parseTestContext("[1]").ok).toBe(false);
    expect(parseTestContext('"Ana"').ok).toBe(false);
    expect(parseTestContext("{").ok).toBe(false);
    expect(testContextValue('{"name": "Ana"}')).toEqual({ name: "Ana" });
    expect(testContextValue("{")).toBeNull();
  });

  it("starts a new student at the start node with nothing but its keys", () => {
    const course = sample();
    expect(startState(course, null, "")).toMatchObject({ currentId: course.info.start, history: [], vars: {} });
    expect(startState(course, null, '{"prev": {"level": 2}}').vars).toEqual({ "ctx.prev.level": 2 });
    expect(firstNodeId(course)).toBe(course.info.start);
  });

  it("offers its keys with a scale fitting their value", () => {
    expect(contextKeys('{"level": "a", "n": 3, "ok": true, "tags": ["x"]}').map((k) => [k.key, k.scale, k.label])).toEqual([
      ["ctx.level", "text", "level"],
      ["ctx.n", "count", "n"],
      ["ctx.ok", "bool", "ok"],
      ["ctx.tags", "list", "tags"],
    ]);
  });

  it("formats JSON, and leaves anything else as it was", () => {
    expect(formatJson('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(formatJson("{oops")).toBe("{oops");
  });
});

describe("ctx. keys in the course", () => {
  const errors = (course: unknown) => diagnose(course).issues.filter((i) => i.level === "error").map((i) => i.message);
  /** An edge on `key` in front of the first unconditional one, which stays as the fallback. */
  const withContextEdge = (key: string, fallback = true) => {
    const course = sample();
    const i = course.edges.findIndex((e: { when?: unknown }) => !e.when);
    const edge = course.edges[i];
    course.edges.splice(i, fallback ? 0 : 1, { ...edge, when: { key, operator: "gte", value: 2 } });
    return course;
  };

  it("are read in an edge, with no node producing them", () => {
    expect(errors(withContextEdge("ctx.level"))).toEqual(errors(sample()));
    expect(errors(withContextEdge("ctx.prev.level"))).toEqual(errors(sample()));
  });

  it("must be well formed: ctx.Level and ps.level are refused", () => {
    expect(errors(withContextEdge("ctx.Level")).length).toBeGreaterThan(errors(sample()).length);
    expect(errors(withContextEdge("ps.level")).length).toBeGreaterThan(errors(sample()).length);
  });

  it("need an unconditional edge beside them, for a student with no context", () => {
    // The fallback itself becomes the edge on the context: its node is left with no unconditional edge.
    expect(errors(withContextEdge("ctx.level", false)).some((m) => m.includes("tests the context"))).toBe(true);
  });

  it("in a text the student reads, a key no node produces is an error, and one in code is not", () => {
    const course = sample();
    const before = errors(course).length;
    const sm = course.nodes.find((n: { type: string }) => n.type === "static-md");
    sm.content.item[0].text += " {{STORAGE: ctx.name}} `{{STORAGE: q9.nothing}}`";
    expect(errors(course).length).toBe(before);
    sm.content.item[0].text += " {{STORAGE: q9.nothing}}";
    expect(errors(course).length).toBe(before + 1);
  });
});

/** The reference repository's context sample; without edukors_graph (as on CI) these tests are skipped. */
const CONTEXT_SAMPLE = join(GRAPH, "samples", "02_09_context.egf");

describe.skipIf(!existsSync(CONTEXT_SAMPLE))("ctx. keys the test context does not have", () => {
  const context = () => JSON.parse(readFileSync(CONTEXT_SAMPLE, "utf8"));
  const missing = (testContext: string) => missingContext(diagnose(context()).contextReads, testContext).map((r) => `${r.key} @ ${r.where}`);

  it("are every read of the course, where it is, with no context at all", () => {
    expect(missing("")).toEqual(["ctx.prev.level @ edge sm1 -> sm3", "ctx.name @ node sm1.content.item", "ctx.prev.level @ node sm3.content.item"]);
  });

  it("are none once the context has them, and the others stay", () => {
    expect(missing('{"name": "Ana", "prev": {"level": 2}}')).toEqual([]);
    expect(missing('{"Name": "Ana"}')).toEqual(["ctx.prev.level @ edge sm1 -> sm3", "ctx.prev.level @ node sm3.content.item"]);
  });

  it("are no issue of the course: the validator says the same with or without them", () => {
    const course = context();
    expect(diagnose(course).issues.filter((i) => i.message.includes("ctx."))).toEqual([]);
  });

  it("are not looked for while the context is not valid JSON", () => {
    expect(missing("{")).toEqual([]);
  });
});
