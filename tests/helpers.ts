import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The edukors_graph repository, by default next to this one: the reference the editor is held to. */
export const GRAPH = process.env.EDUKORS_GRAPH ?? join(__dirname, "..", "..", "edukors_graph");

export const PLAYER_SRC = join(GRAPH, "player/src");
export const hasReference = ["ai.php", "course.php", "validate.php"].every((f) => existsSync(join(PLAYER_SRC, f)));
export const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

export const SAMPLES = ["world-cats-1-mini", "world-cats-2-short", "world-cats-3-full"].map((slug) => ({
  slug,
  path: join(__dirname, "..", "samples", `${slug}-course.json`),
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const loadSample = (path: string): any => JSON.parse(readFileSync(path, "utf8"));

/** The errors and warnings the player's src/validate.php reports for a course. */
export const playerValidation = (course: unknown): { errors: string[]; warnings: string[] } =>
  JSON.parse(
    execFileSync("php", [join(__dirname, "php/validator.php"), PLAYER_SRC], {
      input: JSON.stringify(course),
      encoding: "utf8",
    }),
  );

export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/**
 * Nodes that show a saved value of the form `id` in every field that takes one, in two languages; each text also reads
 * the context and another form, which no rename of `id` may touch, and shows the key inside code.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const readers = (id: string): any[] => {
  const text = `{{STORAGE: ${id}.name}} \`{{STORAGE:${id}.name}}\` {{STORAGE: ctx.name}} {{STORAGE: f2.text}}`;
  const loc = () => [{ lang: "en", text: `Hi ${text}` }, { lang: "pt", text: `Olá ${text}` }];
  const options = () => [{ value: "a", label: loc() }, { value: "b", label: loc() }];
  return [
    { id: "sm90", type: "static-md", title: [], content: { item: loc() } },
    { id: "sh90", type: "static-html", title: [], content: { item: loc() } },
    { id: "sha90", type: "static-html-advanced", title: [], content: { html: `<p>${text}</p>` } },
    { id: "q90", type: "quiz", title: [], content: { items: [{ question: loc(), feedback: loc(), options: options() }] } },
    { id: "f90", type: "form", title: [], content: { instructions: loc(), items: [{ key: "k", type: "radio", label: loc(), options: options(), initial: text }] } },
    { id: "b90", type: "bool", title: [], content: { question: loc() } },
  ];
};
export const READERS = readers("f1").map((n) => n.id as string);

/** A course with those nodes, reading its form f1. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const withReaders = (course: any): any => {
  course.nodes.push(...readers("f1"));
  return course;
};
