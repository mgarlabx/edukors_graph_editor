/**
 * The rules of the shared resources and of what uses them: the checks the schema README asks for beside the JSON
 * Schema ("Shared resources", Semantic checks). The player's validate.php does not know resources yet, so these have no
 * twin there; they hold a course to what the resolver (course/resources.ts) accepts, and tests/resources.test.ts
 * checks that a course without errors here is one the player can show.
 *
 * A definition is checked where it is written (resources.templates.event); a reference that depends on who uses it --
 * a message, a wrapper, a style included twice -- at the node that does.
 */
import {
  assetProblem,
  htmlSites,
  includeTemplates,
  markdownSites,
  markersOf,
  MARKER,
  MAX_TEMPLATES,
  misplaced,
  own,
  textSites,
  ResourceError,
  wrapperSlot,
  type ResourceSet,
  type Site,
} from "../course/resources";
import { isDict, repr, typeName } from "./py";
import type { Code } from "./rules";
import type { Params } from "../i18n";

type Dict = Record<string, unknown>;

export interface Reporter {
  error(where: string, code: Code, params?: Params): void;
  warn(where: string, code: Code, params?: Params): void;
  missingTranslation(lang: string, where: string): void;
}

export const RESOURCE_KINDS = ["styles", "scripts", "assets", "templates", "messages"] as const;
export const RESOURCE_ID = /^[A-Za-z][A-Za-z0-9_.-]*$/;
const LANG_RE = /^[a-z]{2}(-[A-Z]{2})?$/;

/** Whether a static node's content is one of the composed forms; `item`, when it is there, makes it the older one. */
export const isComposed = (content: unknown): boolean =>
  isDict(content) && !("item" in content) && ["html", "template", "markdown", "styles", "scripts", "messages"].some((k) => k in content);

/** Any attempt at a reference, to tell a malformed one: {{ MSG: a }}, {{MSG a}}, {{msg: a}}, {{ASSET: 1x}}. */
const ATTEMPT = /\{\{\s*(?:STYLE|SCRIPT|TEMPLATE|ASSET|MSG|RICH|SLOT)\b[^}]{0,60}\}{0,2}/gi;

function malformed(text: string, scan: (text: string) => Site[], where: string, rep: Reporter) {
  const sites = scan(text);
  for (const { 0: token, index } of text.matchAll(ATTEMPT)) {
    if (sites.some((s) => s.start === index)) continue;
    // In code or a comment nothing is resolved: a well-formed reference put there would be left alone too.
    const place = scan(`${text.slice(0, index)}{{SLOT}}${text.slice(index)}`).find((s) => s.start === index)?.place;
    if (place === "raw") continue;
    if (scan === markdownSites && place !== "text") rep.warn(where, "place-literal", { token });
    else rep.error(where, "resource-token", { token });
  }
}

/** The references of an HTML fragment, with what it opens and never closes reported. */
function readHtml(html: string, where: string, rep: Reporter): Site[] {
  const unclosed: string[] = [];
  const sites = htmlSites(html, unclosed);
  for (const tag of unclosed) rep.error(where, "resource-unclosed", { tag });
  malformed(html, htmlSites, where, rep);
  return sites;
}

const hasSlot = (template: unknown) => typeof template === "string" && htmlSites(template).some((s) => s.kind === "SLOT" && s.place !== "raw");

/** A map of messages: names, one entry per language at most, only declared ones, and the source always. */
export function checkMessages(messages: unknown, where: string, rep: Reporter, langs: string[]) {
  if (!isDict(messages)) return rep.error(where, "not-object", { type: typeName(messages) });
  for (const [id, list] of Object.entries(messages)) {
    const spot = `${where}.${id}`;
    if (!RESOURCE_ID.test(id)) rep.error(where, "resource-id", { value: repr(id) });
    if (!Array.isArray(list) || !list.length) {
      rep.error(spot, "localized-list", { label: "text" });
      continue;
    }
    const seen: string[] = [];
    list.forEach((entry, i) => {
      const at = `${spot}[${i}]`;
      if (!isDict(entry)) return rep.error(at, "localized-entry");
      const extra = Object.keys(entry).filter((k) => k !== "lang" && k !== "text");
      if (extra.length) rep.error(at, "unknown-fields", { fields: repr(extra.sort()) });
      const { lang, text } = entry;
      if (typeof lang !== "string" || !LANG_RE.test(lang)) rep.error(at, "lang-code-example", { value: repr(lang) });
      else {
        if (seen.includes(lang)) rep.error(at, "lang-twice", { lang });
        seen.push(lang);
        // An error here, where the older texts take a warning: the schema README asks for it to be refused.
        if (langs.length && !langs.includes(lang)) rep.error(at, "lang-undeclared", { lang });
      }
      // An empty text is a value of its own, not a missing translation.
      if (typeof text !== "string") return rep.error(at, "text-string");
      const token = /\{\{\s*(?:STYLE|SCRIPT|TEMPLATE|ASSET|MSG|RICH|SLOT|STORAGE)\b[^{}]*\}\}/.exec(text)?.[0];
      if (token) rep.warn(at, "message-literal", { token });
    });
    langs.forEach((lang, i) => {
      if (seen.includes(lang)) return;
      if (i === 0) rep.error(spot, "source-missing", { lang });
      else rep.missingTranslation(lang, spot);
    });
  }
}

const IMPORTS = {
  styles: /@import\b/i,
  scripts: /\bimport\s*\(\s*["'`]|(?:^|[;\n])[ \t]*import\s*(?:["'{*]|[\w$]+\s*(?:,|from\b))/,
};
const withoutComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "");

/** The course's `resources`, each definition on its own. */
export function checkResources(resources: unknown, rep: Reporter, langs: string[]) {
  if (!isDict(resources)) return rep.error("resources", "not-object", { type: typeName(resources) });
  for (const key of Object.keys(resources)) if (!(RESOURCE_KINDS as readonly string[]).includes(key)) rep.error("resources", "unknown-field", { key });
  if ("messages" in resources) checkMessages(resources.messages, "resources.messages", rep, langs);
  const set = resourcesOf({ resources });

  for (const kind of ["styles", "scripts", "assets", "templates"] as const) {
    if (!(kind in resources)) continue;
    const dictionary = resources[kind];
    if (!isDict(dictionary)) {
      rep.error(`resources.${kind}`, "not-object", { type: typeName(dictionary) });
      continue;
    }
    for (const [id, value] of Object.entries(dictionary)) {
      const where = `resources.${kind}.${id}`;
      if (!RESOURCE_ID.test(id)) rep.error(`resources.${kind}`, "resource-id", { value: repr(id) });
      if (typeof value !== "string" || (kind !== "assets" && value === "")) {
        rep.error(where, "non-empty-text");
        continue;
      }
      if (kind === "assets") {
        const problem = assetProblem(value);
        if (problem) rep.error(where, problem, { type: value.slice(5, 60).split(/[;,]/)[0] });
      } else if (kind === "templates") {
        checkSites(readHtml(value, where, rep), where, rep, set);
        if (hasSlot(value) && !wrapperSlot(value)) rep.error(where, "rich-wrapper", { id, slot: "{{SLOT}}" });
        try {
          includeTemplates(value, set.templates, [id]);
        } catch (e) {
          // A name that is missing or misplaced is reported at the template that holds it.
          if (e instanceof ResourceError && e.code === "resource-cycle") rep.error(where, "resource-cycle", { token: e.token });
        }
      } else {
        const tag = kind === "styles" ? "style" : "script";
        if (new RegExp(`</${tag}`, "i").test(value)) rep.error(where, "resource-closing", { tag });
        // The two together leave the element open past its own closing tag.
        if (kind === "scripts" && /<!--[\s\S]*<script/i.test(value)) rep.error(where, "resource-comment");
        if (IMPORTS[kind].test(withoutComments(value))) rep.error(where, "resource-import");
      }
    }
  }
}

/** The resources in a shape the resolver can take, whatever the file holds. */
export const resourcesOf = (doc: unknown): ResourceSet => {
  const resources = isDict(doc) && isDict(doc.resources) ? doc.resources : {};
  return Object.fromEntries(RESOURCE_KINDS.filter((k) => isDict(resources[k])).map((k) => [k, resources[k]])) as ResourceSet;
};

const DICTIONARY = { STYLE: "styles", SCRIPT: "scripts", TEMPLATE: "templates", ASSET: "assets" } as const;

/** What can be told of references without knowing which node uses them: where they stand, and what they name. */
function checkSites(sites: Site[], where: string, rep: Reporter, set: ResourceSet) {
  for (const site of sites) {
    const { kind, id, token, place } = site;
    if (kind === "STORAGE" || place === "raw") continue;
    const wrong = misplaced(site);
    if (wrong) {
      rep.error(where, wrong as Code, { token });
      continue;
    }
    if (kind === "MSG" || kind === "RICH" || kind === "SLOT") continue;
    const value = own<unknown>(set[DICTIONARY[kind]], id);
    if (value === undefined) rep.error(where, "resource-missing", { token });
    else if (kind === "ASSET" && assetProblem(value, site.tag) === "asset-type")
      rep.error(where, "asset-type", { token, type: String(value).slice(5, 60).split(/[;,]/)[0], tag: site.tag! });
  }
}

/** What the nodes use of the course's resources: "templates.focus", "messages.add". */
export type Used = Set<string>;

/** What no node uses still travels to every student, inside the page of the course. */
export function warnUnusedResources(set: ResourceSet, used: Used, rep: Reporter) {
  for (const kind of RESOURCE_KINDS)
    for (const id of Object.keys(set[kind] ?? {})) if (!used.has(`${kind}.${id}`)) rep.warn(`resources.${kind}.${id}`, "resource-unused");
}

/** A message a node uses: it exists, and, with {{RICH}}, its markers are sound in every language and name wrappers. */
function checkMessageUse(site: Site, messages: unknown, where: string, rep: Reporter, set: ResourceSet, source: string, used: Used) {
  const { id, token, kind } = site;
  // The node's own message hides the shared one of the same name.
  if (own<unknown>(isDict(messages) ? messages : undefined, id) === undefined) used.add(`messages.${id}`);
  const list = own<unknown>(isDict(messages) ? messages : undefined, id) ?? own<unknown>(set.messages, id);
  if (list === undefined) return rep.error(where, "resource-missing", { token });
  if (kind !== "RICH" || !Array.isArray(list)) return;
  const entries = list.filter((e): e is { lang: string; text: string } => isDict(e) && typeof e.text === "string");
  const count = (names: string[]) => [...names].sort().join(" ");
  const original = entries.find((e) => e.lang === source);
  const expected = original && markersOf(original.text);
  const names = new Set<string>();
  for (const { lang, text } of entries) {
    const found = markersOf(text);
    for (const m of text.matchAll(MARKER())) names.add(m[2]);
    if (!found) rep.error(where, "rich-markers", { token, lang: String(lang) });
    else if (expected && count(found) !== count(expected)) rep.error(where, "rich-languages", { token, lang: String(lang), source });
  }
  for (const name of names) {
    used.add(`templates.${name}`);
    const template = own<unknown>(set.templates, name);
    if (template === undefined) rep.error(where, "resource-missing", { token: `[[${name}]]` });
    // One that has a slot and cannot wrap is reported where it is defined.
    else if (!hasSlot(template)) rep.error(where, "rich-wrapper", { id: name, slot: "{{SLOT}}" });
  }
}

/** The references of one node: a composed static node's body, or the prompt of a dynamic one that has `messages`. What it uses goes into `used`. */
export function checkReferences(node: { id: string; type: string; content: unknown }, rep: Reporter, set: ResourceSet, source: string, used: Used) {
  const { content, type } = node;
  if (!isDict(content)) return;
  const at = `node ${node.id}.content`;
  // The same reference written twice, or in several languages of a prompt, is one mistake.
  const said = new Set<string>();
  const once: Reporter = {
    error(where, code, params) {
      const key = JSON.stringify([where, code, params]);
      if (said.has(key)) return;
      said.add(key);
      rep.error(where, code, params);
    },
    warn: (where, code, params) => rep.warn(where, code, params),
    missingTranslation: (lang, where) => rep.missingTranslation(lang, where),
  };
  const usedHere = new Set<string>();
  const use = (site: Site, where: string) => {
    usedHere.add(site.id);
    checkMessageUse(site, content.messages, where, once, set, source, used);
  };
  const warnUnusedMessages = () => {
    for (const id of Object.keys(isDict(content.messages) ? content.messages : {})) if (!usedHere.has(id)) rep.warn(`${at}.messages.${id}`, "message-unused");
  };

  if (type === "dynamic-md" || type === "dynamic-html") {
    if (!isDict(content.messages) || !Array.isArray(content.prompt)) return;
    for (const entry of content.prompt) {
      if (!isDict(entry) || typeof entry.text !== "string") continue;
      for (const site of textSites(entry.text))
        if (site.kind === "MSG") use(site, `${at}.prompt`);
        else if (site.kind !== "STORAGE") once.error(`${at}.prompt`, "place-kind", { token: site.token });
      malformed(entry.text, textSites, `${at}.prompt`, once);
    }
    warnUnusedMessages();
    return;
  }
  if (!isComposed(content)) return;

  if (type === "static-md") {
    if (typeof content.markdown !== "string") return;
    const where = `${at}.markdown`;
    const sites = markdownSites(content.markdown);
    malformed(content.markdown, markdownSites, where, once);
    for (const site of sites) {
      if (site.kind === "STORAGE" || site.place === "raw") continue;
      // In a tag or the address of a link nothing is resolved: the student would read the reference itself.
      if (site.place === "tag" && site.kind !== "ASSET") once.warn(where, "place-literal", { token: site.token });
      else if (site.kind !== "MSG" && site.kind !== "ASSET") once.error(where, "place-kind", { token: site.token });
      else if (site.kind === "MSG" && !misplaced(site)) use(site, where);
      else {
        if (site.kind === "ASSET") used.add(`assets.${site.id}`);
        checkSites([site], where, once, set);
      }
    }
    warnUnusedMessages();
    return;
  }
  if (type !== "static-html") return;

  // Each style and script goes in once, whether listed or written in place, here or in a template.
  const included = new Set<string>();
  const include = (kind: "STYLE" | "SCRIPT", id: string, token: string, where: string) => {
    if (included.has(`${kind} ${id}`)) once.error(where, "resource-twice", { token });
    included.add(`${kind} ${id}`);
    used.add(`${DICTIONARY[kind]}.${id}`);
  };
  for (const [field, kind] of [["styles", "STYLE"], ["scripts", "SCRIPT"]] as const)
    for (const id of Array.isArray(content[field]) ? new Set(content[field].filter((v) => typeof v === "string")) : []) {
      if (own<unknown>(set[field], id) === undefined) once.error(`${at}.${field}`, "resource-missing", { token: `{{${kind}: ${id}}}` });
      include(kind, id, `{{${kind}: ${id}}}`, `${at}.${field}`);
    }

  let left = MAX_TEMPLATES;
  /** What the body brings in, templates within templates; a circle, reported where it is defined, ends there. */
  const walk = (sites: Site[], where: string, inside: string[]) => {
    for (const site of sites) {
      if (site.place === "raw" || site.kind === "STORAGE" || misplaced(site)) continue;
      if (site.kind === "MSG" || site.kind === "RICH") use(site, where);
      else if (site.kind === "SLOT") once.error(where, "place-slot", { slot: site.token });
      else if (site.kind === "STYLE" || site.kind === "SCRIPT") include(site.kind, site.id, site.token, where);
      else if (site.kind === "ASSET") used.add(`assets.${site.id}`);
      else if (site.kind === "TEMPLATE") template(site.id, where, inside);
    }
  };
  const template = (id: string, where: string, inside: string[]) => {
    const text = own<unknown>(set.templates, id);
    if (--left < 0) {
      if (left === -1) once.error(at, "resource-many", { max: MAX_TEMPLATES });
      return;
    }
    used.add(`templates.${id}`);
    if (typeof text === "string" && !inside.includes(id)) walk(htmlSites(text), where, [...inside, id]);
  };
  if (typeof content.html === "string") {
    const where = `${at}.html`;
    const sites = readHtml(content.html, where, once);
    checkSites(sites, where, once, set);
    walk(sites, where, []);
  } else if (typeof content.template === "string") {
    const where = `${at}.template`;
    if (own<unknown>(set.templates, content.template) === undefined) once.error(where, "resource-missing", { token: `{{TEMPLATE: ${content.template}}}` });
    template(content.template, where, []);
  }
  warnUnusedMessages();
}

/** The shape of a composed node's content; the references in it are checked later, against the whole course. */
export function checkComposed(content: Dict, type: string, where: string, rep: Reporter, langs: string[]) {
  const allowed = type === "static-md" ? ["markdown", "messages"] : ["html", "template", "styles", "scripts", "messages"];
  for (const key of Object.keys(content)) if (!allowed.includes(key)) rep.error(where, "unknown-field", { key });
  if (type === "static-md") {
    if (!("markdown" in content)) rep.error(where, "missing-field", { key: "markdown" });
    else if (typeof content.markdown !== "string" || content.markdown === "") rep.error(`${where}.markdown`, "non-empty-text");
  } else {
    if ("html" in content === "template" in content) rep.error(where, "content-body");
    if ("html" in content && (typeof content.html !== "string" || content.html === "")) rep.error(`${where}.html`, "non-empty-text");
    if ("template" in content && (typeof content.template !== "string" || !RESOURCE_ID.test(content.template))) rep.error(`${where}.template`, "resource-id", { value: repr(content.template) });
    for (const field of ["styles", "scripts"]) {
      if (!(field in content)) continue;
      const list = content[field];
      if (!Array.isArray(list) || !list.length || new Set(list).size !== list.length) rep.error(`${where}.${field}`, "resource-list");
      else for (const id of list) if (typeof id !== "string" || !RESOURCE_ID.test(id)) rep.error(`${where}.${field}`, "resource-id", { value: repr(id) });
    }
  }
  if ("messages" in content) checkMessages(content.messages, `${where}.messages`, rep, langs);
}

/** A composed body with its templates in place, as the author wrote them: where its {{STORAGE: key}} are read from. */
export function authoredBody(content: Dict, set: ResourceSet): string {
  if (typeof content.markdown === "string") return content.markdown;
  const body = typeof content.html === "string" ? content.html : typeof content.template === "string" ? own<unknown>(set.templates, content.template) : "";
  if (typeof body !== "string") return "";
  try {
    return includeTemplates(body, set.templates);
  } catch {
    return body;
  }
}

