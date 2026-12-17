/**
 * Settings → This graph for each open course: kept with it in its .egrx (store/extras.ts, course/egrx.ts), never in
 * the course, so an exported .egf never carries it. A change marks the course unsaved.
 */
import { useEditor } from "./editor";
import { extrasOf, setExtras, useMedia } from "./extras";
import { EMPTY_SETTINGS, type GraphSettingsValues } from "../course/graphSettings";

export const thisGraphOf = (docId: string | null): GraphSettingsValues => (docId && extrasOf(docId).thisGraph) || EMPTY_SETTINGS;

/** What is set for the course on screen. */
export const currentThisGraph = (): GraphSettingsValues => thisGraphOf(useEditor.getState().docId);

/** The settings of the course on screen, as a hook. */
export function useCurrentThisGraph(): GraphSettingsValues {
  const docId = useEditor((s) => s.docId);
  return useMedia((s) => (docId && s.byDoc[docId]?.thisGraph) || EMPTY_SETTINGS);
}

export function setThisGraph(patch: Partial<GraphSettingsValues>) {
  const { docId } = useEditor.getState();
  if (!docId) return;
  const now = thisGraphOf(docId);
  const next = { ...now, ...patch };
  if (next.aiInstructions === now.aiInstructions && next.testContext === now.testContext) return;
  // Back to what was saved: the same object, so the course is no longer unsaved on its account.
  const saved = extrasOf(docId).thisGraphSaved ?? EMPTY_SETTINGS;
  const same = next.aiInstructions === saved.aiInstructions && next.testContext === saved.testContext;
  setExtras(docId, { thisGraph: same ? extrasOf(docId).thisGraphSaved : next });
}
