/**
 * Items that go by a name: adding one, and the pencil and the bin beside each. The course's resources, the messages of
 * a step and the options of a judge share them.
 */
import { useState } from "react";
import { IconButton } from "../ui/controls";
import { confirm, prompt } from "../ui/dialogs";
import { EditIcon, TrashIcon } from "../ui/icons";
import { t } from "../i18n";

/** A name to add: the button, `label`, waits for one that `isFree` accepts. */
export function AddName({ isFree, label, name: placeholder = t("res.name"), disabled, onAdd }: { isFree: (name: string) => boolean; label: string; name?: string; disabled?: boolean; onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  const ok = !disabled && isFree(name);
  const add = () => {
    if (!ok) return;
    onAdd(name);
    setName("");
  };
  return (
    <div className="row">
      <input
        className={`input mono grow ${name && !ok ? "is-invalid" : ""}`}
        value={name}
        placeholder={placeholder}
        aria-label={`${label}: ${placeholder}`}
        disabled={disabled}
        onChange={(e) => setName(e.target.value.trim())}
        onKeyDown={(e) => e.key === "Enter" && add()}
      />
      <button className="btn btn-small" disabled={!ok} onClick={add}>
        + {label}
      </button>
    </div>
  );
}

export interface ItemActions {
  onRename?: (id: string) => void;
  onRemove?: (id: string) => void;
}

/** Rename and remove, beside an item's name. In the line that folds the item, a click on them does not fold it. */
export const ItemTools = ({ id, onRename, onRemove }: ItemActions & { id: string }) => (
  <span className="field-actions" onClick={(e) => e.preventDefault()}>
    {onRename && (
      <IconButton title={t("insp.rename")} onClick={() => onRename(id)}>
        <EditIcon size={15} />
      </IconButton>
    )}
    {onRemove && (
      <IconButton title={t("insp.remove")} className="danger" onClick={() => onRemove(id)}>
        <TrashIcon size={15} />
      </IconButton>
    )}
  </span>
);

export const listed = (places: string[]) => places.join(", ");

/** Asks for another name; `check` says what is wrong with one, or null. Null: no change. */
export async function askName(id: string, check: (name: string) => string | null, label = t("res.name")): Promise<string | null> {
  const name = await prompt(t("insp.rename"), label, id, undefined, (typed) => (typed.trim() === id ? null : check(typed.trim())));
  return name === null || name.trim() === id ? null : name.trim();
}

/** One nothing uses goes at once; for the others, says where they are used first. */
export const askRemove = async (id: string, places: string[]) =>
  !places.length || confirm(t("res.removeUsed", { name: id, places: listed(places) }), t("res.removeTitle", { name: id }), t("insp.remove"), true);
