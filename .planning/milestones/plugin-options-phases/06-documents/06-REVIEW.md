---
phase: 06-documents
reviewed: 2026-12-28T14:26:00Z
depth: standard
files_reviewed: 23
files_reviewed_list:
  - .agents/skills/claude-tui-alignment/references/pi-differences.md
  - .planning/BACKLOG.md
  - .planning/PROJECT.md
  - .planning/codebase/ARCHITECTURE.md
  - .planning/codebase/INTEGRATIONS.md
  - .planning/codebase/STACK.md
  - .planning/codebase/STRUCTURE.md
  - .planning/codebase/TESTING.md
  - README.es.md
  - README.md
  - docs/agents-compatibility.md
  - docs/competitive-analysis/README.md
  - docs/competitive-analysis/anthara-pi-claude.md
  - docs/competitive-analysis/pi-code-areas.md
  - docs/competitive-analysis/pi-code.md
  - docs/env-vars.md
  - docs/hooks-compatibility.md
  - docs/json-output.md
  - docs/mcp-compatibility.md
  - docs/output-catalog.md
  - docs/prd/parity-gaps-prd.md
  - docs/prd/pi-claude-marketplace-prd.md
  - docs/skills-commands-compatibility.md
findings:
  critical: 0
  warning: 0
  info: 0
  total: 0
  necessity: 0
status: clean
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-28T14:26:00Z
**Depth:** standard
**Files Reviewed:** 23
**Status:** clean, after the corrections below

## Summary

The review compared the changed documents in `2036c017..HEAD` with the code, the scenarios, the decision rows, the two research pages on Claude Code's options, and the documents of pi-mcp-adapter 7.0.1. The diff changes documents only, so the necessity check does not apply.

No finding blocks the phase. Four statements or gaps can mislead a user. Three smaller points follow.

Checked, with no finding:

- The README path from nothing: `install ... --config KEY=VALUE`, `configure` with only the plugin, `configure` with pairs, and `info ... --fetch` exist in this form. The warning about secrets links to "Where a typed secret can stay" and tells the user to read it before typing one. The examples above the warning type no secret.
- `README.es.md` has the same structure, the same 65 code blocks, and the same links as `README.md`.
- Links and anchors: 1098 links were checked. No link in the README files, `docs/`, or `.agents/` is broken. Eleven misses are in older passages of `.planning/BACKLOG.md` and `.planning/PROJECT.md`, which this phase did not write.
- The new names in the codebase maps exist in the tree, and the names that they replace are gone.

Not checked by a run: the behavior of pi-mcp-adapter in "Calls that a hook can miss". It was compared with the adapter's own documents and with the hooks code.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: "An empty text refuses nothing" is wrong for a number, a boolean, and a declared choice

**File:** `docs/env-vars.md:587`, `docs/env-vars.md:501`, `docs/skills-commands-compatibility.md:87`

**Issue:** `docs/env-vars.md:587` says that an empty text written into the file by hand "counts as `not set`, but it refuses nothing. Each part gets the empty text." The skills page says "A saved empty text stops nothing." Line 501 says that the list shows `not set` for an empty text.

This holds only for a `string` without `options`, a `directory`, and a `file`. A call of `savedOptionText` and `savedSecretText` (`extensions/pi-claude-marketplace/domain/option-values.ts`) with `""` gives:

| Option | Result |
| ------ | ------ |
| `string`, `directory`, `file` | accepted, empty text |
| `number` | refused, `k: It takes a number.` |
| `boolean` | refused, `k must be true or false (or 1/0, yes/no, on/off).` |
| `string` with `options` | refused, `k must be one of: a, b` |

`resolveOptions` puts the last three into `refused`. So the hooks, servers, skills, and commands that name such an option do not start, and `standingOf` in `domain/option-state.ts` gives `not-usable` and not `not-set`. D-PO1-02 states the narrow rule: "an empty saved text fits a string, a directory, and a file". The two cited scenarios use `string` options only. The sentences are older than this phase, but they stand in the pages that OPTDOC-01 names.

**Fix:** At `docs/env-vars.md:587`:

> For a text without declared choices, a directory, or a file, an empty text that you wrote into the file by hand counts as `not set`, but it refuses nothing. Each part gets the empty text. For a number, a boolean, or a declared choice, an empty text does not fit. See [When a value cannot be used](#when-a-value-cannot-be-used).

At `docs/env-vars.md:501`:

> `not set` means that you saved no value, or an empty text for an option that can take one.

At `docs/skills-commands-compatibility.md:87`:

> A saved empty text stops nothing when the option is a text without declared choices, a directory, or a file.

### WR-02: `--settings` is labeled as not measured, but it was measured

**File:** `docs/env-vars.md:665`

**Issue:** The item says "Claude Code also takes options from the file that you name with `--settings`, and from managed settings (from its documentation, not measured)." The label covers both sources. `docs/research/claude-plugin-options.md`, section C3 (lines 342-353), measured `--settings` with a hook that logs its environment: its value wins for each option, and it can be a file or inline JSON. The "Not verified" list there (line 693) names managed settings and the Keychain, not `--settings`. The item also leaves out the inline JSON form.

**Fix:**

> Claude Code also takes options from `--settings`, which names a file or holds JSON text, and from managed settings. The part about managed settings comes from its documentation and was not measured. Here only the two files of the user scope count. Reason: a project decision (D-PO-01).

### WR-03: The list says that it holds each difference, but the typed line end and the empty value are missing

**File:** `docs/env-vars.md:637`, near `docs/env-vars.md:649`

**Issue:** The introduction says "This list holds each difference in how you save options". OPTDOC-01 asks for each difference too. Two measured ones are missing:

- Line end: `claude plugin install --config str=a<LF>b` saves `a` and drops the rest with no message, for a secret too (research page, section A1, lines 63-64). Here both commands refuse such a value with "must be a single line." (`textRefusal` in `domain/option-values.ts`).
- Empty value: `claude plugin configure --values-stdin` saves `""` for an optional text option (section B4). Here both commands refuse an empty value (`emptyTextSentence` in the same file). `--config` refuses it in both programs, so only the `configure` side differs.

**Fix:** Add one item after the one on 65,536 characters. The reason below cites D-PO1-02, which sets both refusals:

> When a value of `--config` holds a line end, Claude Code saves the text before it and says nothing. This extension refuses the value. Claude Code's `configure` can also save an empty text for an optional text option. Here both commands refuse an empty value, so write it into the file by hand. Reason: a project decision (D-PO1-02).

### WR-04: "Calls that a hook can miss" leaves out the user's own server with a `-` in its name

**File:** `docs/hooks-compatibility.md:773-786`

**Issue:** The section lists what a hook misses for "a server with an entry in `mcp-adapter.json`". Backlog item HOOKDASHKEY-01 describes one more case: for a server `my-server` that the user configured, Pi can name a tool `mcp__my_server__create_issue`. A hook with the full name `mcp__my-server__create-issue` then does not run, and that includes a hook that denies the tool. The adapter's `docs/tools.md` gives the same rule for names: "Anything but letters, digits and `_` becomes `_`." The backlog item says "The documents do not say it", and that is still true. A user who reads this section to judge a guard gets an incomplete list.

The backlog item records a probe of the matching function, and no run in a real Pi. The text must say so.

**Fix:** Add one item to the list for a server with an entry:

> For a server that you configured yourself, Pi can name a tool with `_` in the place of each `-`. A full name with a `-` does not match that name. Write the matcher so that it takes both, such as `mcp__my[-_]server__create[-_]issue`. This was found by a test of the matching function, not by a run in Pi.

`parseMatcher` reads the example as a regular expression, and that expression matches both names. It was not run in Pi.

## Info

### IN-01: One statement on Bash has a source label in one place and none in three others

**File:** `docs/mcp-compatibility.md:977`, `docs/env-vars.md:70`, `docs/env-vars.md:264`

**Issue:** `docs/env-vars.md:664` says that Claude Code gives Bash no plugin option "(from its documentation, not measured)". The three other places say it as a plain fact. The evidence is row U4.7 of `docs/research/parity-gaps/core.md`, a quotation from the documentation, and the research page lists the point under "Not verified".

**Fix:** Add "(from its documentation, not measured)" at `docs/mcp-compatibility.md:977`, which is also a list of differences. The two other places can link to the list.

### IN-02: Claude Code's `--config` names only the first undeclared option

**File:** `docs/env-vars.md:657`

**Issue:** The item says "Claude Code names each option that the plugin does not declare." By sections A4 and B3 of the research page, `--values-stdin` names all of them, and `--config` names only the first.

**Fix:** "Claude Code names an option that the plugin does not declare."

### IN-03: The bare plugin name of `/plugin configure` is not explained

**File:** `docs/env-vars.md:639`

**Issue:** The first item of the list writes Claude Code's command as `/plugin configure <plugin>`. In a Claude Code session, the bare name works (form page, section A). Here `configure` refuses a name without `@<marketplace>`, and no item says so.

**Fix:** Add to the item: "Here `configure` needs the full `<plugin>@<marketplace>`."

---

_Reviewed: 2026-12-28T14:26:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## After the review

The orchestrator corrected all seven findings with the proposed texts. The text on HOOKDASHKEY-01 (WR-04) also got the case of `directTools`, which the security audit added.
