/**
 * The `when` of an edge as a tree of and/or groups (plan 5.3).
 *
 * Keys are offered from what the course produces, each with its scale; the
 * value box takes the shape of the key (a number, one of the options, true or
 * false, a text); and the editor warns where the player would never agree with
 * the author -- `eq` on a number the AI produced, a level compared against a
 * percentage.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Condition, Operator } from "../schema/types";
import { useEditor } from "../store/editor";
import { enumDescription } from "../schema/describe";
import { isNumeric, keysOfCourse, OPERATOR_SYMBOL, operatorsFor, scaleLabel, type KeyInfo } from "../course/keys";
import { IconButton } from "../ui/controls";
import { contextKeys, responseKeys } from "../course/graphSettings";
import { useCurrentThisGraph } from "../store/thisGraph";
import { onLeave } from "../store/docs";
import { t } from "../i18n";

type Cmp = { key: string; operator: Operator; value: string | number | boolean };

const isGroup = (c: Condition): c is { and: Condition[] } | { or: Condition[] } => "and" in c || "or" in c;
const joinerOf = (c: Condition) => ("and" in c ? "and" : "or");
const childrenOf = (c: Condition): Condition[] => ("and" in c ? c.and : "or" in c ? c.or : []);

const blank = (keys: KeyInfo[]): Cmp => {
  const k = keys[0];
  if (!k) return { key: "", operator: "eq", value: "" };
  return { key: k.key, operator: operatorsFor(k.scale)[0], value: defaultValue(k) };
};

const defaultValue = (k: KeyInfo | undefined): string | number | boolean => {
  if (!k) return "";
  if (k.scale === "bool") return true;
  if (k.scale === "option" || k.scale === "list") return k.options?.[0] ?? "";
  if (k.scale === "percent") return 70;
  if (k.scale === "unit") return 0.5;
  if (k.scale === "level") return Math.max(0, (k.levels ?? 2) - 2);
  if (isNumeric(k.scale)) return 1;
  return "";
};

export function ConditionEditor({ value, onChange }: { value: Condition; onChange: (c: Condition) => void }) {
  const course = useEditor((s) => s.course)!;
  const lang = useEditor((s) => s.canvasLang);
  // The course's keys, those of the test context (Settings → This course), read as ctx.<name>, and those of the test
  // response of each action, read as <id>.<name>.
  const { testContext, testResponses } = useCurrentThisGraph();
  const keys = useMemo(
    () => [...keysOfCourse(course, lang), ...contextKeys(testContext), ...responseKeys(course, testResponses ?? {})],
    [course, lang, testContext, testResponses],
  );
  return (
    <div className="condition">
      <ConditionNode value={value} onChange={onChange} keys={keys} depth={0} />
      {!isGroup(value) && (
        <button className="btn btn-small" onClick={() => onChange({ and: [value, blank(keys)] })}>
          + {t("edges.addCondition")}
        </button>
      )}
    </div>
  );
}

function ConditionNode({
  value,
  onChange,
  onRemove,
  keys,
  depth,
}: {
  value: Condition;
  onChange: (c: Condition) => void;
  onRemove?: () => void;
  keys: KeyInfo[];
  depth: number;
}) {
  if (!isGroup(value))
    return <ComparisonRow value={value as Cmp} onChange={onChange} onRemove={onRemove} keys={keys} />;

  const joiner = joinerOf(value);
  const children = childrenOf(value);
  const setChildren = (list: Condition[]) => onChange(joiner === "and" ? { and: list } : { or: list });
  return (
    <div className={`cond-group depth-${depth % 3}`}>
      <div className="cond-group-head">
        <div className="segmented" role="radiogroup" aria-label={t("cond.joiner")}>
          {(["and", "or"] as const).map((j) => (
            <button key={j} role="radio" aria-checked={joiner === j} className={joiner === j ? "is-on" : ""} onClick={() => onChange(j === "and" ? { and: children } : { or: children })}>
              {t(`cond.${j}`)}
            </button>
          ))}
        </div>
        <span className="muted small">{joiner === "and" ? t("cond.allHint") : t("cond.anyHint")}</span>
        <span className="spacer" />
        {children.length === 1 && (
          <button className="link" onClick={() => onChange(children[0])}>
            {t("cond.unwrap")}
          </button>
        )}
        {onRemove && (
          <IconButton title={t("insp.remove")} onClick={onRemove} className="danger">
            ×
          </IconButton>
        )}
      </div>
      {children.length < 2 && <div className="notice notice-warning">{t("cond.groupNeedsTwo")}</div>}
      <div className="cond-children">
        {children.map((child, i) => (
          <ConditionNode
            key={i}
            value={child}
            keys={keys}
            depth={depth + 1}
            onChange={(c) => setChildren(children.map((x, k) => (k === i ? c : x)))}
            onRemove={() => setChildren(children.filter((_, k) => k !== i))}
          />
        ))}
      </div>
      <div className="row">
        <button className="btn btn-small" onClick={() => setChildren([...children, blank(keys)])}>
          + {t("edges.addCondition")}
        </button>
        <button className="btn btn-small" onClick={() => setChildren([...children, { [joiner === "and" ? "or" : "and"]: [blank(keys), blank(keys)] } as Condition])}>
          + {t("cond.addGroup")}
        </button>
      </div>
    </div>
  );
}

/** A key a condition may test, as the schema writes it. */
const VALID_KEY = /^(?:(dm|dh|q|f|b|c|s|n)[0-9]+\.[a-z][a-z0-9-]*|(?:ctx|a[0-9]+)(\.[a-z0-9][a-z0-9-]*)+)$/;

/**
 * The key as a text to correct, with the known ones to pick: a click or ↓ lists them all, typing narrows them. Taken when
 * the box is left, with Enter or picked; none in the list is active until an arrow picks it, so Enter takes what is written.
 */
function KeyInput({ value, keys, onTake }: { value: string; keys: KeyInfo[]; onTake: (key: string) => void }) {
  const [text, setText] = useState(value);
  const [filter, setFilter] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const taken = useRef(value);
  useEffect(() => {
    taken.current = value;
    setText(value);
  }, [value]);
  const matches = filter === null ? [] : keys.filter((k) => k.key.toLowerCase().includes(filter.trim().toLowerCase()));
  const list = (next: string | null) => {
    setFilter(next);
    setActive(-1);
  };
  const take = (next: string) => {
    list(null);
    const key = next.trim();
    setText(key || taken.current);
    if (!key || key === taken.current) return;
    taken.current = key;
    onTake(key);
  };
  // Also before the course is saved, exported or shown in another view.
  const latest = useRef(() => {});
  latest.current = () => take(text);
  useEffect(() => onLeave(() => latest.current()), []);
  return (
    <div className="storage-box cond-key">
      <input
        className="input mono"
        spellCheck={false}
        value={text}
        title={text}
        placeholder={t("cond.pickKey")}
        aria-label={t("cond.pickKey")}
        onClick={() => filter === null && list("")}
        onChange={(e) => {
          setText(e.target.value);
          list(e.target.value);
        }}
        onBlur={() => take(text)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "ArrowDown" && filter === null) list("");
          else if (e.key === "ArrowDown" && matches.length) setActive((a) => (a + 1) % matches.length);
          else if (e.key === "ArrowUp" && matches.length) setActive((a) => (a <= 0 ? matches.length : a) - 1);
          else if (e.key === "Enter") take(active === -1 ? text : (matches[active]?.key ?? text));
          else if (e.key === "Escape" && filter !== null) list(null);
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      />
      {matches.length > 0 && (
        <div className="autocomplete" role="listbox" aria-label={t("cond.pickKey")} onMouseDown={(e) => e.preventDefault()}>
          {matches.map((k, i) => (
            <button
              key={k.key}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={i === active}
              ref={(el) => void (i === active && el?.scrollIntoView({ block: "nearest" }))}
              className={`autocomplete-item ${i === active ? "is-active" : ""}`}
              onClick={() => take(k.key)}
            >
              <code>{k.key}</code>
              <span className="muted">{scaleLabel(k)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ComparisonRow({ value, onChange, onRemove, keys }: { value: Cmp; onChange: (c: Condition) => void; onRemove?: () => void; keys: KeyInfo[] }) {
  const info = keys.find((k) => k.key === value.key);
  const ops = info ? operatorsFor(info.scale) : (["eq", "ne", "gt", "gte", "lt", "lte", "contains", "not-contains"] as Operator[]);
  const allOps = ops.includes(value.operator) ? ops : [...ops, value.operator];
  const warnings: string[] = [];
  if (info?.ai && isNumeric(info.scale) && (value.operator === "eq" || value.operator === "ne")) warnings.push(t("cond.warnEqAi"));
  if (info?.scale === "level" && typeof value.value === "number" && value.value > (info.levels ?? 1) - 1)
    warnings.push(t("cond.warnLevel", { max: (info.levels ?? 1) - 1, node: info.node }));
  if (info?.scale === "unit" && typeof value.value === "number" && value.value > 1) warnings.push(t("cond.warnUnit"));
  if (info?.scale === "percent" && typeof value.value === "number" && value.value > 100) warnings.push(t("cond.warnPercent"));
  if (info && isNumeric(info.scale) && typeof value.value !== "number") warnings.push(t("cond.warnNotNumber"));
  if (info?.scale === "bool" && typeof value.value !== "boolean") warnings.push(t("cond.warnBool"));
  const untested = !info && /^a[0-9]+\./.test(value.key) && VALID_KEY.test(value.key);
  if (!info && value.key && !untested) warnings.push(t(VALID_KEY.test(value.key) ? "cond.warnUnknownKey" : "cond.warnInvalidKey"));
  const take = (key: string) => {
    const k = keys.find((x) => x.key === key);
    const nextOps = k ? operatorsFor(k.scale) : [value.operator];
    onChange({ key, operator: nextOps.includes(value.operator) ? value.operator : nextOps[0], value: k ? defaultValue(k) : value.value });
  };

  return (
    <div className="cond-row">
      <div className="cond-fields">
        <KeyInput value={value.key} keys={keys} onTake={take} />
        <select className="input cond-op" value={value.operator} onChange={(e) => onChange({ ...value, operator: e.target.value as Operator })} title={enumDescription("comparison", "operator", value.operator)}>
          {allOps.map((op) => (
            <option key={op} value={op} title={enumDescription("comparison", "operator", op)}>
              {OPERATOR_SYMBOL[op]} {op}
            </option>
          ))}
        </select>
        <ValueInput info={info} loose={!info} value={value.value} onChange={(v) => onChange({ ...value, value: v })} />
        {onRemove && (
          <IconButton title={t("insp.remove")} onClick={onRemove} className="danger">
            ×
          </IconButton>
        )}
      </div>
      {info && (
        <div className="cond-scale muted small">
          {t(`scale.${info.scale}`)}: {scaleLabel(info)}
          {info.ai ? ` · ${t("cond.fromAi")}` : ""}
        </div>
      )}
      {untested && <div className="cond-scale muted small">{t("cond.actionKeyUntested", { node: value.key.slice(0, value.key.indexOf(".")) })}</div>}
      {warnings.map((w) => (
        <div key={w} className="notice notice-warning">
          {w}
        </div>
      ))}
    </div>
  );
}

/** A value typed for a key nothing describes: true, false and numbers as such, anything else as a text. */
const literal = (text: string): string | number | boolean =>
  text === "true" ? true : text === "false" ? false : text.trim() !== "" && Number.isFinite(Number(text)) ? Number(text) : text;

function ValueInput({ info, loose, value, onChange }: { info?: KeyInfo; loose?: boolean; value: string | number | boolean; onChange: (v: string | number | boolean) => void }) {
  if (loose)
    return <input className="input cond-value" value={String(value)} title={typeof value} onChange={(e) => onChange(literal(e.target.value))} />;
  if (info?.scale === "bool")
    return (
      <select className="input cond-value" value={String(value)} onChange={(e) => onChange(e.target.value === "true")}>
        <option value="true">true</option>
        <option value="false">false</option>
      </select>
    );
  if ((info?.scale === "option" || info?.scale === "list") && info.options?.length)
    return (
      <select className="input cond-value" value={String(value)} onChange={(e) => onChange(e.target.value)}>
        {!info.options.includes(String(value)) && <option value={String(value)}>{String(value)}</option>}
        {info.options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  if (info && isNumeric(info.scale))
    return (
      <input
        className="input cond-value"
        type="number"
        step="any"
        value={typeof value === "number" ? value : ""}
        min={0}
        max={info.scale === "percent" ? 100 : info.scale === "unit" ? 1 : info.scale === "level" ? Math.max(0, (info.levels ?? 1) - 1) : undefined}
        onChange={(e) => e.target.value !== "" && onChange(Number(e.target.value))}
      />
    );
  return <input className="input cond-value" value={String(value)} onChange={(e) => onChange(e.target.value)} />;
}
