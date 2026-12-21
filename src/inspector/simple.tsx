/** The forms of static-md, static-html, dynamic-md, dynamic-html and bool nodes. */
import { useEditor } from "../store/editor";
import type { CourseNode } from "../schema/types";
import { tip } from "../schema/describe";
import { isJudge } from "../course/nodeTypes";
import { localize } from "../course/localize";
import { Field } from "../ui/controls";
import { LocalizedField } from "./fields";
import { useNodeEdit } from "./common";
import { ComposedForm, NodeMessages, UseSharedBody } from "./resources";
import { isComposed } from "../validate/resources";
import { t } from "../i18n";

export function StaticForm({ node }: { node: CourseNode }) {
  const html = node.type === "static-html";
  // One body for every language, with messages and the course's resources.
  if (isComposed(node.content)) return <ComposedForm node={node} />;
  return (
    <>
      <LocalizedField
        path={`node:${node.id}/content/item`}
        label={t("insp.content")}
        help={tip(html ? "staticHtmlContent" : "staticMdContent", "item")}
        kind={html ? "html" : "markdown"}
        fullEditor
      />
      <UseSharedBody node={node} />
    </>
  );
}

export function DynamicForm({ node }: { node: CourseNode }) {
  const course = useEditor((s) => s.course)!;
  const lang = useEditor((s) => s.canvasLang);
  const edit = useNodeEdit(node.id);
  const def = node.type === "dynamic-html" ? "dynamicHtmlContent" : "dynamicMdContent";
  const judges = course.nodes.filter((n) => isJudge(n.type));
  return (
    <>
      <LocalizedField path={`node:${node.id}/content/prompt`} label={t("insp.prompt")} help={tip(def, "prompt")} kind="prompt" owner={node.id} fullEditor />
      <NodeMessages node={node} optional />
      <Field label={t("insp.from")} help={tip("feedbackFrom")}>
        <select
          className="input"
          value={node.content?.from ?? ""}
          onChange={(e) =>
            edit((n) => {
              if (e.target.value) n.content.from = e.target.value;
              else delete n.content.from;
            }, "from")
          }
        >
          <option value="">{t("insp.fromNone")}</option>
          {judges.map((j) => (
            <option key={j.id} value={j.id}>
              {j.id} — {localize(j.title, lang)}
            </option>
          ))}
          {node.content?.from && !judges.some((j) => j.id === node.content.from) && <option value={node.content.from}>{node.content.from} (?)</option>}
        </select>
      </Field>
      {node.content?.from && <p className="field-hint">{t("insp.fromHint")}</p>}
    </>
  );
}

export function BoolForm({ node }: { node: CourseNode }) {
  const edit = useNodeEdit(node.id);
  const value = node.content?.default;
  return (
    <>
      <LocalizedField path={`node:${node.id}/content/question`} label={t("insp.question")} help={tip("boolContent", "question")} kind="markdown" />
      <div className="grid-2">
        <LocalizedField path={`node:${node.id}/content/yes-label`} label={t("insp.yesLabel")} help={tip("boolContent", "yes-label")} kind="plain" optional />
        <LocalizedField path={`node:${node.id}/content/no-label`} label={t("insp.noLabel")} help={tip("boolContent", "no-label")} kind="plain" optional />
      </div>
      <Field label={t("insp.default")} help={tip("boolContent", "default")}>
        <select
          className="input"
          value={value === undefined ? "" : String(value)}
          onChange={(e) =>
            edit((n) => {
              if (e.target.value === "") delete n.content.default;
              else n.content.default = e.target.value === "true";
            }, "default")
          }
        >
          <option value="">{t("insp.defaultNone")}</option>
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
      </Field>
    </>
  );
}
