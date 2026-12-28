/**
 * The fields of a node, outside the body of an advanced HTML node, that show the student a saved value through {{STORAGE: key}}. One
 * list for the validator, which checks the keys they read (validate/rules.ts), and for renaming and pasting nodes,
 * which point them at the new ids (ops.ts): a field that comes to accept {{STORAGE}} goes in here, and both follow.
 *
 * The editor opens courses with errors, so nothing about the content is taken for granted.
 */
type Dict = Record<string, unknown>;

export interface SavedValueField {
  /** From the node's content: 'items[0].options[1].label'. */
  path: string;
  /** The object that has the field, and the field's name in it: what it takes to write it back. */
  holder: Dict;
  field: string;
  /** What a form field starts from: one plain text for every language, with rules of its own in the validator. */
  initial?: true;
}

const isDict = (v: unknown): v is Dict => !!v && typeof v === "object" && !Array.isArray(v);

export function savedValueFields(node: { type?: unknown; content?: unknown }): SavedValueField[] {
  const content = node.content;
  if (!isDict(content)) return [];
  const out: SavedValueField[] = [];
  const add = (path: string, holder: Dict, field: string) => {
    if (field in holder) out.push({ path: path + field, holder, field });
  };
  const each = (list: unknown, visit: (entry: Dict, i: number) => void) => {
    if (Array.isArray(list)) list.forEach((entry, i) => isDict(entry) && visit(entry, i));
  };
  const options = (item: Dict, at: string) => each(item.options, (option, j) => add(`${at}options[${j}].`, option, "label"));
  switch (node.type) {
    case "static-md":
    case "static-html":
      add("", content, "item");
      break;
    case "quiz":
      each(content.items, (question, i) => {
        const at = `items[${i}].`;
        add(at, question, "question");
        add(at, question, "feedback");
        options(question, at);
      });
      break;
    case "form":
      add("", content, "instructions");
      each(content.items, (field, i) => {
        const at = `items[${i}].`;
        add(at, field, "label");
        options(field, at);
        if (typeof field.initial === "string") out.push({ path: `${at}initial`, holder: field, field: "initial", initial: true });
      });
      break;
    case "bool":
      add("", content, "question");
      break;
  }
  return out;
}
