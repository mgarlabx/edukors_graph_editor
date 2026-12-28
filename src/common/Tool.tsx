import type { ReactNode } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
const svg = (name: string) => ({ __html: (globalThis as any).EdukorsIcons.svg(name) });

interface ToolProps {
  /** a name in Common's catalog, or an icon of the editor's own (src/ui/icons.tsx) */
  icon: string | ReactNode;
  label: string;
  keys?: string;
  pressed?: boolean;
  /** shown, but out of reach for now */
  disabled?: boolean;
  /** what tells it from the others of its bar */
  id?: string;
  className?: string;
  onClick: (button: HTMLButtonElement) => void;
}

/** An icon button of a bar, as Common draws its own, with its name in a tooltip. The focus stays where it was. */
export function Tool({ icon, label, keys, pressed, disabled, id, className = "", onClick }: ToolProps) {
  return (
    <button
      type="button"
      className={`tool ${className}`}
      data-tool={id}
      aria-label={label}
      aria-pressed={pressed}
      aria-disabled={disabled || undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        if (disabled) return;
        e.currentTarget.classList.add("is-used");
        onClick(e.currentTarget);
      }}
      onMouseLeave={(e) => e.currentTarget.classList.remove("is-used")}
    >
      {typeof icon === "string" ? <span className="graph-contents" dangerouslySetInnerHTML={svg(icon)} /> : <span className="graph-contents">{icon}</span>}
      <span className="tooltip" aria-hidden="true">
        {keys ? `${label} (${keys})` : label}
      </span>
    </button>
  );
}
