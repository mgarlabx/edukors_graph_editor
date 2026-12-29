/**
 * choice, score and noul: `state`, what the AI judges, and one group for each question with what an item has in the
 * EGF: `key`, `instructions` and `criteria`, what an answer may be. The names are the file's, in every language, and
 * the groups start closed.
 */
import { useEffect, useRef, useState } from "react";
import type { Course, CourseNode } from "../schema/types";
import { describe, tip } from "../schema/describe";
import { newQuestion } from "../course/nodeTypes";
import { judgeKeyUses, optionUses, renameJudgeKey, renameOption } from "../course/ops";
import { onLeave } from "../store/docs";
import { useEditor } from "../store/editor";
import { AutoTextarea, Field, NumberInput } from "../ui/controls";
import { RowTools, StorageTextarea, move } from "./fields";
import { FoldGroup, useFolds, useNodeEdit } from "./common";
import { AddName, askName, askRemove, ItemTools } from "./namedItems";
import { t } from "../i18n";

const NAME = /^[a-z][a-z0-9-]*$/;
const MOST_LEVELS = 10;
const MOST_OPTIONS = 255;
/** The only field of a new state: the format asks for a name. */
const STATE_FIELD = "answer";
const FOLDS = "question";

type Item = Record<string, unknown>;
type State = Record<string, string | string[]>;
const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const itemsOf = (node: CourseNode | undefined): Item[] => (Array.isArray(node?.content?.items) ? node.content.items : []);
const nodeNow = (id: string) => useEditor.getState().course?.nodes.find((n) => n.id === id);

const nameProblem = (name: string, taken: string[]) => (NAME.test(name) && !taken.includes(name) ? null : t("insp.badKey"));
/** The keys a judge makes on its own cannot be the name of a question. */
const keyProblem = (name: string, taken: string[]) => {
  const suffix = ["-confidence", "-points"].find((ending) => name.endsWith(ending));
  if (suffix) return t("rule.judge-key-suffix", { suffix });
  return ["total", "percent"].includes(name) ? t("rule.judge-key-reserved", { key: name }) : nameProblem(name, taken);
};

export function JudgeForm({ node }: { node: CourseNode }) {
  const edit = useNodeEdit(node.id);
  const folds = useFolds();
  const items = itemsOf(node);
  return (
    <>
      <StateGroup node={node} />
      {items.map((item, i) => (
        <QuestionGroup key={i} node={node} item={item ?? {}} index={i} count={items.length} />
      ))}
      <button
        className="btn"
        onClick={() => {
          folds.toggle(`${FOLDS} ${items.length}`, true);
          edit((n) => {
            const list = itemsOf(n);
            let k = 1;
            while (list.some((x) => x?.key === `question-${k}`)) k++;
            n.content.items = [...list, newQuestion(n.type, `question-${k}`)];
          }, "add-j");
        }}
      >
        + {t("insp.addQuestion")}
      </button>
    </>
  );
}

/**
 * One text. A course written elsewhere may have several fields, or lists of texts: all of them are shown and can be
 * edited or removed, and none is added here.
 */
function StateGroup({ node }: { node: CourseNode }) {
  const edit = useNodeEdit(node.id);
  const entries = Object.entries(isMap(node.content?.state) ? (node.content.state as State) : {});
  if (!entries.length) entries.push([STATE_FIELD, ""]);
  const alone = entries.length === 1;
  const write = (name: string, text: string) =>
    edit((n) => {
      const state: State = isMap(n.content.state) ? (n.content.state as State) : {};
      n.content.state = { ...state, [name]: Array.isArray(state[name]) ? text.split("\n") : text };
    }, `state-${name}`);
  return (
    <FoldGroup id="state" help={tip("judgeState")}>
      {entries.map(([name, value]) => (
        <Field
          key={name}
          label={alone ? "" : <code>{name}</code>}
          actions={!alone && <ItemTools id={name} onRemove={() => edit((n) => delete n.content.state[name], `state-remove:${name}`)} />}
        >
          <StorageTextarea value={Array.isArray(value) ? value.join("\n") : String(value ?? "")} minRows={alone ? 4 : 2} owner={node.id} label={alone ? "state" : name} onChange={(v) => write(name, v)} />
        </Field>
      ))}
    </FoldGroup>
  );
}

function QuestionGroup({ node, item, index, count }: { node: CourseNode; item: Item; index: number; count: number }) {
  const edit = useNodeEdit(node.id);
  const folds = useFolds();
  const places = Array.from({ length: count }, (_, i) => i);
  const arrange = (order: number[], label: string) => {
    folds.arrange(FOLDS, order);
    edit((n) => (n.content.items = order.map((at) => n.content.items[at])), label);
  };
  const remove = async () => {
    const course = useEditor.getState().course!;
    const key = String(itemsOf(nodeNow(node.id))[index]?.key ?? "");
    if (await askRemove(key, judgeKeyUses(course, node.id, key))) arrange(places.filter((at) => at !== index), "remove-j");
  };
  const Criteria = node.type === "choice" ? ChoiceCriteria : node.type === "score" ? ScoreCriteria : NoulCriteria;
  return (
    <FoldGroup
      id={`${FOLDS} ${index}`}
      title={`question ${index + 1} · ${String(item.key ?? "")}`}
      actions={<RowTools index={index} count={count} onMove={(to) => arrange(move(places, index, to), "move-j")} onRemove={count > 1 ? () => void remove() : undefined} />}
    >
      <KeyField node={node} index={index} value={String(item.key ?? "")} />
      <Field label={<code>instructions</code>} help={tip("judgeInstructions")}>
        <StorageTextarea value={String(item.instructions ?? "")} minRows={3} owner={node.id} label="instructions" onChange={(v) => edit((n) => (n.content.items[index].instructions = v), `j${index}-instr`)} />
      </Field>
      <Field label={<code>criteria</code>} help={tip(`${node.type}Question`, "criteria")}>
        <div className="judge-criteria">
          <Criteria node={node} item={item} index={index} />
        </div>
      </Field>
    </FoldGroup>
  );
}

/**
 * Taken when the field is left, with Enter, or before the course is saved, exported or shown in another view: half a
 * name could be that of another value. The conditions and the texts that read the answer follow it.
 */
function KeyField({ node, index, value }: { node: CourseNode; index: number; value: string }) {
  const [typed, setTyped] = useState<string | null>(null);
  const others = itemsOf(node).flatMap((item, i) => (i === index ? [] : [String(item?.key ?? "")]));
  const problem = typed === null || typed === value ? null : keyProblem(typed, others);
  const take = () => {
    if (typed === null || problem) return;
    if (typed !== value) useEditor.getState().update((c) => renameJudgeKey(c, node.id, index, typed), `${node.id}:j${index}-key`);
    setTyped(null);
  };
  const latest = useRef(take);
  latest.current = take;
  useEffect(() => onLeave(() => latest.current()), []);
  return (
    <Field label={<code>key</code>} help={tip("judgeKey")} error={problem}>
      <input
        className={`input mono wide ${problem ? "is-invalid" : ""}`}
        value={typed ?? value}
        aria-label="key"
        aria-invalid={problem !== null}
        spellCheck={false}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && take()}
        onBlur={() => {
          take();
          setTyped(null);
        }}
      />
    </Field>
  );
}

interface CriteriaProps {
  node: CourseNode;
  item: Item;
  index: number;
}

function ChoiceCriteria({ node, item, index }: CriteriaProps) {
  const edit = useNodeEdit(node.id);
  const update = useEditor((s) => s.update);
  const criteria = isMap(item.criteria) ? (item.criteria as Record<string, string | null>) : {};
  const names = Object.keys(criteria);
  const rename = async (name: string) => {
    const next = await askName(name, (typed) => nameProblem(typed, names), t("insp.key"));
    if (next) update((c: Course) => renameOption(c, node.id, index, name, next), `${node.id}:c${index}-rename:${name}`);
  };
  const remove = async (name: string) => {
    if (await askRemove(name, optionUses(useEditor.getState().course!, node.id, index, name))) edit((n) => delete n.content.items[index].criteria[name], `c${index}-remove:${name}`);
  };
  return (
    <>
      {/* An option may have no text (null): it stays so until something is written. */}
      {names.map((name) => (
        <Field key={name} label={<code>{name}</code>} actions={<ItemTools id={name} onRename={(id) => void rename(id)} onRemove={(id) => void remove(id)} />}>
          <AutoTextarea minRows={1} value={String(criteria[name] ?? "")} aria-label={name} spellCheck onChange={(e) => edit((n) => (n.content.items[index].criteria[name] = e.target.value), `c${index}-${name}`)} />
        </Field>
      ))}
      <AddName
        label={t("insp.addKey")}
        name={t("insp.key")}
        disabled={names.length >= MOST_OPTIONS}
        isFree={(name) => nameProblem(name, names) === null}
        onAdd={(name) => edit((n) => (n.content.items[index].criteria = { ...(isMap(n.content.items[index].criteria) ? n.content.items[index].criteria : {}), [name]: "" }), `c${index}-add:${name}`)}
      />
      {names.length > 0 && !names.includes("unclear") && <p className="field-hint">{t("insp.unclearHint")}</p>}
    </>
  );
}

/** The key of a level is its place in the scale, so the levels have an order and no name. */
function ScoreCriteria({ node, item, index }: CriteriaProps) {
  const edit = useNodeEdit(node.id);
  const levels: string[] = Array.isArray(item.criteria) ? item.criteria : [];
  const points: number[] | undefined = Array.isArray(item.points) ? item.points : undefined;
  const set = (fn: (it: { criteria: string[]; points?: number[] }) => void, label: string) =>
    edit((n) => {
      const it = n.content.items[index];
      if (!Array.isArray(it.criteria)) it.criteria = [];
      fn(it);
    }, `s${index}-${label}`);
  return (
    <>
      {(levels.length > 0 || points) && (
        <label className="check small" title={describe("scoreQuestion", "points")}>
          <input
            type="checkbox"
            checked={Boolean(points)}
            onChange={(e) =>
              set((it) => {
                if (e.target.checked) it.points = it.criteria.map((_, k) => Math.round((k * 100) / Math.max(1, it.criteria.length - 1)));
                else delete it.points;
              }, "points-toggle")
            }
          />
          {t("insp.points")}
        </label>
      )}
      {levels.map((level, j) => (
        <Field
          key={j}
          label={<code>{j}</code>}
          actions={
            <>
              {points && <NumberInput className="input-points" value={points[j]} min={0} aria-label={`${t("scale.points")} ${j}`} onChange={(v) => set((it) => ((it.points as number[])[j] = v ?? 0), `p${j}`)} />}
              <RowTools
                index={j}
                count={levels.length}
                onMove={(to) =>
                  set((it) => {
                    it.criteria = move(it.criteria, j, to);
                    if (it.points) it.points = move(it.points, j, to);
                  }, "move")
                }
              />
              <ItemTools
                id={String(j)}
                onRemove={() =>
                  set((it) => {
                    it.criteria.splice(j, 1);
                    it.points?.splice(j, 1);
                    if (!it.criteria.length) delete it.points;
                  }, "remove")
                }
              />
            </>
          }
        >
          <AutoTextarea minRows={1} value={String(level ?? "")} aria-label={`${t("scale.level")} ${j}`} spellCheck onChange={(e) => set((it) => (it.criteria[j] = e.target.value), `l${j}`)} />
        </Field>
      ))}
      <button
        className="btn btn-small"
        disabled={levels.length >= MOST_LEVELS}
        onClick={() =>
          set((it) => {
            it.criteria.push("");
            if (it.points) it.points.push(Math.max(0, ...it.points));
          }, "add")
        }
      >
        + {t("insp.addLevel")}
      </button>
      {levels.length > 1 && <p className="field-hint">{t("insp.levelHint", { max: levels.length - 1 })}</p>}
    </>
  );
}

const SIDES = ["true", "false"];

/** The format has two keys for it, `true` and `false`, and asks for neither. */
function NoulCriteria({ node, item, index }: CriteriaProps) {
  const edit = useNodeEdit(node.id);
  const criteria = isMap(item.criteria) ? (item.criteria as Record<string, string>) : {};
  const missing = SIDES.filter((side) => !(side in criteria));
  const add = (side: string) =>
    edit((n) => {
      const it = n.content.items[index];
      const all: Record<string, unknown> = { ...(isMap(it.criteria) ? it.criteria : {}), [side]: "" };
      it.criteria = Object.fromEntries(SIDES.filter((name) => name in all).map((name) => [name, all[name]]));
    }, `n${index}-add:${side}`);
  const remove = (side: string) =>
    edit((n) => {
      const it = n.content.items[index];
      delete it.criteria[side];
      if (!Object.keys(it.criteria).length) delete it.criteria;
    }, `n${index}-remove:${side}`);
  return (
    <>
      {Object.keys(criteria).map((side) => (
        <Field key={side} label={<code>{side}</code>} actions={<ItemTools id={side} onRemove={remove} />}>
          <AutoTextarea minRows={1} value={String(criteria[side] ?? "")} aria-label={side} spellCheck onChange={(e) => edit((n) => (n.content.items[index].criteria[side] = e.target.value), `n${index}-${side}`)} />
        </Field>
      ))}
      {missing.length > 0 && (
        <div className="row">
          {missing.map((side) => (
            <button key={side} className="btn btn-small" onClick={() => add(side)}>
              + {t("insp.add", { what: side })}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
