/**
 * The node shapes. The seven types a student sees are cards; choice, score and
 * noul -- which the student only passes through while the AI decides -- are
 * diamonds (plan 5.1); an action -- which the student passes through while the
 * host runs a service -- is a hexagon, with the service under its title.
 */
import { useUi } from "../store/ui";
import { memo, useRef } from "react";
import { Handle, Position, type NodeProps, type Node } from "@xyflow/react";
import type { CourseNode } from "../schema/types";
import { TYPE_STYLE } from "../course/nodeTypes";
import { localize } from "../course/localize";
import type { Issue } from "../validate";
import { t } from "../i18n";

export interface CourseNodeData extends Record<string, unknown> {
  node: CourseNode;
  lang: string;
  isStart: boolean;
  issues: Issue[];
  trail?: "visited" | "current";
}

export type FlowNode = Node<CourseNodeData, "card" | "diamond" | "hexagon">;

/** A click on it opens the problems panel on this node's problems alone. */
const Badge = ({ issues, node }: { issues: Issue[]; node: string }) => {
  if (!issues.length) return null;
  const errors = issues.filter((i) => i.level === "error").length;
  return (
    <span
      role="button"
      tabIndex={-1}
      title={t("problems.ofNode", { node })}
      className={`node-badge nodrag ${errors ? "node-badge-error" : "node-badge-warning"}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        useUi.getState().showProblemsOf(node);
      }}
    >
      {errors ? `✖ ${errors}` : `⚠ ${issues.length}`}
    </span>
  );
};

/**
 * A node with problems shows only its badge (the count): the problems themselves are in the panel below the map, so
 * no bubble opens over the card on hover.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function useIssueBubble(_issues: Issue[]) {
  const ref = useRef<HTMLDivElement>(null);
  return { ref, handlers: {}, bubble: null };
}

const status = (data: CourseNodeData, selected: boolean) => {
  const errors = data.issues.some((i) => i.level === "error");
  const warnings = !errors && data.issues.length > 0;
  return [
    selected ? "is-selected" : "",
    errors ? "has-error" : warnings ? "has-warning" : "",
    data.trail ? `trail-${data.trail}` : "",
  ].join(" ");
};

export const CardNode = memo(({ data, selected }: NodeProps<FlowNode>) => {
  const { node, lang, isStart, issues } = data;
  const style = TYPE_STYLE[node.type] ?? { color: "#888", icon: "?" };
  const title = localize(node.title, lang);
  const tip = useIssueBubble(issues);
  return (
    <div ref={tip.ref} {...tip.handlers} className={`card-node ${status(data, selected)}`} style={{ "--type-color": style.color } as React.CSSProperties}>
      <Handle type="target" position={Position.Top} className="handle" />
      <div className="card-head">
        <span className="type-icon" aria-hidden>
          {style.icon}
        </span>
        <span className="node-id">{node.id}</span>
        <span className="node-type">{t(`type.${node.type}`)}</span>
        {isStart && (
          <span className="start-flag" title={t("canvas.start")}>
            ▶
          </span>
        )}
      </div>
      <div className={`card-title ${title ? "" : "is-empty"}`}>{title || t("canvas.untitled")}</div>
      <Badge issues={issues} node={node.id} />
      {tip.bubble}
      <Handle type="source" position={Position.Bottom} className="handle" />
    </div>
  );
});

export const DiamondNode = memo(({ data, selected }: NodeProps<FlowNode>) => {
  const { node, lang, issues } = data;
  const style = TYPE_STYLE[node.type] ?? { color: "#888", icon: "?" };
  const title = localize(node.title, lang);
  const tip = useIssueBubble(issues);
  return (
    <div ref={tip.ref} {...tip.handlers} className={`diamond-node ${status(data, selected)}`} style={{ "--type-color": style.color } as React.CSSProperties}>
      <Handle type="target" position={Position.Top} className="handle" />
      <div className="diamond-shape" />
      <div className="diamond-body">
        <span className="type-icon" aria-hidden>
          {style.icon}
        </span>
        <span className="node-id">{node.id}</span>
      </div>
      <div className={`diamond-title ${title ? "" : "is-empty"}`} title={t(`type.${node.type}`)}>
        {title || t("canvas.untitled")}
      </div>
      <Badge issues={issues} node={node.id} />
      {tip.bubble}
      <Handle type="source" position={Position.Bottom} className="handle" />
    </div>
  );
});

/** Flat top and bottom, so the edges come in and leave at the middle of a side. */
const HEX = "31,1 89,1 119,52 89,103 31,103 1,52";
const HEX_RING = "28.5,-3.5 91.5,-3.5 124,52 91.5,107.5 28.5,107.5 -4,52";

export const HexagonNode = memo(({ data, selected }: NodeProps<FlowNode>) => {
  const { node, lang, isStart, issues } = data;
  const style = TYPE_STYLE[node.type] ?? { color: "#888", icon: "?" };
  const title = localize(node.title, lang);
  const content = node.content as { service?: unknown } | undefined;
  const service = typeof content?.service === "string" ? content.service : "";
  const tip = useIssueBubble(issues);
  return (
    <div ref={tip.ref} {...tip.handlers} className={`hexagon-node ${status(data, selected)}`} style={{ "--type-color": style.color } as React.CSSProperties}>
      <Handle type="target" position={Position.Top} className="handle" />
      <svg className="hexagon-shape" viewBox="0 0 120 104" aria-hidden>
        <polygon className="hexagon-ring" points={HEX_RING} />
        <polygon className="hexagon-fill" points={HEX} />
      </svg>
      <div className="diamond-body">
        <span className="type-icon" aria-hidden>
          {style.icon}
        </span>
        <span className="node-id">{node.id}</span>
        {isStart && (
          <span className="start-flag" title={t("canvas.start")}>
            ▶
          </span>
        )}
      </div>
      <div className="diamond-title" title={t(`type.${node.type}`)}>
        <span className={title ? "" : "is-empty"}>{title || t("canvas.untitled")}</span>
        {service && <span className="hexagon-service">{service}</span>}
      </div>
      <Badge issues={issues} node={node.id} />
      {tip.bubble}
      <Handle type="source" position={Position.Bottom} className="handle" />
    </div>
  );
});

export interface SectionData extends Record<string, unknown> {
  number: number;
  title: string;
  width: number;
  height: number;
}

const SECTION_COLORS = ["#4f7cff", "#f08c00", "#2f9e44", "#c05ce0", "#1098ad", "#e8590c", "#d6336c"];

export const sectionColor = (n: number) => SECTION_COLORS[(n - 1) % SECTION_COLORS.length];

export const SectionNode = memo(({ data }: NodeProps<Node<SectionData, "section">>) => (
  <div
    className="section-node"
    style={{ width: data.width, height: data.height, "--section-color": sectionColor(data.number) } as React.CSSProperties}
  >
    <span className="section-label">
      {data.number}. {data.title}
    </span>
  </div>
));

export const nodeTypes = { card: CardNode, diamond: DiamondNode, hexagon: HexagonNode, section: SectionNode };
