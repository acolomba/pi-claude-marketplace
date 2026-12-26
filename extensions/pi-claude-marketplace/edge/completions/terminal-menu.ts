// edge/completions/terminal-menu.ts
//
// When Pi's terminal opens the argument menu of `/claude:plugin` (TC-10).
//
// While the menu is open, Pi's Enter inserts the selected row and does not
// submit the line. So a menu that opens by itself on a command that can run as
// typed makes Enter change the command. This module keeps the menu closed
// there, and Tab opens it.

import { isClaudePluginCommandLine } from "./normalize.ts";
import { runsAsTyped } from "./provider.ts";

import type { AutocompleteProvider } from "../../platform/pi-api.ts";

/** The arguments typed before the cursor, or `undefined` on any other line. */
function typedArguments(line: string, cursorCol: number): string | undefined {
  const typed = line.slice(0, cursorCol);
  const space = typed.indexOf(" ");
  return space !== -1 && isClaudePluginCommandLine(typed) ? typed.slice(space + 1) : undefined;
}

/**
 * Wraps `current.getSuggestions` so that a `/claude:plugin` line that can run
 * as typed opens no menu by itself. Tab is the forced request, which Pi
 * answers with file names. Here it offers the command's arguments first.
 *
 * Pi also forces the request that refreshes a menu Tab opened, after each
 * later keystroke. The wrapper remembers that such a menu is open, so typing
 * on until the command is complete closes it. Pi does not report that the user
 * closed a menu, so a forced request for an unchanged line and cursor is a new
 * Tab.
 */
export function pluginMenuSuggestions(
  current: AutocompleteProvider,
): AutocompleteProvider["getSuggestions"] {
  // The line and cursor of the last request of an open menu that Tab opened.
  let tabMenuAt: string | undefined;

  return async (lines, cursorLine, cursorCol, options) => {
    const line = lines[cursorLine] ?? "";
    const argumentText = typedArguments(line, cursorCol);
    if (argumentText === undefined) {
      tabMenuAt = undefined;
      return current.getSuggestions(lines, cursorLine, cursorCol, options);
    }

    const forced = options.force === true;
    const requestedAt = `${cursorCol}:${line}`;
    const refreshesTabMenu = forced && tabMenuAt !== undefined && tabMenuAt !== requestedAt;
    tabMenuAt = undefined;
    const suggestions = await current.getSuggestions(lines, cursorLine, cursorCol, {
      ...options,
      force: false,
    });
    const asksByTab = forced && !refreshesTabMenu;
    if (suggestions === null) {
      return asksByTab ? current.getSuggestions(lines, cursorLine, cursorCol, options) : null;
    }

    if (!asksByTab && runsAsTyped(argumentText, suggestions.items)) {
      return null;
    }

    // Pi inserts the lone answer to a Tab at once, so it opens no menu.
    if (refreshesTabMenu || (asksByTab && suggestions.items.length > 1)) {
      tabMenuAt = requestedAt;
    }

    return suggestions;
  };
}
