/**
 * The shared resources (schema: courseResources, staticHtmlAdvancedContent, messageMap): what the validator
 * accepts and refuses, what the resolver makes of a body, and that the player and the map viewer carry the very same
 * resolver (scripts/sync-player-resources.mjs).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assetProblem, composeHtml, htmlSites, isDataUri, wrapperSlot, type AdvancedContent, type ResourceSet, type Scope } from "../src/course/resources";
import { diagnose } from "../src/validate";
import { messagesInOrder } from "../src/validate/resources";
import { newNode } from "../src/course/nodeTypes";
import { keepBody, bodyOf, carryBody, withBody } from "../src/inspector/bodies";
import { validateRules } from "../src/validate/rules";
import { buildGeneration } from "../src/judge/pipeline";
import schema from "../src/schema/schema.json";
import { PAGES, synced } from "../scripts/sync-player-resources.mjs";
import { messageRenameProblem, messageUses, pasteNodes, pasteResources, renameClashes, renameMessage, renameNode, renameResource, resourcesUsed, resourceUses } from "../src/course/ops";
import { addLanguage, fitLanguages, fitResources, removeLanguage } from "../src/i18n/languages";
import { coverage, getText } from "../src/i18n/texts";
import { applyOperations, outline, resourcesInFull } from "../src/agent/courseEdits";
import { clone, GRAPH } from "./helpers";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type C = any;

const loc = (en: string, pt?: string) => [{ lang: "en", text: en }, ...(pt === undefined ? [] : [{ lang: "pt", text: pt }])];
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

/** The schema's own bilingual example, copied: two counters that share their code, and an ordinary markdown node. */
const example = (): C => ({
  $schema: "https://edukors.org/graph/schema/v1/",
  info: {
    "course-id": "ba3c1864-0f90-48f5-82e1-1d9b547ca965", "source-language": "en", "other-languages": ["pt"],
    title: loc("Counting", "Contagem"), author: "Example", version: "1.0.0", date: "2026-12-21", start: "sha1",
  },
  resources: {
    styles: { base: "button { font: inherit }" },
    scripts: { count: "document.querySelector('button').onclick = () => {};" },
    assets: { dot: PNG },
    templates: {
      focus: "<strong>{{SLOT}}</strong>",
      counter: '<p>{{RICH: instruction}}</p><button><img src="{{ASSET: dot}}" alt=""> {{MSG: add}}</button> <output aria-label="{{MSG: total}}">0</output>',
    },
    messages: { add: loc("Add one", "Somar um"), total: loc("Total", "Total") },
  },
  nodes: [
    { id: "sha1", type: "static-html-advanced", title: loc("Three", "Três"), content: { template: "counter", styles: ["base"], scripts: ["count"], messages: { instruction: loc("Count to [[focus]]three[[/focus]].", "Conte até [[focus]]três[[/focus]].") } } },
    { id: "sha2", type: "static-html-advanced", title: loc("Five", "Cinco"), content: { html: "{{STYLE: base}}<section>{{TEMPLATE: counter}}</section>{{SCRIPT: count}}", messages: { instruction: loc("Now count to [[focus]]five[[/focus]].", "Agora conte até [[focus]]cinco[[/focus]].") } } },
    { id: "sm1", type: "static-md", title: loc("Review", "Revisão"), content: { item: loc("You counted to three.", "Você contou até três.") } },
  ],
  edges: [{ from: "sha1", to: "sha2" }, { from: "sha2", to: "sm1" }],
});

const errors = (course: C) => diagnose(course).issues.filter((i) => i.level === "error");
const codes = (course: C) => [...new Set(errors(course).map((i) => i.code.replace("rule.", "")))].sort();
/** The example with one change. */
const changed = (change: (c: C) => void) => {
  const c = example();
  change(c);
  return c;
};

const vars: Record<string, string> = { "f1.name": 'Ana <b> "x" {{MSG: add}}' };
const scope = (over: Partial<Scope> & { lang?: string } = {}): Scope => ({
  resources: example().resources, lang: "en", source: "en",
  storage: (key) => (vars[key] ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"), ...over,
});
const html = (content: AdvancedContent, over: Partial<Scope> = {}) => composeHtml(content, scope({ messages: content.messages, ...over }));
describe("the validator", () => {
  it("accepts the schema's example, by the rules and by the schema", () => {
    expect(errors(example())).toEqual([]);
    const file = join(GRAPH, "schema", "resources.egf");
    if (existsSync(file)) expect(errors(JSON.parse(readFileSync(file, "utf8")))).toEqual([]);
  });

  it("leaves a course without resources, and tokens in an `item`, as they were", () => {
    const c = changed((c) => {
      c.nodes[2].content = { item: loc("{{MSG: nothing}} {{TEMPLATE: x}}", "{{MSG: nothing}}") };
      delete c.resources.scripts;
      c.nodes.splice(0, 2);
      c.edges = [];
      c.info.start = "sm1";
    });
    expect(errors(c)).toEqual([]);
  });

  const REFUSED: [string, string[], (c: C) => void][] = [
    ["a missing definition", ["resource-missing"], (c) => delete c.resources.messages.add],
    ["a missing template", ["resource-missing"], (c) => (c.nodes[0].content.template = "missing")],
    ["a name every object inherits", ["resource-missing"], (c) => (c.nodes[0].content.template = "constructor")],
    ["a missing style in a list", ["resource-missing"], (c) => (c.nodes[0].content.styles = ["nope"])],
    ["templates in a circle", ["resource-cycle"], (c) => ((c.resources.templates.a = "{{TEMPLATE: b}}"), (c.resources.templates.b = "{{TEMPLATE: a}}"))],
    ["a style listed and written in place", ["resource-twice"], (c) => (c.nodes[1].content.styles = ["base"])],
    ["a script twice through a template", ["resource-twice"], (c) => ((c.resources.templates.s = "{{SCRIPT: count}}"), (c.nodes[1].content.html += "{{TEMPLATE: s}}"))],
    ["a list with a name twice", ["resource-list"], (c) => (c.nodes[0].content.styles = ["base", "base"])],
    ["a message in an address", ["place-message"], (c) => (c.nodes[1].content.html += '<a href="{{MSG: add}}">x</a>')],
    ["a message in an event handler", ["place-message"], (c) => (c.nodes[1].content.html += '<b onclick="{{MSG: add}}">x</b>')],
    ["a message in an unquoted attribute", ["place-message"], (c) => (c.nodes[1].content.html += "<b title={{MSG: add}}>x</b>")],
    ["a rich text in an attribute", ["place-text"], (c) => (c.nodes[1].content.html += '<b title="{{RICH: instruction}}">x</b>')],
    ["a template in an attribute", ["place-element"], (c) => (c.nodes[1].content.html += '<b title="{{TEMPLATE: focus}}">x</b>')],
    ["an asset as part of an address", ["place-asset"], (c) => (c.nodes[1].content.html += '<img src="x{{ASSET: dot}}">')],
    ["an asset as a frame's document", ["place-asset"], (c) => (c.nodes[1].content.html += '<iframe src="{{ASSET: dot}}"></iframe>')],
    ["an image as a sound", ["asset-type"], (c) => (c.nodes[1].content.html += '<audio src="{{ASSET: dot}}"></audio>')],
    ["a slot in an ordinary template", ["place-slot"], (c) => (c.nodes[1].content.html += "{{TEMPLATE: focus}}")],
    ["a reference badly written", ["resource-token"], (c) => (c.nodes[1].content.html += "{{ MSG: add }}")],
    ["both html and template", ["content-body"], (c) => (c.nodes[0].content.html = "<p>x</p>")],
    ["neither html nor template", ["content-body"], (c) => delete c.nodes[0].content.template],
    ["item beside html", ["unknown-field"], (c) => (c.nodes[1].content.item = loc("x", "x"))],
    ["markdown on an html node", ["content-body", "unknown-field"], (c) => (c.nodes[1].content = { markdown: "x" })],
    ["a message without the source language", ["source-missing"], (c) => c.resources.messages.add.shift()],
    ["a language twice", ["lang-twice"], (c) => c.resources.messages.add.push({ lang: "pt", text: "x" })],
    ["an undeclared language", ["lang-undeclared"], (c) => c.nodes[0].content.messages.instruction.push({ lang: "fr", text: "[[focus]]x[[/focus]]" })],
    ["markers that do not close", ["rich-markers"], (c) => (c.nodes[0].content.messages.instruction[1].text = "Conte até [[focus]]três.")],
    ["markers missing in a translation", ["rich-languages"], (c) => (c.nodes[0].content.messages.instruction[1].text = "Conte até três.")],
    ["a wrapper with a handler", ["rich-wrapper"], (c) => (c.resources.templates.focus = '<b onclick="x()">{{SLOT}}</b>')],
    ["a wrapper with two slots", ["rich-wrapper"], (c) => (c.resources.templates.focus = "<b>{{SLOT}}{{SLOT}}</b>")],
    ["a wrapper that takes a message", ["rich-wrapper"], (c) => (c.resources.templates.focus = "<b>{{SLOT}}{{MSG: add}}</b>")],
    ["a list for the body", ["not-object"], (c) => (c.nodes[1].content = [])],
    ["no content at all", ["not-object"], (c) => (c.nodes[1].content = null)],
    // What only the advanced type has, in the others.
    ["a shared body on static-html", ["missing-field", "unknown-field"], (c) => (c.nodes[2] = { ...c.nodes[2], id: "sh1", type: "static-html", content: { html: "<p>x</p>" } })],
    ["messages beside the item of static-html", ["unknown-field"], (c) => (c.nodes[2] = { ...c.nodes[2], id: "sh1", type: "static-html", content: { item: loc("x", "x"), messages: {} } })],
    ["a shared body on static-md", ["missing-field", "unknown-field"], (c) => (c.nodes[2].content = { markdown: "{{MSG: add}}" })],
    ["messages in a prompt", ["unknown-field"], (c) => (c.nodes[2] = { ...c.nodes[2], id: "dm1", type: "dynamic-md", content: { prompt: loc("x"), messages: {} } })],
    ["the id of the ordinary type", ["node-prefix"], (c) => (c.nodes[1].id = "sh2")],
    ["a comment left open", ["resource-unclosed"], (c) => (c.nodes[1].content.html += "<!-- x")],
    ["a tag left open", ["resource-unclosed"], (c) => (c.nodes[1].content.html += '<b title="x')],
    ["a script that keeps its element open", ["resource-comment"], (c) => (c.resources.scripts.count = 'x = "<!--<script>"')],
    ["a wrapper nobody uses, unfit to wrap", ["rich-wrapper"], (c) => (c.resources.templates.unused = "<div>{{SLOT}}</div>")],
    ["a reference in small letters", ["resource-token"], (c) => (c.nodes[1].content.html += "{{msg: add}}")],
    ["templates that double at every level", ["resource-many"], (c) => {
      c.resources.templates.t0 = "x";
      for (let i = 1; i <= 40; i++) c.resources.templates[`t${i}`] = `{{TEMPLATE: t${i - 1}}}`.repeat(2);
      c.nodes[1].content.html += "{{TEMPLATE: t40}}";
    }],
    ["a style that ends its tag", ["resource-closing"], (c) => (c.resources.styles.base = "a{}</style><script>")],
    ["a style that imports", ["resource-import"], (c) => (c.resources.styles.base = '@import "https://x.org/a.css";')],
    ["a script that imports", ["resource-import"], (c) => (c.resources.scripts.count = 'import x from "https://x.org/a.js";')],
    ["an asset by its address", ["asset-uri"], (c) => (c.resources.assets.dot = "https://x.org/a.png")],
    ["an asset of other bytes", ["asset-bytes"], (c) => (c.resources.assets.dot = PNG.replace("image/png", "image/gif"))],
    ["a name that is not one", ["resource-id"], (c) => (c.resources.styles["1 a"] = "a{}")],
    ["an unknown category", ["unknown-field"], (c) => (c.resources.fonts = {})],
    ["resources that are a list", ["not-object", "resource-missing"], (c) => (c.resources = [])],
  ];
  for (const [name, expected, change] of REFUSED)
    it(`refuses ${name}`, () => {
      const found = codes(changed(change));
      for (const code of expected) expect(found).toContain(code);
    });

  it("warns of what no node uses, and only of that", () => {
    const unused = (c: C) => diagnose(c).issues.filter((i) => i.code.endsWith("-unused") && i.code !== "rule.data-unused").map((i) => i.where);
    const before = unused(example());
    const found = diagnose(changed((c) => {
      c.resources.templates.inner = "<i>x</i>";
      c.resources.templates.outer = "{{TEMPLATE: inner}}";
      c.nodes[0].content.messages.spare = loc("x", "x");
    }));
    expect(found.errors).toBe(0);
    const added = found.issues.filter((i) => i.code === "rule.resource-unused" || i.code === "rule.message-unused").filter((i) => !before.includes(i.where));
    expect(added.map((i) => i.where).sort()).toEqual(["node sha1.content.messages.spare", "resources.templates.inner", "resources.templates.outer"]);
    expect(added.find((i) => i.code === "rule.message-unused")!.node).toBe("sha1");
    // Through a template, and through the marker of a message, a template is used.
    expect(before).not.toContain("resources.templates.focus");
    expect(unused(changed((c) => {
      c.resources.templates.inner = "<i>x</i>";
      c.resources.templates.outer = "{{TEMPLATE: inner}}";
      c.nodes[1].content.html += "{{TEMPLATE: outer}}";
    }))).toEqual(before);
  });

  it("reports at the node and the field, naming the reference", () => {
    const issue = errors(changed((c) => delete c.resources.messages.add)).find((i) => i.node === "sha2")!;
    expect(issue.where).toBe("node sha2.content.html");
    expect(issue.message).toContain("{{MSG: add}}");
  });

  it("refuses nothing in code and comments, where a reference is shown as written", () => {
    expect(errors(changed((c) => {
      c.nodes[1].content.html += "<!-- {{MSG: x}} --><pre>{{TEMPLATE: y}}</pre><code>{{ MSG: z }}</code>";
    }))).toEqual([]);
  });

  it("takes an empty translation for a value, and a missing one for advice", () => {
    const empty = diagnose(changed((c) => (c.resources.messages.total[1].text = "")));
    expect(empty.issues.filter((i) => i.level === "error" || i.code.startsWith("rule.text-empty") || i.code.startsWith("rule.translations"))).toEqual([]);
    const missing = diagnose(changed((c) => c.resources.messages.total.pop()));
    expect(missing.errors).toBe(0);
    expect(missing.issues.map((i) => i.code)).toContain("rule.translations");
  });

  it("follows {{STORAGE}} into a body and its templates, never into a message", () => {
    const found = validateRules(changed((c) => {
      c.resources.templates.counter += "{{STORAGE: f9.x}}";
      c.nodes[1].content.html += "{{STORAGE: ctx.name}}";
      c.resources.messages.add[0].text = "{{STORAGE: f8.y}}";
    }));
    expect(found.issues.filter((i) => i.code === "rule.storage-unproduced").map((i) => i.where)).toEqual(["node sha1.content.template", "node sha2.content.html"]);
    expect(found.contextReads).toEqual([{ key: "ctx.name", where: "node sha2.content.html", node: "sha2" }]);
    expect(found.issues.map((i) => i.code)).toContain("rule.message-literal");
  });

  it("leaves the references of a prompt, and of an ordinary HTML step, as text", () => {
    for (const [id, type, content] of [["dm1", "dynamic-md", { prompt: loc("Explain {{MSG: nope}}") }], ["sh1", "static-html", { item: loc("{{TEMPLATE: nope}}", "{{MSG: nope}}") }]] as const) {
      const c = changed((c) => ((c.nodes[2] = { id, type, title: loc("A", "A"), content }), (c.edges[1].to = id)));
      expect(codes(c)).toEqual([]);
    }
  });

  it("holds an asset of many MB to the schema's rule without overflowing, and still refuses a bad one", () => {
    const pattern = new RegExp(schema.$defs.courseResources.properties.assets.additionalProperties.pattern);
    for (const uri of [PNG, "data:image/png;base64,", "data:image/png;base64,AAA", "data:image/png;base64,AA==", "data:image/png;base64,A===", "data:image/png;base64,AAA=AAAA", "data:;base64,AAAA", "data:image/png,AAAA"])
      expect(isDataUri(uri), uri).toBe(pattern.test(uri));
    const big = "data:image/png;base64," + "iVBORw0K".repeat(2_000_000);
    expect(errors(changed((c) => (c.resources.assets.dot = big)))).toEqual([]);
    expect(codes(changed((c) => (c.resources.assets.dot = big + "*")))).toContain("asset-uri");
  });
});

describe("the resolver", () => {
  it("puts the styles before, the scripts after, and the messages in the language asked for", () => {
    const { nodes } = example();
    const one = html(nodes[0].content, { lang: "pt" });
    expect(one).toBe(
      "<style>button { font: inherit }</style><p>Conte até <strong>três</strong>.</p>" +
        `<button><img src="${PNG}" alt=""> Somar um</button> <output aria-label="Total">0</output>` +
        "<script>document.querySelector('button').onclick = () => {};</script>",
    );
    expect(html(nodes[1].content)).toContain("</style><section><p>Now count to <strong>five</strong>.</p>");
  });

  it("falls back to the source language, shows an empty text as empty, and lets a node's own entry replace the course's", () => {
    const messages = { add: loc("Own") };
    expect(html({ html: "{{MSG: add}}", messages }, { lang: "pt" })).toBe("Own");
    expect(html({ html: "[{{MSG: add}}]", messages: { add: loc("x", "") } }, { lang: "pt" })).toBe("[]");
  });

  it("escapes what goes in, and never reads it again", () => {
    const messages = { m: loc('<i> "q" & $& {{MSG: add}} {{STORAGE: f1.name}} [[focus]]x[[/focus]]') };
    const escaped = "&lt;i&gt; &quot;q&quot; &amp; $&amp; {{MSG: add}} {{STORAGE: f1.name}} [[focus]]x[[/focus]]";
    expect(html({ html: '<b title="{{MSG: m}}">{{MSG: m}}</b>', messages })).toBe(`<b title="${escaped}">${escaped}</b>`);
    expect(html({ html: "{{STORAGE: f1.name}}" })).toBe("Ana &lt;b&gt; &quot;x&quot; {{MSG: add}}");
    expect(html({ html: "{{RICH: m}}", messages })).toContain("{{STORAGE: f1.name}} <strong>x</strong>");
  });

  it("leaves code and comments as written, {{STORAGE}} as before resources", () => {
    const body = "<!-- {{MSG: add}} --><pre>{{MSG: add}}{{STORAGE: f1.name}}</pre><script>'{{MSG: add}}'</script>";
    expect(html({ html: body })).toBe(body);
  });

  it("reads a tag to its end, quotes included", () => {
    expect(htmlSites(`<img alt="a > {{MSG: x}}" src='{{ASSET: y}}'>{{RICH: z}}`).map((s) => [s.kind, s.place, s.attribute, s.whole])).toEqual([
      ["MSG", "attribute", "alt", false],
      ["ASSET", "attribute", "src", true],
      ["RICH", "text", undefined, undefined],
    ]);
  });

  it("wraps only with fixed inline markup", () => {
    for (const ok of ["<b>{{SLOT}}</b>", '<a href="https://example.org/x">{{SLOT}}</a>', `<img src="${PNG}" alt=""><i>{{SLOT}}</i>`]) expect(wrapperSlot(ok), ok).not.toBeNull();
    for (const bad of ["{{SLOT}}</b>", "<div>{{SLOT}}</div>", '<a href="javascript:x()">{{SLOT}}</a>', '<a href="java&#115;cript:x()">{{SLOT}}</a>', '<a title="{{SLOT}}"></a>', "<code>{{SLOT}}</code>", "<b>{{SLOT}}</b><script>x</script>"])
      expect(wrapperSlot(bad), bad).toBeNull();
  });

  it("knows the bytes of an asset", () => {
    expect(assetProblem(PNG, "img")).toBeNull();
    expect(assetProblem(`data:image/svg+xml;base64,${btoa('<svg xmlns="x"/>')}`, "img")).toBeNull();
    expect(assetProblem(PNG, "video")).toBe("asset-type");
    expect(assetProblem(`data:image/png;base64,${btoa("<html></html>")}`)).toBe("asset-bytes");
  });

  it("a prompt goes to the AI with its references as written", () => {
    const course = changed((c) => c.nodes.push({ id: "dm1", type: "dynamic-md", title: loc("A"), content: { prompt: loc("Explain {{MSG: add}} to {{STORAGE: ctx.name}}.") } }));
    expect(buildGeneration(course, "dm1", "pt", { "ctx.name": "Ana" }, { model: "m", maxTokens: 1 }).user).toBe("Explain {{MSG: add}} to Ana.");
  });
});

describe("editing", () => {
  it("a new advanced step has an empty html, and shows its messages in the order its body reads them", () => {
    expect(newNode("static-html-advanced", "sha1", ["en", "pt"])).toMatchObject({ id: "sha1", content: { html: "" } });
    const messages = { spare: loc("s"), total: loc("t"), first: loc("f"), instruction: loc("i") };
    const content = { html: "<!-- {{MSG: spare}} -->{{MSG: first}}{{TEMPLATE: counter}}{{MSG: first}}", messages };
    expect(messagesInOrder(content, example().resources).map(([id]) => id)).toEqual(["first", "instruction", "total", "spare"]);
    expect(Object.keys(content.messages)).toEqual(["spare", "total", "first", "instruction"]);
    for (const broken of [{}, { html: 3 }, { template: "nope", messages: null }]) expect(messagesInOrder(broken, {})).toEqual([]);
  });

  it("going from html to template and back keeps the text, and the place of the field", () => {
    const start = { styles: ["base"], html: "<p>x</p>", messages: {} };
    const there = withBody(start, "template", "counter");
    expect(Object.entries(there)).toEqual([["styles", ["base"]], ["template", "counter"], ["messages", {}]]);
    expect(JSON.stringify(withBody(there, "html", "<p>x</p>"))).toBe(JSON.stringify(start));
    keepBody("d", "sha1", { html: "<p>x</p>" });
    keepBody("d", "sha1", { template: "counter" });
    carryBody("d", "sha1", "sha7");
    expect(bodyOf("d", "sha7")).toEqual({ html: "<p>x</p>", template: "counter" });
    expect(bodyOf("other", "sha1")).toEqual({});
  });

  it("a new language leaves the messages to the source's text until they are translated, and counts them", () => {
    const c = example();
    addLanguage(c, "es");
    expect(c.resources.messages.add.map((e: C) => e.lang)).toEqual(["en", "pt"]);
    expect(errors(c)).toEqual([]);
    const missing = coverage(c, ["es"])[0].missing.map((f) => f.path);
    expect(missing).toContain("resources/messages/add");
    expect(missing).toContain("node:sha1/content/messages/instruction");
    expect(getText(c, "resources/messages/add")).toBe(c.resources.messages.add);
    removeLanguage(c, "pt");
    expect(c.resources.messages.add).toEqual(loc("Add one"));
    expect(c.nodes[0].content.messages.instruction).toHaveLength(1);
  });

  it("nodes pasted in another course take their resources, and only those", () => {
    const from = changed((c) => (c.resources.templates.unused = "<p>x</p>"));
    const nodes = [from.nodes[0]];
    const used = resourcesUsed(nodes, from.resources);
    expect(Object.keys(used.templates!).sort()).toEqual(["counter", "focus"]);
    expect(Object.keys(used.messages!).sort()).toEqual(["add", "total"]);
    const to: C = { ...example(), resources: undefined, nodes: [{ id: "sm1", type: "static-md", title: loc("A", "A"), content: { item: loc("a", "a") } }], edges: [] };
    to.info.start = "sm1";
    delete to.resources;
    to.edges.push({ from: "sm1", to: pasteNodes(to, pasteResources(to, nodes, used), []).sha1 });
    expect(to.resources).toEqual(used);
    expect(errors(to)).toEqual([]);
  });

  it("a resource of the same name and other content comes in under another, with everything that names it", () => {
    const used = resourcesUsed(example().nodes, example().resources);
    const to = changed((c) => {
      c.resources.templates.focus = "<em>{{SLOT}}</em>";
      c.resources.templates.counter = "<p>{{MSG: add}}</p>";
      c.resources.messages.add = loc("Other", "Outro");
      c.resources.styles.base = "p{}";
      c.nodes[0].content = { template: "counter" };
      c.nodes[1].content = { html: "<p>{{MSG: add}}</p>" };
    });
    const map = pasteNodes(to, pasteResources(to, example().nodes, used), []);
    to.edges.push({ from: "sm1", to: map.sha1 }, { from: map.sha1, to: map.sha2 }, { from: map.sha2, to: map.sm1 });
    expect(errors(to)).toEqual([]);
    const show = (c: C, id: string) => {
      const { content } = c.nodes.find((n: C) => n.id === id);
      return composeHtml(content, scope({ resources: c.resources as ResourceSet, messages: content.messages, lang: "pt" }));
    };
    for (const id of ["sha1", "sha2"]) expect(show(to, map[id])).toBe(show(example(), id));
    expect(show(to, "sha1")).toBe("<p>Outro</p>");
  });

  it("an equal template over a message of other words is not shared, and a node's own message still replaces it", () => {
    const from = example();
    from.nodes[1].content.messages.add = loc("Mine", "Meu");
    const to = changed((c) => (c.resources.messages.add = loc("Other", "Outro")));
    const map = pasteNodes(to, pasteResources(to, from.nodes, resourcesUsed(from.nodes, from.resources)), []);
    const show = (id: string) => {
      const { content } = to.nodes.find((n: C) => n.id === id);
      return composeHtml(content, scope({ resources: to.resources, messages: content.messages }));
    };
    expect(show(map.sha1)).toContain("Add one");
    expect(show(map.sha2)).toContain("Mine");
    expect(show("sha1")).toContain("Other");
  });

  const shown = (c: C) => c.nodes.filter((n: C) => n.type === "static-html-advanced").map((n: C) => composeHtml(n.content, scope({ resources: c.resources, messages: n.content.messages })));

  it("a renamed resource is followed everywhere, and the student sees the same", () => {
    for (const [kind, id] of [["styles", "base"], ["scripts", "count"], ["assets", "dot"], ["templates", "focus"], ["templates", "counter"], ["messages", "add"]] as const) {
      const c = example();
      const order = Object.keys(c.resources[kind]);
      expect(renameResource(c, kind, id, "renamed")).toBe(true);
      expect(Object.keys(c.resources[kind])).toEqual(order.map((name) => (name === id ? "renamed" : name)));
      expect(resourceUses(c, kind, id)).toEqual([]);
      expect(errors(c)).toEqual([]);
      expect(shown(c)).toEqual(shown(example()));
    }
    const c = example();
    expect(renameResource(c, "messages", "add", "total")).toBe(false);
    expect(renameResource(c, "messages", "none", "x")).toBe(false);
    expect(c).toEqual(example());
  });

  it("a node's message in place of the course's stays so after a rename, and no text is taken for another", () => {
    const given = () => changed((c) => (c.nodes[0].content.messages.add = loc("Mine", "Meu")));
    const c = given();
    expect(renameResource(c, "messages", "add", "plus")).toBe(true);
    expect(Object.keys(c.nodes[0].content.messages)).toEqual(["instruction", "plus"]);
    expect(shown(c)).toEqual(shown(given()));
    // sha1 and sha2 have an `instruction` of their own, and read `add` through the template.
    expect(renameClashes(c, "messages", "plus", "instruction")).toEqual(["sha1", "sha2"]);
    expect(renameResource(c, "messages", "plus", "instruction")).toBe(false);
  });

  it("where a resource is used", () => {
    const c = example();
    expect(resourceUses(c, "styles", "base")).toEqual(["sha1", "sha2"]);
    expect(resourceUses(c, "assets", "dot")).toEqual(["templates.counter"]);
    expect(resourceUses(c, "templates", "focus")).toEqual(["sha1", "sha2"]);
    expect(resourceUses(c, "messages", "add")).toEqual(["templates.counter"]);
    c.resources.styles.idle = "p{}";
    expect(resourceUses(c, "styles", "idle")).toEqual([]);
    expect(messageUses(c, c.nodes[1], "instruction")).toEqual(["templates.counter"]);
  });

  it("a node's message is renamed with its html, unless a template reads it", () => {
    const c = changed((c) => (c.nodes[1].content = { html: "<p>{{MSG: own}} {{RICH: own}} {{MSG: add}}</p><!-- {{MSG: own}} -->", messages: { own: loc("Mine", "Meu"), idle: loc("x", "x") } }));
    const before = shown(c);
    expect(renameMessage(c, "sha1", "instruction", "other")).toBe(false);
    expect(messageRenameProblem(c, c.nodes[0], "instruction")).toEqual({ code: "template", places: ["templates.counter"] });
    // `add` is also the course's, and this node shows it.
    expect(messageRenameProblem(c, c.nodes[1], "own", "add")).toEqual({ code: "clash", places: ["sha2"] });
    expect(renameMessage(c, "sha2", "own", "add")).toBe(false);
    expect(renameMessage(c, "sha2", "own", "idle")).toBe(false);
    expect(renameMessage(c, "sha2", "own", "mine")).toBe(true);
    expect(c.nodes[1].content.html).toBe("<p>{{MSG: mine}} {{RICH: mine}} {{MSG: add}}</p><!-- {{MSG: own}} -->");
    expect(Object.keys(c.nodes[1].content.messages)).toEqual(["mine", "idle"]);
    expect(shown(c)).toEqual(before);
  });

  it("messages pasted follow the languages of the course they go to", () => {
    const given = fitResources(example().resources, ["en", "pt"], ["pt", "es"])!;
    expect(given.messages!.add).toEqual([{ lang: "pt", text: "Somar um" }]);
    const [sha1] = fitLanguages(example().nodes, ["en", "pt"], ["pt", "es"]);
    expect(sha1.content.messages.instruction.map((e: C) => e.lang)).toEqual(["pt"]);
  });

  it("a renamed node is followed in the bodies and the templates", () => {
    const c = changed((c) => {
      c.nodes.push({ id: "f1", type: "form", title: loc("F"), content: { items: [] } });
      c.nodes[1].content.html += "{{STORAGE: f1.name}}";
      c.resources.templates.counter += "{{STORAGE: f1.name}}";
    });
    renameNode(c, "f1", "f7");
    for (const text of [c.nodes[1].content.html, c.resources.templates.counter]) expect(text).toContain("{{STORAGE: f7.name}}");
  });

  it("the assistant sets and removes definitions, and reads them with the media cut short", () => {
    const c = example();
    applyOperations(c, [{ op: "update_resources", resources: { messages: { bye: loc("Bye") }, scripts: { count: null } } }]);
    expect(Object.keys(c.resources.messages)).toEqual(["add", "total", "bye"]);
    expect(c.resources.scripts).toBeUndefined();
    expect(outline(c).resources).toMatchObject({ templates: ["focus", "counter"] });
    expect(String(resourcesInFull(c).assets!.dot).length).toBeLessThan(120);
    expect(() => applyOperations(c, [{ op: "update_resources", resources: { fonts: { a: "x" } } }])).toThrow(/fonts/);
    expect(() => applyOperations(c, [{ op: "update_resources", resources: { styles: { "1": "x" } } }])).toThrow(/resource name/);
  });
});

describe("the player and the map viewer", () => {
  it("carry the resolver of src/course/resources.ts (npm run sync-player)", () => {
    for (const page of PAGES) {
      const text = readFileSync(join(__dirname, "..", page), "utf8").replace(/\r\n/g, "\n");
      expect(synced(text) === text, `${page} is behind`).toBe(true);
    }
  });

  it("the copy in the player gives what the editor's gives", () => {
    const page = readFileSync(join(__dirname, "..", "assets/course_player.html"), "utf8");
    const code = /\/\* resources: from[^\n]*\*\/\r?\n([\s\S]*?)\r?\n\/\* end of resources \*\//.exec(page)![1];
    const player = new Function(`${code}; return Resources;`)();
    for (const lang of ["en", "pt"])
      for (const n of example().nodes.slice(0, 2)) expect(player.composeHtml(n.content, scope({ messages: n.content.messages, lang }))).toBe(html(n.content, { lang }));
  });
});
