/**
 * What each open course carries besides the course itself (store/docs.ts), kept in its .egrx and never in the
 * course: the conversations of versions 2.19-2.20, kept whole, and Settings → This course. Keyed by the editor's tab id.
 */
import { create } from "zustand";
import type { GraphSettingsValues } from "../course/graphSettings";

export interface CourseExtras {
  legacyConversations?: Uint8Array;
  /** Settings → This course, as it is now */
  thisGraph?: GraphSettingsValues;
  /** …and as it was last saved (or opened): identity tells whether it changed */
  thisGraphSaved?: GraphSettingsValues;
}

interface ExtrasState {
  byDoc: Record<string, CourseExtras>;
}

export const useMedia = create<ExtrasState>()(() => ({ byDoc: {} }));

const EMPTY: CourseExtras = {};

export const extrasOf = (docId: string | null): CourseExtras => (docId && useMedia.getState().byDoc[docId]) || EMPTY;

export function setExtras(docId: string, patch: Partial<CourseExtras>) {
  useMedia.setState((s) => ({ byDoc: { ...s.byDoc, [docId]: { ...(s.byDoc[docId] ?? EMPTY), ...patch } } }));
}

/** Whether Settings → This course changed since the course was saved. */
export const extrasDirty = (docId: string): boolean => {
  const e = extrasOf(docId);
  return e.thisGraph !== e.thisGraphSaved;
};

export function forgetExtras(docId: string) {
  useMedia.setState((s) => {
    const { [docId]: _, ...rest } = s.byDoc;
    return { byDoc: rest };
  });
}
