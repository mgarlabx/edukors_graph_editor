/**
 * The sidebar the inspector is in. It is Common's: open or closed is Common's to know and to remember, so the editor
 * asks its panel, and works it through its own toggle, which the arrows of the second bar stand in for.
 */
import { useSyncExternalStore } from "react";

const panel = () => document.getElementById("sidebar-panel");
const toggle = () => document.querySelector<HTMLElement>('.toolbar [data-command="sidebar"]');

export const isSidebarOpen = () => panel()?.classList.contains("is-open") ?? false;

export function openSidebar(open: boolean) {
  if (open !== isSidebarOpen()) toggle()?.click();
}

const watch = (changed: () => void) => {
  const el = panel();
  if (!el) return () => undefined;
  const observer = new MutationObserver(changed);
  observer.observe(el, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
};

export const useSidebarOpen = () => useSyncExternalStore(watch, isSidebarOpen);
