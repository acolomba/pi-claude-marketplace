/** @fileoverview Edits one installation's options without sharing text or cuts with Pi. */
import assert from "node:assert/strict";

import { isKeyRelease, parseKey, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

import { typedOptionValue } from "../../domain/option-values.ts";

import { clean, cut, plain } from "./browser-text.ts";
import { CutRing, SearchEditor } from "./text-editor.ts";
import { rangeText, windowOf } from "./viewport.ts";

import type { OptionField, OptionSelection } from "../../orchestrators/plugin/option-list.ts";
import type { TypedOption } from "../../orchestrators/plugin/option-save.ts";
import type { Scope } from "../../shared/types.ts";
import type { PluginBrowserOptions } from "./plugin-browser.ts";

/** Supplies the host and one private selection for the editor. */
export interface FormOptions extends Pick<PluginBrowserOptions, "theme" | "tui"> {
  readonly plugin: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly selection: OptionSelection;
  readonly finish: (pairs: readonly TypedOption[]) => void;
}

interface Draft {
  readonly field: OptionField;
  readonly editor: SearchEditor;
  readonly original: string;
  readonly choices?: readonly string[];
  selected?: true;
  rejectedPaste?: true;
}

function selectorText(field: OptionField, text: string): string {
  if (field.type !== "boolean") {
    return text;
  }

  const parsed = typedOptionValue(field.key, field, text, ["claude-plugins.json"]);
  return parsed.ok ? String(parsed.value) : text;
}

function draft(field: OptionField): Draft {
  const editor = new SearchEditor(new CutRing(), "search");
  const choices = field.type === "boolean" ? ["false", "true"] : field.choices;
  if (!field.sensitive && choices) {
    const initial = field.current ?? field.defaultText ?? choices[0];
    assert.ok(initial !== undefined);
    const shown = selectorText(field, initial);
    editor.open(shown);
    return { field, editor, choices, original: field.current === undefined ? "" : shown };
  }

  editor.open(field.current ?? "");
  return { field, editor, original: editor.text };
}

function heading(
  { plugin, marketplace, scope }: FormOptions,
  range: string,
  width: number,
): string {
  const prefix = "  Configure ";
  const suffix = ` [${scope}]${range}`;
  const room = width - visibleWidth(prefix + suffix) - 1;
  const name = clean(plugin);
  const market = cut(clean(marketplace), Math.max(Math.floor(room / 2), room - visibleWidth(name)));
  return prefix + cut(name, room - visibleWidth(market)) + "@" + market + suffix;
}

function caption(field: OptionField, width: number): string {
  const label = clean(field.title).replace(/ +/gu, " ");
  const required = field.required ? "required" : "optional";
  const status = field.state === "not-set" ? "unset" : "set";
  const invalid = field.state === "not-usable" ? " {invalid}" : "";
  const state = ` · ${required}, ${field.sensitive ? "sensitive, " : ""}${status}${invalid}`;
  const room = width - visibleWidth(state) - 3;
  const key = cut(field.key, Math.max(Math.floor(room / 2), room - visibleWidth(label)));
  return `${cut(label, room - visibleWidth(key))} (${key})${state}`;
}

function edit(row: Draft, data: string): void {
  const { choices, editor } = row;
  if (choices) {
    const key = parseKey(data);
    if (key === "left" || key === "right") {
      const at = choices.indexOf(editor.text);
      const index = (at + choices.length + (key === "left" ? -1 : 1)) % choices.length;
      const choice = choices[index];
      assert.ok(choice !== undefined);
      editor.open(choice);
      row.selected = true;
    }

    return;
  }

  // The search editor trims trailing newlines in a paste. Options must reject them.
  if (data.startsWith("\x1b[200~") && /[\p{Cc}\p{Zl}\p{Zp}]/u.test(data.slice(6, -6))) {
    row.rejectedPaste = true;
    return;
  }

  if (editor.handle(data)) {
    delete row.rejectedPaste;
  }
}

function change({ field, editor, choices, selected, original }: Draft): TypedOption | undefined {
  if ((choices && !selected) || editor.text === original) {
    return undefined;
  }

  return { key: field.key, text: editor.text };
}

function problem(
  row: Draft,
  preview: OptionSelection["preview"],
  saving: boolean,
): string | undefined {
  const { field, choices } = row;
  if (row.rejectedPaste) {
    return "Use one line without control characters.";
  }

  const pair = change(row);
  if (pair) {
    return preview(pair);
  }

  if ("reason" in field && (!saving || field.required)) {
    return field.reason;
  }

  if (saving && field.required && field.state === "not-set" && !(choices && field.hasDefault)) {
    return field.key + " is required.";
  }

  return undefined;
}

function fieldText(
  row: Draft,
  focused: boolean,
  room: number,
  theme: FormOptions["theme"],
): string {
  const { field, editor, choices } = row;
  if (choices) {
    return "◀ " + cut(plain(editor.text), room - 4) + " ▶";
  }

  if (!field.sensitive) {
    return focused ? editor.render(room, theme, " ") : cut(plain(editor.text), room);
  }

  if (!editor.text) {
    const hint = field.state === "set" ? "(unchanged)" : " ";
    return focused ? theme.inverse(hint.charAt(0)) + hint.slice(1) : hint;
  }

  // The host's theme must never receive a secret, even for the caret.
  if (focused) {
    return editor.render(
      room,
      {
        fg: (_color, text) => "*".repeat(visibleWidth(text)),
        inverse: (text) => theme.inverse(text === " " ? " " : "*"),
      },
      " ",
    );
  }

  return "*".repeat(Math.min(room, visibleWidth(editor.text)));
}

/** Mounts a private editor in a browser or a standalone Pi overlay. */
export class OptionForm {
  private readonly options: FormOptions;
  private readonly rows: Draft[];
  private cursor = 0;
  private offset = 0;
  private width = 0;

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

  private tooSmall(): boolean {
    const { columns, rows } = this.options.tui.terminal;
    return this.width < 60 || columns < 60 || rows < 20;
  }

  private refusal(): string | undefined {
    for (const row of this.rows) {
      const reason = problem(row, this.options.selection.preview, true);
      if (reason) {
        return reason;
      }
    }

    return undefined;
  }

  handleInput(data: string): void {
    if (!this.rows.length || isKeyRelease(data)) {
      return;
    }

    const key = parseKey(data);
    const active = this.rows[this.cursor];
    if (key === "escape") {
      this.dispose();
      this.options.finish([]);
      return;
    }

    if (this.tooSmall()) {
      return;
    }

    if (key === "enter" && this.cursor >= this.rows.length - 1 && !this.refusal()) {
      const pairs = this.rows.map(change).filter((pair) => pair !== undefined);
      this.dispose();
      this.options.finish(pairs);
      return;
    }

    if (key === "up") {
      this.cursor = Math.max(0, this.cursor - 1);
    } else if (key === "enter" || key === "down") {
      this.cursor = Math.min(this.rows.length, this.cursor + 1);
    } else if (active) {
      edit(active, data);
    }

    this.options.tui.requestRender();
  }

  private row(row: Draft, focused: boolean, width: number, narrow: boolean): string[] {
    const { theme } = this.options;
    const prefix = (focused ? "  ❯ " : "    ") + caption(row.field, width - (narrow ? 4 : 18));
    const label = focused ? theme.fg("accent", prefix) : prefix;
    const room = width - (narrow ? 4 : visibleWidth(prefix) + 2);
    const { choices, editor } = row;
    if (
      focused &&
      choices &&
      row.field.type !== "boolean" &&
      visibleWidth(editor.text) > room - 4
    ) {
      const choice = plain(editor.text.trim());
      const position = `◀ ${choices.indexOf(choice) + 1} of ${choices.length} ▶`;
      const lines = wrapTextWithAnsi(choice, width - 4).map((line) => "    " + line);
      return narrow ? [label, "    " + position, ...lines] : [label + "  " + position, ...lines];
    }

    const shown = fieldText(row, focused, room, theme);
    return narrow ? [label, "    " + shown] : [label + "  " + shown];
  }

  render(width: number): string[] {
    if (!this.rows.length) {
      return [];
    }

    const { theme, tui } = this.options;
    this.width = width;
    if (this.tooSmall()) {
      return [cut("Resize to at least 60 columns × 20 rows. Escape closes.", width)];
    }

    const narrow = width < 80;
    const length = this.rows.length;
    const active = this.rows[this.cursor];
    const focused = active ? this.row(active, true, width, narrow) : [];
    const height = narrow ? 2 : 1;
    const { offset, end } = windowOf({
      length,
      offset: this.offset,
      cursor: Math.min(this.cursor, length - 1),
      room: tui.terminal.rows - 9,
      heightAt: (index) => (index === this.cursor ? focused.length : height),
    });
    this.offset = offset;
    const range = end - offset < length ? " · " + rangeText(offset, end, length) : "";
    const error = active ? problem(active, this.options.selection.preview, false) : this.refusal();
    const detail = error ?? active?.field.description ?? "";
    const select = active?.choices ? "←→ Choose · " : "";
    const enter = this.cursor >= this.rows.length - 1 ? "Save" : "Next";
    const lines = [
      "",
      theme.fg("accent", heading(this.options, range, width)),
      "",
      ...this.rows
        .slice(offset, end)
        .flatMap((row, index) =>
          index + offset === this.cursor ? focused : this.row(row, false, width, narrow),
        ),
      "",
      active ? "    Save" : "  ❯ Save",
      "",
      theme.fg(error ? "error" : "text", cut("  " + clean(detail), width)),
      "",
      theme.fg("muted", "  ↑↓ Move · " + select + "Enter " + enter + " · Esc Cancel"),
    ];
    return lines.concat(Array<string>(Math.max(0, tui.terminal.rows - lines.length)).fill(""));
  }
}
