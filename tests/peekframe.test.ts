/** Peek Frame links: what the editor's own player writes for them, and what the editor's view of the text shows. */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderMarkdown } from "../src/inspector/markdown";

/** Markdown and PeekFrame, taken out of the editor's own player. */
const player = (() => {
  const html = readFileSync(join(__dirname, "..", "assets", "course_player.html"), "utf8");
  const slice = (from: string, to: string) => {
    const start = html.indexOf(from);
    const end = html.indexOf(to, start);
    if (start === -1 || end === -1) throw new Error(`${from} not found in assets/course_player.html`);
    return html.slice(start, end);
  };
  const source = `const MathText = { wrap: (f) => f }; ${slice("const Markdown=", "class Course{")}; ${slice("class PeekFrame{", "class HtmlView ")}; return { Markdown, PeekFrame };`;
  return new Function(source)() as {
    Markdown: { line: (s: string) => string; render: (s: string, o?: object) => string };
    PeekFrame: { size: (v: unknown) => string; linkOf: (e: unknown) => unknown; withLang: (href: string) => string };
  };
})();

const URL_ = "https://example.org/a_b?x=1";

describe("the player", () => {
  it("marks the link, with its size", () => {
    for (const size of ["1", "2", "3"])
      expect(player.Markdown.line(`See [the **page**](${URL_}){.peekframe size=${size}}.`)).toBe(
        `See <a href="${URL_}" class="peekframe" data-size="${size}" target="_blank" rel="noopener noreferrer">the <strong>page</strong></a>.`,
      );
  });
  it("is medium without a size, or with one that does not exist", () => {
    expect(player.Markdown.line(`[x](${URL_}){.peekframe}`)).toContain('class="peekframe" data-size="2"');
    expect(player.Markdown.line(`[x](${URL_}){.peekframe size=9}`)).toContain('class="peekframe" data-size="2"');
  });
  it("takes the attributes in any order, and never shows the braces", () => {
    expect(player.Markdown.line(`[x](${URL_}){size=1 .peekframe}`)).toBe(`<a href="${URL_}" class="peekframe" data-size="1" target="_blank" rel="noopener noreferrer">x</a>`);
    expect(player.Markdown.line(`[x](${URL_}){ .peekframe size=3 lang=pt }`)).toContain('class="peekframe" data-size="3"');
    expect(player.Markdown.line(`[x](${URL_}){.other key=value}.`)).toBe(`<a href="${URL_}" target="_blank" rel="noopener noreferrer">x</a>.`);
    expect(player.Markdown.line(`[x](${URL_}){}`)).toBe(`<a href="${URL_}" target="_blank" rel="noopener noreferrer">x</a>`);
  });
  it("does not take {{STORAGE: key}} after a link for attributes", () => {
    expect(player.Markdown.line(`[x](${URL_}){{STORAGE: f1.name}}`)).toContain("</a>{{STORAGE: f1.name}}");
  });
  it("leaves an ordinary link, and other braces, as they were", () => {
    expect(player.Markdown.line(`[x](${URL_}) {a}`)).toBe(`<a href="${URL_}" target="_blank" rel="noopener noreferrer">x</a> {a}`);
  });
  it("takes plain clicks on http links only", () => {
    const click = (href: string, more = {}) => {
      const link = { href };
      return player.PeekFrame.linkOf({ target: { closest: () => link }, button: 0, defaultPrevented: false, ...more }) === link;
    };
    expect(click(URL_)).toBe(true);
    expect(click(URL_, { metaKey: true })).toBe(false);
    expect(click(URL_, { defaultPrevented: true })).toBe(false);
    expect(click("javascript:alert(1)")).toBe(false);
    expect(click("mailto:a@example.org")).toBe(false);
  });
  it("opens an edukors.org page in the course's language, unless the link names one", () => {
    const previous = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = { documentElement: { lang: "pt-BR" } };
    try {
      expect(player.PeekFrame.withLang("https://edukors.org/glossary/peek/?term=abc")).toBe("https://edukors.org/glossary/peek/?term=abc&lang=pt");
      expect(player.PeekFrame.withLang("https://www.edukors.org/messages/peek/")).toBe("https://www.edukors.org/messages/peek/?lang=pt");
      expect(player.PeekFrame.withLang("https://edukors.org/glossary/peek/?lang=en")).toBe("https://edukors.org/glossary/peek/?lang=en");
      expect(player.PeekFrame.withLang(URL_)).toBe(URL_);
    } finally {
      (globalThis as { document?: unknown }).document = previous;
    }
  });
});

describe("the editor's view of the text", () => {
  it("reads the same mark, and does not show it", () => {
    expect(renderMarkdown(`See [the **page**](${URL_}){.peekframe size=3}.`).trim()).toBe(
      `<p>See <a class="peekframe" data-size="3" href="${URL_}">the <strong>page</strong></a>.</p>`,
    );
    expect(renderMarkdown(`[x](${URL_}){.peekframe}`)).toContain('data-size="2"');
  });
  it("takes the attributes in any order, and drops the unknown ones", () => {
    expect(renderMarkdown(`[x](${URL_}){size=1 .peekframe lang=pt}`)).toContain(`<a class="peekframe" data-size="1" href="${URL_}">x</a>`);
    expect(renderMarkdown(`[x](${URL_}){.other}.`).trim()).toBe(`<p><a href="${URL_}">x</a>.</p>`);
  });
  it("leaves ordinary links and code as they are", () => {
    expect(renderMarkdown(`[x](${URL_})`)).toContain(`<a href="${URL_}">x</a>`);
    expect(renderMarkdown("`[x](https://example.org){.peekframe}`")).toContain("<code>[x](https://example.org){.peekframe}</code>");
  });
});
