/** The inspector shows the node the preview shows, however the selection got away from it. */
import { beforeEach, describe, expect, it } from "vitest";
import { useEditor } from "../src/store/editor";
import { dropDoc, openDoc, useDocs } from "../src/store/docs";
import { usePreview } from "../src/preview/session";
import { useUi } from "../src/store/ui";
import { followPreview, onCover, shownNode } from "../src/preview/follow";
import type { Course } from "../src/schema/types";
import { clone, loadSample, SAMPLES } from "./helpers";

const editor = () => useEditor.getState();
const course = (): Course => clone(loadSample(SAMPLES[2].path));
const stand = (currentId: string | null, history: string[] = []) => usePreview.getState().record({ lang: "en", currentId, history, vars: {}, answers: {} }, null);
let a: string, b: string;

beforeEach(() => {
  for (const id of [...useDocs.getState().order]) dropDoc(id);
  openDoc(course(), { path: null, saved: true });
  [a, b] = editor().course!.nodes.map((n) => n.id);
  editor().setTab("preview");
  stand(b, [a]);
  usePreview.getState().setScreen({ cover: false, reviewing: null });
});

describe("the inspector follows the preview", () => {
  it("shows the info on the cover, whatever it showed before, and what is asked for there stays", () => {
    editor().select({ nodes: [a], edge: null });
    useUi.getState().setPart("resources");
    usePreview.getState().setScreen({ cover: true, reviewing: null });
    onCover();
    followPreview();
    expect(editor().selection).toEqual({ nodes: [], edge: null });
    expect(useUi.getState().part).toBeNull();
    useUi.getState().setPart("resources");
    followPreview();
    expect(useUi.getState().part).toBe("resources");
  });

  it("leaves the info or the resources asked for in the bar until a node is picked", () => {
    editor().select({ nodes: [], edge: null });
    useUi.getState().setPart("info");
    followPreview();
    expect(editor().selection.nodes).toEqual([]);
    editor().select({ nodes: [b], edge: null });
    expect(useUi.getState().part).toBeNull();
    stand(a, []);
    followPreview();
    expect(editor().selection.nodes).toEqual([a]);
  });

  it("in both views, from another node, several, an edge or the course", () => {
    for (const tab of ["preview", "map-player"] as const)
      for (const selection of [{ nodes: [a], edge: null }, { nodes: [a, b], edge: null }, { nodes: [], edge: 0 }, { nodes: [], edge: null }]) {
        editor().setTab(tab);
        editor().select(selection);
        followPreview();
        expect(editor().selection).toEqual({ nodes: [b], edge: null });
      }
  });

  it("shows an earlier step under review", () => {
    usePreview.getState().setScreen({ cover: false, reviewing: a });
    followPreview();
    expect(editor().selection.nodes).toEqual([a]);
  });

  it("leaves the selection alone in the other views, and catches up on the way back", () => {
    editor().setTab("canvas");
    editor().select({ nodes: [a], edge: null });
    followPreview();
    expect(editor().selection.nodes).toEqual([a]);
    editor().setTab("preview");
    followPreview();
    expect(editor().selection.nodes).toEqual([b]);
  });

  it("has nothing to follow on the cover, at the end, or on a node no longer in the course", () => {
    editor().select({ nodes: [a], edge: null });
    usePreview.getState().setScreen({ cover: true, reviewing: null });
    expect(shownNode(usePreview.getState())).toBeNull();
    followPreview();
    usePreview.getState().setScreen({ cover: false, reviewing: null });
    stand(null);
    followPreview();
    stand("sm999");
    followPreview();
    expect(editor().selection.nodes).toEqual([a]);
  });

  it("does not take another course's preview for this one's", () => {
    editor().select({ nodes: [a], edge: null });
    usePreview.setState({ doc: "another" });
    followPreview();
    expect(editor().selection.nodes).toEqual([a]);
  });

  it("selecting again the node on screen changes nothing", () => {
    followPreview();
    const before = editor().selection;
    followPreview();
    expect(editor().selection).toBe(before);
  });
});
