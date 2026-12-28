/**
 * What the other side of an advanced HTML node's body had. The body is `html` or `template`, never both: going from one
 * to the other keeps the one left here while the course is open, so coming back finds it. Never saved with the course.
 */
import { useEditor } from "../store/editor";

export interface Kept {
  html?: string;
  template?: string;
}

const kept = new Map<string, Map<string, Kept>>();

export const bodyOf = (doc: string | null, node: string): Kept => kept.get(doc ?? "")?.get(node) ?? {};

export function keepBody(doc: string | null, node: string, more: Kept) {
  const nodes = kept.get(doc ?? "") ?? new Map<string, Kept>();
  nodes.set(node, { ...nodes.get(node), ...more });
  kept.set(doc ?? "", nodes);
}

/** A node about to take another id: what was kept goes along. */
export function carryBody(doc: string | null, from: string, to: string) {
  const own = kept.get(doc ?? "")?.get(from);
  if (own) kept.get(doc ?? "")!.set(to, own);
}

/** The course was closed. */
export const forgetBodies = (doc: string) => void kept.delete(doc);

// A node that is gone leaves nothing behind for the next one to have its id.
useEditor.subscribe((s, before) => {
  const nodes = s.course !== before.course && s.docId === before.docId && kept.get(s.docId ?? "");
  if (!nodes || !s.course) return;
  const ids = new Set((Array.isArray(s.course.nodes) ? s.course.nodes : []).map((n) => n?.id));
  for (const id of nodes.keys()) if (!ids.has(id)) nodes.delete(id);
});

/** `html` or `template` where the body of the content is, in place of what was there. */
export function withBody(content: Record<string, unknown>, name: "html" | "template", value: string): Record<string, unknown> {
  const isBody = ([key]: [string, unknown]) => key === "html" || key === "template";
  const entries = Object.entries(content);
  const at = Math.max(0, entries.findIndex(isBody));
  const others = entries.filter((e) => !isBody(e));
  return Object.fromEntries([...others.slice(0, at), [name, value], ...others.slice(at)]);
}
