/** Aligning and distributing nodes on the map (canvas/align.ts). */
import { describe, expect, it } from "vitest";
import { arrange } from "../src/canvas/align";

describe("arrange", () => {
  const boxes = [
    { id: "a", x: 0, y: 0, width: 100, height: 50 },
    { id: "b", x: 300, y: 40, width: 50, height: 100 },
    { id: "c", x: 150, y: 200, width: 100, height: 20 },
  ];

  it("aligns on the selection's edges and centers", () => {
    expect(arrange(boxes, "top")).toEqual({ a: { x: 0, y: 0 }, b: { x: 300, y: 0 }, c: { x: 150, y: 0 } });
    expect(arrange(boxes, "bottom").b).toEqual({ x: 300, y: 120 });
    expect(arrange(boxes, "middle").c).toEqual({ x: 150, y: 100 });
    expect(arrange(boxes, "left").b).toEqual({ x: 0, y: 40 });
    expect(arrange(boxes, "right").a).toEqual({ x: 250, y: 0 });
    expect(arrange(boxes, "center").b).toEqual({ x: 150, y: 40 });
  });

  it("distributes with equal gaps, the ends staying put", () => {
    expect(arrange(boxes, "distribute-h")).toEqual({ a: { x: 0, y: 0 }, c: { x: 150, y: 200 }, b: { x: 300, y: 40 } });
    const v = arrange(boxes, "distribute-v");
    expect(v.a).toEqual({ x: 0, y: 0 });
    expect(v.c).toEqual({ x: 150, y: 200 });
    expect(v.b.y).toBe(75);
  });

  it("does nothing with fewer than two nodes", () => {
    expect(arrange(boxes.slice(0, 1), "top")).toEqual({});
  });
});

