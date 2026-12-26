// edge/completions/terminal-menu.ts
//
// When Pi's terminal opens the argument menu of `/claude:plugin` (TC-10).
//
// While the menu is open, Pi's Enter inserts the selected row and does not
// submit the line. So a menu that opens by itself on a command that can run as
// typed makes Enter change the command. This module keeps the menu closed
// there, and Tab opens it.

import { getKeybindings, isKeyRelease } from "@earendil-works/pi-tui";

import { isClaudePluginCommandLine } from "./normalize.ts";
import { runsAsTyped } from "./provider.ts";

import type { AutocompleteProvider } from "../../platform/pi-api.ts";

/** Follows the terminal's input to tell Tab's requests from the refreshes. */
export interface TabKey {
  /** A terminal input listener. It consumes nothing. */
  readonly observe: (data: string) => undefined;
  /** Whether the last key pressed was Tab. */
  readonly pressedLast: () => boolean;
}

/** Makes a tracker that starts with no key pressed. */
export function createTabKey(): TabKey {
  let pressed = false;
  return {
    observe: (data) => {
      // A terminal that reports key releases sends one right after the press,
      // and a fullscreen Pi takes the mouse reports, which are not keys.
      if (!isKeyRelease(data) && !data.startsWith("\u001b[<")) {
        pressed = getKeybindings().matches(data, "tui.input.tab");
      }
    },
    pressedLast: () => pressed,
  };
}

/** The arguments typed before the cursor, or `undefined` on any other line. */
function typedArguments(line: string, cursorCol: number): string | undefined {
  // Pi's provider ignores the spaces before a command, so this does too.
  const typed = line.slice(0, cursorCol).trimStart();
  const space = typed.indexOf(" ");
  return space !== -1 && isClaudePluginCommandLine(typed) ? typed.slice(space + 1) : undefined;
}

/**
 * Wraps `current.getSuggestions` so that a `/claude:plugin` line that can run
 * as typed opens no menu by itself. Tab is a forced request, which Pi answers
 * with file names. Here it offers the command's arguments first.
 *
 * Pi also forces the request that refreshes a menu Tab opened, after each
 * later keystroke, so `tabPressedLast` tells the two apart.
 */
export function pluginMenuSuggestions(
  current: AutocompleteProvider,
  tabPressedLast: () => boolean,
): AutocompleteProvider["getSuggestions"] {
  return async (lines, cursorLine, cursorCol, options) => {
    const argumentText = typedArguments(lines[cursorLine] ?? "", cursorCol);
    if (argumentText === undefined) {
      return current.getSuggestions(lines, cursorLine, cursorCol, options);
    }

    const asksByTab = options.force === true && tabPressedLast();
    const suggestions = await current.getSuggestions(lines, cursorLine, cursorCol, {
      ...options,
      force: false,
    });
    if (suggestions === null) {
      // The forced request gets file names, for Tab and for a menu of them
      // while the user types a path.
      const typingWord = options.force === true && !/\s$/.test(argumentText);
      return asksByTab || typingWord
        ? current.getSuggestions(lines, cursorLine, cursorCol, options)
        : null;
    }

    return !asksByTab && runsAsTyped(argumentText, suggestions.items) ? null : suggestions;
  };
}
