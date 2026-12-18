/**
 * Markdown for the editor's own view of a text, with the attribute list a link can carry (the schema's presentation
 * hints): [text](https://...){.peekframe size=1} opens its page in a window over the course (PeekFrame in
 * assets/course_player.html). As in the player, the braces are never shown, their items go in any order, and what is
 * not known is dropped; here .peekframe only becomes the link's attributes.
 */
import { Marked, type Tokens } from "marked";

const ATTRIBUTED = /^\[([^\]]+)\]\((https?:[^\s)]+)\)\{(?!\{)([^{}\n]*)\}/;
const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const marked = new Marked({
  extensions: [
    {
      name: "peekframe",
      level: "inline",
      start: (src) => {
        const at = src.indexOf("[");
        return at < 0 ? undefined : at;
      },
      tokenizer(src) {
        const m = ATTRIBUTED.exec(src);
        if (!m) return undefined;
        const items = m[3].trim().split(/\s+/);
        const size = items.find((item) => item.startsWith("size="))?.slice(5) ?? "";
        return {
          type: "peekframe", raw: m[0], href: m[2], isPeek: items.includes(".peekframe"),
          size: ["1", "2", "3"].includes(size) ? size : "2", tokens: this.lexer.inlineTokens(m[1]),
        };
      },
      renderer(token) {
        const { href, isPeek, size, tokens } = token as Tokens.Generic;
        const mark = isPeek ? `class="peekframe" data-size="${size}" ` : "";
        return `<a ${mark}href="${escapeAttr(String(href))}">${this.parser.parseInline(tokens ?? [])}</a>`;
      },
    },
  ],
});

export const renderMarkdown = (text: string): string => String(marked.parse(text, { async: false }));
