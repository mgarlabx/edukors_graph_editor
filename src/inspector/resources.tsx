/**
 * The inspector's forms for the shared resources: an advanced HTML node, whose body is one for every language, with its
 * own messages, and the course's dictionaries of messages, templates, styles, scripts and assets. Every group goes by
 * the name of its field in the EGF, in every language, and starts closed.
 */
import { useMemo, useState, type ReactNode } from "react";
import { courseLangs, useEditor } from "../store/editor";
import { composeHtml, escapeHtml, mediaType, own, type Messages, type ResourceSet, type Scope } from "../course/resources";
import { messagesInOrder, RESOURCE_ID, resourcesOf } from "../validate/resources";
import { withText } from "../course/localize";
import type { Course, CourseNode, Loc } from "../schema/types";
import { tip } from "../schema/describe";
import { AutoTextarea, Field, IconButton } from "../ui/controls";
import { confirm, notify, prompt } from "../ui/dialogs";
import { EditIcon, TrashIcon } from "../ui/icons";
import { messageRenameProblem, messageUses, renameClashes, renameMessage, renameResource, resourceUses } from "../course/ops";
import { useFrameDoc } from "../app/frames";
import { FoldGroup, Group, useFolds, useNodeEdit } from "./common";
import { move, RowTools, SharedHtml } from "./fields";
import { bodyOf, keepBody, withBody } from "./bodies";
import { STORAGE_PILL_CSS, storagePills } from "./markup";
import { t } from "../i18n";

/** The language on screen, when the course has it, and the course's source. */
function useLangs() {
  const course = useEditor((s) => s.course)!;
  const shown = useEditor((s) => s.canvasLang);
  const langs = courseLangs(course);
  return { langs, source: langs[0], active: langs.includes(shown) ? shown : langs[0] };
}

/** A name to add to a dictionary: the button waits for one that is well formed and free. */
function AddName({ taken, label, onAdd }: { taken: string[]; label: string; onAdd: (id: string) => void }) {
  const [name, setName] = useState("");
  const ok = RESOURCE_ID.test(name) && !taken.includes(name);
  const add = () => {
    if (!ok) return;
    onAdd(name);
    setName("");
  };
  return (
    <div className="row">
      <input
        className={`input mono grow ${name && !ok ? "is-invalid" : ""}`}
        value={name}
        placeholder={t("res.name")}
        aria-label={`${label}: ${t("res.name")}`}
        onChange={(e) => setName(e.target.value.trim())}
        onKeyDown={(e) => e.key === "Enter" && add()}
      />
      <button className="btn btn-small" disabled={!ok} onClick={add}>
        + {t("insp.add", { what: label })}
      </button>
    </div>
  );
}

interface ItemActions {
  onRename: (id: string) => void;
  onRemove: (id: string) => void;
}

/** Rename and remove, beside an item's name. In the line that folds the item, a click on them does not fold it. */
const ItemTools = ({ id, onRename, onRemove }: ItemActions & { id: string }) => (
  <span className="field-actions" onClick={(e) => e.preventDefault()}>
    <IconButton title={t("insp.rename")} onClick={() => onRename(id)}>
      <EditIcon size={15} />
    </IconButton>
    <IconButton title={t("insp.remove")} className="danger" onClick={() => onRemove(id)}>
      <TrashIcon size={15} />
    </IconButton>
  </span>
);

const listed = (places: string[]) => places.join(", ");

/** Asks for another name; `clashes` says where a free name would still be mistaken for another message. Null: no change. */
async function askName(id: string, taken: string[], clashes: (name: string) => string[]): Promise<string | null> {
  const name = await prompt(t("insp.rename"), t("res.name"), id, undefined, (typed) => {
    const next = typed.trim();
    if (next === id) return null;
    if (!RESOURCE_ID.test(next) || taken.includes(next)) return t("res.badName");
    const places = clashes(next);
    return places.length ? t("res.nameClash", { name: next, places: listed(places) }) : null;
  });
  return name === null || name.trim() === id ? null : name.trim();
}

/** One nothing uses goes at once; for the others, says where they are used first. */
const askRemove = async (id: string, places: string[]) =>
  !places.length || confirm(t("res.removeUsed", { name: id, places: listed(places) }), t("res.removeTitle", { name: id }), t("insp.remove"), true);

/**
 * A dictionary of messages, each written in the language on screen. Clearing a translation takes its entry away, so the
 * student sees the source's text again; an entry kept empty would show nothing. `order`: another order to show them in.
 */
function MessagesEditor({ messages, order, edit, ...actions }: ItemActions & { messages: Messages; order?: [string, unknown][]; edit: (change: (messages: Messages) => void, label: string) => void }) {
  const { langs, source, active } = useLangs();
  return (
    <>
      {(order ?? Object.entries(messages)).map(([id, list]) => {
        const entries: Loc = Array.isArray(list) ? list : [];
        const textOf = (lang: string) => entries.find((e) => e?.lang === lang)?.text;
        const value = textOf(active);
        return (
          <Field
            key={id}
            label={
              <>
                <code>{id}</code> {langs.length > 1 && <span className={`lang-mark ${active === source ? "" : "is-translation"}`}>{active}</span>}
              </>
            }
            actions={<ItemTools id={id} {...actions} />}
          >
            <AutoTextarea
              className={value === undefined ? "is-empty" : ""}
              minRows={1}
              value={value ?? ""}
              placeholder={active === source ? "" : textOf(source)}
              spellCheck
              onChange={(e) => {
                const text = e.target.value;
                edit((m) => {
                  if (!text && active !== source) m[id] = entries.filter((x) => x?.lang !== active);
                  else m[id] = withText(entries, active, text, langs);
                }, `msg:${id}:${active}`);
              }}
            />
          </Field>
        );
      })}
      <AddName taken={Object.keys(messages)} label={t("res.message")} onAdd={(id) => edit((m) => (m[id] = [{ lang: source, text: "" }]), "msg-add")} />
    </>
  );
}

/** A node's own messages, in the order its body reads them; the course keeps the order they were written in. */
function NodeMessages({ node }: { node: CourseNode }) {
  const course = useEditor((s) => s.course)!;
  const update = useEditor((s) => s.update);
  const editNode = useNodeEdit(node.id);
  const messages = (node.content?.messages ?? {}) as Messages;
  const edit = (change: (messages: Messages) => void, label: string) =>
    editNode((n) => {
      const next = (n.content.messages ??= {});
      change(next);
      if (!Object.keys(next).length) delete n.content.messages;
    }, label);
  const rename = async (id: string) => {
    const blocked = messageRenameProblem(course, node, id);
    if (blocked) return notify(t("insp.rename"), t("res.inTemplate", { name: id, places: listed(blocked.places) }));
    const name = await askName(id, Object.keys(messages), (next) => messageRenameProblem(course, node, id, next)?.places ?? []);
    if (name) update((c) => void renameMessage(c, node.id, id, name), `${node.id}:msg-rename:${id}`);
  };
  const remove = async (id: string) => {
    if (await askRemove(id, messageUses(course, node, id))) edit((m) => delete m[id], `msg-remove:${id}`);
  };
  return (
    <FoldGroup id="messages" help={tip(DEF, "messages")} count={Object.keys(messages).length}>
      <MessagesEditor
        messages={messages}
        order={messagesInOrder(node.content ?? {}, resourcesOf(course))}
        edit={edit}
        onRename={(id) => void rename(id)}
        onRemove={(id) => void remove(id)}
      />
    </FoldGroup>
  );
}

const DEF = "staticHtmlAdvancedContent";

/** Where the names to pick from come from, while the course has none. */
const NoneYet = ({ kind }: { kind: string }) => <p className="field-hint">{t("res.noneYet", { kind })}</p>;

/** The styles or scripts a body lists, in order, and the ones it can still take. */
function NameList({ node, kind }: { node: CourseNode; kind: "styles" | "scripts" }) {
  const course = useEditor((s) => s.course)!;
  const edit = useNodeEdit(node.id);
  const list: string[] = Array.isArray(node.content?.[kind]) ? node.content[kind] : [];
  const free = Object.keys(course.resources?.[kind] ?? {}).filter((id) => !list.includes(id));
  const set = (next: string[], label: string) =>
    edit((n) => {
      if (next.length) n.content[kind] = next;
      else delete n.content[kind];
    }, `${kind}-${label}`);
  return (
    <FoldGroup id={kind} help={tip(DEF, kind)} count={list.length}>
      {list.map((id, i) => (
        <div key={`${id} ${i}`} className="row">
          <code className="grow">{String(id)}</code>
          <RowTools index={i} count={list.length} onMove={(to) => set(move(list, i, to), "move")} onRemove={() => set(list.filter((_, k) => k !== i), "remove")} />
        </div>
      ))}
      {free.length > 0 && (
        <select className="input" value="" aria-label={kind} onChange={(e) => e.target.value && set([...list, e.target.value], "add")}>
          <option value="">{t("res.include")}</option>
          {free.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
      )}
      {!list.length && !free.length && <NoneYet kind={kind} />}
    </FoldGroup>
  );
}

/** The body as the student reads it in one language, or why it cannot be put together. */
export function ComposedView({ node, lang, className = "" }: { node: CourseNode; lang: string; className?: string }) {
  const course = useEditor((s) => s.course)!;
  const source = courseLangs(course)[0];
  const made = useMemo((): { html: string } | { error: string } => {
    const scope: Scope = {
      resources: course.resources,
      messages: node.content?.messages,
      lang,
      source,
      storage: (_key, token, inTag) => (inTag ? escapeHtml(token) : storagePills(token)),
    };
    try {
      return { html: `<style>${STORAGE_PILL_CSS}</style>${composeHtml(node.content, scope)}` };
    } catch (e) {
      return { error: (e as { token?: string }).token ?? String(e) };
    }
  }, [course.resources, node.content, lang, source]);
  const doc = useFrameDoc("html" in made ? made.html : "");
  if ("error" in made) return <p className="field-error">{t("res.cannotShow", { token: made.error })}</p>;
  return <iframe className={`html-preview ${className}`} sandbox="allow-scripts" src={doc.src} srcDoc={doc.srcDoc} title="preview" />;
}

type Side = "html" | "template";

/**
 * The body: `html` or `template`, one at a time. What the other had is kept while the course is open. Without a
 * template to go back to, the html stays in use until one is chosen.
 */
function BodyFields({ node }: { node: CourseNode }) {
  const course = useEditor((s) => s.course)!;
  const docId = useEditor((s) => s.docId);
  const edit = useNodeEdit(node.id);
  const folds = useFolds();
  const [picking, setPicking] = useState(false);
  const content = node.content ?? {};
  const kept = bodyOf(docId, node.id);
  const templates = Object.keys(course.resources?.templates ?? {});
  const used: Side = content.template === undefined ? "html" : "template";
  const shown: Side = picking && used === "html" ? "template" : used;
  const other: Side = shown === "html" ? "template" : "html";
  const write = (name: Side, value: string) => edit((n) => (n.content = withBody(n.content ?? {}, name, value)), "body");
  const show = (side: Side) => {
    if (side === shown) return;
    // The side just asked for opens by itself.
    folds.toggle(side, true);
    if (side === used) return setPicking(false);
    if (side === "html") {
      keepBody(docId, node.id, { template: content.template });
      setPicking(false);
      return write("html", typeof content.html === "string" ? content.html : (kept.html ?? ""));
    }
    if (kept.template === undefined || !templates.includes(kept.template)) return setPicking(true);
    keepBody(docId, node.id, { html: content.html });
    write("template", kept.template);
  };
  const isKept = used === shown && !!String(kept[other] ?? "").trim() && (other === "html" || templates.includes(kept.template!));
  const note = isKept && <p className="field-hint">{t("res.kept", { field: other })}</p>;
  return (
    <>
      <div className="segmented res-sides" role="group" aria-label="html / template">
        {(["html", "template"] as const).map((side) => (
          <button key={side} type="button" className={side === shown ? "is-on" : ""} aria-pressed={side === shown} onClick={() => show(side)}>
            {side}
          </button>
        ))}
      </div>
      {shown === "html" ? (
        <FoldGroup id="html" help={tip(DEF, "html")}>
          <SharedHtml node={node.id} value={typeof content.html === "string" ? content.html : ""} />
          {note}
        </FoldGroup>
      ) : (
        <FoldGroup id="template" help={tip(DEF, "template")}>
          {!templates.length && used === "html" ? (
            <NoneYet kind="templates" />
          ) : (
            <select
              className="input"
              value={content.template ?? ""}
              aria-label="template"
              onChange={(e) => {
                if (used === "html") keepBody(docId, node.id, { html: content.html });
                setPicking(false);
                write("template", e.target.value);
              }}
            >
              {used === "html" && <option value="">—</option>}
              {templates.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
              {used === "template" && !templates.includes(content.template) && <option value={content.template}>{String(content.template)} (?)</option>}
            </select>
          )}
          {note}
        </FoldGroup>
      )}
    </>
  );
}

/** An advanced HTML node: one body for every language, what goes with it, and its messages. */
export function AdvancedForm({ node }: { node: CourseNode }) {
  const { active } = useLangs();
  const [view, setView] = useState(false);
  return (
    <>
      <BodyFields node={node} />
      <NameList node={node} kind="styles" />
      <NameList node={node} kind="scripts" />
      <NodeMessages node={node} />
      <Group>
        <div className="row res-view">
          <button className="btn btn-small" aria-pressed={view} onClick={() => setView(!view)}>
            {t(view ? "res.hideView" : "res.showView")}
          </button>
        </div>
        {view && <ComposedView node={node} lang={active} />}
      </Group>
    </>
  );
}

/** One definition, folded under its name. */
const Definition = ({ id, note, children, ...actions }: ItemActions & { id: string; note?: ReactNode; children: ReactNode }) => (
  <details className="res-item">
    <summary>
      <code>{id}</code> {note && <span className="muted small">{note}</span>}
      <ItemTools id={id} {...actions} />
    </summary>
    {children}
  </details>
);

const kilobytes = (uri: string) => `${Math.max(1, Math.round((uri.length * 3) / 4 / 1024))} KB`;

/** An image, a sound or a video read from the computer, as the data URI the course carries. */
const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

/** The course's `resources`, one group per dictionary. */
export function ResourcesForm() {
  const course = useEditor((s) => s.course)!;
  const update = useEditor((s) => s.update);
  const resources: ResourceSet = course.resources ?? {};
  /** A change to one dictionary; an empty one, and empty resources, are left out of the file. */
  const edit = (kind: keyof ResourceSet, change: (dictionary: Record<string, never>) => void, label: string) =>
    update((c: Course) => {
      const all = (c.resources ??= {}) as Record<string, Record<string, never>>;
      change((all[kind] ??= {}));
      if (!Object.keys(all[kind]).length) delete all[kind];
      if (!Object.keys(all).length) delete c.resources;
    }, `resources:${kind}:${label}`);
  const actions = (kind: keyof ResourceSet): ItemActions => ({
    onRename: async (id) => {
      const name = await askName(id, Object.keys(resources[kind] ?? {}), (next) => renameClashes(course, kind, id, next));
      if (name) update((c) => void renameResource(c, kind, id, name), `resources:${kind}:rename:${id}`);
    },
    onRemove: async (id) => {
      if (await askRemove(id, resourceUses(course, kind, id))) edit(kind, (d) => delete d[id], `remove:${id}`);
    },
  });

  return (
    <>
      <FoldGroup id="messages" help={tip("courseResources", "messages")} count={Object.keys(resources.messages ?? {}).length}>
        <MessagesEditor messages={resources.messages ?? {}} edit={(change, label) => edit("messages", change as never, label)} {...actions("messages")} />
      </FoldGroup>
      {(["templates", "styles", "scripts"] as const).map((kind) => {
        const dictionary = resources[kind] ?? {};
        return (
          <FoldGroup key={kind} id={kind} help={tip("courseResources", kind)} count={Object.keys(dictionary).length}>
            {Object.entries(dictionary).map(([id, value]) => (
              <Definition key={id} id={id} {...actions(kind)}>
                <AutoTextarea className={`mono ${value ? "" : "is-empty"}`} minRows={4} spellCheck={false} aria-label={id} value={String(value ?? "")} onChange={(e) => edit(kind, (d) => (d[id] = e.target.value as never), id)} />
              </Definition>
            ))}
            <AddName taken={Object.keys(dictionary)} label={t(`res.one.${kind}`)} onAdd={(id) => edit(kind, (d) => (d[id] = "" as never), "add")} />
          </FoldGroup>
        );
      })}
      <FoldGroup id="assets" help={tip("courseResources", "assets")} count={Object.keys(resources.assets ?? {}).length}>
        {Object.entries(resources.assets ?? {}).map(([id, uri]) => (
          <Definition key={id} id={id} note={typeof uri === "string" && `${mediaType(uri) || "?"} · ${kilobytes(uri)}`} {...actions("assets")}>
            {typeof uri === "string" && mediaType(uri).startsWith("image/") && <img className="res-image" src={uri} alt="" />}
          </Definition>
        ))}
        <label className="btn btn-small res-file">
          + {t("insp.add", { what: t("res.one.assets") })}
          <input
            type="file"
            accept="image/*,audio/*,video/*"
            onChange={async (e) => {
              const input = e.target;
              const file = input.files?.[0];
              if (!file) return;
              const uri = await readFile(file);
              input.value = "";
              // The file's name, made into one a resource can have, and free.
              const base = file.name.replace(/\.[^.]*$/, "").normalize("NFD").replace(/[^A-Za-z0-9_.-]+/g, "").replace(/^[^A-Za-z]+/, "") || "media";
              edit("assets", (d) => {
                let id = base;
                for (let n = 2; own(d, id) !== undefined; n++) id = `${base}-${n}`;
                d[id] = uri as never;
              }, "add");
            }}
          />
        </label>
      </FoldGroup>
    </>
  );
}
