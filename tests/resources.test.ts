/**
 * The shared resources (schema: courseResources, composedHtml, composedMarkdown, messageMap): what the validator
 * accepts and refuses, what the resolver makes of a body, and that the player and the map viewer carry the very same
 * resolver (scripts/sync-player-resources.mjs).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assetProblem, composeHtml, composeMarkdown, expandPrompt, htmlSites, isDataUri, wrapperSlot, type ComposedContent, type ResourceSet, type Scope } from "../src/course/resources";
import { diagnose } from "../src/validate";
import { validateRules } from "../src/validate/rules";
import { buildGeneration } from "../src/judge/pipeline";
import { renderMarkdown } from "../src/inspector/markdown";
import schema from "../src/schema/schema.json";
import { PAGES, synced } from "../scripts/sync-player-resources.mjs";
import { pasteNodes, pasteResources, renameNode, resourcesUsed } from "../src/course/ops";
import { addLanguage, fitLanguages, fitResources, removeLanguage } from "../src/i18n/languages";
import { coverage, getText } from "../src/i18n/texts";
import { applyOperations, outline, resourcesInFull } from "../src/agent/courseEdits";
import { clone, GRAPH } from "./helpers";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type C = any;

const loc = (en: string, pt?: string) => [{ lang: "en", text: en }, ...(pt === undefined ? [] : [{ lang: "pt", text: pt }])];
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

/** The schema's own bilingual example, copied: two counters that share their code, and a markdown node. */
const example = (): C => ({
  $schema: "https://edukors.org/graph/schema/v1/",
  info: {
    "course-id": "ba3c1864-0f90-48f5-82e1-1d9b547ca965", "source-language": "en", "other-languages": ["pt"],
    title: loc("Counting", "Contagem"), author: "Example", version: "1.0.0", date: "2026-12-21", start: "sh1",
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
    { id: "sh1", type: "static-html", title: loc("Three", "Três"), content: { template: "counter", styles: ["base"], scripts: ["count"], messages: { instruction: loc("Count to [[focus]]three[[/focus]].", "Conte até [[focus]]três[[/focus]].") } } },
    { id: "sh2", type: "static-html", title: loc("Five", "Cinco"), content: { html: "{{STYLE: base}}<section>{{TEMPLATE: counter}}</section>{{SCRIPT: count}}", messages: { instruction: loc("Now count to [[focus]]five[[/focus]].", "Agora conte até [[focus]]cinco[[/focus]].") } } },
    { id: "sm1", type: "static-md", title: loc("Review", "Revisão"), content: { markdown: "![]({{ASSET: dot}}) **{{MSG: add}}**" } },
  ],
  edges: [{ from: "sh1", to: "sh2" }, { from: "sh2", to: "sm1" }],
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
const html = (content: ComposedContent, over: Partial<Scope> = {}) => composeHtml(content, scope({ messages: content.messages, ...over }));
const md = (content: ComposedContent, over: Partial<Scope> = {}) => {
  const { text, finish } = composeMarkdown(content, scope({ messages: content.messages, ...over }));
  return finish(renderMarkdown(text)).trim();
};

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
    ["a template in markdown", ["place-kind"], (c) => (c.nodes[2].content.markdown += " {{TEMPLATE: counter}}")],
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

  it("warns of a reference left as written, in a tag or a link of markdown", () => {
    const found = diagnose(changed((c) => (c.nodes[2].content.markdown += ' [x](https://a.org/{{MSG: add}}) <b title="{{MSG: add}}">x</b>')));
    expect(found.errors).toBe(0);
    expect(found.issues.map((i) => i.code)).toContain("rule.place-literal");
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
    expect(added.map((i) => i.where).sort()).toEqual(["node sh1.content.messages.spare", "resources.templates.inner", "resources.templates.outer"]);
    expect(added.find((i) => i.code === "rule.message-unused")!.node).toBe("sh1");
    // Through a template, and through the marker of a message, a template is used.
    expect(before).not.toContain("resources.templates.focus");
    expect(unused(changed((c) => {
      c.resources.templates.inner = "<i>x</i>";
      c.resources.templates.outer = "{{TEMPLATE: inner}}";
      c.nodes[1].content.html += "{{TEMPLATE: outer}}";
    }))).toEqual(before);
  });

  it("reports at the node and the field, naming the reference", () => {
    const issue = errors(changed((c) => delete c.resources.messages.add)).find((i) => i.node === "sm1")!;
    expect(issue.where).toBe("node sm1.content.markdown");
    expect(issue.message).toContain("{{MSG: add}}");
  });

  it("refuses nothing in code and comments, where a reference is shown as written", () => {
    expect(errors(changed((c) => {
      c.nodes[1].content.html += "<!-- {{MSG: x}} --><pre>{{TEMPLATE: y}}</pre><code>{{ MSG: z }}</code>";
      c.nodes[2].content.markdown += "\n\n`{{MSG: x}}`\n\n```\n{{TEMPLATE: y}}\n```";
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
      c.nodes[2].content.markdown += "{{STORAGE: ctx.name}}";
      c.resources.messages.add[0].text = "{{STORAGE: f8.y}}";
    }));
    expect(found.issues.filter((i) => i.code === "rule.storage-unproduced").map((i) => i.where)).toEqual(["node sh1.content.template", "node sh2.content.html"]);
    expect(found.contextReads).toEqual([{ key: "ctx.name", where: "node sm1.content.markdown", node: "sm1" }]);
    expect(found.issues.map((i) => i.code)).toContain("rule.message-literal");
  });

  it("holds a prompt to its messages only when it has the field", () => {
    const dynamic = (messages: unknown, text: string) => changed((c) => (c.nodes[2] = { id: "dm1", type: "dynamic-md", title: loc("A", "A"), content: { prompt: [{ lang: "en", text }], ...(messages ? { messages } : {}) } }, c.edges[1].to = "dm1"));
    expect(codes(dynamic({}, "Explain {{MSG: add}}"))).toEqual([]);
    expect(codes(dynamic({}, "Explain {{MSG: nope}}"))).toEqual(["resource-missing"]);
    expect(codes(dynamic({}, "Explain {{SCRIPT: count}}"))).toEqual(["place-kind"]);
    expect(codes(dynamic(null, "Explain {{MSG: nope}}"))).toEqual([]);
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

  it("puts a message in markdown as plain text, and an asset as an image", () => {
    const messages = { m: loc("**not bold** | $5 and $6 <u> [a](https://b.org) {{STORAGE: f1.name}}") };
    expect(md({ markdown: "**{{MSG: m}}**", messages })).toBe("<p><strong>**not bold** | $5 and $6 &lt;u&gt; [a](https://b.org) {{STORAGE: f1.name}}</strong></p>");
    expect(md({ markdown: "![{{MSG: add}}]({{ASSET: dot}})" })).toBe(`<p><img src="${PNG}" alt="Add one"></p>`);
    expect(md({ markdown: "`{{MSG: add}}` {{STORAGE: f1.name}}" })).toBe("<p><code>{{MSG: add}}</code> Ana &lt;b&gt; &quot;x&quot; {{MSG: add}}</p>");
    expect(md({ markdown: "a\uE0020\uE003b {{MSG: add}}" })).toBe("<p>a\uE0020\uE003b Add one</p>");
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

  it("fills a prompt in one pass, in the student's language", () => {
    expect(expandPrompt("{{MSG: add}} / {{STORAGE: k}} / {{SCRIPT: count}}", scope({ lang: "pt", storage: () => "{{MSG: total}}" }))).toBe("Somar um / {{MSG: total}} / {{SCRIPT: count}}");
    const course = changed((c) => c.nodes.push({ id: "dm1", type: "dynamic-md", title: loc("A"), content: { prompt: loc("Explain {{MSG: add}} to {{STORAGE: ctx.name}}."), messages: {} } }));
    const ask = (c: C) => buildGeneration(c, "dm1", "pt", { "ctx.name": "Ana" }, { model: "m", maxTokens: 1 }).user;
    expect(ask(course)).toBe("Explain Somar um to Ana.");
    delete course.nodes[3].content.messages;
    expect(ask(course)).toBe("Explain {{MSG: add}} to Ana.");
    course.nodes[3].content = { prompt: loc("{{MSG: nope}}"), messages: {} };
    expect(() => ask(course)).toThrow("{{MSG: nope}}");
  });
});

describe("editing", () => {
  it("a new language leaves the messages to the source's text until they are translated, and counts them", () => {
    const c = example();
    addLanguage(c, "es");
    expect(c.resources.messages.add.map((e: C) => e.lang)).toEqual(["en", "pt"]);
    expect(errors(c)).toEqual([]);
    const missing = coverage(c, ["es"])[0].missing.map((f) => f.path);
    expect(missing).toContain("resources/messages/add");
    expect(missing).toContain("node:sh1/content/messages/instruction");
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
    to.edges.push({ from: "sm1", to: pasteNodes(to, pasteResources(to, nodes, used), []).sh1 });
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
    to.edges.push({ from: "sm1", to: map.sh1 }, { from: map.sh1, to: map.sh2 }, { from: map.sh2, to: map.sm1 });
    expect(errors(to)).toEqual([]);
    const show = (c: C, id: string) => {
      const { content } = c.nodes.find((n: C) => n.id === id);
      return composeHtml(content, scope({ resources: c.resources as ResourceSet, messages: content.messages, lang: "pt" }));
    };
    for (const id of ["sh1", "sh2"]) expect(show(to, map[id])).toBe(show(example(), id));
    expect(show(to, "sh1")).toBe("<p>Outro</p>");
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
    expect(show(map.sh1)).toContain("Add one");
    expect(show(map.sh2)).toContain("Mine");
    expect(show("sh1")).toContain("Other");
  });

  it("messages pasted follow the languages of the course they go to", () => {
    const given = fitResources(example().resources, ["en", "pt"], ["pt", "es"])!;
    expect(given.messages!.add).toEqual([{ lang: "pt", text: "Somar um" }]);
    const [sh1] = fitLanguages(example().nodes, ["en", "pt"], ["pt", "es"]);
    expect(sh1.content.messages.instruction.map((e: C) => e.lang)).toEqual(["pt"]);
  });

  it("a renamed node is followed in the bodies and the templates", () => {
    const c = changed((c) => {
      c.nodes.push({ id: "f1", type: "form", title: loc("F"), content: { items: [] } });
      c.nodes[1].content.html += "{{STORAGE: f1.name}}";
      c.nodes[2].content.markdown += "{{STORAGE: f1.name}}";
      c.resources.templates.counter += "{{STORAGE: f1.name}}";
    });
    renameNode(c, "f1", "f7");
    for (const text of [c.nodes[1].content.html, c.nodes[2].content.markdown, c.resources.templates.counter]) expect(text).toContain("{{STORAGE: f7.name}}");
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
    expect(clone(player.composeMarkdown(example().nodes[2].content, scope()).text)).toBe(composeMarkdown(example().nodes[2].content, scope()).text);
  });
});
