/**
 * action: the service the host is asked to run, its parameters as named texts (each may carry {{STORAGE: key}}), and
 * the test response the preview offers in place of the service -- the editor's own, kept in the .egrx (Settings → This
 * graph), never in the course.
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { CourseNode } from "../schema/types";
import { tip } from "../schema/describe";
import { useEditor } from "../store/editor";
import { setTestResponse, useTestResponse } from "../store/thisGraph";
import { formatJson, parseTestResponse } from "../course/graphSettings";
import { Field, TextInput } from "../ui/controls";
import { RowTools, StorageTextarea, move } from "./fields";
import { FoldGroup, useNodeEdit } from "./common";
import { t } from "../i18n";

const TestContextEditor = lazy(() => import("../prefs/TestContextEditor"));

const SERVICE = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)*$/;
const NAME = /^[a-z][a-z0-9-]*$/;

export function ActionForm({ node }: { node: CourseNode }) {
  const edit = useNodeEdit(node.id);
  const service = typeof node.content?.service === "string" ? node.content.service : "";
  return (
    <>
      <FoldGroup id="service" title={t("insp.actionService")} help={tip("actionContent", "service")}>
        <Field
          label=""
          error={service && !SERVICE.test(service) ? t("insp.actionServiceInvalid") : undefined}
          hint={t("insp.actionServiceHint")}
        >
          <TextInput aria-label={t("insp.actionService")} value={service} pattern={SERVICE} placeholder="discussion.post" spellCheck={false} onChange={(v) => edit((n) => (n.content.service = v), "service")} />
        </Field>
      </FoldGroup>
      <ParametersEditor node={node} />
      <TestResponse node={node} />
    </>
  );
}

type Row = { name: string; value: string };

const rowsOf = (params: unknown): Row[] =>
  params && typeof params === "object" && !Array.isArray(params)
    ? Object.entries(params as Record<string, unknown>).map(([name, value]) => ({ name, value: typeof value === "string" ? value : JSON.stringify(value) }))
    : [];

/** What is wrong with each row's name, before the rows become an object: an empty name, a bad one, a repeated one. */
export function rowProblems(rows: Row[]): (null | "empty" | "invalid" | "twice")[] {
  return rows.map((r, i) => {
    if (!r.name.trim()) return "empty";
    if (!NAME.test(r.name)) return "invalid";
    return rows.some((o, k) => k !== i && o.name === r.name) ? "twice" : null;
  });
}

/**
 * The parameters as rows of name and value. An object cannot hold an empty or a repeated name, so the rows live here
 * until every name is fit, and only then become the node's parameters; a change from outside (undo, the JSON tab)
 * replaces them.
 */
function ParametersEditor({ node }: { node: CourseNode }) {
  const edit = useNodeEdit(node.id);
  const params = node.content?.parameters;
  const written = JSON.stringify(params ?? null);
  const [rows, setRows] = useState<Row[]>(() => rowsOf(params));
  const seen = useRef(written);
  useEffect(() => {
    if (written === seen.current) return;
    seen.current = written;
    setRows(rowsOf(params));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [written]);

  const problems = rowProblems(rows);
  const change = (next: Row[], label: string) => {
    setRows(next);
    if (rowProblems(next).some(Boolean)) return;
    const object = Object.fromEntries(next.map((r) => [r.name, r.value]));
    seen.current = JSON.stringify(object);
    edit((n) => (n.content.parameters = object), label);
  };

  return (
    <FoldGroup id="parameters" title={t("insp.actionParameters")} help={tip("actionContent", "parameters")} count={rows.length}>
      {!rows.length && <p className="muted small">{t("insp.actionNoParameters")}</p>}
      {rows.map((row, i) => (
        <div key={i} className="state-row action-parameter">
          <div className="row">
            <input
              className={`input input-value ${problems[i] ? "is-invalid" : ""}`}
              value={row.name}
              placeholder={t("insp.actionParameterName")}
              spellCheck={false}
              aria-label={t("insp.actionParameterName")}
              onChange={(e) => change(rows.map((r, k) => (k === i ? { ...r, name: e.target.value } : r)), `param-name-${i}`)}
            />
            <span className="spacer" />
            <RowTools index={i} count={rows.length} onMove={(to) => change(move(rows, i, to), "param-move")} onRemove={() => change(rows.filter((_, k) => k !== i), "param-remove")} />
          </div>
          {problems[i] && <div className="field-error small">{t(`insp.actionParameter.${problems[i]}`)}</div>}
          <StorageTextarea value={row.value} minRows={1} owner={node.id} placeholder={t("insp.actionParameterValue")} onChange={(v) => change(rows.map((r, k) => (k === i ? { ...r, value: v } : r)), `param-${i}`)} />
        </div>
      ))}
      {problems.some(Boolean) && <div className="notice notice-warning">{t("insp.actionParametersUnsaved")}</div>}
      <button
        className="btn btn-small"
        onClick={() => {
          let k = 1;
          while (rows.some((r) => r.name === `param-${k}`)) k++;
          change([...rows, { name: `param-${k}`, value: "" }], "param-add");
        }}
      >
        + {t("insp.actionAddParameter")}
      </button>
    </FoldGroup>
  );
}

/** The response the preview offers for this action: a JSON object, the keys it gives the course. Never sent anywhere. */
function TestResponse({ node }: { node: CourseNode }) {
  const docId = useEditor((s) => s.docId);
  const text = useTestResponse(node.id);
  const parsed = parseTestResponse(node.id, text);
  if (!docId) return null;
  return (
    <FoldGroup id="test-response" title={t("insp.testResponse")}>
      <p className="notice small">{t("insp.testResponseHint")}</p>
      <Field
        label=""
        error={parsed.ok ? undefined : t(`insp.testResponse.${parsed.error}`, { error: parsed.detail })}
        actions={
          <>
            <button type="button" className="btn btn-small" disabled={!parsed.ok || !text.trim()} onClick={() => setTestResponse(node.id, formatJson(text))}>
              {t("graph.format")}
            </button>
            <button type="button" className="btn btn-small" disabled={!text} onClick={() => setTestResponse(node.id, "")}>
              {t("insp.testResponseClear")}
            </button>
          </>
        }
      >
        <Suspense fallback={<div className="test-context-editor" />}>
          <TestContextEditor key={`${docId}/${node.id}`} docId={docId} name={`response-${node.id}`} value={text} onChange={(v) => setTestResponse(node.id, v)} />
        </Suspense>
      </Field>
      {!text.trim() && <p className="muted small">{t("insp.testResponseEmpty")}</p>}
      {parsed.ok && parsed.dropped.length > 0 && (
        <>
          <p className="muted small">{t("insp.testResponseDropped")}</p>
          <ul className="test-context-dropped small">
            {parsed.dropped.map((d, i) => (
              <li key={`${d.path}-${i}`}>
                <code>{d.path}</code>: {t(`graph.drop.${d.reason}`)}
              </li>
            ))}
          </ul>
        </>
      )}
      {parsed.ok && Object.keys(parsed.vars).length > 0 && (
        <>
          <p className="muted small">{t("insp.testResponseKeys")}</p>
          <ul className="test-context-dropped small">
            {Object.entries(parsed.vars).map(([key, v]) => (
              <li key={key}>
                <code>{key}</code> · {t(`insp.valueType.${Array.isArray(v) ? "list" : typeof v}`)} · <span className="muted">{JSON.stringify(v)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </FoldGroup>
  );
}
