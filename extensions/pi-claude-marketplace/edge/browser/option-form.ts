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
  readonly compact?: boolean;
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

function fieldStatus(field: OptionField): string {
  const required = field.required ? "required" : "optional";
  const status = field.state === "not-set" ? "unset" : "set";
  const invalid = field.state === "not-usable" ? " {invalid}" : "";
  return `${required}, ${field.sensitive ? "sensitive, " : ""}${status}${invalid}`;
}

function caption(field: OptionField, width: number, compact: boolean): string {
  const label = clean(field.title).replace(/ +/gu, " ");
  const state = compact ? "" : ` · ${fieldStatus(field)}`;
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
  private contentOffset = 0;
  private detailOffset = 0;
  private paging = false;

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
    const minWidth = this.options.compact ? 40 : 60;
    const minHeight = this.options.compact ? 12 : 20;
    return this.width < minWidth || columns < minWidth || rows < minHeight;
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

    if (key === "pageUp" || key === "pageDown") {
      const page = Math.max(1, this.options.tui.terminal.rows - 9);
      const direction = key === "pageUp" ? -1 : 1;
      this.contentOffset = Math.max(0, this.contentOffset + direction * page);
      this.detailOffset = Math.max(0, this.detailOffset + direction * Math.max(1, page - 1));
      this.paging = true;
      this.options.tui.requestRender();
      return;
    }

    this.paging = false;
    this.detailOffset = 0;
    if (key === "up") {
      this.cursor = Math.max(0, this.cursor - 1);
    } else if (key === "enter" || key === "down") {
      this.cursor = Math.min(this.rows.length, this.cursor + 1);
    } else if (active) {
      edit(active, data);
    }

    this.options.tui.requestRender();
  }

  private choiceRows(row: Draft, label: string, width: number, narrow: boolean): string[] {
    const choices = row.choices;
    assert.ok(choices);
    const choice = plain(row.editor.text.trim());
    const position = `◀ ${choices.indexOf(choice) + 1} of ${choices.length} ▶`;
    const lines = wrapTextWithAnsi(choice, width - 4).map((line) => "    " + line);
    if (width < 60) {
      return [label, "    " + fieldStatus(row.field), "    " + position, ...lines];
    }

    return narrow ? [label, "    " + position, ...lines] : [label + "  " + position, ...lines];
  }

  private valueRows(
    row: Draft,
    label: string,
    prefix: string,
    room: number,
    narrow: boolean,
    compact: boolean,
  ): string[] {
    const text = fieldText(row, true, visibleWidth(row.editor.text) + 1, this.options.theme);
    const [first, ...rest] = wrapTextWithAnsi(text, Math.max(1, room));
    assert.ok(first !== undefined);
    const continuation = " ".repeat(narrow ? 4 : visibleWidth(prefix) + 2);
    const lines = rest.map((line) => continuation + line);
    if (compact) {
      return [label, "    " + fieldStatus(row.field), "    " + first, ...lines];
    }

    return narrow ? [label, "    " + first, ...lines] : [label + "  " + first, ...lines];
  }

  private details(
    active: Draft | undefined,
    width: number,
  ): { error: string | undefined; lines: string[] } {
    const error = active ? problem(active, this.options.selection.preview, false) : this.refusal();
    const detail = error ?? active?.field.description ?? "";
    return { error, lines: wrapTextWithAnsi(clean(detail), Math.max(1, width - 2)) };
  }

  private row(row: Draft, focused: boolean, width: number, narrow: boolean): string[] {
    const { theme } = this.options;
    const compact = width < 60;
    const prefix =
      (focused ? "  ❯ " : "    ") + caption(row.field, width - (narrow ? 4 : 18), compact);
    const label = focused ? theme.fg("accent", prefix) : prefix;
    const room = width - (narrow ? 4 : visibleWidth(prefix) + 2);
    const { choices, editor } = row;
    if (
      focused &&
      choices &&
      row.field.type !== "boolean" &&
      visibleWidth(editor.text) > room - 4
    ) {
      return this.choiceRows(row, label, width, narrow);
    }

    if (focused && !choices && visibleWidth(editor.text) > room) {
      return this.valueRows(row, label, prefix, room, narrow, compact);
    }

    const shown = fieldText(row, focused, room, theme);
    if (compact) {
      return [label, "    " + fieldStatus(row.field), "    " + shown];
    }

    return narrow ? [label, "    " + shown] : [label + "  " + shown];
  }

  private pagedRows(width: number, narrow: boolean, active: Draft | undefined): string[] {
    const { theme, tui } = this.options;
    const { error, lines: allDetails } = this.details(active, width);
    const detailRoom = Math.max(1, tui.terminal.rows - 10);
    this.detailOffset = Math.min(this.detailOffset, Math.max(0, allDetails.length - detailRoom));
    const details = allDetails.slice(this.detailOffset, this.detailOffset + detailRoom);
    const room = Math.max(1, tui.terminal.rows - 8 - details.length);
    const all = this.rows.map((row, index) => this.row(row, index === this.cursor, width, narrow));
    const before = all.slice(0, this.cursor).reduce((total, row) => total + row.length, 0);
    const content = all.flat();
    if (!this.paging) {
      this.contentOffset = Math.max(0, before);
    }

    this.contentOffset = Math.min(this.contentOffset, Math.max(0, content.length - room));
    return [
      "",
      theme.fg("accent", heading(this.options, "", width)),
      "",
      ...content.slice(this.contentOffset, this.contentOffset + room),
      "",
      active ? "    Save" : "  ❯ Save",
      "",
      ...details.map((line) => theme.fg(error ? "error" : "text", "  " + line)),
      "",
      theme.fg(
        "muted",
        "  ↑↓ Move · PgUp/PgDn Scroll · Enter " +
          (this.cursor >= this.rows.length - 1 ? "Save" : "Next") +
          " · Esc Cancel",
      ),
    ];
  }

  render(width: number): string[] {
    if (!this.rows.length) {
      return [];
    }

    const { theme, tui } = this.options;
    this.width = width;
    if (this.tooSmall()) {
      const size = this.options.compact ? "40 columns × 12 rows" : "60 columns × 20 rows";
      return [cut("Resize to at least " + size + ". Escape closes.", width)];
    }

    const narrow = width < 80;
    const length = this.rows.length;
    const active = this.rows[this.cursor];
    const focused = active ? this.row(active, true, width, narrow) : [];
    const height = width < 60 ? 3 : 1 + Number(narrow);
    const { error, lines: details } = this.details(active, width);
    const room = Math.max(1, tui.terminal.rows - 8 - details.length);
    if (this.paging || focused.length > room || details.length > tui.terminal.rows - 10) {
      return this.pagedRows(width, narrow, active);
    }

    const { offset, end } = windowOf({
      length,
      offset: this.offset,
      cursor: Math.min(this.cursor, length - 1),
      room,
      heightAt: (index) => (index === this.cursor ? focused.length : height),
    });
    this.offset = offset;
    const range = end - offset < length ? " · " + rangeText(offset, end, length) : "";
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
      ...details.map((line) => theme.fg(error ? "error" : "text", "  " + line)),
      "",
      theme.fg("muted", "  ↑↓ Move · " + select + "Enter " + enter + " · Esc Cancel"),
    ];
    return lines.concat(Array<string>(Math.max(0, tui.terminal.rows - lines.length)).fill(""));
  }
}
