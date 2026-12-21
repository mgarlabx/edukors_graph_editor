/**
 * The course's shared resources (schema: courseResources, composedHtml, composedMarkdown, messageMap), resolved into
 * what the student sees. One implementation for everyone who needs it:
 *
 *   - the player: scripts/sync-player-resources.mjs writes this very module, as JavaScript, into
 *     assets/course_player.html (and assets/course_viewer.html). Run it after changing anything here;
 *     tests/resources.test.ts fails while a copy is behind;
 *   - the inspector's View, the preview's prompts (judge/pipeline.ts) and the validator (validate/resources.ts).
 *
 * The rules are the schema README's, "Shared resources": only the explicit forms are resolved (html, template,
 * markdown, and a prompt whose content has `messages`); the places a reference stands in are read from what the
 * author wrote, before any value goes in; and a value is never read again for references.
 *
 * It runs inside a <script> of a page: no opening of an HTML comment may be written here in full.
 */

type Text = { lang: string; text: string };
export type Messages = Record<string, Text[]>;

export interface ResourceSet {
  styles?: Record<string, string>;
  scripts?: Record<string, string>;
  assets?: Record<string, string>;
  templates?: Record<string, string>;
  messages?: Messages;
}

export interface ComposedContent {
  html?: string;
  template?: string;
  markdown?: string;
  styles?: string[];
  scripts?: string[];
  messages?: Messages;
}

export interface Scope {
  resources?: ResourceSet;
  /** the node's own content.messages */
  messages?: Messages;
  /** the language asked for, and the course's source language, which stands in for a missing translation */
  lang: string;
  source: string;
  /**
   * What a {{STORAGE: key}} becomes, already escaped for where it goes (`inTag`: inside a tag, an attribute's value).
   * In a prompt, the plain text.
   */
  storage: (key: string, token: string, inTag: boolean) => string;
}

/** A course that cannot be shown as written: the validator says the same before the student gets there. */
export class ResourceError extends Error {
  code: string;
  token: string;
  constructor(code: string, token: string) {
    super(`${token}: ${code}`);
    this.code = code;
    this.token = token;
  }
}

/** The value of `id` in a dictionary of the course; never what every object inherits ("constructor"). */
export const own = <T>(dictionary: Record<string, T> | undefined, id: string): T | undefined =>
  dictionary && typeof dictionary === "object" && Object.prototype.hasOwnProperty.call(dictionary, id) ? dictionary[id] : undefined;

export const escapeHtml = (text: unknown): string =>
  String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type Kind = "STYLE" | "SCRIPT" | "TEMPLATE" | "ASSET" | "MSG" | "RICH" | "SLOT" | "STORAGE";

const TOKEN = () =>
  /\{\{(STYLE|SCRIPT|TEMPLATE|ASSET|MSG|RICH):[ \t]*([A-Za-z][A-Za-z0-9_.-]*)[ \t]*\}\}|\{\{SLOT\}\}|\{\{\s*STORAGE:\s*([^}]+?)\s*\}\}/g;

/**
 * Where a reference stands: "text" between elements; "plain", the text of a <textarea> or <title>; "attribute", a
 * quoted value; "tag", anywhere else in a tag or in an address; "raw", in code or a comment, where it is left alone.
 */
export type Place = "text" | "plain" | "attribute" | "tag" | "raw";

export interface Site {
  start: number;
  end: number;
  token: string;
  kind: Kind;
  /** the resource's name; for STORAGE, the key */
  id: string;
  place: Place;
  /** for an attribute: the element, the attribute, and whether the reference is its whole value */
  tag?: string;
  attribute?: string;
  whole?: boolean;
}

/** The references in a stretch of text, all standing in the same place. */
const tokensIn = (text: string, from: number, to: number, place: Place): Site[] =>
  [...text.slice(from, to).matchAll(TOKEN())].map((m) => ({
    start: from + m.index,
    end: from + m.index + m[0].length,
    token: m[0],
    kind: (m[1] ?? (m[3] === undefined ? "SLOT" : "STORAGE")) as Kind,
    id: m[2] ?? m[3]?.trim() ?? "",
    place,
  }));

/** Every reference in a plain text, a prompt: no place in it is code, or a tag. */
export const textSites = (text: string): Site[] => tokensIn(text, 0, text.length, "plain");

/**
 * Every reference in an HTML fragment, with where it stands. The HTML is read as text: nothing in it ever runs.
 * `unclosed` receives what is opened and never closed, which would swallow whatever comes after the fragment.
 */
export function htmlSites(html: string, unclosed?: string[]): Site[] {
  const sites: Site[] = [];
  const opening = /<(?:!-{2}|\/?[A-Za-z])/g;
  let at = 0;
  while (at < html.length) {
    opening.lastIndex = at;
    const lt = opening.exec(html);
    if (!lt) break;
    sites.push(...tokensIn(html, at, lt.index, "text"));
    const start = lt.index;
    if (lt[0].length === 4) {
      const end = html.indexOf("-->", start + 4);
      at = end === -1 ? html.length : end + 3;
      if (end === -1) unclosed?.push(lt[0]);
      // {{STORAGE}} has always been filled in inside a comment; it is a comment still.
      sites.push(...tokensIn(html, start, at, "raw").map((s) => (s.kind === "STORAGE" ? { ...s, place: "tag" as const } : s)));
      continue;
    }
    if (lt[0][1] === "/") {
      const end = html.indexOf(">", start);
      if (end === -1) unclosed?.push(lt[0]);
      at = end === -1 ? html.length : end + 1;
      sites.push(...tokensIn(html, start, at, "tag"));
      continue;
    }
    // A start tag: its name, then its attributes, up to the ">" outside any quoted value.
    const name = /^[^\s/>]+/.exec(html.slice(start + 1))![0].toLowerCase();
    const values: { attribute: string; from: number; to: number }[] = [];
    let p = start + 1 + name.length;
    while (p < html.length && html[p] !== ">") {
      const attribute = /[^\s=>/]+/y;
      attribute.lastIndex = p;
      const found = attribute.exec(html);
      if (!found) {
        p += 1;
        continue;
      }
      p += found[0].length;
      const value = /\s*=\s*(["']?)/y;
      value.lastIndex = p;
      const equals = value.exec(html);
      if (!equals) continue;
      p += equals[0].length;
      if (equals[1]) {
        const close = html.indexOf(equals[1], p);
        const to = close === -1 ? html.length : close;
        values.push({ attribute: found[0].toLowerCase(), from: p, to });
        p = to + 1;
      } else while (p < html.length && !/[\s>]/.test(html[p])) p += 1;
    }
    if (p >= html.length) unclosed?.push(`<${name}`);
    at = Math.min(html.length, p + 1);
    const raw = /^(?:code|pre|script|style)$/.test(name);
    for (const site of tokensIn(html, start, at, "tag")) {
      const value = values.find((v) => site.start >= v.from && site.end <= v.to);
      // As before resources, {{STORAGE}} is left alone in the whole of <code>, <pre>, <script> and <style>.
      if (raw && site.kind === "STORAGE") sites.push({ ...site, place: "raw" });
      else if (value) sites.push({ ...site, place: "attribute", tag: name, attribute: value.attribute, whole: site.start === value.from && site.end === value.to });
      else sites.push(site);
    }
    if (raw || name === "textarea" || name === "title") {
      const close = new RegExp(`</${name}(?=[\\s/>])`, "i").exec(html.slice(at));
      if (raw && !close && p < html.length) unclosed?.push(`<${name}>`);
      const to = close ? at + close.index : html.length;
      sites.push(...tokensIn(html, at, to, raw ? "raw" : "plain"));
      at = to;
    }
  }
  if (at < html.length) sites.push(...tokensIn(html, at, html.length, "text"));
  return sites;
}

/** What inside a stretch of markdown is not prose: comments, code, tags, and the address of a link or image. */
const INLINE = () =>
  /<!-{2}[\s\S]*?(?:-{2}>|$)|<(code|pre|script|style)\b[^>]*>(?:[\s\S]*?<\/\1\s*>|[\s\S]*$)|`(?:[^`\n]|\n(?![ \t]*\n))+`|<\/?[A-Za-z][^>]*>|\]\(([^)\n]*)\)/gi;

/**
 * Every reference in a markdown body, with where it stands: an image's whole address reads as the src of an <img>;
 * inside a tag of raw HTML and in any other address, "tag", where it is left as written; code and comments, "raw".
 */
export function markdownSites(text: string): Site[] {
  const marks: { from: number; to: number; place: "raw" | "tag" | "image" }[] = [];
  const scan = (from: number, to: number) => {
    for (const m of text.slice(from, to).matchAll(INLINE())) {
      const start = from + m.index;
      if (m[2] === undefined) {
        const isTag = /^<\/?[a-z]/i.test(m[0]) && !m[1];
        marks.push({ from: start, to: start + m[0].length, place: isTag ? "tag" : "raw" });
        continue;
      }
      const label = text.lastIndexOf("[", start);
      marks.push({ from: start + 2, to: start + 2 + m[2].length, place: label > 0 && text[label - 1] === "!" ? "image" : "tag" });
    }
  };
  let at = 0;
  let prose = 0;
  let fence = -1;
  for (const line of text.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    const end = at + line.length;
    if (/^\s*```/.test(line)) {
      if (fence === -1) {
        scan(prose, at);
        fence = at;
      } else {
        marks.push({ from: fence, to: end, place: "raw" });
        fence = -1;
        prose = end;
      }
    }
    at = end;
  }
  if (fence === -1) scan(prose, text.length);
  else marks.push({ from: fence, to: text.length, place: "raw" });

  return tokensIn(text, 0, text.length, "text").map((site) => {
    const over = marks.filter((m) => site.start >= m.from && site.end <= m.to);
    if (over.some((m) => m.place === "raw")) return { ...site, place: "raw" as const };
    if (over.some((m) => m.place === "tag")) return { ...site, place: "tag" as const };
    if (!over.length) return site;
    const whole = over.some((m) => m.from === site.start && m.to === site.end);
    return { ...site, place: "attribute" as const, tag: "img", attribute: "src", whole };
  });
}

/** Why a reference cannot stand where it does, or null when it can (or is left as written there). */
export function misplaced({ kind, place, tag = "", attribute = "", whole }: Site): string | null {
  if (kind === "STORAGE" || place === "raw") return null;
  switch (kind) {
    case "STYLE":
    case "SCRIPT":
    case "TEMPLATE":
      return place === "text" ? null : "place-element";
    case "RICH":
    case "SLOT":
      return place === "text" ? null : "place-text";
    case "ASSET":
      return place === "attribute" && whole && attribute === "src" && /^(?:img|audio|video|source)$/.test(tag) ? null : "place-asset";
    case "MSG":
      return place === "text" || place === "plain" || (place === "attribute" && /^(?:alt|title|aria-label|data-.+)$/.test(attribute)) ? null : "place-message";
  }
}

const DATA_URI = /^data:([A-Za-z0-9.+-]+\/[A-Za-z0-9.+-]+);base64,/;

/** The schema's pattern for an asset, without its repeated group, which overflows the regex engine on a few MB. */
export const isDataUri = (uri: unknown): uri is string => {
  if (typeof uri !== "string") return false;
  const head = DATA_URI.exec(uri);
  if (!head) return false;
  const body = uri.slice(head[0].length);
  return body.length > 0 && body.length % 4 === 0 && !/[^A-Za-z0-9+/]/.test(body.replace(/={1,2}$/, ""));
};

export const mediaType = (uri: string): string => DATA_URI.exec(uri)?.[1].toLowerCase() ?? "";

/** How the bytes of the usual types begin; a type not listed is taken at its word. */
const SIGNATURES: [RegExp, RegExp][] = [
  [/^image\/png$/, /^\x89PNG/],
  [/^image\/jpe?g$/, /^\xff\xd8\xff/],
  [/^image\/gif$/, /^GIF8/],
  [/^image\/webp$/, /^RIFF[\s\S]{4}WEBP/],
  [/^image\/avif$/, /^[\s\S]{4}ftyp/],
  [/^image\/svg\+xml$/, /<svg[\s>]/i],
  [/^audio\/(?:mpeg|mp3)$/, /^(?:ID3|\xff[\xe0-\xff])/],
  [/^audio\/(?:x-)?wav$/, /^RIFF[\s\S]{4}WAVE/],
  [/^(?:audio|video)\/ogg$/, /^OggS/],
  [/^(?:audio|video)\/(?:mp4|x-m4a)$/, /^[\s\S]{4}ftyp/],
  [/^(?:audio|video)\/webm$/, /^\x1a\x45\xdf\xa3/],
];

/** What is wrong with an asset, by itself or as the src of `tag`; null when it can be shown. */
export function assetProblem(uri: unknown, tag?: string): "asset-uri" | "asset-bytes" | "asset-type" | null {
  if (!isDataUri(uri)) return "asset-uri";
  const type = mediaType(uri);
  const signature = SIGNATURES.find(([types]) => types.test(type))?.[1];
  // Enough of the beginning to tell; a multiple of 4, so it decodes on its own.
  const body = uri.slice(uri.indexOf(",") + 1);
  if (signature && !signature.test(atob(body.slice(0, 65536)))) return "asset-bytes";
  const fits = tag === "img" ? /^image\// : tag === "audio" ? /^audio\// : tag === "video" ? /^video\// : tag === "source" ? /^(?:audio|video)\// : /^/;
  return fits.test(type) ? null : "asset-type";
}

/** The text of a message: the node's own entry in place of the course's, in the language asked for or the source's. */
export function messageText(id: string, scope: Pick<Scope, "resources" | "messages" | "lang" | "source">, token = `{{MSG: ${id}}}`): string {
  const list = own(scope.messages, id) ?? own(scope.resources?.messages, id);
  if (!Array.isArray(list)) throw new ResourceError("resource-missing", token);
  const entry = list.find((e) => e?.lang === scope.lang) ?? list.find((e) => e?.lang === scope.source);
  if (typeof entry?.text !== "string") throw new ResourceError("source-missing", token);
  return entry.text;
}

const defined = <T>(dictionary: Record<string, T> | undefined, id: string, token: string): T => {
  const value = own(dictionary, id);
  if (value === undefined || value === null) throw new ResourceError("resource-missing", token);
  return value;
};

/** A text cut at its [[name]] and [[/name]] markers. */
export const MARKER = () => /\[\[(\/?)([A-Za-z][A-Za-z0-9_.-]*)\]\]/g;

/** The names a text marks, in order of opening; null when the markers are not balanced or properly nested. */
export function markersOf(text: string): string[] | null {
  const names: string[] = [];
  const open: string[] = [];
  for (const m of text.matchAll(MARKER()))
    if (!m[1]) {
      open.push(m[2]);
      names.push(m[2]);
    } else if (open.pop() !== m[2]) return null;
  return open.length ? null : names;
}

/** What a wrapper is made of: inline elements and simple inline SVG, nothing that runs, loads or breaks the line. */
const INLINE_TAGS =
  /^(?:a|abbr|b|bdi|bdo|br|cite|data|del|dfn|em|i|img|ins|kbd|mark|q|rp|rt|ruby|s|samp|small|span|strong|sub|sup|time|u|var|wbr|svg|g|path|circle|ellipse|line|polyline|polygon|rect|text|tspan)$/;
const VOID_TAGS = /^(?:br|img|wbr)$/;

/**
 * An address a wrapper may have: of the web, or relative. Another scheme, or a character reference that could spell
 * one, is refused, data: included (a link to it opens a document of its own).
 */
const SAFE_ADDRESS = /^(?:(?:https?|mailto|tel):|[^:&]*(?:[/?#]|$))/i;

/** Where a wrapper's text goes, or null when the template cannot wrap a text. */
export function wrapperSlot(template: unknown): { before: string; after: string } | null {
  if (typeof template !== "string") return null;
  const unclosed: string[] = [];
  const sites = htmlSites(template, unclosed).filter((s) => s.place !== "raw");
  if (unclosed.length || sites.length !== 1 || sites[0].kind !== "SLOT" || sites[0].place !== "text") return null;
  const open: string[] = [];
  for (const [tag, closing, given] of template.replace(/<!-{2}[\s\S]*?-{2}>/g, "").matchAll(/<(\/?)([A-Za-z][^\s/>]*)(?:"[^"]*"|'[^']*'|[^"'>])*>/g)) {
    const name = given.toLowerCase();
    if (!INLINE_TAGS.test(name)) return null;
    if (/[\s"'/]on[a-z]+\s*=/i.test(tag)) return null;
    for (const [, attribute, address] of tag.matchAll(/[\s"'/]((?:xlink:)?href|src)\s*=\s*["']?\s*([^"'\s>]*)/gi))
      if (!SAFE_ADDRESS.test(address) && !(/^src$/i.test(attribute) && /^data:image\//i.test(address))) return null;
    if (closing) {
      if (open.pop() !== name) return null;
    } else if (!VOID_TAGS.test(name) && !/\/>$/.test(tag)) open.push(name);
  }
  if (open.length) return null;
  return { before: template.slice(0, sites[0].start), after: template.slice(sites[0].end) };
}

/** A message with its marked spans in the wrappers they name, everything the translator wrote escaped. */
function richHtml(text: string, templates: Record<string, string> | undefined, token: string): string {
  if (!markersOf(text)) throw new ResourceError("rich-markers", token);
  const levels = [""];
  const add = (html: string) => (levels[levels.length - 1] += html);
  let at = 0;
  for (const m of text.matchAll(MARKER())) {
    add(escapeHtml(text.slice(at, m.index)));
    at = m.index + m[0].length;
    if (!m[1]) {
      levels.push("");
      continue;
    }
    const slot = wrapperSlot(defined(templates, m[2], `[[${m[2]}]]`));
    if (!slot) throw new ResourceError("rich-wrapper", `[[${m[2]}]]`);
    const inner = levels.pop()!;
    add(slot.before + inner + slot.after);
  }
  add(escapeHtml(text.slice(at)));
  return levels[0];
}

/** `text` with each site it gives something for replaced; what goes in is never read again. */
const replaceSites = (text: string, sites: Site[], value: (site: Site) => string | null): string => {
  let out = "";
  let at = 0;
  for (const site of sites) {
    const put = value(site);
    if (put === null) continue;
    out += text.slice(at, site.start) + put;
    at = site.end;
  }
  return out + text.slice(at);
};

/** How many templates one document may include: a few that double at each level would otherwise never end. */
export const MAX_TEMPLATES = 1000;

/** An HTML body with every template it includes in place, their own included. `inside`: the templates being included. */
export function includeTemplates(html: string, templates: Record<string, string> | undefined, inside: string[] = [], budget = { left: MAX_TEMPLATES }): string {
  return replaceSites(html, htmlSites(html), (site) => {
    if (site.kind !== "TEMPLATE" || site.place === "raw") return null;
    const wrong = misplaced(site);
    if (wrong) throw new ResourceError(wrong, site.token);
    if (inside.includes(site.id)) throw new ResourceError("resource-cycle", site.token);
    if (--budget.left < 0) throw new ResourceError("resource-many", site.token);
    return includeTemplates(defined(templates, site.id, site.token), templates, [...inside, site.id], budget);
  });
}

/** The document of a composed static-html: the listed styles, the fragment, the listed scripts. */
export function composeHtml(content: ComposedContent, scope: Scope): string {
  const { resources = {} } = scope;
  const included = new Set<string>();
  const element = (kind: "STYLE" | "SCRIPT", id: string, token = `{{${kind}: ${id}}}`): string => {
    if (included.has(`${kind} ${id}`)) throw new ResourceError("resource-twice", token);
    included.add(`${kind} ${id}`);
    const tag = kind === "STYLE" ? "style" : "script";
    const code = defined(kind === "STYLE" ? resources.styles : resources.scripts, id, token);
    if (new RegExp(`</${tag}`, "i").test(code)) throw new ResourceError("resource-closing", token);
    return `<${tag}>${code}</${tag}>`;
  };
  const before = (content.styles ?? []).map((id) => element("STYLE", id)).join("");
  const whole = content.template === undefined;
  const body = whole ? (content.html ?? "") : defined(resources.templates, content.template!, `{{TEMPLATE: ${content.template}}}`);
  const html = includeTemplates(body, resources.templates, whole ? [] : [content.template!]);
  const fragment = replaceSites(html, htmlSites(html), (site) => {
    if (site.place === "raw") return null;
    const wrong = misplaced(site);
    if (wrong) throw new ResourceError(wrong, site.token);
    switch (site.kind) {
      case "STORAGE":
        return scope.storage(site.id, site.token, site.place !== "text");
      case "STYLE":
      case "SCRIPT":
        return element(site.kind, site.id, site.token);
      case "ASSET": {
        const uri = defined(resources.assets, site.id, site.token);
        const problem = assetProblem(uri, site.tag);
        if (problem) throw new ResourceError(problem, site.token);
        return uri;
      }
      case "MSG":
        return escapeHtml(messageText(site.id, scope, site.token));
      case "RICH":
        return richHtml(messageText(site.id, scope, site.token), resources.templates, site.token);
      default:
        throw new ResourceError("place-slot", site.token);
    }
  });
  return before + fragment + (content.scripts ?? []).map((id) => element("SCRIPT", id)).join("");
}

/**
 * The body of a composed static-md, in two steps around the renderer: `text` is the markdown with a mark in place of
 * each value, so that nothing in a value reads as markup; `finish` puts the values, and the saved ones, in the HTML.
 */
export function composeMarkdown(content: ComposedContent, scope: Scope): { text: string; finish: (html: string) => string } {
  const held: { value: string; token: string }[] = [];
  const hold = (value: string, token: string) => `\uE002${held.push({ value, token }) - 1}\uE003`;
  const ADDRESS = "https://edukors-asset.invalid/";
  const body = content.markdown ?? "";
  // The two characters the marks are made of, if the author wrote them, are held as well.
  const plain = (text: string) => text.replace(/[\uE002\uE003]/g, (c) => hold(c, c));
  let text = "";
  let at = 0;
  for (const site of markdownSites(body)) {
    if (site.kind === "STORAGE" || site.place === "raw" || site.place === "tag") continue;
    const wrong = site.kind !== "MSG" && site.kind !== "ASSET" ? "place-kind" : misplaced(site);
    if (wrong) throw new ResourceError(wrong, site.token);
    text += plain(body.slice(at, site.start));
    at = site.end;
    if (site.kind === "MSG") {
      text += hold(messageText(site.id, scope, site.token), site.token);
      continue;
    }
    const uri = defined(scope.resources?.assets, site.id, site.token);
    const problem = assetProblem(uri, "img");
    if (problem) throw new ResourceError(problem, site.token);
    text += ADDRESS + (held.push({ value: uri, token: site.token }) - 1);
  }
  text += plain(body.slice(at));

  const HELD = /\uE002(\d+)\uE003|https:\/\/edukors-asset\.invalid\/(\d+)/g;
  const PARTS =
    /<(code|pre|script|style)\b[^>]*>(?:[\s\S]*?<\/\1\s*>|[\s\S]*$)|<span class="edukors-player-math[^>]*>[\s\S]*?<\/span>|<\/?[a-z][^>]*>|\uE002(\d+)\uE003|\{\{\s*STORAGE:\s*([^}]+?)\s*\}\}/gi;
  const back = (part: string, which: "value" | "token") => part.replace(HELD, (mark, a, b) => (held[a ?? b] ? escapeHtml(held[a ?? b][which]) : mark));
  const finish = (html: string) =>
    html.replace(PARTS, (part: string, raw: string | undefined, mark: string | undefined, key: string | undefined) => {
      if (mark !== undefined) return held[Number(mark)] ? escapeHtml(held[Number(mark)].value) : part;
      if (key !== undefined) return /^\{\{\s*STORAGE/.test(part) ? scope.storage(key, part, false) : part;
      if (raw || part.startsWith('<span class="edukors-player-math')) return back(part, "token");
      // One pass over the tag: what a reference puts in is not read for saved values, nor the other way round.
      return part
        .split(/(\{\{\s*STORAGE:\s*[^}]+?\s*\}\})/)
        .map((piece, i) => (i % 2 ? scope.storage(piece.replace(/^\{\{\s*STORAGE:\s*|\s*\}\}$/g, ""), piece, true) : back(piece, "value")))
        .join("");
    });
  return { text, finish };
}

/** A prompt whose content has `messages`: {{MSG: id}} and {{STORAGE: key}} filled in as plain text, in one pass. */
export const expandPrompt = (prompt: string, scope: Scope): string =>
  String(prompt ?? "").replace(TOKEN(), (token, kind: string | undefined, id: string, key: string | undefined) =>
    key !== undefined ? scope.storage(key.trim(), token, false) : kind === "MSG" ? messageText(id, scope, token) : token,
  );
