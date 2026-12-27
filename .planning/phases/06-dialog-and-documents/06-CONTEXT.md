# Phase 6: Dialog and Documents - Context

**Gathered:** 2026-12-27
**Status:** Ready for planning, after Phase 5 is built

<domain>
## Phase Boundary

In Pi's terminal, a user sets the options of a plugin in a form that looks and acts as Claude Code's form and opens when that one opens. The documents describe the complete milestone, and BACKLOG USRCFG-01 is closed.

</domain>

<decisions>
## Implementation Decisions

No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/plugin-options-questionable-decisions.md`.

### Evidence

- `06-UPSTREAM-FORM.md`: Claude Code 2.1.358 in a sandbox. "Form C" names its section. No scenario pins an item of its "Not verified" list.

### Decision index

- **D-PO6-01:** When the form opens.
- **D-PO6-02:** The layout.
- **D-PO6-03:** Secrets in the form.
- **D-PO6-04:** Keys, checks, and what a save does.
- **D-PO6-05:** The end of the form.
- **D-PO6-06:** The browser's action.
- **D-PO6-07:** The documents.

### When it opens (D-PO6-01; OPTDLG-01, OPTDLG-04)

- Only in the terminal (`tui`). In every other mode, `configure <plugin>` prints the list of Phase 3, and `install` prints its line.
- `configure <plugin>@<marketplace>` with no pair opens the form with all options, also for a disabled plugin. With pairs, it saves them as today and opens nothing. Claude Code's terminal form ignores a typed pair (form A). OPTCMD-03 gives us the pairs, so they win.
- `install`, typed or from the browser, opens the form when a required option has no default and no value, also for a plugin that is already installed. It lists every option that is not set. A dependency opens none. With `--config`, the pairs are judged and saved first, and then the same rule applies.
- `enable`, typed or from the browser, opens it when any option is not set, and lists these. OPTDLG-04 names only the browser. Claude Code opens it for the typed command too.
- `update`, `reinstall`, `import`, `apply`, `/reload`, an install of several marked plugins, and a toggle in a list open nothing.
- The form opens after the install or the enable is done and saved.
- A plugin in both scopes has one set of values. The form shows the options that the records declare together, as the list of Phase 3 does.

### Layout (D-PO6-02; OPTDLG-01)

- One screen: `Configure <plugin>`, `Plugin options`, one row for each option in the order of the manifest, a `Save` row, the description of the focused option, and the key hints (form B). A red `*` marks an empty required row.
- As in Claude Code, a default of a text or a number does not show, and a boolean or a choice shows its saved value, else its default, else `false` or the first choice.
- A saved value that does not fit shows with its fault once the row has the focus.
- The view follows the focus when the options do not fit on the screen. Claude Code's view does not (form I), and a user cannot see the row in work there. Pi has no screen that scrolls under a component, which is the capability gap.
- A value never writes a control character or an escape sequence to the terminal.

### Secrets (D-PO6-03; OPTDLG-02)

- Each typed character of a secret shows as `*`, the last ones too. Claude Code shows the last six while the row has the focus (form C). OPTDLG-02, which the maintainer approved, asks for a masked input.
- A saved secret shows as `(unchanged)`, a sensitive boolean too, until the user changes it. An empty row keeps the saved secret.
- The length of what is typed shows, as in Claude Code. The length of a saved secret does not.

### Keys, checks, and the save (D-PO6-04; OPTDLG-03)

- The keys are those of form D: up and down, left and right for a choice, Enter to go on and to save on the last row, Escape to cancel, and the usual editing keys. Pi's own key bindings give them where Pi has a name for the key.
- Numbers and limits are checked while the user types, and required options at the `Save` row, with the texts of form E. What was typed stays.
- One place judges and saves: the code of Phases 1 and 4. Nothing is saved while one row does not fit.
- A row that the user empties acts as in form D: an optional text is saved as an empty text, an optional number and a secret keep their value, and a required one refuses the save.
- A save writes the shown value of every boolean and choice, as in Claude Code.
- A pasted text with a line end is refused with `must be a single line`. Claude Code's form saves the first line only, with no message. The rule of D-PO1-02, from Claude Code's own `configure`, already refuses a line end in every value.

### The end (D-PO6-05; OPTDLG-05)

- Escape from any row closes the form, saves nothing, and asks nothing. The install or the enable stays done.
- After a save from `configure` or from the browser's action, the extension reloads Pi's resources by itself, as Claude Code does (form G). A save after an install or an enable names `/reload` as those commands do today, because Claude Code's own reload there is not on Pi's side of the install.
- The results are rows of the output catalog: saved, kept, and installed with options left out. They name no value.
- When the save fails, the row says why, and the install or the enable stays done.

### The browser (D-PO6-06; OPTDLG-06)

- `Configure options` stands after `Uninstall` in the actions of an installed plugin, enabled or not. It is missing when the plugin declares no option, or when nothing can change (form H).

### Documents (D-PO6-07; OPTDOC-01)

- README.md and README.es.md in one commit, `docs/env-vars.md`, `docs/hooks-compatibility.md`, `docs/mcp-compatibility.md`, `docs/skills-commands-compatibility.md`, `docs/agents-compatibility.md`, `docs/output-catalog.md`, `docs/json-output.md`, and the architecture maps.
- They say how to set an option by command, at the install, and in the form; the two files and which one not to sync; which scope counts; and each difference from Claude Code with its reason.
- `docs/research/` gets the two evidence files of the milestone.
- BACKLOG USRCFG-01 is closed, and its text is corrected.

### The agent's discretion

- The module cut of the form. Its judgment and its state stay apart from the drawing, so that unit tests need no terminal.
- The wording of rows beyond the texts that this file gives.

</decisions>

<code_context>
## Existing Code Insights

- `edge/handlers/plugin/browse.ts` opens the plugin browser with `ctx.ui.custom`, which answers `undefined` in RPC mode. `edge/browser/plugin-browser.ts` is the model of a component.
- `/claude:plugin reload` sets a flag, and `edge/register.ts` calls `ctx.reload()` after the command has settled. The reload after a save goes the same way.
- `orchestrators/plugin/option-save.ts` judges and saves. `domain/option-state.ts` says which options are set.
- `.agents/skills/claude-tui-alignment` compares both programs, and its `references/upstream-observations.md` records what was seen.
- `.agents/skills/readme`, `changelog`, `simple-english`, and `humanizer` for the documents.

</code_context>

<canonical_refs>
## Canonical References

- `06-UPSTREAM-FORM.md`, `../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`
- `.planning/PROJECT.md`: D-PO-01 to D-PO-04, D-PO1-01 to D-PO1-09, D-PO3-01 to D-PO3-07, D-PO4-01 to D-PO4-07, D-SI-01

</canonical_refs>

<deferred>
## Deferred Ideas

- Rows for plugin options in a settings screen, as Claude Code has in `/config`. Pi gives extensions no place there.
- A picker for a directory or a file. Claude Code has none either.

</deferred>
