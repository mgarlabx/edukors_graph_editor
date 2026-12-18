/**
 * The 'initial' of a form field (schema formField.initial): what the validator accepts and refuses, in the schema
 * layer and in the rules -- a whole {{STORAGE: key}}, a key some node before the form produces, never the form's own,
 * and on a field with options a literal that names its options.
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { validateRules } from "../src/validate/rules";
import { diagnose } from "../src/validate";
import { GRAPH } from "./helpers";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type C = any;

// sm1 → (sm2 | sm3) → f1 (cat, a text-line) → f2 (reason, a text-area) → sm4
const SAMPLE = join(GRAPH, "samples", "02_09_context.egf");
const hasSample = existsSync(SAMPLE);
const sample = (): C => JSON.parse(readFileSync(SAMPLE, "utf8"));
const field = (course: C, id: string) => course.nodes.find((n: C) => n.id === id).content.items[0];
const label = (text: string) => [{ lang: "en", text }, { lang: "pt", text }];
const errors = (course: C) => validateRules(course).issues.filter((i) => i.level === "error").map((i) => i.code);
// Both layers together, the schema's and the rules', as the Problems panel shows them.
const allErrors = (course: C) => diagnose(course).issues.filter((i) => i.level === "error");

/** f2 gains a field with options: 'pace', a radio, or 'topics', a check. */
const withOptions = (type: "radio" | "check", initial: string): C => {
  const course = sample();
  course.nodes.find((n: C) => n.id === "f2").content.items.push({
    key: "pace",
    type,
    label: label("Pace"),
    options: [
      { value: "slow", label: label("Slow") },
      { value: "fast", label: label("Fast") },
    ],
    initial,
  });
  return course;
};

describe("the initial of a form field", () => {
  it.runIf(hasSample)("is accepted from a key before the form, from the context, or as a literal", () => {
    for (const initial of ["{{STORAGE: f1.cat}}", "{{ STORAGE: ctx.name }}", "I chose {{STORAGE: f1.cat}} because ", "", "plain text"]) {
      const course = sample();
      field(course, "f2").initial = initial;
      expect(diagnose(course).issues.filter((i) => i.level === "error"), initial).toEqual([]);
    }
  });

  it.runIf(hasSample)("is a text, with only whole {{STORAGE: key}} references", () => {
    const number = sample();
    field(number, "f2").initial = 3;
    expect(allErrors(number)).not.toEqual([]);
    expect(errors(number)).toContain("rule.text");
    for (const broken of ["{{STORAGE: nothing}}", "{{STORAGE:f1.cat", "{{storage: f1.cat}}x{{STORAGE f1.cat}}"]) {
      const course = sample();
      field(course, "f2").initial = broken;
      expect(errors(course), broken).toContain("rule.initial-storage");
      expect(allErrors(course), broken).not.toEqual([]);
    }
  });

  it.runIf(hasSample)("never reads the form's own answers", () => {
    const course = sample();
    field(course, "f2").initial = "{{STORAGE: f2.reason}}";
    expect(errors(course)).toContain("rule.initial-own");
  });

  it.runIf(hasSample)("reads only a key some node produces before the form", () => {
    const unknown = sample();
    field(unknown, "f2").initial = "{{STORAGE: f1.nothing}}";
    expect(errors(unknown)).toContain("rule.initial-unproduced");
    const later = sample();
    field(later, "f1").initial = "{{STORAGE: f2.reason}}";
    expect(errors(later)).toContain("rule.initial-not-upstream");
  });

  it.runIf(hasSample)("on a field with options, names its options when written as a literal", () => {
    expect(errors(withOptions("radio", "fast"))).not.toContain("rule.initial-option");
    expect(errors(withOptions("radio", " fast "))).not.toContain("rule.initial-option");
    expect(errors(withOptions("radio", "medium"))).toContain("rule.initial-option");
    expect(errors(withOptions("radio", "slow, fast"))).toContain("rule.initial-option");
    expect(errors(withOptions("check", "slow, fast"))).not.toContain("rule.initial-option");
    expect(errors(withOptions("check", "slow,medium"))).toContain("rule.initial-option");
    // A value that comes from a key can only be matched when the form is shown.
    expect(errors(withOptions("radio", "{{STORAGE: f1.cat}}"))).not.toContain("rule.initial-option");
  });
});

/** FormView.initialValue, taken out of the editor's own player, with Ai.resolve as it is there. */
const playerInitial = (() => {
  const html = readFileSync(join(__dirname, "..", "assets", "course_player.html"), "utf8");
  const slice = (from: string, to: string) => {
    const start = html.indexOf(from);
    const end = html.indexOf(to, start);
    if (start === -1 || end === -1) throw new Error(`${from} not found in assets/course_player.html`);
    return html.slice(start, end);
  };
  const resolve = slice("static resolve(e,t={})", "async#S(").replace(/^static resolve/, "resolve");
  const initial = slice("static initialValue(", "get isReady(){return this.items").replace(/^static initialValue/, "function initialValue");
  return new Function(`const Ai = { ${resolve} }; ${initial}; return initialValue;`)() as (field: C, vars: Record<string, unknown>) => unknown;
})();

describe("the preview player", () => {
  const vars = { "f1.cat": "Snow leopard", "f1.multi": "one\ntwo", "ctx.name": "Ana", "f1.pace": "fast", "f1.list": ["slow", "fast"] };
  const opts = [{ value: "slow" }, { value: "fast" }];

  it("starts a text field from 'initial', resolved once against what is saved", () => {
    expect(playerInitial({ type: "text-line", initial: "Hi {{STORAGE: ctx.name}}, {{ STORAGE: f1.cat }}" }, vars)).toBe("Hi Ana, Snow leopard");
    expect(playerInitial({ type: "text-line", initial: "{{STORAGE: f1.multi}}" }, vars)).toBe("one two");
    expect(playerInitial({ type: "text-area", initial: "{{STORAGE: f1.multi}}" }, vars)).toBe("one\ntwo");
    expect(playerInitial({ type: "text-area", initial: "[{{STORAGE: f9.none}}]" }, vars)).toBe("[]");
    expect(playerInitial({ type: "text-line", initial: "{{STORAGE: f1.list}}" }, vars)).toBe("slow, fast");
    expect(playerInitial({ type: "text-line", initial: "{{STORAGE: f1.x}}" }, { "f1.x": "{{STORAGE: ctx.name}}" })).toBe("{{STORAGE: ctx.name}}");
    expect(playerInitial({ type: "text-line" }, vars)).toBe("");
  });

  it("picks the options 'initial' names, and nothing else", () => {
    expect(playerInitial({ type: "radio", options: opts, initial: " fast " }, vars)).toBe("fast");
    expect(playerInitial({ type: "select", options: opts, initial: "{{STORAGE: f1.pace}}" }, vars)).toBe("fast");
    expect(playerInitial({ type: "radio", options: opts, initial: "{{STORAGE: f1.cat}}" }, vars)).toBe("");
    expect(playerInitial({ type: "check", options: opts, initial: "{{STORAGE: f1.list}}" }, vars)).toEqual(["slow", "fast"]);
    expect(playerInitial({ type: "check", options: opts, initial: "fast, medium" }, vars)).toEqual(["fast"]);
    expect(playerInitial({ type: "check", options: opts }, vars)).toEqual([]);
  });
});
