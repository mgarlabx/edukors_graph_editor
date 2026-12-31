/**
 * Settings → This course: what the editor keeps about one graph for testing it, never written into the course:
 * - the AI instructions: what the editor's AI assistant is told about this graph, besides the person's preferences;
 * - the test context: what a player would hand the course about the student before it begins (the name, the city,
 *   results of an earlier course), as a JSON object. The preview hands it to the player, which reads it as 'ctx.'
 *   keys; empty, the preview runs as an anonymous session does, with no context at all;
 * - the test responses: for each action node, by id, the JSON object a service would answer. The editor never runs
 *   a service: the preview offers this answer when the student reaches the action, to be kept or changed for that
 *   run, and the course reads it as '<id>.' keys.
 * Saved in the .egrx beside the course, never in it (course/egrx.ts, store/thisGraph.ts); here, what they mean.
 */
import type { Course } from "../schema/types";
import type { PlayerState } from "../preview/session";
import type { KeyInfo } from "./keys";
import type { ContextRead } from "../validate/rules";

export interface GraphSettingsValues {
  aiInstructions: string;
  testContext: string;
  /** action id → the JSON text of its test response; an action without one answers {} in the preview */
  testResponses: Record<string, string>;
}

export const EMPTY_SETTINGS: GraphSettingsValues = { aiInstructions: "", testContext: "", testResponses: {} };

/** Whether two settings hold the same values. */
export const sameSettings = (a: GraphSettingsValues, b: GraphSettingsValues): boolean =>
  a.aiInstructions === b.aiInstructions && a.testContext === b.testContext && sameResponses(a.testResponses, b.testResponses);

export const sameResponses = (a: Record<string, string>, b: Record<string, string>): boolean => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && a[k] === b[k]);
};

/** The prefix of the keys of the context: 'ctx.name', 'ctx.prev.level'. */
export const CTX = "ctx.";

/** Why a value of the context or of an action's response was left out: the player says the same in its console. */
export type DropReason = "null" | "list" | "name" | "number" | "type" | "object" | "collision";

export interface Dropped {
  /** where it was in the object given, as written there: "prev.Level", "tags" */
  path: string;
  reason: DropReason;
}

/**
 * The context as the player reads it (Player.contextVars in assets/course_player.html, the contract of the schema):
 * nested objects become names joined by dots, each name in lowercase with '_' and spaces turned into '-', under the
 * prefix 'ctx.'. A name that still does not fit [a-z0-9][a-z0-9-]* is dropped; so is a value that is not a text, a
 * finite number, true or false, or a non-empty list of texts.
 */
export function contextVars(value: unknown): { vars: Record<string, unknown>; dropped: Dropped[] } {
  const vars: Record<string, unknown> = {};
  const dropped: Dropped[] = [];
  if (value === null || value === undefined) return { vars, dropped };
  const walk = (v: unknown, path: string[], written: string[]) => {
    const at = written.join(".") || "(context)";
    if (v === null || v === undefined) return void dropped.push({ path: at, reason: "null" });
    if (Array.isArray(v)) {
      if (!v.length || !v.every((e) => typeof e === "string")) return void dropped.push({ path: at, reason: "list" });
      vars[CTX + path.join(".")] = [...v];
      return;
    }
    if (typeof v === "object") {
      for (const [key, inner] of Object.entries(v as Record<string, unknown>)) {
        const name = String(key).toLowerCase().replace(/[_\s]/g, "-");
        if (/^[a-z0-9][a-z0-9-]*$/.test(name)) walk(inner, [...path, name], [...written, key]);
        else dropped.push({ path: [...written, key].join("."), reason: "name" });
      }
      return;
    }
    if (!path.length) return void dropped.push({ path: at, reason: "object" });
    if (typeof v === "number" && !Number.isFinite(v)) return void dropped.push({ path: at, reason: "number" });
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") vars[CTX + path.join(".")] = v;
    else dropped.push({ path: at, reason: "type" });
  };
  walk(value, [], []);
  return { vars, dropped };
}

export type ParsedTestContext =
  | { ok: true; value: Record<string, unknown> | null; vars: Record<string, unknown>; dropped: Dropped[] }
  | { ok: false; error: string };

/** The test context as written: a JSON object, or nothing. Empty text is no context, as in an anonymous session. */
export function parseTestContext(text: string): ParsedTestContext {
  if (!text.trim()) return { ok: true, value: null, vars: {}, dropped: [] };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "not an object" };
  return { ok: true, value: value as Record<string, unknown>, ...contextVars(value) };
}

/** The 'ctx.' keys of the test context and their values; none when it is empty or not valid. */
export const testContextVars = (testContext: string): Record<string, unknown> => {
  const parsed = parseTestContext(testContext);
  return parsed.ok ? parsed.vars : {};
};

/** The object the preview hands the player as its context; null for none. */
export const testContextValue = (testContext: string): Record<string, unknown> | null => {
  const parsed = parseTestContext(testContext);
  return parsed.ok ? parsed.value : null;
};

/** The context that gives these 'ctx.' keys back: what the player is handed when the storage was changed by hand. */
export function contextOf(vars: Record<string, unknown>): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(vars)) {
    if (!key.startsWith(CTX)) continue;
    const names = key.slice(CTX.length).split(".");
    const last = names.pop()!;
    let at = root;
    for (const name of names) {
      const inner = at[name];
      at = (inner && typeof inner === "object" && !Array.isArray(inner) ? inner : (at[name] = {})) as Record<string, unknown>;
    }
    at[last] = value;
  }
  return root;
}

/** The keys of the test context, for the condition editor and the {{STORAGE: …}} completion. */
export function contextKeys(testContext: string): KeyInfo[] {
  return Object.entries(testContextVars(testContext)).map(([key, v]) => valueKey(key, "ctx", v, key.slice(CTX.length)));
}

/**
 * Where the course reads a 'ctx.' key the test context does not have: the preview runs those parts as for a student
 * with no such key (an empty text, the edge not taken). Not a problem of the course, which a player may well hand that
 * key: a note of the editor's, never an issue of the validator.
 */
export function missingContext(reads: ContextRead[], testContext: string): ContextRead[] {
  const parsed = parseTestContext(testContext);
  if (!parsed.ok) return [];
  return reads.filter((r) => !(r.key in parsed.vars));
}

/**
 * An action's response as the player stores it (Player.actionVars in assets/course_player.html, the contract of the
 * schema's actionContent): the leaves of the object under '<id>.', named and kept as for the context. Sibling names
 * that become the same once normalized are all dropped, with whatever is under them. Anything but an object is no
 * response at all: no key.
 */
export function actionVars(id: string, value: unknown): { vars: Record<string, unknown>; dropped: Dropped[] } {
  const vars: Record<string, unknown> = {};
  const dropped: Dropped[] = [];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    dropped.push({ path: "(response)", reason: "object" });
    return { vars, dropped };
  }
  const walk = (v: unknown, path: string[], written: string[]) => {
    const at = written.join(".");
    if (v === null || v === undefined) return void dropped.push({ path: at, reason: "null" });
    if (Array.isArray(v)) {
      if (!v.length || !v.every((e) => typeof e === "string")) return void dropped.push({ path: at, reason: "list" });
      vars[`${id}.${path.join(".")}`] = [...v];
      return;
    }
    if (typeof v === "object") {
      const byName = new Map<string, [string, unknown][]>();
      for (const [key, inner] of Object.entries(v as Record<string, unknown>)) {
        const name = String(key).toLowerCase().replace(/[_\s]/g, "-");
        if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
          dropped.push({ path: [...written, key].join("."), reason: "name" });
          continue;
        }
        byName.set(name, [...(byName.get(name) ?? []), [key, inner]]);
      }
      for (const [name, fields] of byName) {
        if (fields.length > 1) for (const [key] of fields) dropped.push({ path: [...written, key].join("."), reason: "collision" });
        else walk(fields[0][1], [...path, name], [...written, fields[0][0]]);
      }
      return;
    }
    if (typeof v === "number" && !Number.isFinite(v)) return void dropped.push({ path: at, reason: "number" });
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") vars[`${id}.${path.join(".")}`] = v;
    else dropped.push({ path: at, reason: "type" });
  };
  walk(value, [], []);
  return { vars, dropped };
}

export type ParsedTestResponse =
  | { ok: true; value: Record<string, unknown>; vars: Record<string, unknown>; dropped: Dropped[] }
  | { ok: false; error: "syntax" | "root"; detail: string };

/**
 * A test response as written: a JSON object, or nothing, which is the empty object {} -- a service that answered
 * nothing usable. Anything else is not a response the preview can go on with.
 */
export function parseTestResponse(id: string, text: string): ParsedTestResponse {
  if (!text.trim()) return { ok: true, value: {}, vars: {}, dropped: [] };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: "syntax", detail: (e as Error).message };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "root", detail: Array.isArray(value) ? "list" : value === null ? "null" : typeof value };
  return { ok: true, value: value as Record<string, unknown>, ...actionVars(id, value) };
}

/** The keys of the test response of each action, for the condition editor and the {{STORAGE: …}} completion. */
export function responseKeys(course: Course, testResponses: Record<string, string>): KeyInfo[] {
  const actions = new Set((Array.isArray(course?.nodes) ? course.nodes : []).filter((n) => n?.type === "action").map((n) => n.id));
  return Object.entries(testResponses)
    .filter(([id]) => actions.has(id))
    .flatMap(([id, text]) => {
      const parsed = parseTestResponse(id, text);
      return parsed.ok ? Object.entries(parsed.vars).map(([key, v]) => valueKey(key, id, v, key.slice(id.length + 1))) : [];
    });
}

/** A key read from a value: its scale is what the value is. */
const valueKey = (key: string, node: string, v: unknown, label: string): KeyInfo => ({
  key,
  node,
  scale: typeof v === "boolean" ? "bool" : typeof v === "number" ? "count" : Array.isArray(v) ? "list" : "text",
  ai: false,
  ...(Array.isArray(v) ? { options: v.map(String) } : {}),
  label,
});

/**
 * Where the course reads a key of an action that its test response does not give: as for the context, the preview
 * runs those parts as for a service that did not answer it. A note of the editor's, never an issue: the service's
 * answer may well have it.
 */
export function missingResponses(reads: ContextRead[], course: Course, testResponses: Record<string, string>): ContextRead[] {
  const actions = new Set((Array.isArray(course?.nodes) ? course.nodes : []).filter((n) => n?.type === "action").map((n) => n.id));
  const given = new Set(responseKeys(course, testResponses).map((k) => k.key));
  return reads.filter((r) => {
    const owner = r.key.slice(0, r.key.indexOf("."));
    if (!actions.has(owner)) return false;
    const parsed = parseTestResponse(owner, testResponses[owner] ?? "");
    return parsed.ok && !given.has(r.key);
  });
}

/** The test context, indented; the text as it was when it is not JSON. */
export function formatJson(text: string, indent = 2): string {
  try {
    return JSON.stringify(JSON.parse(text), null, indent);
  } catch {
    return text;
  }
}

/** The node the player starts at, as the player finds it. */
export function firstNodeId(course: Course): string | null {
  const ids = (course.nodes ?? []).map((n) => n.id);
  const start = course.info?.start;
  if (start && ids.includes(start)) return start;
  const targets = new Set((course.edges ?? []).map((e) => e.to));
  return ids.find((id) => !targets.has(id)) ?? ids[0] ?? null;
}

/** The state a new student starts with, as the player builds it: nothing but the keys of the context. */
export function startState(course: Course, lang: string | null, testContext: string): PlayerState {
  return {
    lang: lang ?? course.info["source-language"],
    isLanguageChosen: false,
    currentId: firstNodeId(course),
    history: [],
    vars: testContextVars(testContext),
    answers: {},
  };
}
