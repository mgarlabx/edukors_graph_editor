/**
 * Settings → This graph: what the editor keeps about the course on screen for testing it, saved in its .egrx and
 * never in the course, so never in an exported .egf (store/thisGraph.ts).
 */
import { useEditor } from "../store/editor";
import { setThisGraph, useCurrentThisGraph } from "../store/thisGraph";
import { Field } from "../ui/controls";
import { t } from "../i18n";

export function ThisGraphSettings() {
  const docId = useEditor((s) => s.docId);
  const values = useCurrentThisGraph();
  if (!docId) return <p className="muted">{t("graph.noCourse")}</p>;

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
      </div>
    </div>
  );
}
