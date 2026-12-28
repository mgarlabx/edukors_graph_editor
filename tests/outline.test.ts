/** The marks of the EGF view, and the least change that takes one text to another. */
import { describe, expect, it } from "vitest";
import { difference, outline } from "../src/json/outline";
import { stringify } from "../src/course/serialize";
import { loadSample, SAMPLES } from "./helpers";

describe("the outline of a course's text", () => {
  it("finds the names of the first level, the lines each takes, and where each node but the first begins", () => {
    const text = '{\n  "a": "x \\" {",\n  "nodes": [\n    {\n      "id": [1]\n    },\n    { "edges": 1 }\n  ],\n  "edges": []\n}\n';
    expect(outline(text)).toEqual({
      sections: [{ name: "a", from: 2, to: 2, column: 3 }, { name: "nodes", from: 3, to: 8, column: 3 }, { name: "edges", from: 9, to: 9, column: 3 }],
      nodes: [7],
    });
  });

  it("reads the samples, and a text still being written", () => {
    for (const { path } of SAMPLES) {
      const course = loadSample(path);
      const { sections, nodes } = outline(stringify(course));
      expect(sections.map((s) => s.name)).toEqual(Object.keys(course));
      expect(nodes).toHaveLength(course.nodes.length - 1);
    }
    expect(outline('{\n "info": {\n  "title": "x\n')).toEqual({ sections: [{ name: "info", from: 2, to: 4, column: 2 }], nodes: [] });
    for (const odd of ["", "}", "[", '"', "{]"]) expect(outline(odd).nodes).toEqual([]);
  });
});

describe("the difference between two texts", () => {
  it("is one stretch, and gives the other text", () => {
    for (const [a, b] of [["abc", "abc"], ["abc", "abXc"], ["aaa", "aa"], ["aa", "aaa"], ["", "x"], ["x", ""], ["one two", "one 2 two"]]) {
      const { from, to, text } = difference(a, b);
      expect(a.slice(0, from) + text + a.slice(to)).toBe(b);
    }
    expect(difference("one two three", "one 2 three")).toEqual({ from: 4, to: 7, text: "2" });
  });
});
