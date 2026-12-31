/**
 * The student's storage in this graph, as JSON: the variables the preview's player holds now (the `vars` of its state,
 * without that name; where they are, the path and the answers are not shown and do not change). Shown as a tree that
 * opens and closes, or as text to change by hand; applied, the preview picks up from it. Copied or downloaded whole; a
 * file uploaded lands in the text, and changes the preview only when applied.
 */
import { useMemo, useRef, useState } from "react";
import { useEditor } from "../store/editor";
import { useUi } from "../store/ui";
import { currentState, usePreview, type PlayerState } from "./session";
import { startState } from "../course/graphSettings";
import { currentThisGraph } from "../store/thisGraph";
import { titleOf } from "../app/export";
import { slug } from "../app/files";
import { Modal } from "../ui/controls";
import { t } from "../i18n";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function Value({ value }: { value: Json }) {
  if (value === null) return <span className="json-null">null</span>;
  if (typeof value === "string") return <span className="json-string">{JSON.stringify(value)}</span>;
  if (typeof value === "number") return <span className="json-number">{value}</span>;
  if (typeof value === "boolean") return <span className="json-bool">{String(value)}</span>;
  return null;
}

function JsonNode({ name, value, depth, open: openAll, last }: { name?: string; value: Json; depth: number; open: boolean | null; last: boolean }) {
  const branch = value !== null && typeof value === "object";
  // Expanded all, collapsed all (the root stays open) or, at first, the first two levels.
  const [open, setOpen] = useState(openAll === null ? depth < 2 : openAll || depth === 0);
  const label = name !== undefined && <span className="json-key">{JSON.stringify(name)}: </span>;
  const comma = last ? "" : ",";
  if (!branch) {
    return (
      <div className="json-line">
        <span className="json-chevron" />
        {label}
        <Value value={value} />
        {comma}
      </div>
    );
  }
  const array = Array.isArray(value);
  const entries: [string | undefined, Json][] = array ? (value as Json[]).map((v) => [undefined, v]) : Object.entries(value as Record<string, Json>);
  const [lb, rb] = array ? ["[", "]"] : ["{", "}"];
  if (!entries.length)
    return (
      <div className="json-line">
        <span className="json-chevron" />
        {label}
        {lb}
        {rb}
        {comma}
      </div>
    );
  return (
    <div className="json-branch">
      <div className="json-line is-toggle" onClick={() => setOpen(!open)} aria-expanded={open} role="button">
        <span className="json-chevron">{open ? "▾" : "▸"}</span>
        {label}
        {lb}
        {!open && (
          <>
            <span className="json-summary"> {t(array ? "state.items" : "state.keys", { n: entries.length })} </span>
            {rb}
            {comma}
          </>
        )}
      </div>
      {open && (
        <>
          <div className="json-children">
            {entries.map(([k, v], i) => (
              <JsonNode key={k ?? i} name={k} value={v} depth={depth + 1} open={openAll} last={i === entries.length - 1} />
            ))}
          </div>
          <div className="json-line">
            <span className="json-chevron" />
            {rb}
            {comma}
          </div>
        </>
      )}
    </div>
  );
}

/** What the player holds now; before the preview has run, the state a new student starts from. */
function playerState(): PlayerState {
  const course = useEditor.getState().course!;
  const lang = usePreview.getState().lang;
  return (
    currentState(usePreview.getState()) ??
    usePreview.getState().seed ??
    startState(course, lang, currentThisGraph().testContext)
  );
}

export function StateModal() {
  const close = useUi((s) => s.close);
  const course = useEditor((s) => s.course)!;
  const states = usePreview((s) => s.states);
  const seed = usePreview((s) => s.seed);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [tree, setTree] = useState<{ open: boolean | null; version: number }>({ open: null, version: 0 });

  const picker = useRef<HTMLInputElement>(null);

  const data = useMemo(
    () => playerState().vars as unknown as Json,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [course, states, seed],
  );
  const text = JSON.stringify(data, null, 2);

  const flash = (message: string) => {
    setNote(message);
    window.setTimeout(() => setNote((n) => (n === message ? "" : n)), 2000);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(editing ?? text);
    flash(t("state.copied"));
  };

  const download = () => {
    const blob = new Blob([(editing ?? text) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug(titleOf(course)) || "course"}-storage.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const upload = async (file: File) => {
    try {
      setEditing(await file.text());
      setError("");
    } catch {
      flash(t("state.unreadable"));
    }
  };

  const apply = () => {
    if (editing === null) return;
    let value: unknown;
    try {
      value = JSON.parse(editing);
    } catch (e) {
      return setError((e as Error).message);
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) return setError(t("state.notObject"));
    // The preview picks up from here, on the same step.
    usePreview.getState().writeStorage(playerState(), value as PlayerState["vars"]);
    setEditing(null);
    setError("");
    flash(t("state.applied"));
  };

  return (
    <Modal
      title={t("state.title")}
      onClose={close}
      wide
      actions={
        <>
          {note && <span className="muted small state-note">{note}</span>}
          <span className="spacer" />
          <button className="btn" onClick={() => void copy()}>
            {t("state.copy")}
          </button>
          <button className="btn" onClick={download}>
            {t("state.download")}
          </button>
          <button className="btn" onClick={() => picker.current?.click()}>
            {t("state.upload")}
          </button>
          <input
            ref={picker}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(file);
            }}
          />
          {editing === null ? (
            <button
              className="btn btn-primary"
              onClick={() => {
                setEditing(text);
                setError("");
              }}
            >
              {t("state.edit")}
            </button>
          ) : (
            <>
              <button
                className="btn"
                onClick={() => {
                  setEditing(null);
                  setError("");
                }}
              >
                {t("state.cancel")}
              </button>
              <button className="btn btn-primary" onClick={apply}>
                {t("state.apply")}
              </button>
            </>
          )}
        </>
      }
    >
      <p className="muted small">{t("state.hint")}</p>
      {editing === null ? (
        <>
          <div className="row state-tree-actions">
            <button className="link" onClick={() => setTree((v) => ({ open: true, version: v.version + 1 }))}>
              {t("state.expandAll")}
            </button>
            <button className="link" onClick={() => setTree((v) => ({ open: false, version: v.version + 1 }))}>
              {t("state.collapseAll")}
            </button>
          </div>
          <div className="json-tree mono" key={tree.version}>
            <JsonNode value={data} depth={0} open={tree.open} last />
          </div>
        </>
      ) : (
        <>
          <textarea className="input textarea mono state-text" spellCheck={false} value={editing} onChange={(e) => setEditing(e.target.value)} rows={24} autoFocus />
          {error && <div className="field-error">{error}</div>}
        </>
      )}
    </Modal>
  );
}
