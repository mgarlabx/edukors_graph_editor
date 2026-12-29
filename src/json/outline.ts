/**
 * What the EGF view marks in the text of a course: the names of the first level, the lines each of them takes, its
 * value included, and the lines where each node but the first begins. It reads a text that is not right JSON yet too.
 * Lines count from 1, as Monaco's.
 */
export interface Outline {
  sections: { name: string; from: number; to: number; column: number }[];
  nodes: number[];
}

const SPACE = /[ \t\r\n]/;

export function outline(text: string): Outline {
  const sections: Outline["sections"] = [];
  const nodes: number[] = [];
  const open: string[] = [];
  let line = 1;
  let lineStart = 0;
  let lineEnd = text.indexOf("\n");
  if (lineEnd === -1) lineEnd = text.length;
  const last = () => sections[sections.length - 1];
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char === "\n") {
      line++;
      lineStart = at + 1;
      lineEnd = text.indexOf("\n", lineStart);
      if (lineEnd === -1) lineEnd = text.length;
    } else if (char === "{" || char === "[") {
      if (open.length === 2 && open[1] === "]" && last()?.name === "nodes") nodes.push(line);
      open.push(char === "{" ? "}" : "]");
    } else if (char === "}" || char === "]") {
      if (open[open.length - 1] !== char) continue;
      open.pop();
      if (open.length === 1 && last()) last().to = line;
    } else if (char === '"') {
      const start = at++;
      while (at < lineEnd && text[at] !== '"') at += text[at] === "\\" ? 2 : 1;
      // Without its closing quote, a string ends with the line.
      if (at >= lineEnd) {
        at = lineEnd - 1;
        continue;
      }
      if (open.length !== 1 || open[0] !== "}") continue;
      let next = at + 1;
      while (next < text.length && SPACE.test(text[next])) next++;
      if (text[next] === ":") sections.push({ name: text.slice(start + 1, at), from: line, to: line, column: start - lineStart + 1 });
    }
  }
  // What is still open takes the rest of the text.
  if (open.length > 1 && last()) last().to = line;
  return { sections, nodes: nodes.slice(1) };
}

/** Which of the course's nodes, counting from 0, holds this place of the text (right JSON); null outside all of them. */
export function nodeAt(text: string, offset: number): number | null {
  let depth = 0;
  let name = "";
  let index = -1;
  let start = 0;
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char === '"') {
      const from = at++;
      while (at < text.length && text[at] !== '"') at += text[at] === "\\" ? 2 : 1;
      if (depth !== 1) continue;
      let next = at + 1;
      while (next < text.length && SPACE.test(text[next])) next++;
      if (text[next] === ":") name = text.slice(from + 1, at);
    } else if (char === "{" || char === "[") {
      if (depth === 2 && name === "nodes") {
        index++;
        start = at;
        if (start > offset) return null;
      }
      depth++;
    } else if (char === "}" || char === "]") {
      depth--;
      if (depth === 2 && name === "nodes" && offset >= start && offset <= at + 1) return index;
    }
  }
  return null;
}

/** What changes from one text to the other, in one stretch: with only that replaced, what is folded elsewhere stays so. */
export function difference(before: string, after: string): { from: number; to: number; text: string } {
  const shorter = Math.min(before.length, after.length);
  let from = 0;
  while (from < shorter && before[from] === after[from]) from++;
  let end = 0;
  while (end < shorter - from && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  return { from, to: before.length - end, text: after.slice(from, after.length - end) };
}
