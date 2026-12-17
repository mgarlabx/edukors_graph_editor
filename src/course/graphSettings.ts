/**
 * Settings → This graph: what the editor keeps about one graph, never written into the course: the AI instructions,
 * what the editor's AI assistant is told about this graph, besides the person's preferences.
 * Saved in the .egrx beside the course, never in it (course/egrx.ts, store/thisGraph.ts); here, what they mean.
 */
import type { Course } from "../schema/types";

export interface GraphSettingsValues {
  aiInstructions: string;
}

export const EMPTY_SETTINGS: GraphSettingsValues = { aiInstructions: "" };

/** The node the player starts at, as the player finds it. */
export function firstNodeId(course: Course): string | null {
  const ids = (course.nodes ?? []).map((n) => n.id);
  const start = course.info?.start;
  if (start && ids.includes(start)) return start;
  const targets = new Set((course.edges ?? []).map((e) => e.to));
  return ids.find((id) => !targets.has(id)) ?? ids[0] ?? null;
}
