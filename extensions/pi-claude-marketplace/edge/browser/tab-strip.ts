/** @fileoverview The tabs of the browser, their order, and the strip that shows them. */

import assert from "node:assert/strict";

import type { Theme } from "../../platform/pi-api.ts";
import type { Button } from "./pointer.ts";

export const tabs = [
  "Browse",
  "Installed",
  "Marketplaces",
  "Pending",
  "Messages",
  "Settings",
] as const;
export type Tab = (typeof tabs)[number];

export interface TabStripOptions {
  readonly tab: Tab;
  readonly width: number;
  /** How many messages there are, in every scope. */
  readonly messages: number;
  readonly theme: Pick<Theme, "fg" | "inverse">;
  readonly open: (tab: Tab) => void;
}

/** The tab so many places further. Both ends of the strip meet. */
export function tabAfter(tab: Tab, step: 1 | -1): Tab {
  const next = tabs.at((tabs.indexOf(tab) + step) % tabs.length);
  assert.ok(next !== undefined);
  return next;
}

function messagesLabel(count: number): string {
  if (count > 100) {
    return "Messages (100+)";
  }

  return count ? "Messages (" + String(count) + ")" : "Messages";
}

/**
 * Draws every tab from 80 columns on. Below that it draws the current one with
 * its place, and beside it the number of messages.
 */
export function tabStrip({
  tab,
  width,
  messages,
  theme,
  open,
}: TabStripOptions): (string | Button)[] {
  const button = (text: string, target: Tab): Button => ({
    text,
    run: () => {
      open(target);
    },
  });
  const labelOf = (name: Tab) => (name === "Messages" ? messagesLabel(messages) : name);
  if (width >= 80) {
    return tabs.map((name) => {
      const text = " " + labelOf(name) + " ";
      return button(name === tab ? theme.inverse(text) : text, name);
    });
  }

  const place = String(tabs.indexOf(tab) + 1) + "/" + String(tabs.length);
  return [
    " ",
    button(theme.fg("muted", "‹ "), tabAfter(tab, -1)),
    theme.inverse(labelOf(tab)) + " " + place,
    button(theme.fg("muted", " ›"), tabAfter(tab, 1)),
    ...(messages && tab !== "Messages"
      ? ["  ", button(theme.fg("muted", messagesLabel(messages)), "Messages")]
      : []),
  ];
}
