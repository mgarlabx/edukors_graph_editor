/**
 * Settings → This course, after the assistant's memory (Common's): what the editor keeps about the course on screen for testing it, saved in its .egrx and
 * never in the course, so never in an exported .egf (store/thisGraph.ts).
 */
import { lazy, Suspense } from "react";
import { useEditor } from "../store/editor";
import { setThisGraph, useCurrentThisGraph } from "../store/thisGraph";
import { formatJson, missingContext, parseTestContext } from "../course/graphSettings";
import { Field } from "../ui/controls";
import { t } from "../i18n";

const TestContextEditor = lazy(() => import("./TestContextEditor"));

export function ThisGraphSettings() {
  const docId = useEditor((s) => s.docId);
  const reads = useEditor((s) => s.diagnostics?.contextReads);
  const values = useCurrentThisGraph();
  if (!docId) return null; // Common says that no document is open
  const parsed = parseTestContext(values.testContext);
  // The ctx. keys the course reads and this context leaves out, once each: the preview runs them as for a student
  // with no such key.
  const missing = [...new Set(missingContext(reads ?? [], values.testContext).map((r) => r.key))];

  return (
    <div className="graph-settings">
      <p className="muted small">{t("graph.thisHint")}</p>
      <div className="prefs-card">
        <Field label={t("graph.aiInstructions")} hint={t("graph.aiInstructionsHint")}>
          <textarea
            className="input textarea"
            rows={8}
            value={values.aiInstructions}
            placeholder={t("graph.aiInstructionsPlaceholder")}
            onChange={(e) => setThisGraph({ aiInstructions: e.target.value })}
          />
        </Field>
        <Field
          label={t("graph.testContext")}
          hint={t("graph.testContextHint")}
          error={parsed.ok ? undefined : t("graph.testContextInvalid", { error: parsed.error })}
          actions={
            <button type="button" className="btn btn-small" disabled={!parsed.ok || !values.testContext.trim()} onClick={() => setThisGraph({ testContext: formatJson(values.testContext) })}>
              {t("graph.format")}
            </button>
          }
        >
          <Suspense fallback={<div className="test-context-editor" />}>
            <TestContextEditor key={docId} docId={docId} value={values.testContext} onChange={(text) => setThisGraph({ testContext: text })} />
          </Suspense>
          {parsed.ok && parsed.dropped.length > 0 && (
            <>
              <p className="muted small">{t("graph.testContextDropped")}</p>
              <ul className="test-context-dropped small">
                {parsed.dropped.map((d) => (
                  <li key={d.path}>
                    <code>{d.path}</code>: {t(`graph.drop.${d.reason}`)}
                  </li>
                ))}
              </ul>
            </>
          )}
          {missing.length > 0 && (
            <p className="muted small">
              {t("graph.testContextMissing")}{" "}
              {missing.map((k, n) => (
                <span key={k}>
                  {n > 0 && ", "}
                  <code>{k}</code>
                </span>
              ))}
            </p>
          )}
        </Field>
      </div>
    </div>
  );
}
