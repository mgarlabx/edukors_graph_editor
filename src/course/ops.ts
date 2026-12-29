/**
 * Edits to the graph, as functions over a draft course (see store.update).
 *
 * The order of the edges in the file is part of their meaning -- the first
 * edge whose condition holds is the one taken -- so these keep it: a new edge
 * goes in before the fallback, and reordering only moves an edge among the
 * edges of its own node, leaving every other edge where it was.
 */
import type { Condition, Course, CourseEdge, CourseNode, NodeType } from "../schema/types";
import { emptyLoc, isAdvanced, isJudge, newNode, nextId, NODE_TYPES } from "./nodeTypes";
import { keysOfNode } from "./keys";
import { savedValueFields } from "./savedValues";
import { htmlSites, MARKER, own, type Kind, type ResourceSet } from "./resources";

const ids = (c: Course) => c.nodes.map((n) => n.id);

export const outgoingIndexes = (c: Course, from: string): number[] =>
  c.edges.map((e, i) => (e.from === from ? i : -1)).filter((i) => i !== -1);

export function addNode(c: Course, type: NodeType, langs: string[], section?: number): string {
  const id = nextId(type, ids(c));
  const node = newNode(type, id, langs);
  if (section && section > 1) node.section = section;
  c.nodes.push(node);
  return id;
}

/** A sensible first condition for an edge that is not the fallback: the first key the source produces. */
const defaultWhen = (c: Course, from: string): Condition | undefined => {
  const node = c.nodes.find((n) => n.id === from);
  if (!node) return undefined;
  const key = keysOfNode(node, c.info["source-language"])[0];
  if (!key) return undefined;
  if (key.scale === "bool") return { key: key.key, operator: "eq", value: true };
  if (key.scale === "option" && key.options?.length) return { key: key.key, operator: "eq", value: key.options[0] };
  if (key.scale === "percent") return { key: key.key, operator: "gte", value: 70 };
  if (key.scale === "unit") return { key: key.key, operator: "gte", value: 0.5 };
  if (key.scale === "level") return { key: key.key, operator: "gte", value: Math.max(0, (key.levels ?? 2) - 2) };
  if (["count", "points"].includes(key.scale)) return { key: key.key, operator: "gte", value: 1 };
  return { key: key.key, operator: "contains", value: "" };
};

/**
 * A new edge. When the node already has a fallback, the new one goes in just
 * before it, with a first condition to edit -- otherwise it would be a second
 * fallback that can never be taken.
 */
export function connect(c: Course, from: string, to: string): number {
  const out = outgoingIndexes(c, from);
  const fallback = out.find((i) => !c.edges[i].when);
  if (fallback === undefined) {
    c.edges.push({ from, to });
    return c.edges.length - 1;
  }
  const when = defaultWhen(c, from);
  const edge: CourseEdge = when ? { from, to, when } : { from, to };
  c.edges.splice(fallback, 0, edge);
  return fallback;
}

/** Moves one of a node's edges up or down among that node's edges only. */
export function reorderEdge(c: Course, from: string, position: number, to: number) {
  const slots = outgoingIndexes(c, from);
  if (to < 0 || to >= slots.length || position === to) return;
  const list = slots.map((i) => c.edges[i]);
  const [moved] = list.splice(position, 1);
  list.splice(to, 0, moved);
  slots.forEach((slot, i) => (c.edges[slot] = list[i]));
}

export function deleteEdges(c: Course, indexes: number[]) {
  const drop = new Set(indexes);
  c.edges = c.edges.filter((_, i) => !drop.has(i));
}

export function deleteNodes(c: Course, remove: string[]) {
  const drop = new Set(remove);
  c.nodes = c.nodes.filter((n) => !drop.has(n.id));
  c.edges = c.edges.filter((e) => !drop.has(e.from) && !drop.has(e.to));
  if (drop.has(c.info.start)) {
    const first = c.nodes.find((n) => !isJudge(n.type));
    if (first) c.info.start = first.id;
  }
}

/** Copies of nodes, with the edges between them; ids are the next free ones. */
export function duplicateNodes(c: Course, copy: string[]): Record<string, string> {
  const nodes = copy.map((id) => c.nodes.find((n) => n.id === id)).filter((n): n is CourseNode => !!n);
  return pasteNodes(c, nodes, c.edges);
}

/**
 * Adds pasted nodes (and the edges between them) under fresh ids. Inside the
 * group, references follow the new ids -- a judge pasted with its form reads
 * the new form -- while those to nodes left behind stay as they were. Nodes
 * may come from another course: a section this one does not have is dropped.
 */
export function pasteNodes(c: Course, nodes: CourseNode[], edges: CourseEdge[]): Record<string, string> {
  const map: Record<string, string> = {};
  const sections = new Set([1, ...(c.info?.sections ?? []).map((s) => s?.number), ...c.nodes.map((n) => n.section ?? 1)]);
  const added: CourseNode[] = [];
  for (const node of nodes) {
    if (!node || !NODE_TYPES.includes(node.type)) continue;
    const fresh = structuredClone(node);
    fresh.id = nextId(node.type, ids(c));
    if (fresh.section !== undefined && !sections.has(fresh.section)) delete fresh.section;
    map[node.id] = fresh.id;
    c.nodes.push(fresh);
    added.push(fresh);
  }
  const renamed = (id: string) => (Object.prototype.hasOwnProperty.call(map, id) ? map[id] : undefined);
  const links = edges.filter((e) => e && renamed(e.from) && renamed(e.to)).map((e) => ({ ...structuredClone(e), from: map[e.from], to: map[e.to] }));
  renameRefs(added, links, renamed);
  c.edges.push(...links);
  return map;
}

/** The new name of a node, or of a saved value such as `s1.clarity`; undefined when it keeps its own. */
type Rename = (name: string) => string | undefined;

/** The saved values of a node that changes ids. */
const followNode =
  (rename: Rename): Rename =>
  (key) => {
    const dot = key.indexOf(".");
    const to = dot > 0 ? rename(key.slice(0, dot)) : undefined;
    return to ? to + key.slice(dot) : undefined;
  };

const replaceKeyRefs = (text: string, follow: Rename) =>
  text.replace(/(\{\{\s*STORAGE:\s*)([a-z]+[0-9]+(?:\.[a-z0-9-]+)+)(\s*\}\})/g, (m, a, key, b) => {
    const to = follow(key);
    return to ? `${a}${to}${b}` : m;
  });

/** The same in a text of one entry per language, or a plain one; anything else is left as it is. */
const replaceInTexts = (value: unknown, follow: Rename): unknown => {
  if (typeof value === "string") return replaceKeyRefs(value, follow);
  if (Array.isArray(value)) for (const entry of value) if (typeof entry?.text === "string") entry.text = replaceKeyRefs(entry.text, follow);
  return value;
};

type Comparison = Extract<Condition, { key: string }>;
const visitComparisons = (when: Condition | undefined, visit: (comparison: Comparison) => void): void => {
  if (!when) return;
  if ("and" in when) return when.and.forEach((w) => visitComparisons(w, visit));
  if ("or" in when) return when.or.forEach((w) => visitComparisons(w, visit));
  if (typeof when.key === "string") visit(when);
};

/**
 * Points the references in nodes and edges -- conditions, `from`, {{STORAGE}} -- at renamed nodes, or at renamed saved
 * values (`follow`); all at once, so no rename feeds another.
 */
function renameRefs(nodes: CourseNode[], edges: CourseEdge[], rename: Rename, follow = followNode(rename)) {
  for (const e of edges) visitComparisons(e.when, (comparison) => void (comparison.key = follow(comparison.key) ?? comparison.key));
  for (const n of nodes) {
    const content = n.content ?? {};
    if (typeof content.from === "string") content.from = rename(content.from) ?? content.from;
    if (Array.isArray(content.prompt)) replaceInTexts(content.prompt, follow);
    if (content.state && typeof content.state === "object")
      for (const [k, v] of Object.entries(content.state))
        content.state[k] = Array.isArray(v) ? v.map((x) => replaceKeyRefs(String(x), follow)) : replaceKeyRefs(String(v), follow);
    if (Array.isArray(content.items))
      for (const item of content.items)
        if (typeof item?.instructions === "string") item.instructions = replaceKeyRefs(item.instructions, follow);
    // What the student reads, and what a form field starts from.
    for (const { holder, field } of savedValueFields(n)) holder[field] = replaceInTexts(holder[field], follow);
    // The body of an advanced HTML node.
    if (isAdvanced(n.type) && typeof content.html === "string") content.html = replaceKeyRefs(content.html, follow);
    // What an action sends.
    if (n.type === "action" && content.parameters && typeof content.parameters === "object")
      for (const [name, value] of Object.entries(content.parameters))
        if (typeof value === "string") content.parameters[name] = replaceKeyRefs(value, follow);
  }
}

/** Renames a node and every reference to it: edges, start, from, conditions and {{STORAGE}}. */
export function renameNode(c: Course, oldId: string, newId: string) {
  if (oldId === newId || ids(c).includes(newId)) return false;
  const node = c.nodes.find((n) => n.id === oldId);
  if (!node) return false;
  node.id = newId;
  if (c.info.start === oldId) c.info.start = newId;
  for (const e of c.edges) {
    if (e.from === oldId) e.from = newId;
    if (e.to === oldId) e.to = newId;
  }
  const rename: Rename = (id) => (id === oldId ? newId : undefined);
  renameRefs(c.nodes, c.edges, rename);
  // The course's templates read saved values too. (Pasted nodes keep theirs: a template serves the originals as well.)
  renameInTemplates(c, followNode(rename));
  return true;
}

function renameInTemplates(c: Course, follow: Rename) {
  const templates = c.resources?.templates;
  if (templates) for (const [id, text] of Object.entries(templates)) if (typeof text === "string") templates[id] = replaceKeyRefs(text, follow);
}

// ------------------------------------- questions and options of a judge ----

const keysOfQuestion = (id: string, key: string) => ["", "-confidence", "-points"].map((ending) => `${id}.${key}${ending}`);
const edgeName = (e: CourseEdge) => `${e.from} → ${e.to}`;
const itemOf = (c: Course, id: string, index: number) => c.nodes.find((n) => n.id === id)?.content?.items?.[index];

/** Where the answers of a question are read: ids of nodes, edges as `s1 → sm2`, `templates.card`. */
export function judgeKeyUses(c: Course, id: string, key: string): string[] {
  const names = keysOfQuestion(id, key);
  const places = new Set<string>();
  const look = (place: string): Rename => (name) => {
    if (names.includes(name)) places.add(place);
    return undefined;
  };
  for (const e of c.edges) visitComparisons(e.when, (comparison) => void look(edgeName(e))(comparison.key));
  for (const n of c.nodes) renameRefs([structuredClone(n)], [], () => undefined, look(n.id));
  for (const [name, text] of Object.entries(c.resources?.templates ?? {})) if (typeof text === "string") replaceKeyRefs(text, look(`templates.${name}`));
  return [...places];
}

/** Every condition and every text that reads the answers of the question follows its new key. */
export function renameJudgeKey(c: Course, id: string, index: number, to: string) {
  const item = itemOf(c, id, index);
  if (!item) return;
  const names = keysOfQuestion(id, String(item.key ?? ""));
  const next = keysOfQuestion(id, to);
  const follow: Rename = (name) => next[names.indexOf(name)];
  item.key = to;
  renameRefs(c.nodes, c.edges, () => undefined, follow);
  renameInTemplates(c, follow);
}

const comparisonsWith = (c: Course, id: string, index: number, option: string) => {
  const key = `${id}.${itemOf(c, id, index)?.key}`;
  const found: { edge: CourseEdge; comparison: Comparison }[] = [];
  for (const edge of c.edges)
    visitComparisons(edge.when, (comparison) => {
      if (comparison.key === key && comparison.value === option) found.push({ edge, comparison });
    });
  return found;
};

/** The edges that wait for this option of a choice. */
export const optionUses = (c: Course, id: string, index: number, option: string): string[] => [...new Set(comparisonsWith(c, id, index, option).map(({ edge }) => edgeName(edge)))];

/** Renames an option, which keeps its place, and the conditions that wait for it. */
export function renameOption(c: Course, id: string, index: number, from: string, to: string) {
  for (const { comparison } of comparisonsWith(c, id, index, from)) comparison.value = to;
  const item = itemOf(c, id, index);
  if (item) item.criteria = withName(item.criteria ?? {}, from, to);
}

export const newLoc = emptyLoc;

// ---------------------------------------------------------- resources ----

type ResourceKind = keyof ResourceSet;
const KIND_OF: Partial<Record<Kind, ResourceKind>> = { STYLE: "styles", SCRIPT: "scripts", TEMPLATE: "templates", ASSET: "assets", MSG: "messages", RICH: "messages" };

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Walks every reference of a node to the resources, or of a resource to others; `rename` gives the name to write. */
type Visit = (kind: ResourceKind, id: string) => string;
const visitBody = (text: string, sites: ReturnType<typeof htmlSites>, visit: Visit): string => {
  let out = "";
  let at = 0;
  for (const site of sites) {
    const kind = KIND_OF[site.kind];
    if (!kind || site.place === "raw") continue;
    const to = visit(kind, site.id);
    if (to === site.id) continue;
    out += `${text.slice(at, site.start)}{{${site.kind}: ${to}}}`;
    at = site.end;
  }
  return out + text.slice(at);
};
const visitMessage = (list: unknown, visit: Visit) => {
  if (Array.isArray(list))
    for (const e of list) if (typeof e?.text === "string") e.text = e.text.replace(MARKER(), (_m: string, close: string, id: string) => `[[${close}${visit("templates", id)}]]`);
};

/** `renaming`: the node's own messages change names along with the shared ones, so that they go on replacing them in the templates. */
function visitNode(node: CourseNode, visit: Visit, renaming = false) {
  const content = node.content;
  if (!isAdvanced(node.type) || !isMap(content)) return;
  // The node's own messages come before the course's: a reference to one is not to the resources.
  const local: Visit = (kind, id) => (!renaming && kind === "messages" && isMap(content.messages) && own(content.messages, id) !== undefined ? id : visit(kind, id));
  if (typeof content.html === "string") content.html = visitBody(content.html, htmlSites(content.html), local);
  if (typeof content.template === "string") content.template = visit("templates", content.template);
  for (const kind of ["styles", "scripts"] as const) if (Array.isArray(content[kind])) content[kind] = content[kind].map((id) => (typeof id === "string" ? visit(kind, id) : id));
  if (!isMap(content.messages)) return;
  for (const list of Object.values(content.messages)) visitMessage(list, visit);
  if (renaming) content.messages = Object.fromEntries(Object.entries(content.messages).map(([id, list]) => [visit("messages", id), list]));
}

/** The resources some nodes depend on, those they depend on in turn included: what a copy of the nodes takes along. */
export function resourcesUsed(nodes: CourseNode[], all: ResourceSet | undefined): ResourceSet {
  const used: Record<string, Record<string, unknown>> = {};
  const visit: Visit = (kind, id) => {
    const value = own(all?.[kind] as Record<string, unknown> | undefined, id);
    if (value === undefined || own(used[kind], id) !== undefined) return id;
    (used[kind] ??= {})[id] = structuredClone(value);
    if (kind === "templates" && typeof value === "string") visitBody(value, htmlSites(value), visit);
    if (kind === "messages") visitMessage(structuredClone(value), visit);
    return id;
  };
  for (const node of nodes) visitNode(structuredClone(node), visit);
  // A template asks for messages the node may have of its own; the course's of that name would then go for nothing, harmless.
  return used as ResourceSet;
}

/**
 * Brings into a course the resources pasted nodes came with. One the course already has, equal, is shared; one of the
 * same name and different content comes in under a free name, and the nodes (and the resources) pasted follow it.
 * Returns the nodes to paste. `nodes` and `given` are left as they were.
 */
export function pasteResources(c: Course, nodes: CourseNode[], given: ResourceSet | undefined): CourseNode[] {
  if (!isMap(given)) return nodes;
  const mine = (c.resources ?? {}) as Record<string, Record<string, unknown>>;
  const locals = new Set(nodes.flatMap((n) => (isMap(n.content?.messages) ? Object.keys(n.content.messages) : [])));
  const names = new Map<string, string>();
  const visit: Visit = (kind, id) => names.get(`${kind} ${id}`) ?? id;
  const renamed = (kind: ResourceKind, value: unknown): unknown => {
    const copy = structuredClone(value);
    if (kind === "messages") visitMessage(copy, visit);
    return kind === "templates" && typeof copy === "string" ? visitBody(copy, htmlSites(copy), visit) : copy;
  };
  const all: [ResourceKind, string, unknown][] = [];
  for (const kind of ["styles", "scripts", "assets", "templates", "messages"] as const) {
    const dictionary = given[kind];
    if (!isMap(dictionary)) continue;
    for (const [id, value] of Object.entries(dictionary)) all.push([kind, id, value]);
  }
  // A name taken by something else gives way to a free one; what names it is then different too, even when it read the
  // same as the course's (a template over a message of other words), so it goes round until nothing changes.
  for (let changed = true; changed; ) {
    changed = false;
    for (const [kind, id, value] of all) {
      const here = own(mine[kind], id);
      if (names.has(`${kind} ${id}`) || here === undefined || JSON.stringify(here) === JSON.stringify(renamed(kind, value))) continue;
      const taken = (name: string) => own(mine[kind], name) !== undefined || own(given[kind] as Record<string, unknown>, name) !== undefined || (kind === "messages" && locals.has(name));
      let n = 2;
      while (taken(`${id}-${n}`)) n++;
      names.set(`${kind} ${id}`, `${id}-${n}`);
      changed = true;
    }
  }
  const entries = all.filter(([kind, id]) => names.has(`${kind} ${id}`) || own(mine[kind], id) === undefined);
  if (!entries.length) return nodes;
  const target = (c.resources ??= {}) as Record<string, Record<string, unknown>>;
  for (const [kind, id, value] of entries) (target[kind] ??= {})[visit(kind, id)] = renamed(kind, value);
  return nodes.map((node) => {
    const copy = structuredClone(node);
    visitNode(copy, visit, true);
    return copy;
  });
}

/**
 * Where a resource of the course is named: the ids of the nodes, and the templates and messages as `templates.card`.
 * A node's own message of the same name is not the course's.
 */
export function resourceUses(c: Course, kind: ResourceKind, id: string): string[] {
  const places: string[] = [];
  const look = (place: string, walk: (visit: Visit) => void) => {
    let found = false;
    walk((k, name) => {
      if (k === kind && name === id) found = true;
      return name;
    });
    if (found) places.push(place);
  };
  for (const [name, text] of Object.entries(c.resources?.templates ?? {})) if (typeof text === "string") look(`templates.${name}`, (visit) => visitBody(text, htmlSites(text), visit));
  for (const [name, list] of Object.entries(c.resources?.messages ?? {})) look(`messages.${name}`, (visit) => visitMessage(structuredClone(list), visit));
  for (const node of c.nodes) look(node.id, (visit) => visitNode(structuredClone(node), visit));
  return places;
}

/** Where the body of an advanced HTML node asks for a message: `html`, or the templates it goes through, as `templates.card`. */
export function messageUses(c: Course, node: CourseNode, id: string): string[] {
  const places = new Set<string>();
  const seen = new Set<string>();
  const read = (text: unknown, place: string) => {
    if (typeof text !== "string") return;
    for (const site of htmlSites(text)) {
      if (site.place === "raw") continue;
      if ((site.kind === "MSG" || site.kind === "RICH") && site.id === id) places.add(place);
      if (site.kind === "TEMPLATE") template(site.id);
    }
  };
  const template = (name: string) => {
    if (seen.has(name)) return;
    seen.add(name);
    read(own(c.resources?.templates, name), `templates.${name}`);
  };
  const { content } = node;
  if (!isAdvanced(node.type) || !isMap(content)) return [];
  if (typeof content.template === "string") template(content.template);
  else read(content.html, "html");
  return [...places];
}

const ownMessage = (node: CourseNode, id: string) => (isMap(node.content?.messages) ? own(node.content.messages, id) : undefined);

/** Whether a template reads this message of the node's own: its name is then not the node's alone to change. */
const isReadByTemplate = (c: Course, node: CourseNode, id: string) => ownMessage(node, id) !== undefined && messageUses(c, node, id).some((place) => place !== "html");

/** The nodes that would show another text if this message of the course took the name `to`, which they give to one of their own. */
export const renameClashes = (c: Course, kind: ResourceKind, from: string, to: string): string[] =>
  kind !== "messages"
    ? []
    : c.nodes
        .filter((n) => isAdvanced(n.type) && ownMessage(n, to) !== undefined && (ownMessage(n, from) === undefined ? messageUses(c, n, from).length > 0 : isReadByTemplate(c, n, from)))
        .map((n) => n.id);

/** Renames a resource of the course and every reference to it; it keeps its place. False: nothing was changed. */
export function renameResource(c: Course, kind: ResourceKind, from: string, to: string): boolean {
  const all = c.resources as Record<string, Record<string, unknown>> | undefined;
  if (!all || own(all[kind], from) === undefined || own(all[kind], to) !== undefined || renameClashes(c, kind, from, to).length) return false;
  // A node's message that stands in for the course's in a template goes on doing so, under the new name.
  const along = new Set(kind === "messages" ? c.nodes.filter((n) => isReadByTemplate(c, n, from)).map((n) => n.id) : []);
  const visit: Visit = (k, id) => (k === kind && id === from ? to : id);
  all[kind] = withName(all[kind], from, to);
  for (const [id, text] of Object.entries(all.templates ?? {})) if (typeof text === "string") all.templates[id] = visitBody(text, htmlSites(text), visit);
  for (const list of Object.values(all.messages ?? {})) visitMessage(list, visit);
  for (const node of c.nodes) visitNode(node, visit, along.has(node.id));
  return true;
}

const withName = (dictionary: Record<string, unknown>, from: string, to: string) =>
  Object.fromEntries(Object.entries(dictionary).map(([id, value]) => [id === from ? to : id, value]));

/**
 * Why a message of a node's own cannot take the name `to`: a template reads it (other nodes may use that template), or
 * the node also shows the course's message of that name. Null when it can.
 */
export function messageRenameProblem(c: Course, node: CourseNode, from: string, to?: string): { code: "template" | "clash"; places: string[] } | null {
  const templates = messageUses(c, node, from).filter((place) => place !== "html");
  if (templates.length) return { code: "template", places: templates };
  if (to !== undefined && to !== from && own(c.resources?.messages, to) !== undefined && messageUses(c, node, to).length) return { code: "clash", places: [node.id] };
  return null;
}

/** Renames a message of a node's own, in its `html` too. False: nothing was changed. */
export function renameMessage(c: Course, nodeId: string, from: string, to: string): boolean {
  const node = c.nodes.find((n) => n.id === nodeId);
  if (!node || ownMessage(node, from) === undefined || ownMessage(node, to) !== undefined || messageRenameProblem(c, node, from, to)) return false;
  visitNode(node, (kind, id) => (kind === "messages" && id === from ? to : id), true);
  return true;
}
