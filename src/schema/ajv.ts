/**
 * Layer 1: the course against the embedded schema.json, through Ajv.
 *
 * Ajv reports the way a schema is built, not the way an author thinks: a bad
 * condition comes back as three failed branches of a oneOf, a quiz node with a
 * wrong id as a failed if/then. readable() folds those into one sentence each:
 * a key of the locales, shown in the interface's language, and in English in
 * the issue's message, which is what the agent reads.
 */
import type { ErrorObject } from "ajv/dist/2020";
// Compiled ahead of time from schema.json (scripts/gen-validators.mjs): nothing is compiled at run time, so the page's
// Content-Security-Policy needs no 'unsafe-eval'.
import validators from "./validators.generated.js";
import { t, translate, type Params } from "../i18n";
import type { Issue } from "../validate/rules";
import { isDataUri } from "../course/resources";

type Validator = ((data: unknown) => boolean) & { errors?: ErrorObject[] | null };
export const validateSchema = validators.validateSchema as Validator;
const nodeSchema = validators.validateNode as Validator;

/** Validates a single node, as the generator does before it shows a draft. */
export const validateNodeSchema = (node: unknown): string[] =>
  nodeSchema(node) ? [] : collapse(nodeSchema.errors ?? []).map((e) => `${e.instancePath || "/"} ${t(...readable(e))}`);

/**
 * The course as the schema's validator can take it. The pattern of an asset repeats a group per 4 characters, which
 * overflows the regex engine from a few MB on and would end the whole validation. An asset is held here to the same
 * rule without that (isDataUri), and a short text stands in for it: a valid one, or one the schema refuses.
 */
const LONG = 100_000;
const forSchema = (course: unknown): unknown => {
  const assets = (course as { resources?: { assets?: unknown } } | null)?.resources?.assets;
  if (!assets || typeof assets !== "object" || Array.isArray(assets)) return course;
  if (!Object.values(assets).some((v) => typeof v === "string" && v.length > LONG)) return course;
  const short = Object.fromEntries(Object.entries(assets).map(([id, v]) => [id, typeof v === "string" && v.length > LONG ? (isDataUri(v) ? "data:image/png;base64,AAAA" : "not a data URI") : v]));
  return { ...(course as object), resources: { ...(course as { resources: object }).resources, assets: short } };
};

/** Drops the errors that only explain another one: failed branches and if/then wrappers. */
const collapse = (errors: ErrorObject[]): ErrorObject[] => {
  const oneOfPaths = errors.filter((e) => e.keyword === "oneOf").map((e) => e.instancePath);
  return errors.filter((e) => {
    if (e.keyword === "if") return false;
    if (e.keyword !== "oneOf" && e.schemaPath.includes("/oneOf/"))
      return !oneOfPaths.some((p) => e.instancePath === p || e.instancePath.startsWith(p + "/"));
    // "contains" is reported alongside minContains/maxContains, which say it better
    if (e.keyword === "contains" && errors.some((o) => o.instancePath === e.instancePath && o.keyword !== "contains"))
      return false;
    return true;
  });
};

const readable = (e: ErrorObject): [key: string, params: Params] => {
  const p = e.params as Record<string, unknown>;
  switch (e.keyword) {
    case "required":
      return ["ajv.required", { field: String(p.missingProperty) }];
    case "additionalProperties":
      return ["ajv.additional", { field: String(p.additionalProperty) }];
    case "pattern":
      if (e.instancePath === "/info/start") return ["ajv.start", {}];
      return ["ajv.pattern", { pattern: String(p.pattern) }];
    case "type":
      return ["ajv.type", { type: String(p.type) }];
    case "enum":
      return ["ajv.enum", { values: (p.allowedValues as unknown[]).join(", ") }];
    case "const":
      return ["ajv.const", { value: JSON.stringify(p.allowedValue) }];
    case "minItems":
      return ["ajv.minItems", { limit: String(p.limit) }];
    case "maxItems":
      return ["ajv.maxItems", { limit: String(p.limit) }];
    case "minProperties":
      return ["ajv.minProperties", { limit: String(p.limit) }];
    case "maxProperties":
      return ["ajv.maxProperties", { limit: String(p.limit) }];
    case "minLength":
      return ["ajv.minLength", {}];
    case "minimum":
      return ["ajv.minimum", { limit: String(p.limit) }];
    case "format":
      return ["ajv.format", { format: String(p.format) }];
    case "uniqueItems":
      return ["ajv.unique", {}];
    case "contains":
    case "minContains":
    case "maxContains":
      return ["ajv.oneCorrect", {}];
    case "oneOf":
      // Every oneOf but these is a condition's.
      if (/^\/nodes\/\d+\/content$|^\/content$/.test(e.instancePath)) return ["ajv.contentForm", {}];
      return ["ajv.condition", {}];
    case "not":
      return ["ajv.not", {}];
    case "propertyNames":
      if (/^\/resources\/|\/messages$/.test(e.instancePath)) return ["ajv.resourceName", {}];
      return ["ajv.propertyName", {}];
    default:
      return ["ajv.other", { keyword: e.keyword }];
  }
};

/** Where an instance path points, in the editor's terms. */
const locate = (course: unknown, path: string): { where: string; node?: string; edge?: number } => {
  const parts = path.split("/").slice(1);
  if (parts[0] === "nodes" && parts.length > 1) {
    const node = (course as { nodes?: { id?: unknown }[] })?.nodes?.[Number(parts[1])];
    const id = typeof node?.id === "string" ? node.id : undefined;
    const rest = parts.slice(2).join(".");
    return { where: id ? `node ${id}${rest ? "." + rest : ""}` : `nodes[${parts[1]}]`, node: id };
  }
  if (parts[0] === "edges" && parts.length > 1) {
    const edge = (course as { edges?: { from?: unknown; to?: unknown }[] })?.edges?.[Number(parts[1])];
    const rest = parts.slice(2).join(".");
    return {
      where: `edge ${String(edge?.from)} -> ${String(edge?.to)}${rest ? "." + rest : ""}`,
      edge: Number(parts[1]),
    };
  }
  return { where: parts.join(".") || "course" };
};

export const schemaIssues = (course: unknown): Issue[] => {
  if (validateSchema(forSchema(course))) return [];
  const seen = new Set<string>();
  const out: Issue[] = [];
  for (const e of collapse(validateSchema.errors ?? [])) {
    const { where, node, edge } = locate(course, e.instancePath);
    const [code, params] = readable(e);
    const message = translate("en", code, params);
    const id = `${where}|${message}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ level: "error", where, message, code, params, node, edge, source: "schema" });
  }
  return out;
};
