import { create } from "zustand";
import { useEditor } from "./editor";

export type ModalId = "prefs" | "languages" | "probe" | "help" | "about" | "content" | "update" | "state" | null;
export type HelpTab = "quick" | "full" | "terms";
export type BottomPanel = "problems" | null;
/** The inspector's tabs, the same for the course, a node and an edge: its data, what its type specifies, its extras. */
export type InspectorTab = "data" | "spec" | "extras";

/** A long text the full-screen editor has open (a node's content or prompt): a localized field, in one of its languages. */
export interface ContentTarget {
  path: string;
  kind: "markdown" | "html" | "prompt";
  lang: string;
  /** the field's name, for the title */
  label: string;
  /** the node the text belongs to */
  node?: string;
  /** one text for every language (the html of an advanced node): the language only changes how it is viewed */
  shared?: boolean;
}

interface UiState {
  modal: ModalId;
  prefsSection:"app"|"agent";
  openPrefs(section?:"app"|"agent"):void;
  probeNode: string | null;
  /** what the content editor ("content") edits */
  content: ContentTarget | null;
  /** the tab Help opens on */
  helpTab: HelpTab;
  bottom: BottomPanel;
  /** the node whose problems alone the problems panel shows (its badge was clicked); null: all of them */
  problemsNode: string | null;
  /** Opens the problems panel on one node's problems; null shows them all again. */
  showProblemsOf(node: string | null): void;
  /** the AI agent, at the right end of the window, beside whatever else is open */
  agent: boolean;
  /** the inspector, at the right of the stage; hidden, the stage takes its width */
  inspector: boolean;
  /** the preview's side panel (calls, state, path, console); hidden, the player takes its width */
  previewSide: boolean;
  /** the preview alone on screen, in full screen: no toolbar, tabs, bar or panels (app/present.ts) */
  presenting: boolean;
  /** what the bar asked the inspector to show with nothing selected; null: nobody asked, and it shows the info */
  part: "info" | "resources" | null;
  setPart(part: "info" | "resources" | null): void;
  /** the inspector's tab, kept as the selection changes */
  inspectorTab: InspectorTab;
  setInspectorTab(tab: InspectorTab): void;
  open(modal: ModalId, probeNode?: string): void;
  /** Opens Help on one of its tabs. */
  openHelp(tab?: HelpTab): void;
  /** Opens a text in the full-screen editor. */
  openContent(target: ContentTarget): void;
  /** The language the full-screen editor is showing, as the person changes it (the agent is told it). */
  setContentLang(lang: string): void;
  close(): void;
  toggleBottom(panel: Exclude<BottomPanel, null>): void;
  toggleAgent(open?: boolean): void;
  /** Opens or closes the panel beside the stage: the preview's on the preview, else the inspector. The agent has its own button. */
  toggleSidebar(preview?: boolean): void;
  setPresenting(on: boolean): void;
}

export const useUi = create<UiState>()((set) => ({
  modal: null,
  prefsSection:"app",
  openPrefs:(prefsSection="app")=>set({modal:"prefs",prefsSection}),
  probeNode: null,
  content: null,
  helpTab: "quick",
  bottom: null,
  problemsNode: null,
  showProblemsOf: (node) => set(node ? { problemsNode: node, bottom: "problems" } : { problemsNode: null }),
  agent: false,
  inspector: false,
  // The preview's panel (calls, state, path, console) starts closed; its button in the preview bar opens it.
  previewSide: false,
  presenting: false,
  part: null,
  setPart: (part) => set({ part }),
  inspectorTab: "data",
  setInspectorTab: (inspectorTab) => set({ inspectorTab }),
  open: (modal, probeNode) => set({ modal, probeNode: probeNode ?? null, helpTab: "quick" }),
  openHelp: (tab = "quick") => set({ modal: "help", helpTab: tab }),
  openContent: (content) => set({ modal: "content", content }),
  setContentLang: (lang) => set((s) => (s.content && s.content.lang !== lang ? { content: { ...s.content, lang } } : {})),
  close: () => set({ modal: null }),
  toggleBottom: (panel) => set((s) => ({ bottom: s.bottom === panel ? null : panel })),
  toggleAgent: (open) => set((s) => ({ agent: open ?? !s.agent })),
  toggleSidebar: (preview = false) => set((s) => (preview ? { previewSide: !s.previewSide } : { inspector: !s.inspector })),
  setPresenting: (presenting) => set({ presenting }),
}));

// Something picked, or another course on screen, takes the place of what the bar had asked for.
useEditor.subscribe((s, before) => {
  const picked = s.selection !== before.selection && (s.selection.nodes.length > 0 || s.selection.edge !== null);
  if ((picked || s.docId !== before.docId) && useUi.getState().part !== null) useUi.setState({ part: null });
});
