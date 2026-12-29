/**
 * The second bar, one for every view and always in the same order: the arrows that open and close the inspector; what
 * it shows (info, resources and, in the previews, the step on screen); and, at the end, the tools of the view, which
 * the view itself puts there (BarTools). All icons, each with its name in a tooltip; in the previews, the id of the step on screen too.
 */
import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { isPreviewTab, useEditor } from "../store/editor";
import { useUi } from "../store/ui";
import { usePreview } from "../preview/session";
import { shownNode } from "../preview/follow";
import { ClosePanelIcon, InfoIcon, NodeIcon, OpenPanelIcon, ResourcesIcon } from "../ui/icons";
import { openSidebar, useSidebarOpen } from "./sidebar";
import { Tool } from "./Tool";
import { t } from "../i18n";

const Slot = createContext<HTMLElement | null>(null);
export const BarSlot = Slot.Provider;

/** The tools of a view, at the end of the bar. */
export function BarTools({ children }: { children: ReactNode }) {
  const slot = useContext(Slot);
  return slot && createPortal(children, slot);
}

/** The course's info or its resources in the inspector, opened if need be, with nothing selected. */
export function showPart(part: "info" | "resources") {
  openSidebar(true);
  useEditor.getState().select({ nodes: [], edge: null });
  useUi.getState().setPart(part);
}

function showNode(id: string) {
  openSidebar(true);
  useUi.getState().setPart(null);
  useEditor.getState().select({ nodes: [id], edge: null });
}

/** The arrows that open and close the inspector: in this bar, and in the content editor, which covers it. */
export function InspectorToggle() {
  const open = useSidebarOpen();
  return <Tool id="sidebar" icon={open ? <ClosePanelIcon /> : <OpenPanelIcon />} label={t(open ? "bar.closeInspector" : "bar.openInspector")} onClick={() => openSidebar(!open)} />;
}

export function ViewBar({ slot }: { slot: (el: HTMLElement | null) => void }) {
  const open = useSidebarOpen();
  const tab = useEditor((s) => s.tab);
  const course = useEditor((s) => s.course);
  const selection = useEditor((s) => s.selection);
  const part = useUi((s) => s.part);
  const presenting = useUi((s) => s.presenting);
  const states = usePreview((s) => s.states);
  const screen = usePreview((s) => s.screen);
  const none = !selection.nodes.length && selection.edge === null;
  const shown = !open ? null : none ? (part ?? "info") : selection.nodes.length === 1 ? "node" : null;
  const step = shownNode({ states, screen });
  const node = course?.nodes.some((n) => n.id === step) ? step : null;
  return (
    <div className={`view-bar ${presenting ? "hidden" : ""}`} role="toolbar" aria-label={t("bar.label")}>
      <InspectorToggle />
      <Tool id="info" icon={<InfoIcon />} label={t("bar.info")} pressed={shown === "info"} onClick={() => showPart("info")} />
      <Tool id="resources" icon={<ResourcesIcon />} label={t("bar.resources")} pressed={shown === "resources"} onClick={() => showPart("resources")} />
      {isPreviewTab(tab) && (
        <Tool id="node" icon={<NodeIcon />} label={[t("bar.node"), node].filter(Boolean).join(" · ")} pressed={shown === "node"} disabled={!node} onClick={() => node && showNode(node)} />
      )}
      {isPreviewTab(tab) && node && <code className="view-bar-id">{node}</code>}
      <div className="view-bar-tools" ref={slot} />
    </div>
  );
}
