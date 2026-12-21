/**
 * The inspector's forms for the shared resources: a static node whose body is one for every language (html, a template,
 * or markdown), a node's own messages, and the course's dictionaries of styles, scripts, media, templates and messages.
 */
import { useMemo, useState, type ReactNode } from "react";
import DOMPurify from "dompurify";
import { courseLangs, useEditor } from "../store/editor";
import { composeHtml, composeMarkdown, escapeHtml, mediaType, own, type Messages, type ResourceSet, type Scope } from "../course/resources";
import { RESOURCE_ID } from "../validate/resources";
import { withText } from "../course/localize";
import type { Course, CourseNode } from "../schema/types";
import { tip } from "../schema/describe";
import { AutoTextarea, Field } from "../ui/controls";
import { useFrameDoc } from "../app/frames";
import { Group, useNodeEdit } from "./common";
import { move, RowTools, StorageTextarea } from "./fields";
import { renderMarkdown } from "./markdown";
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

const RemoveLink = ({ onClick }: { onClick: () => void }) => (
  <button className="link danger" onClick={onClick}>
    {t("insp.remove")}
  </button>
);

/**
 * A dictionary of messages, each written in the language on screen. Clearing a translation takes its entry away, so the
 * student sees the source's text again; an entry kept empty would show nothing.
 */
function MessagesEditor({ messages, edit }: { messages: Messages; edit: (change: (messages: Messages) => void, label: string) => void }) {
  const { langs, source, active } = useLangs();
  return (
    <>
      {Object.entries(messages).map(([id, list]) => {
        const entries = Array.isArray(list) ? list : [];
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
            hint={<RemoveLink onClick={() => edit((m) => delete m[id], `msg-remove:${id}`)} />}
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

/** A node's own messages: the field itself goes when `optional` and removed; in a prompt, having it is what turns {{MSG}} on. */
export function NodeMessages({ node, optional }: { node: CourseNode; optional?: boolean }) {
  const editNode = useNodeEdit(node.id);
  const messages = node.content?.messages as Messages | undefined;
  const def = node.type === "static-html" ? "composedHtml" : node.type === "static-md" ? "composedMarkdown" : node.type === "dynamic-html" ? "dynamicHtmlContent" : "dynamicMdContent";
  if (!messages && optional)
    return (
      <Field label={t("res.messages")} help={tip(def, "messages")}>
        <button className="btn btn-small" onClick={() => editNode((n) => (n.content.messages = {}), "messages-on")}>
          + {t("res.promptMessages")}
        </button>
      </Field>
    );
  return (
    <Field label={t("res.messages")} help={tip(def, "messages")} hint={optional && <RemoveLink onClick={() => editNode((n) => delete n.content.messages, "messages-off")} />}>
      <MessagesEditor
        messages={messages ?? {}}
        edit={(change, label) =>
          editNode((n) => {
            const next = (n.content.messages ??= {});
            change(next);
            // Left out of a static node when there is none; in a prompt, an empty one still means something.
            if (!optional && !Object.keys(next).length) delete n.content.messages;
          }, label)
        }
      />
    </Field>
  );
}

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
  if (!list.length && !free.length) return null;
  return (
    <Field label={t(`res.${kind}`)} help={tip("composedHtml", kind)}>
      {list.map((id, i) => (
        <div key={id} className="row">
          <code className="grow">{id}</code>
          <RowTools index={i} count={list.length} onMove={(to) => set(move(list, i, to), "move")} onRemove={() => set(list.filter((x) => x !== id), "remove")} />
        </div>
      ))}
      {free.length > 0 && (
        <select className="input" value="" aria-label={t(`res.${kind}`)} onChange={(e) => e.target.value && set([...list, e.target.value], "add")}>
          <option value="">{t("res.include")}</option>
          {free.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

/** The body as the student reads it in the language on screen, or why it cannot be put together. */
function ComposedView({ node }: { node: CourseNode }) {
  const course = useEditor((s) => s.course)!;
  const { source, active } = useLangs();
  const html = node.type === "static-html";
  const made = useMemo((): { html: string } | { error: string } => {
    const scope: Scope = {
      resources: course.resources,
      messages: node.content?.messages,
      lang: active,
      source,
      storage: (_key, token, inTag) => (inTag ? escapeHtml(token) : storagePills(token)),
    };
    try {
      if (html) return { html: `<style>${STORAGE_PILL_CSS}</style>${composeHtml(node.content, scope)}` };
      const { text, finish } = composeMarkdown(node.content, scope);
      return { html: finish(DOMPurify.sanitize(renderMarkdown(text))) };
    } catch (e) {
      return { error: (e as { token?: string }).token ?? String(e) };
    }
  }, [course.resources, node.content, active, source, html]);
  const doc = useFrameDoc(html && "html" in made ? made.html : "");
  if ("error" in made) return <p className="field-error">{t("res.cannotShow", { token: made.error })}</p>;
  if (html) return <iframe className="html-preview" sandbox="allow-scripts" {...doc} title="preview" />;
  return <div className="md-preview" onClick={(e) => (e.target as HTMLElement).closest("a") && e.preventDefault()} dangerouslySetInnerHTML={{ __html: made.html }} />;
}

/** A static node with one body for every language. */
export function ComposedForm({ node }: { node: CourseNode }) {
  const course = useEditor((s) => s.course)!;
  const edit = useNodeEdit(node.id);
  const { langs } = useLangs();
  const [view, setView] = useState(false);
  const html = node.type === "static-html";
  const field = html ? "html" : "markdown";
  const content = node.content ?? {};
  const templates = Object.keys(course.resources?.templates ?? {});
  const byTemplate = html && content.template !== undefined;
  const body = typeof content[field] === "string" ? (content[field] as string) : "";
  return (
    <>
      {html && (templates.length > 0 || byTemplate) && (
        <Field label={t("res.template")} help={tip("composedHtml", "template")}>
          <select
            className="input"
            value={content.template ?? ""}
            onChange={(e) =>
              edit((n) => {
                const { html: _html, template: _template, ...rest } = n.content;
                n.content = e.target.value ? { template: e.target.value, ...rest } : { html: "", ...rest };
              }, "template")
            }
          >
            <option value="">{t("res.ownBody")}</option>
            {templates.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
            {byTemplate && !templates.includes(content.template) && <option value={content.template}>{content.template} (?)</option>}
          </select>
        </Field>
      )}
      {!byTemplate && (
        <Field label={t("res.body")} help={tip(html ? "composedHtml" : "composedMarkdown", field)}>
          <StorageTextarea value={body} minRows={6} owner={node.id} className={body.trim() ? "" : "is-empty"} onChange={(v) => edit((n) => (n.content[field] = v), field)} />
        </Field>
      )}
      {html && <NameList node={node} kind="styles" />}
      {html && <NameList node={node} kind="scripts" />}
      <NodeMessages node={node} />
      <div className="row">
        <button className="btn btn-small" aria-pressed={view} onClick={() => setView(!view)}>
          {t(view ? "res.hideView" : "res.showView")}
        </button>
        {!byTemplate && !body.trim() && !content.messages && (
          <button className="btn btn-small" onClick={() => edit((n) => (n.content = { item: langs.map((lang) => ({ lang, text: "" })) }), "per-language")}>
            {t("res.perLanguage")}
          </button>
        )}
      </div>
      {view && <ComposedView node={node} />}
    </>
  );
}

/** Offered while a static node has no text yet: one body for every language in place of one per language. */
export function UseSharedBody({ node }: { node: CourseNode }) {
  const edit = useNodeEdit(node.id);
  const item: unknown = node.content?.item;
  if (!Array.isArray(item) || item.some((e) => String(e?.text ?? "").trim())) return null;
  return (
    <button className="btn btn-small" title={t("res.sharedHint")} onClick={() => edit((n) => (n.content = n.type === "static-html" ? { html: "" } : { markdown: "" }), "shared-body")}>
      {t("res.sharedBody")}
    </button>
  );
}

/** One definition, folded under its name. */
const Definition = ({ id, note, children, onRemove }: { id: string; note?: ReactNode; children: ReactNode; onRemove: () => void }) => (
  <details className="res-item">
    <summary>
      <code>{id}</code> {note && <span className="muted small">{note}</span>}
    </summary>
    {children}
    <RemoveLink onClick={onRemove} />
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

  return (
    <>
      <Group title={t("res.sharedMessages")} help={tip("courseResources", "messages")} count={Object.keys(resources.messages ?? {}).length}>
        <MessagesEditor messages={resources.messages ?? {}} edit={(change, label) => edit("messages", change as never, label)} />
      </Group>
      {(["templates", "styles", "scripts"] as const).map((kind) => {
        const dictionary = resources[kind] ?? {};
        return (
          <Group key={kind} title={t(`res.${kind}`)} help={tip("courseResources", kind)} count={Object.keys(dictionary).length}>
            {Object.entries(dictionary).map(([id, value]) => (
              <Definition key={id} id={id} onRemove={() => edit(kind, (d) => delete d[id], `remove:${id}`)}>
                <AutoTextarea className={`mono ${value ? "" : "is-empty"}`} minRows={4} spellCheck={false} aria-label={id} value={String(value ?? "")} onChange={(e) => edit(kind, (d) => (d[id] = e.target.value as never), id)} />
              </Definition>
            ))}
            <AddName taken={Object.keys(dictionary)} label={t(`res.one.${kind}`)} onAdd={(id) => edit(kind, (d) => (d[id] = "" as never), "add")} />
          </Group>
        );
      })}
      <Group title={t("res.assets")} help={tip("courseResources", "assets")} count={Object.keys(resources.assets ?? {}).length}>
        {Object.entries(resources.assets ?? {}).map(([id, uri]) => (
          <Definition key={id} id={id} note={typeof uri === "string" && `${mediaType(uri) || "?"} · ${kilobytes(uri)}`} onRemove={() => edit("assets", (d) => delete d[id], `remove:${id}`)}>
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
      </Group>
    </>
  );
}
