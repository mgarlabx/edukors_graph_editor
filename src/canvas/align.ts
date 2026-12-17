/**
 * Aligning and distributing the nodes picked on the map, by their boxes: lined up on the selection's top, middle or
 * bottom, its left, center or right; or spread so that the gaps between them are equal, the two at the ends staying put.
 */
import type { Position } from "../store/layout";

export type AlignOp = "top" | "middle" | "bottom" | "left" | "center" | "right" | "distribute-h" | "distribute-v";

export interface Box {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const round = (n: number) => Math.round(n);

export function arrange(boxes: Box[], op: AlignOp): Record<string, Position> {
  const moves: Record<string, Position> = {};
  if (boxes.length < 2) return moves;
  const left = Math.min(...boxes.map((b) => b.x));
  const right = Math.max(...boxes.map((b) => b.x + b.width));
  const top = Math.min(...boxes.map((b) => b.y));
  const bottom = Math.max(...boxes.map((b) => b.y + b.height));
  const put = (b: Box, x: number, y: number) => (moves[b.id] = { x: round(x), y: round(y) });

  switch (op) {
    case "top":
      for (const b of boxes) put(b, b.x, top);
      break;
    case "middle":
      for (const b of boxes) put(b, b.x, (top + bottom) / 2 - b.height / 2);
      break;
    case "bottom":
      for (const b of boxes) put(b, b.x, bottom - b.height);
      break;
    case "left":
      for (const b of boxes) put(b, left, b.y);
      break;
    case "center":
      for (const b of boxes) put(b, (left + right) / 2 - b.width / 2, b.y);
      break;
    case "right":
      for (const b of boxes) put(b, right - b.width, b.y);
      break;
    case "distribute-h": {
      const sorted = [...boxes].sort((a, b) => a.x + a.width / 2 - (b.x + b.width / 2));
      const gap = (right - left - sorted.reduce((s, b) => s + b.width, 0)) / (sorted.length - 1);
      let x = left;
      for (const b of sorted) {
        put(b, x, b.y);
        x += b.width + gap;
      }
      break;
    }
    case "distribute-v": {
      const sorted = [...boxes].sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2));
      const gap = (bottom - top - sorted.reduce((s, b) => s + b.height, 0)) / (sorted.length - 1);
      let y = top;
      for (const b of sorted) {
        put(b, b.x, y);
        y += b.height + gap;
      }
      break;
    }
  }
  return moves;
}
