/**
 * Settings → This graph: what the editor keeps about the course on screen for testing it, saved in its .egrx and
 * never in the course, so never in an exported .egf (store/thisGraph.ts).
 */
import { lazy, Suspense } from "react";
import { useEditor } from "../store/editor";
import { setThisGraph, useCurrentThisGraph } from "../store/thisGraph";
import { formatJson, parseTestContext } from "../course/graphSettings";
import { Field } from "../ui/controls";
import { t } from "../i18n";

const TestContextEditor = lazy(() => import("./TestContextEditor"));

export function ThisGraphSettings() {
  const docId = useEditor((s) => s.docId);
  const values = useCurrentThisGraph();
  if (!docId) return <p className="muted">{t("graph.noCourse")}</p>;
  const parsed = parseTestContext(values.testContext);

  return (
    <div className="graph-settings">
      <h3>{t("graph.this")}</h3>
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
        </Field>
      </div>
    </div>
  );
}
