/** @fileoverview The hints of a list whose plugins can be checked for an install. */

import { visibleWidth } from "@earendil-works/pi-tui";

const search = "type to search";

/** What `i` installs. A plugin without a box in the list has to be counted (TUI-S87). */
export function installHint(count: number, hidden: number): string {
  if (count === 0) {
    return "";
  }

  return "i install " + String(count) + (hidden ? " (" + String(hidden) + " hidden)" : "");
}

/** `checked` says whether the marked row is checked. A row without a box has none. */
export function pluginHints(width: number, checked: boolean | undefined, install: string): string {
  const isWide = width >= 70;
  const box = checked ? "Space deselect" : "Space select";
  const hints = [
    isWide ? "↑ ↓ navigate" : "↑↓ move",
    checked === undefined ? undefined : box,
    install,
    isWide ? "Enter details" : "Enter open",
    search,
  ].filter(Boolean);
  const isTooWide = () => visibleWidth(hints.join(" · ")) > width - 3;
  // The keys of a search and of a move are known from every list, so they go first.
  if (isTooWide()) {
    hints.pop();
  }

  if (isTooWide()) {
    hints.shift();
  }

  return hints.join(" · ");
}
