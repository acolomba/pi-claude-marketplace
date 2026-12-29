/** @fileoverview Edits one installation's options without sharing text or cuts with Pi. */
import assert from "node:assert/strict";

import { isKeyRelease, parseKey, visibleWidth } from "@earendil-works/pi-tui";

import { clean, cut, plain } from "./browser-text.ts";
import { CutRing, SearchEditor } from "./text-editor.ts";

import type { OptionField, OptionSelection } from "../../orchestrators/plugin/option-list.ts";
import type { TypedOption } from "../../orchestrators/plugin/option-save.ts";
import type { PluginBrowserOptions } from "./plugin-browser.ts";

/** Supplies the host and one private selection for the editor. */
export interface FormOptions extends Pick<PluginBrowserOptions, "theme" | "tui"> {
  readonly title: string;
  readonly selection: OptionSelection;
  readonly finish: (pairs: readonly TypedOption[]) => void;
}

interface Draft {
  readonly field: OptionField;
  readonly editor: SearchEditor;
  readonly choices?: readonly string[];
}

function draft(field: OptionField): Draft {
  const editor = new SearchEditor(new CutRing(), "search");
  const choices = field.type === "boolean" ? ["false", "true"] : field.choices;
  if (!field.sensitive && choices) {
    const initial = field.current ?? field.defaultText ?? choices[0];
    assert.ok(initial !== undefined);
    editor.open(initial);
    return { field, editor, choices };
  }

  editor.open(field.current ?? "");
  return { field, editor };
}

function caption(field: OptionField): string {
  const label = clean(field.title).replace(/ +/gu, " ");
  const required = field.required ? "required" : "optional";
  const status = field.state === "not-set" ? "unset" : "set";
  const invalid = field.state === "not-usable" ? " {invalid}" : "";
  return `${label} (${field.key}) · ${required}, ${field.sensitive ? "sensitive, " : ""}${status}${invalid}`;
}

function changes(rows: readonly Draft[]): TypedOption[] {
  const pairs: TypedOption[] = [];
  for (const { field, editor, choices } of rows) {
    if (!choices && editor.text !== (field.current ?? "")) {
      pairs.push({ key: field.key, text: editor.text });
    }
  }

  return pairs;
}

/** Mounts a private editor in a browser or a standalone Pi overlay. */
export class OptionForm {
  private readonly options: FormOptions;
  private readonly rows: Draft[];
  private cursor = 0;

  constructor(options: FormOptions) {
    this.options = options;
    this.rows = options.selection.fields.map(draft);
  }

  invalidate(): void {
    // Pi supplies the new dimensions on each render.
  }

  dispose(): void {
    this.rows.length = 0;
  }

  handleInput(data: string): void {
    if (!this.rows.length || isKeyRelease(data)) {
      return;
    }

    const key = parseKey(data);
    const active = this.rows[this.cursor];
    if (key === "escape" || (key === "enter" && this.cursor >= this.rows.length - 1)) {
      const pairs = key === "escape" ? [] : changes(this.rows);
      this.dispose();
      this.options.finish(pairs);
      return;
    }

    if (key === "up") {
      this.cursor = Math.max(0, this.cursor - 1);
    } else if (key === "enter" || key === "down") {
      this.cursor = Math.min(this.rows.length, this.cursor + 1);
    } else if (active && !active.choices) {
      active.editor.handle(data);
    }

    this.options.tui.requestRender();
  }

  private row({ field, editor, choices }: Draft, focused: boolean, width: number): string {
    const { theme } = this.options;
    const prefix = (focused ? "  ❯ " : "    ") + cut(caption(field), width - 18) + "  ";
    const room = width - visibleWidth(prefix);
    let shown: string;
    if (field.sensitive) {
      const hint = field.state === "set" ? "(unchanged)" : "";
      shown = editor.text ? "********" : hint;
    } else if (choices) {
      shown = "◀ " + cut(plain(editor.text), room - 4) + " ▶";
    } else {
      shown = focused ? editor.render(room, theme, " ") : cut(plain(editor.text), room);
    }

    return (focused ? theme.fg("accent", prefix) : prefix) + shown;
  }

  render(width: number): string[] {
    if (!this.rows.length) {
      return [];
    }

    const { theme, title, tui } = this.options;
    const active = this.rows[this.cursor];
    const detail =
      active && "reason" in active.field ? active.field.reason : (active?.field.description ?? "");
    const enter = this.cursor >= this.rows.length - 1 ? "Save" : "Next";
    const lines = [
      "",
      theme.fg("accent", cut("  Configure " + clean(title), width)),
      "",
      ...this.rows.map((row, index) => this.row(row, index === this.cursor, width)),
      "",
      active ? "    Save" : "  ❯ Save",
      "",
      cut("  " + clean(detail), width),
      "",
      theme.fg("muted", "  ↑↓ Move · Enter " + enter + " · Esc Cancel"),
    ];
    return lines.concat(Array<string>(Math.max(0, tui.terminal.rows - lines.length)).fill(""));
  }
}
