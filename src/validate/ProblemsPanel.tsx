/** Every error and warning, with a click to the node or edge it points at (plan 5.4). */
import { useMemo, useState } from "react";
import { useEditor } from "../store/editor";
import { useUi } from "../store/ui";
import { asScriptLines } from "./rules";
import { issueText, issueWhere, type Issue } from ".";
import { t } from "../i18n";
import { missingContext, missingResponses } from "../course/graphSettings";
import type { ContextRead } from "./rules";
import { useCurrentThisGraph } from "../store/thisGraph";

export function ProblemsPanel() {
  const diagnostics = useEditor((s) => s.diagnostics);
  const reveal = useEditor((s) => s.reveal);
  const select = useEditor((s) => s.select);
  const [filter, setFilter] = useState<"all" | "error" | "warning">("all");
  // One node's problems alone, when its badge on the map was clicked.
  const only = useUi((s) => s.problemsNode);
  // The editor's notes on the test context and the test responses of the actions: no problem of the course, so never
  // counted, filtered or copied with them.
  const { testContext, testResponses } = useCurrentThisGraph();
  const notes = useMemo((): (ContextRead & { of: "context" | "response" })[] => {
    if (!diagnostics) return [];
    const course = useEditor.getState().course;
    return [
      ...missingContext(diagnostics.contextReads, testContext).map((r) => ({ ...r, of: "context" as const })),
      ...(course ? missingResponses(diagnostics.actionReads ?? [], course, testResponses ?? {}).map((r) => ({ ...r, of: "response" as const })) : []),
    ];
  }, [diagnostics, testContext, testResponses]);
  if (!diagnostics) return null;
  const course = useEditor.getState().course;
  const nodeOf = (n: (typeof notes)[number]) => n.node ?? (n.edge !== undefined ? course?.edges[n.edge]?.from : undefined);
  const myNotes = filter === "all" ? notes.filter((n) => !only || nodeOf(n) === only) : [];
  const mine = only ? diagnostics.issues.filter((i) => i.node === only) : diagnostics.issues;
  const counts = only ? { error: mine.filter((i) => i.level === "error").length, warning: mine.filter((i) => i.level === "warning").length } : { error: diagnostics.errors, warning: diagnostics.warnings };
  const list = mine.filter((i) => filter === "all" || i.level === filter);
  return (
    <div className="bottom-panel">
      <div className="bottom-bar">
        <div className="segmented">
          {(["all", "error", "warning"] as const).map((f) => (
            <button key={f} className={filter === f ? "is-on" : ""} onClick={() => setFilter(f)}>
              {t(`problems.${f}`)}
              {f === "error" ? ` (${counts.error})` : f === "warning" ? ` (${counts.warning})` : ""}
            </button>
          ))}
        </div>
        {only && (
          <span className="pill problems-only">
            {t("problems.onlyNode", { node: only })}
            <button className="link" title={t("problems.showAll")} aria-label={t("problems.showAll")} onClick={() => useUi.getState().showProblemsOf(null)}>
              ×
            </button>
          </span>
        )}
        <span className="spacer" />
        <button className="link small" onClick={() => navigator.clipboard?.writeText(asScriptLines(diagnostics.issues).join("\n"))} title={t("problems.copyHint")}>
          {t("problems.copy")}
        </button>
      </div>
      {!list.length && !myNotes.length ? (
        <p className="pad muted">{diagnostics.errors + diagnostics.warnings === 0 ? t("problems.clean") : t("problems.noneHere")}</p>
      ) : (
        <ul className="problem-list">
          {list.map((i, k) => (
            <li key={k}>
              <button
                className={`problem problem-${i.level}`}
                onClick={() => {
                  if (i.node) reveal({ node: i.node });
                  else if (i.edge !== undefined) reveal({ edge: i.edge });
                  else if (i.where.startsWith("info") || i.where.startsWith("resources") || i.where === "translations") select({ nodes: [], edge: null });
                }}
              >
                <span className="problem-icon">{i.level === "error" ? "✖" : "⚠"}</span>
                <code className="problem-where">{issueWhere(i)}</code>
                <span className="problem-message">{issueText(i)}</span>
                {i.source === "schema" && <span className="pill">schema</span>}
              </button>
            </li>
          ))}
          {myNotes.map((n, k) => (
            <li key={`ctx-${k}`}>
              <button className="problem problem-note" onClick={() => (n.node ? reveal({ node: n.node }) : n.edge !== undefined && reveal({ edge: n.edge }))}>
                <span className="problem-icon">ℹ</span>
                <code className="problem-where">{issueWhere({ where: n.where } as Issue)}</code>
                <span className="problem-message">
                  {n.of === "context" ? t("problems.contextMissing", { key: n.key }) : t("problems.responseMissing", { key: n.key, node: n.key.slice(0, n.key.indexOf(".")) })}
                </span>
                <span className="pill">{t(n.of === "context" ? "problems.testContext" : "problems.testResponse")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
