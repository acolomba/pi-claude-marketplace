import {
  Input,
  matchesKey,
  truncateToWidth,
  visibleWidth,
  wrapTextWithAnsi,
} from "@earendil-works/pi-tui";

import { typedOptionValue } from "../../domain/option-values.ts";
import { displayText } from "../../shared/display-text.ts";

import type { OptionField } from "../../orchestrators/plugin/option-edit.ts";
import type { TypedOption } from "../../orchestrators/plugin/option-save.ts";

interface Row extends OptionField {
  readonly hidden: boolean;
  readonly title: string;
  readonly input: Input;
  readonly choices: readonly string[];
}

/** The keyboard and rendering methods that Pi calls while the form is open. */
export interface OptionForm {
  readonly render: (width: number, height: number) => string[];
  readonly handleInput: (key: string) => void;
  readonly invalidate: () => void;
}

// A plugin supplies the title, so only the form can put a sensitive label first.
function label(row: Row): string {
  if (row.option.sensitive) {
    return `(sensitive) ${row.title}`;
  }

  const plain = row.title.replaceAll(/\p{Default_Ignorable_Code_Point}/gu, "").trimStart();
  return /^\(sensitive\)/iu.test(plain) ? `(plain) ${row.title}` : row.title;
}

function choicesFor({ option }: OptionField): readonly string[] {
  return option.type === "boolean" ? ["false", "true"] : (option.options ?? []);
}

function draft(field: OptionField): Row {
  const { option, current = "" } = field;
  const input = new Input({ prompt: "" });
  const title = displayText(option.title) || displayText(field.key);
  // A plugin can drop the sensitive label while its saved value is still a secret.
  const hidden = field.set && field.current === undefined;
  if (option.sensitive) {
    return { ...field, title, input, hidden, choices: [] };
  }

  const choices = choicesFor(field);
  const [first] = choices;
  if (hidden || first === undefined || field.problem !== undefined) {
    input.setValue(current);
  } else if (field.set) {
    // Compare the displayed selection with its initial spelling in the form.
    // A saved list has no single selection, so keep its text in the editor.
    const saved = typedOptionValue(field.key, option, current, []);
    const selected = saved.ok ? String(saved.value) : current;
    input.setValue(selected);
    return { ...field, title, input, hidden, current: selected, choices: saved.ok ? choices : [] };
  } else {
    const fallback = String(option.default ?? "");
    input.setValue(choices.includes(fallback) ? fallback : first);
  }

  return { ...field, title, input, hidden, choices };
}

function edit(row: Row, key: string): void {
  const { input, choices } = row;
  const [first] = choices;
  if (first === undefined) {
    // Pi wraps each paste in one key event. The form saves only its first line.
    input.handleInput(key.startsWith("\x1b[200~") ? key.replace(/[\r\n].*/s, "\x1b[201~") : key);
    return;
  }

  const step = matchesKey(key, "left") ? -1 : Number(matchesKey(key, "right"));
  if (step !== 0) {
    const current = choices.indexOf(input.getValue());
    const index = current < 0 && step < 0 ? -1 : current + step;
    input.setValue(choices.at(index) ?? first);
  }
}

function missing(row: Row): boolean {
  return row.option.required === true && row.input.getValue().trim() === "" && !row.hidden;
}

function fault(row: Row): string | undefined {
  const text = row.input.getValue();
  // The resolver already checked the saved value, including each item of a list.
  if (text === row.current) {
    return undefined;
  }

  if (text.trim() === "") {
    if (row.problem !== undefined) {
      return displayText(row.problem);
    }

    return missing(row) ? `${row.title} is required` : undefined;
  }

  const checked = typedOptionValue(row.title, row.option, text, []);
  return checked.ok ? undefined : displayText(checked.reason.replace(`${row.title}: `, ""));
}

function changes(rows: readonly Row[]): TypedOption[] {
  const pairs: TypedOption[] = [];
  for (const { key, input, current, option } of rows) {
    const text = input.getValue();
    const clearable =
      current !== undefined &&
      !option.required &&
      !option.sensitive &&
      ["string", "file", "directory"].includes(option.type);
    if (text !== current && (text.trim() !== "" || clearable)) {
      pairs.push({ key, text: text.trim() });
    }
  }

  return pairs;
}

function fieldText(row: Row, focused: boolean): string {
  const text = row.input.getValue();
  if (row.hidden && text === "") {
    return "(unchanged)";
  }

  if (row.option.sensitive) {
    return "*".repeat(Array.from(text).length);
  }

  if (!focused) {
    return displayText(text);
  }

  if (row.choices.length > 0) {
    return `◀ ${displayText(text)} ▶`;
  }

  // Pi adds its own cursor escapes. Never pass terminal controls from a
  // saved value or a paste to that renderer.
  return /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(text)
    ? displayText(text)
    : row.input.render(visibleWidth(text) + 1).join("");
}

function renderRow(row: Row, focused: boolean, width: number, column: number): string[] {
  const titles = wrapTextWithAnsi(label(row) + (missing(row) ? "*" : ""), column);
  // Ask Input for the whole line, including its cursor, before wrapping.
  const values = wrapTextWithAnsi(fieldText(row, focused), Math.max(1, width - column - 3));
  return Array.from({ length: Math.max(titles.length, values.length) }, (_, index) => {
    const title = titles[index] ?? "";
    const gap = " ".repeat(Math.max(1, column - visibleWidth(title) + 1));
    return `${focused && index === 0 ? "❯" : " "} ${title}${gap}${values[index] ?? ""}`;
  });
}

function description(row: Row): string {
  const reason = missing(row) && row.problem === undefined ? undefined : fault(row);
  return reason === undefined
    ? row.option.description
        .split(/\r\n?|\n/u)
        .map((line) => displayText(line))
        .join("\n")
    : `✘ ${reason}`;
}

function hints(row: Row | undefined): string {
  const change = row && row.choices.length > 0 ? "←/→ to change · " : "";
  return `↑/↓ to move · ${change}enter to continue · esc to cancel`;
}

function withArrow(line: string, width: number, arrow: string): string {
  const text = truncateToWidth(line, Math.max(0, width - 1)).trimEnd();
  return text + " ".repeat(Math.max(0, width - visibleWidth(text) - 1)) + arrow;
}

/** Edits one plugin's options. Escape returns undefined and Save returns the changed pairs. */
export function optionForm(
  plugin: string,
  fields: readonly OptionField[],
  done: (pairs: readonly TypedOption[] | undefined) => void,
): OptionForm {
  const rows = fields.map(draft);
  const longest = rows.reduce((max, row) => Math.max(max, visibleWidth(label(row)) + 1), 0);
  let focus = 0;
  let pageSize = 1;
  let offset = 0;
  let paged = false;

  function firstFault(): string | undefined {
    for (const row of rows) {
      const reason = fault(row);
      if (reason !== undefined) {
        return reason;
      }
    }

    return undefined;
  }

  function handleInput(key: string): void {
    const row = rows[focus];
    paged = matchesKey(key, "pageUp") || matchesKey(key, "pageDown");
    if (matchesKey(key, "escape")) {
      done(undefined);
    } else if (matchesKey(key, "up")) {
      focus = Math.max(0, focus - 1);
    } else if (matchesKey(key, "down")) {
      focus = Math.min(rows.length, focus + 1);
    } else if (paged) {
      offset = Math.max(0, offset + (matchesKey(key, "pageUp") ? -pageSize : pageSize));
    } else if (matchesKey(key, "enter")) {
      if (focus < rows.length - 1) {
        focus++;
      } else if (firstFault() === undefined) {
        done(changes(rows));
      }
    } else if (row) {
      edit(row, key);
    }
  }

  function render(width: number, height: number): string[] {
    const row = rows[focus];
    // Leave one cell for the scroll indicators. Page keys move the viewport
    // independently of the selection, as in Claude Code's plugin panel.
    const contentWidth = Math.max(1, width - 1);
    const column = Math.max(1, Math.min(longest, Math.floor(contentWidth / 2)));
    const reason = row ? undefined : firstFault();
    const save = `${row ? " " : "❯"} Save${reason ? " · " + reason : ""}`;
    const lines = [`Configure ${displayText(plugin)}`, "Plugin options", ""];
    let selected = lines.length;
    let selectedHeight = 1;
    for (const [index, field] of rows.entries()) {
      const block = renderRow(field, index === focus, contentWidth, column);
      if (index === focus) {
        selected = lines.length;
        selectedHeight = block.length;
      }

      lines.push(...block);
    }

    lines.push("");
    if (!row) {
      selected = lines.length;
    }

    lines.push(
      ...wrapTextWithAnsi(save, contentWidth),
      "",
      ...wrapTextWithAnsi(row ? description(row) : "", contentWidth),
      "",
      ...wrapTextWithAnsi(hints(row), contentWidth),
    );
    pageSize = Math.max(1, height);
    // D-CPL19-02: manual scrolling lasts until the next navigation or edit.
    if (!paged) {
      const bottom = selected + selectedHeight;
      offset = Math.min(selected, Math.max(offset, bottom - pageSize));
    }

    offset = Math.min(offset, Math.max(0, lines.length - pageSize));
    return lines.slice(offset, offset + pageSize).map((line, index) => {
      if (index === 0 && offset > 0) {
        return withArrow(line, width, "↑");
      }

      if (index === pageSize - 1 && offset + pageSize < lines.length) {
        return withArrow(line, width, "↓");
      }

      return truncateToWidth(line, width).trimEnd();
    });
  }

  function invalidate(): void {
    // Each render reads the current width and the current draft.
  }

  return { handleInput, render, invalidate };
}
