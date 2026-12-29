/**
 * An action reached in the preview: what the player would send -- the node, the service and the parameters, already
 * resolved -- and the response to go on with. The editor never calls the service. The response starts as the action's
 * test response (Settings → This course, edited in the inspector), or {}; a change here holds for this run only.
 */
import { lazy, Suspense, useState } from "react";
import { Modal } from "../ui/controls";
import { parseTestResponse } from "../course/graphSettings";
import { useEditor } from "../store/editor";
import { t } from "../i18n";

const TestContextEditor = lazy(() => import("../prefs/TestContextEditor"));

export interface ActionRequest {
  node: string;
  service: string;
  parameters: Record<string, string>;
}

export function ActionDialog({ request, sample, onContinue }: { request: ActionRequest; sample: string; onContinue: (response: Record<string, unknown>, text: string) => void }) {
  const docId = useEditor((s) => s.docId) ?? "preview";
  const [text, setText] = useState(sample.trim() ? sample : "{}");
  const parsed = parseTestResponse(request.node, text);
  const go = () => parsed.ok && onContinue(parsed.value, text);
  const params = Object.entries(request.parameters ?? {});
  return (
    <Modal
      title={t("preview.actionTitle", { node: request.node })}
      onClose={() => undefined}
      dismissable={false}
      wide
      actions={
        <button className="btn btn-primary" disabled={!parsed.ok} onClick={go}>
          {t("preview.actionContinue")}
        </button>
      }
    >
      <div className="action-dialog">
        <div className="notice notice-warning">{t("preview.actionNotCalled")}</div>
        <dl className="action-request">
          <dt>{t("preview.node")}</dt>
          <dd>
            <code>{request.node}</code>
          </dd>
          <dt>{t("insp.actionService")}</dt>
          <dd>
            <code>{request.service || "—"}</code>
          </dd>
        </dl>
        <div className="field-label">{t("insp.actionParameters")}</div>
        {params.length ? (
          <table className="table small action-parameters">
            <tbody>
              {params.map(([name, value]) => (
                <tr key={name}>
                  <th>
                    <code>{name}</code>
                  </th>
                  <td>
                    <pre className="action-value">{value}</pre>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted small">{t("insp.actionNoParameters")}</p>
        )}
        <div className="field-label">{t("preview.actionResponse")}</div>
        <p className="muted small">{t("preview.actionResponseHint")}</p>
        <Suspense fallback={<div className="test-context-editor" />}>
          <TestContextEditor docId={docId} name={`preview-response-${request.node}`} value={text} onChange={setText} />
        </Suspense>
        {!parsed.ok && <div className="field-error">{t(`insp.testResponse.${parsed.error}`, { error: parsed.detail })}</div>}
        {parsed.ok && parsed.dropped.length > 0 && (
          <ul className="test-context-dropped small">
            {parsed.dropped.map((d, i) => (
              <li key={`${d.path}-${i}`}>
                <code>{d.path}</code>: {t(`graph.drop.${d.reason}`)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
