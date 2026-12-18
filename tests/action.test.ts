/**
 * The action node in the editor: the response as the player stores it (the TS port against Player.actionVars of the
 * editor's own player), the test responses and their notes, the validator's rules, the renaming of what parameters
 * read, and the test responses following their actions through the course's history.
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { actionVars, missingResponses, parseTestResponse, responseKeys } from "../src/course/graphSettings";
import { validateRules } from "../src/validate/rules";
import { diagnose } from "../src/validate";
import { chooseEdge } from "../src/course/condition";
import { addNode, deleteNodes, duplicateNodes, renameNode } from "../src/course/ops";
import { followResponses } from "../src/store/thisGraph";
import { newNode } from "../src/course/nodeTypes";
import { GRAPH, clone } from "./helpers";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type C = any;

const SAMPLE = join(GRAPH, "samples", "02_10_action.egf");
const hasSample = existsSync(SAMPLE);
const sample = (): C => JSON.parse(readFileSync(SAMPLE, "utf8"));

/** Player.actionVars, taken out of the editor's own player, to hold the port to it. */
const playerActionVars = (() => {
  const html = readFileSync(join(__dirname, "..", "assets", "course_player.html"), "utf8");
  const start = html.indexOf("static actionVars(");
  const end = html.indexOf("static contextVars(", start);
  if (start === -1 || end === -1) throw new Error("Player.actionVars not found in assets/course_player.html");
  const source = html.slice(start, end).replace(/^static actionVars/, "function actionVars");
  return new Function(`${source}; return actionVars;`)() as (id: string, value: unknown, warn?: (path: string, reason: string) => void) => Record<string, unknown>;
})();

const RESPONSES: unknown[] = [
  { success: true, id: 12345, url: "https://example.org/discussion/12345", moderation: { required: true, status: "pending" } },
  { success: false, error: "permission-denied" },
  { Success: true, "Post ID": 7, tags: ["a", "b"], empty: [], mixed: ["a", 1], nothing: null, inf: Infinity, "é": 1 },
  { status: "a", Status: "b", deep: { x_y: 1, "x y": 2, keep: "k" }, other: { ok: true } },
  {},
  [],
  "text",
  null,
];

describe("an action's response", () => {
  it("is stored as the player stores it: the same keys, the same values", () => {
    for (const value of RESPONSES) expect(actionVars("a1", value).vars, JSON.stringify(value)).toEqual(playerActionVars("a1", value, () => {}));
  });

  it("names its leaves under the action, nested names joined by dots", () => {
    expect(actionVars("a1", RESPONSES[0]).vars).toEqual({
      "a1.success": true,
      "a1.id": 12345,
      "a1.url": "https://example.org/discussion/12345",
      "a1.moderation.required": true,
      "a1.moderation.status": "pending",
    });
  });

  it("drops every sibling whose name becomes the same, with what is under it, and says so", () => {
    const { vars, dropped } = actionVars("a1", RESPONSES[3]);
    expect(vars).toEqual({ "a1.deep.keep": "k", "a1.other.ok": true });
    expect(dropped.filter((d) => d.reason === "collision").map((d) => d.path)).toEqual(["status", "Status", "deep.x_y", "deep.x y"]);
  });

  it("is no response at all when it is not an object", () => {
    for (const value of [[], "text", null, 3]) expect(actionVars("a1", value)).toEqual({ vars: {}, dropped: [{ path: "(response)", reason: "object" }] });
  });
});

describe("a test response", () => {
  it("is a JSON object; empty, it is {}", () => {
    expect(parseTestResponse("a1", "")).toMatchObject({ ok: true, value: {}, vars: {} });
    expect(parseTestResponse("a1", '{"success": true}')).toMatchObject({ ok: true, vars: { "a1.success": true } });
    expect(parseTestResponse("a1", "[]")).toMatchObject({ ok: false, error: "root" });
    expect(parseTestResponse("a1", '{"success": tr')).toMatchObject({ ok: false, error: "syntax" });
  });

  it.runIf(hasSample)("gives the course its keys, for the actions the course has", () => {
    const course = sample();
    const keys = responseKeys(course, { a1: '{"success": true, "id": 5, "moderation": {"status": "pending"}}', a9: '{"x": 1}' });
    expect(keys.map((k) => [k.key, k.node, k.scale])).toEqual([
      ["a1.success", "a1", "bool"],
      ["a1.id", "a1", "count"],
      ["a1.moderation.status", "a1", "text"],
    ]);
  });

  it.runIf(hasSample)("leaves a note where the course reads a key it does not give", () => {
    const course = sample();
    const reads = diagnose(course).actionReads;
    expect(reads.map((r) => r.key).sort()).toEqual(["a1.moderation.status", "a1.success"]);
    expect(missingResponses(reads, course, {}).map((r) => r.key).sort()).toEqual(["a1.moderation.status", "a1.success"]);
    expect(missingResponses(reads, course, { a1: '{"success": true}' }).map((r) => r.key)).toEqual(["a1.moderation.status"]);
    // A response that is not JSON yet says nothing more: the inspector says what is wrong with it.
    expect(missingResponses(reads, course, { a1: "{" })).toEqual([]);
  });

  it.runIf(hasSample)("routes the example as the plan's matrix says", () => {
    const course = sample();
    const to = (response: unknown) => course.edges[chooseEdge(course.edges, "a1", actionVars("a1", response).vars)]?.to;
    expect(to({ success: true, id: 12345 })).toBe("sm1");
    expect(to({ success: false, error: "permission-denied" })).toBe("sm2");
    expect(to({ success: false, error: "service-unavailable" })).toBe("sm2");
    expect(to({ success: true, moderation: { status: "pending" } })).toBe("sm4");
    expect(to({})).toBe("sm2");
  });
});

describe("the validator", () => {
  const errors = (course: C) => validateRules(course).issues.filter((i) => i.level === "error").map((i) => i.code);

  it.runIf(hasSample)("takes the example with no error, in both layers", () => {
    expect(diagnose(sample()).issues.filter((i) => i.level === "error")).toEqual([]);
  });

  it.runIf(hasSample)("asks for one unconditional edge, last, leaving every action", () => {
    const none = sample();
    none.edges = none.edges.filter((e: C) => !(e.from === "a1" && !e.when));
    expect(errors(none)).toContain("rule.action-no-fallback");
    const two = sample();
    two.edges.push({ from: "a1", to: "sm3" });
    expect(errors(two)).toContain("rule.action-fallbacks");
    const first = sample();
    const fallback = first.edges.find((e: C) => e.from === "a1" && !e.when);
    first.edges.splice(first.edges.indexOf(fallback), 1);
    first.edges.splice(first.edges.findIndex((e: C) => e.from === "a1"), 0, fallback);
    expect(errors(first)).toContain("rule.fallback-not-last");
    const ending = sample();
    ending.edges = ending.edges.filter((e: C) => e.from !== "a1");
    expect(errors(ending)).toContain("rule.action-no-fallback");
  });

  it.runIf(hasSample)("checks what the parameters read", () => {
    const own = sample();
    own.nodes.find((n: C) => n.id === "a1").content.parameters.body = "{{STORAGE: a1.id}}";
    expect(errors(own)).toContain("rule.action-own-input");
    const unknown = sample();
    unknown.nodes.find((n: C) => n.id === "a1").content.parameters.body = "{{STORAGE: f1.nothing}}";
    expect(errors(unknown)).toContain("rule.action-input-unproduced");
    const later = sample();
    later.nodes.push({ id: "f2", type: "form", title: [{ lang: "en", text: "Later" }, { lang: "pt", text: "Depois" }], content: { items: [{ key: "x", type: "text-line", label: [{ lang: "en", text: "X" }, { lang: "pt", text: "X" }] }] } });
    later.edges.push({ from: "sm3", to: "f2" });
    later.nodes.find((n: C) => n.id === "a1").content.parameters.later = "{{STORAGE: f2.x}}";
    expect(errors(later)).toContain("rule.action-input-not-upstream");
    const broken = sample();
    broken.nodes.find((n: C) => n.id === "a1").content.parameters.body = "{{STORAGE: f1.texto}";
    expect(errors(broken)).toContain("rule.action-parameter-storage");
    const ctx = sample();
    ctx.nodes.find((n: C) => n.id === "a1").content.parameters.who = "{{ STORAGE: ctx.name }} wrote: {{STORAGE:f1.texto}}";
    expect(errors(ctx)).toEqual([]);
  });

  it.runIf(hasSample)("checks the service and the parameters' shape", () => {
    const service = sample();
    service.nodes.find((n: C) => n.id === "a1").content.service = "Discussion.Post";
    expect(errors(service)).toContain("rule.action-service");
    const name = sample();
    name.nodes.find((n: C) => n.id === "a1").content.parameters = { Target: "x" };
    expect(errors(name)).toContain("rule.action-parameter-name");
    const value = sample();
    value.nodes.find((n: C) => n.id === "a1").content.parameters = { target: 3 };
    expect(errors(value)).toContain("rule.text");
    const empty = sample();
    empty.nodes.find((n: C) => n.id === "a1").content.parameters = {};
    expect(errors(empty)).toEqual([]);
  });

  it.runIf(hasSample)("takes a response key of an action only from an action", () => {
    const course = sample();
    course.edges.find((e: C) => e.from === "a1" && e.when?.key === "a1.success").when.key = "a7.success";
    expect(errors(course)).toContain("rule.action-key-producer");
    const shown = sample();
    shown.nodes.find((n: C) => n.id === "sm1").content.item[0].text += " {{STORAGE: a1.url}}";
    expect(errors(shown)).toEqual([]);
    expect(diagnose(shown).actionReads.map((r) => r.key)).toContain("a1.url");
  });

  it.runIf(hasSample)("lets an action start the course", () => {
    const course = sample();
    course.info.start = "a1";
    expect(errors(course)).not.toContain("rule.start-id");
  });
});

describe("the course's operations", () => {
  it.runIf(hasSample)("rename what a parameter reads, and keys of more than one part", () => {
    const course = sample();
    renameNode(course, "f1", "f5");
    expect(course.nodes.find((n: C) => n.id === "a1").content.parameters.body).toBe("{{STORAGE: f5.texto}}");
    renameNode(course, "a1", "a4");
    expect(course.edges.filter((e: C) => e.from === "a4").map((e: C) => e.when?.key)).toEqual(["a4.moderation.status", "a4.success", undefined]);
  });

  it("makes a new action with a service to name and no parameters", () => {
    expect(newNode("action", "a1", ["en", "pt"]).content).toEqual({ service: "", parameters: {} });
  });
});

describe("the test responses", () => {
  const withAction = (): C => {
    const course = { info: { "source-language": "en", "other-languages": [], start: "a1" }, nodes: [newNode("action", "a1", ["en"])], edges: [] } as C;
    course.nodes[0].content.service = "discussion.post";
    return course;
  };

  it("follow an action renamed", () => {
    const before = withAction();
    const after = clone(before);
    renameNode(after, "a1", "a3");
    expect(followResponses("doc-rename", before, after, { a1: '{"success": true}' })).toEqual({ a3: '{"success": true}' });
  });

  it("wait while the action is deleted, and come back with it on undo", () => {
    const before = withAction();
    const after = clone(before);
    deleteNodes(after, ["a1"]);
    expect(followResponses("doc-undo", before, after, { a1: "{}" })).toEqual({});
    expect(followResponses("doc-undo", after, before, {})).toEqual({ a1: "{}" });
  });

  it("never go to another action that takes a freed id", () => {
    const before = withAction();
    const deleted = clone(before);
    deleteNodes(deleted, ["a1"]);
    expect(followResponses("doc-reuse", before, deleted, { a1: '{"success": true}' })).toEqual({});
    const reused = clone(deleted);
    addNode(reused, "action", ["en"]);
    expect(reused.nodes.find((n: C) => n.type === "action").id).toBe("a1");
    expect(followResponses("doc-reuse", deleted, reused, {})).toEqual({});
  });

  it("stay with the original when it is duplicated (the copy takes them through copyTestResponses)", () => {
    const before = withAction();
    const after = clone(before);
    const map = duplicateNodes(after, ["a1"]);
    expect(map).toEqual({ a1: "a2" });
    const responses = { a1: "{}" };
    expect(followResponses("doc-dup", before, after, responses)).toBe(responses);
  });
});
