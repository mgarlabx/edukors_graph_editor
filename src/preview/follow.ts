/**
 * The inspector follows the preview: while the preview (alone or with the map)
 * is the view on screen, the node selected is the one the player shows.
 */
import { isPreviewTab, useEditor } from "../store/editor";
import { currentState, usePreview, type PlayerState, type Screen } from "./session";

/** The node the player shows: the student's, or the earlier one they review; none on the cover or at the end. */
export function shownNode(s: { states: PlayerState[]; screen: Screen }): string | null {
  const state = currentState(s);
  return state && !s.screen.cover ? (s.screen.reviewing ?? state.currentId) : null;
}

/**
 * Selects the node on screen, whatever was selected before, and whether or not
 * the sidebar is open, so it opens on the right node. In the other views the
 * selection is the author's; a node the edited course no longer has is left out.
 */
export function followPreview() {
  const { tab, docId, course, selection, select } = useEditor.getState();
  const preview = usePreview.getState();
  // Between two courses, the preview may still be the one before's.
  if (!isPreviewTab(tab) || preview.doc !== docId) return;
  const id = shownNode(preview);
  if (!id || !course?.nodes.some((n) => n.id === id)) return;
  if (selection.edge === null && selection.nodes.length === 1 && selection.nodes[0] === id) return;
  select({ nodes: [id], edge: null });
}
