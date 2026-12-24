/** @fileoverview The tabs of the browser, their order, and the strip that shows them. */

import assert from "node:assert/strict";

import type { Theme } from "../../platform/pi-api.ts";
import type { Button } from "./pointer.ts";

export const tabs = ["Browse", "Installed", "Marketplaces", "Settings"] as const;
export type Tab = (typeof tabs)[number];

export interface TabStripOptions {
  readonly tab: Tab;
  readonly width: number;
  readonly theme: Pick<Theme, "fg" | "inverse">;
  readonly open: (tab: Tab) => void;
}

/** The tab so many places further. Both ends of the strip meet. */
export function tabAfter(tab: Tab, step: 1 | -1): Tab {
  const next = tabs.at((tabs.indexOf(tab) + step) % tabs.length);
  assert.ok(next !== undefined);
  return next;
}

/** Draws every tab from 80 columns on, and below that the current one with its place. */
export function tabStrip({ tab, width, theme, open }: TabStripOptions): (string | Button)[] {
  const button = (text: string, target: Tab): Button => ({
    text,
    run: () => {
      open(target);
    },
  });
  if (width >= 80) {
    return tabs.map((name) => {
      const text = " " + name + " ";
      return button(name === tab ? theme.inverse(text) : text, name);
    });
  }

  const place = String(tabs.indexOf(tab) + 1) + "/" + String(tabs.length);
  return [
    " ",
    button(theme.fg("muted", "‹ "), tabAfter(tab, -1)),
    theme.inverse(tab) + " " + place,
    button(theme.fg("muted", " ›"), tabAfter(tab, 1)),
  ];
}
