/**
 * The inspector follows the preview: while the preview (alone or with the map)
 * is the view on screen, it shows the node the player shows, and the course's
 * info on the cover. Info or Resources asked for in the bar stay until the
 * author asks for the node.
 */
import { openSidebar } from "../common/sidebar";
import { isPreviewTab, useEditor } from "../store/editor";
import { useUi } from "../store/ui";
import { currentState, usePreview, type PlayerState, type Screen } from "./session";

/** The node the player shows: the student's, or the earlier one they review; none on the cover or at the end. */
export function shownNode(s: { states: PlayerState[]; screen: Screen }): string | null {
  const state = currentState(s);
  return state && !s.screen.cover ? (s.screen.reviewing ?? state.currentId) : null;
}

/** Whether the preview is on screen, with the course the editor has: between two, it may still be the one before's. */
const isShown = () => {
  const { tab, docId } = useEditor.getState();
  return isPreviewTab(tab) && usePreview.getState().doc === docId;
};

/** The cover has just come on screen: the inspector goes back to the info, whatever it showed. */
export function onCover() {
  if (!isShown() || !usePreview.getState().screen.cover) return;
  const { selection, select } = useEditor.getState();
  useUi.getState().setPart(null);
  if (selection.nodes.length || selection.edge !== null) select({ nodes: [], edge: null });
}

/**
 * Selects the node on screen, whatever was selected before, and whether or not
 * the sidebar is open, so it opens on the right node. In the other views the
 * selection is the author's; a node the edited course no longer has is left out.
 */
export function followPreview() {
  if (!isShown() || useUi.getState().part !== null) return;
  const { course, selection, select } = useEditor.getState();
  const id = shownNode(usePreview.getState());
  if (!id || !course?.nodes.some((n) => n.id === id)) return;
  if (selection.edge === null && selection.nodes.length === 1 && selection.nodes[0] === id) return;
  select({ nodes: [id], edge: null });
}

/**
 * A step clicked on the map beside the player: the Map view, with that step selected and the inspector open.
 * One the edited course no longer has is left alone.
 */
export function openOnMap(id: string) {
  if (!isShown()) return;
  const { course, reveal } = useEditor.getState();
  if (!course?.nodes.some((n) => n.id === id)) return;
  useUi.getState().setPart(null);
  openSidebar(true);
  reveal({ node: id });
}
