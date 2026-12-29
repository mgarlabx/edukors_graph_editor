/**
 * What the editor tells the agent with each message: the course on screen,
 * the other courses open, the view, the text the full-screen editor has open
 * beside the agent, the mode the editor is in and, unless the person turned it
 * off, the selection. It goes in front of the message, in a block the panel
 * does not show (transcript.ts takes it off again when a conversation is read
 * back).
 *
 * The mode travels with every message, so every provider reads it here.
 * Whatever it says, the editor's own gate is what refuses a change (store.ts).
 */
import { useEditor } from "../store/editor";
import { useUi } from "../store/ui";
import { useDocs, docState } from "../store/docs";
import { docLabel } from "../app/files";
import { baseName } from "../app/os";
import { localize } from "../course/localize";
import { editorState } from "./editorTools";
import { thisGraphOf } from "../store/thisGraph";
import { responseKeys, testContextVars } from "../course/graphSettings";

export interface MessageContext {
  /** the block that goes in front of the message */
  block: string;
  /** the course on screen, which the conversation works on from this message */
  docId: string | null;
}

const VIEW = { canvas: "Graph", json: "EGF", preview: "Preview", "map-player": "Preview with map" } as const;

const MODE = {
  ask: "ask (each change to the course waits for the person's approval)",
  auto: "auto (changes to the course are applied without asking)",
  plan: "plan (nothing may change: present a plan and wait for the person to approve it)",
} as const;

/**
 * The selection on screen as the chip of the composer shows it, and the
 * conversation beside each message: "q1 · Quiz title", "q1, q2", "sm1 → q1".
 */
export function selectionLabel(): string | null {
  const s = useEditor.getState();
  if (!s.course) return null;
  if (s.selection.nodes.length > 1) return s.selection.nodes.join(", ");
  const id = s.selection.nodes[0];
  if (id) {
    const node = s.course.nodes.find((n) => n.id === id);
    const title = node ? localize(node.title, s.canvasLang).trim() : "";
    return title ? `${id} · ${title}` : id;
  }
  if (s.selection.edge !== null) {
    const edge = s.course.edges[s.selection.edge];
    return edge ? `${edge.from} → ${edge.to}` : null;
  }
  return null;
}

/**
 * The text the full-screen editor has open beside the agent, when it is open:
 * which node's field, in which language. "This text", "the paragraph above"
 * and the like mean that one, and a change to it shows up in the box at once.
 */
function openTextLine(): string | null {
  const ui = useUi.getState();
  if (ui.modal !== "content" || !ui.content) return null;
  const { path, kind, lang, node, shared } = ui.content;
  const field = (path.startsWith("node:") ? path.split("/").slice(1).join(".") : path.replace(/\//g, ".")) || path;
  const type = node ? useEditor.getState().course?.nodes.find((n) => n.id === node)?.type : undefined;
  const what = kind === "prompt" ? "the prompt the AI runs for each student" : `${kind === "html" ? "HTML" : "Markdown"} shown to the student`;
  const where = node ? `${node}${type ? ` (${type})` : ""}'s \`${field}\`` : `\`${field}\``;
  return `The person has the full-screen text editor open on ${where} — ${what} — ${shared ? "one text for every language" : `in language "${lang}"`}, and is writing in it right now. "This text" and the like mean that one; change it with edit_course as usual and the editor shows the change at once.`;
}

export function messageContext(withSelection: boolean, mode: "ask" | "auto" | "plan" = "ask"): MessageContext {
  const s = useEditor.getState();
  const lines: string[] = [];
  if (!s.course || !s.docId) {
    lines.push("No course is open in the editor.");
  } else {
    const d = editorState(s.docId).onScreen!;
    lines.push(
      `Course on screen: "${d.title || docLabel(s)}"${d.file ? ` — file ${baseName(d.file)}` : " — not saved to a file yet"}${d.unsavedChanges ? " (unsaved changes)" : ""} — languages ${d.languages.join(", ")} — ${d.nodes} nodes, ${d.edges} edges — ${d.errors} errors, ${d.warnings} warnings — view: ${VIEW[s.tab]}.`,
    );
    const others = useDocs.getState().order.filter((id) => id !== s.docId);
    if (others.length) lines.push(`Also open in other tabs: ${others.map((id) => `"${docLabel(docState(id)!)}"`).join(", ")}.`);
    if (withSelection) {
      const nodes = s.selection.nodes.map((id) => s.course!.nodes.find((n) => n.id === id)).filter((n) => !!n);
      if (nodes.length) lines.push(`Selected: ${nodes.map((n) => `${n.id} (${n.type}) "${localize(n.title, s.canvasLang)}"`).join("; ")}.`);
      else if (s.selection.edge !== null && s.course.edges[s.selection.edge]) {
        const e = s.course.edges[s.selection.edge];
        lines.push(`Selected: the edge ${s.selection.edge} (${e.from} → ${e.to}).`);
      } else lines.push("Nothing is selected.");
    }
    const open = openTextLine();
    if (open) lines.push(open);
    const ctx = Object.keys(testContextVars(thisGraphOf(s.docId).testContext));
    if (ctx.length)
      lines.push(
        `Keys of the test context (Settings ▸ This course), what the author's preview hands the course as the player's context: ${ctx.join(", ")}. A real player may provide other keys or none, so a node whose edges test a ctx. key needs an unconditional edge; no node produces them.`,
      );
    const answered = responseKeys(s.course, thisGraphOf(s.docId).testResponses).map((k) => k.key);
    if (answered.length)
      lines.push(
        `Keys of the actions' test responses, what the author's preview offers in place of each service: ${answered.join(", ")}. A real service may answer other fields or none, so every action needs an unconditional edge last.`,
      );
    const graph = thisGraphOf(s.docId).aiInstructions.trim();
    if (graph)
      lines.push(
        `The author's AI instructions for this course (Settings ▸ This course). Follow them for this course, unless they conflict with the rules of your instructions or with what the person asks in the conversation:\n<graph-instructions>\n${graph.slice(0, 20_000)}\n</graph-instructions>`,
      );
  }
  lines.push(`Mode: ${MODE[mode]}.`);
  return { block: `<editor-context>\n${lines.join("\n")}\n</editor-context>`, docId: s.docId };
}
