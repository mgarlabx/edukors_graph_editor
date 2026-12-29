/**
 * Settings → This course for each open course: kept with it in its .egrx (store/extras.ts, course/egrx.ts), never in
 * the course, so an exported .egf never carries it. A change marks the course unsaved.
 *
 * The test responses go by the id of their action, and follow the node through the course's history
 * (followTestResponses): renamed, it takes its response along; deleted, the response waits, and comes back with the
 * node on undo; a new node that happens to get a freed id starts with none.
 */
import { useEditor } from "./editor";
import { extrasOf, setExtras, useMedia } from "./extras";
import { EMPTY_SETTINGS, sameSettings, type GraphSettingsValues } from "../course/graphSettings";
import type { Course, CourseNode } from "../schema/types";

export const thisGraphOf = (docId: string | null): GraphSettingsValues => {
  const value = (docId && extrasOf(docId).thisGraph) || EMPTY_SETTINGS;
  // A file of an earlier version has no test responses.
  return value.testResponses ? value : { ...value, testResponses: {} };
};

/** What is set for the course on screen. */
export const currentThisGraph = (): GraphSettingsValues => thisGraphOf(useEditor.getState().docId);

const NONE: Record<string, string> = {};

/** The settings of the course on screen, as a hook. */
export function useCurrentThisGraph(): GraphSettingsValues {
  const docId = useEditor((s) => s.docId);
  return useMedia((s) => (docId && s.byDoc[docId]?.thisGraph) || EMPTY_SETTINGS);
}

/** The test response of an action of the course on screen, as a hook: "" for none. */
export function useTestResponse(id: string): string {
  const docId = useEditor((s) => s.docId);
  return useMedia((s) => ((docId && s.byDoc[docId]?.thisGraph?.testResponses) || NONE)[id] ?? "");
}

function setFor(docId: string, patch: Partial<GraphSettingsValues>) {
  const now = thisGraphOf(docId);
  const next = { ...now, ...patch };
  if (sameSettings(next, now)) return;
  // Back to what was saved: the same object, so the course is no longer unsaved on its account.
  const saved = extrasOf(docId).thisGraphSaved ?? EMPTY_SETTINGS;
  setExtras(docId, { thisGraph: sameSettings(next, { ...EMPTY_SETTINGS, ...saved }) ? extrasOf(docId).thisGraphSaved : next });
}

export function setThisGraph(patch: Partial<GraphSettingsValues>) {
  const { docId } = useEditor.getState();
  if (docId) setFor(docId, patch);
}

/** The test response of an action of the course on screen; "" takes it away. */
export function setTestResponse(id: string, text: string) {
  const { docId } = useEditor.getState();
  if (!docId) return;
  const { [id]: _, ...rest } = thisGraphOf(docId).testResponses;
  setFor(docId, { testResponses: text.trim() ? { ...rest, [id]: text } : rest });
}

/** The responses of copied actions, given to their copies: `map` is old id → new id (course/ops.ts pasteNodes). */
export function copyTestResponses(map: Record<string, string>) {
  const { docId } = useEditor.getState();
  if (!docId) return;
  const responses = thisGraphOf(docId).testResponses;
  const copies = Object.fromEntries(Object.entries(map).filter(([from]) => responses[from] !== undefined).map(([from, to]) => [to, responses[from]]));
  if (Object.keys(copies).length) setFor(docId, { testResponses: { ...responses, ...copies } });
}

/** An action as it stands, whatever its id and place: what tells the same node when it comes back. */
const fingerprint = (node: CourseNode) => JSON.stringify({ type: node.type, title: node.title, content: node.content, section: node.section ?? 1 });

/** The responses of actions no longer in a course, per course, until the node comes back or the course is closed. */
const parked = new Map<string, Map<string, { fingerprint: string; text: string }[]>>();

/**
 * The test responses after the course changed from `before` to `after`: an action gone takes its response aside, with
 * what the node was; one that appears gets back the response put aside for the same node -- undo, redo, a rename --
 * and none if it is another node under a freed id.
 */
export function followResponses(
  docId: string,
  before: Course,
  after: Course,
  responses: Record<string, string>,
): Record<string, string> {
  const actions = (c: Course) => new Map((Array.isArray(c?.nodes) ? c.nodes : []).filter((n) => n?.type === "action").map((n) => [n.id, n]));
  const was = actions(before);
  const now = actions(after);
  const aside = parked.get(docId) ?? new Map<string, { fingerprint: string; text: string }[]>();
  const next = { ...responses };
  let changed = false;
  for (const [id, node] of was) {
    if (now.has(id) || next[id] === undefined) continue;
    const print = fingerprint(node);
    aside.set(print, [...(aside.get(print) ?? []), { fingerprint: print, text: next[id] }]);
    delete next[id];
    changed = true;
  }
  for (const [id, node] of now) {
    if (was.has(id)) continue;
    const print = fingerprint(node);
    const waiting = aside.get(print);
    // A node added under an id a deleted one had: never the old one's response.
    if (next[id] !== undefined && !waiting?.length) {
      delete next[id];
      changed = true;
    }
    if (!waiting?.length) continue;
    next[id] = waiting.pop()!.text;
    if (!waiting.length) aside.delete(print);
    changed = true;
  }
  // A response for an id no action has (written by hand in the file, or left behind): kept aside as nothing.
  for (const id of Object.keys(next))
    if (!now.has(id)) {
      delete next[id];
      changed = true;
    }
  parked.set(docId, aside);
  return changed ? next : responses;
}

/** Keeps the test responses with their actions through every change of the course on screen. */
export function followTestResponses(): () => void {
  return useEditor.subscribe((s, prev) => {
    if (!s.docId || s.docId !== prev.docId || !s.course || !prev.course || s.course === prev.course) return;
    const responses = thisGraphOf(s.docId).testResponses;
    const next = followResponses(s.docId, prev.course, s.course, responses);
    if (next !== responses) setFor(s.docId, { testResponses: next });
  });
}

/** A closed course's responses put aside, gone with it. */
export const forgetParkedResponses = (docId: string) => void parked.delete(docId);
