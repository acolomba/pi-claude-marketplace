# Fix of review finding CR-01 and IN-01

An unquoted `disallowed-tools: *` made YAML refuse the whole frontmatter, and the skill or command ran with no limit. Skills and commands now get the second reading that agents have (D-RG17-09), so the limit holds. D-RG17-09 was settled by the autonomous run and waits for the maintainer's review.

## What changed

- `shared/frontmatter-repair.ts` holds the one repair, `repairFrontmatter(content, parse)`. It keeps the last copy of a repeated top-level key and quotes each one-line value that YAML refuses. The caller passes Pi's YAML reader in, because `shared/` may not import `platform/`. The reader is used only for a value that starts with `[` or `{`: such a value is quoted only when YAML refuses it alone.
- `domain/skill-source-frontmatter.ts` uses that repair for skills, and `bridges/commands/staged-command.ts` now reads commands through it, both a command file and the inline `content` of a map entry.
- `bridges/agents/frontmatter.ts` uses the same function. Its own trigger is gone.
- `bridges/agents/skill-preload.ts` and `orchestrators/plugin/info.ts` read a skill's source through `parseSkillSourceFrontmatter`.
- `domain/tool-list.ts`: the text `[*]` limits nothing, and `[Read, *, Bash]` limits every tool, as in Claude Code. Without this, the repair would have turned `[*]` into a limit on every tool.
- `bridges/skills/stage.ts` and `bridges/commands/staged-command.ts` fill `${CLAUDE_PLUGIN_ROOT}` and option values before the repair quotes a line. A Windows path has a backslash, which starts an escape inside quote marks, so the staged file would not have parsed.
- Frontmatter that parses at first keeps its bytes. A block that stays unreadable keeps the present result: `malformed skill` or `malformed command`, and no limit.

## Red output

The three new scenarios ran before the fix, with exit code 1 (`3 scenarios (3 failed)`):

- "A skill that limits every tool with a bare \* has each call of its run refused (D-RG17-09)": `read returned: kept` in place of `read failed: Permission to use Read has been denied.`, and the same for `bash` and `pi_claude_marketplace_list`.
- "A command that limits every tool with a bare \* has each call of its run refused (D-RG17-09)": the same three calls ran.
- "A skill whose argument hint YAML refuses still limits each tool of its list (D-RG17-09)": `read returned: kept` and `bash returned: one` in place of the two refusals.

The new unit rows also ran against the source of the base commit, in a copy outside the worktree. 19 results failed. Four passed: two rows of `toolListEntries` for values that needed no change, the test that guards the bytes of a source that parses, and the row of an option value in quote marks. That row used a `description`, which staging already escapes, so it proved nothing. It now uses `argument-hint`, and it fails with `Unexpected scalar at node end` when the variables are filled after the repair.

## Readers of source frontmatter

Each `parseFrontmatter` call in the extension was traced.

| Reader | Result |
| --- | --- |
| `domain/skill-source-frontmatter.ts`, for the name (`domain/skill-discovery.ts`), the hooks (`domain/skill-hooks-resolution.ts`), and staging (`bridges/skills/stage.ts`) | changed |
| `bridges/commands/staged-command.ts`, for a file and for inline `content` | changed |
| `bridges/agents/skill-preload.ts` | changed |
| `orchestrators/plugin/info.ts`, for `context: fork` | changed |
| `bridges/agents/frontmatter.ts` | changed: it uses the shared function |
| the dropped-fields line, `forkCount`, and the hook record of a skill | need nothing: they take the fields that staging parsed |
| `bridges/skills/frontmatter-scan.ts`, `skill-names.ts`, `rewrite-frontmatter.ts`, and the last parse in `bridges/skills/stage.ts` | need nothing: they read the text after the repair |
| `neutralizeCommandFrontmatter` and `assertReadsBack` in `bridges/commands/staged-command.ts` | need nothing: they read the rest of a broken block, and the bridge's own output |
| `orchestrators/typed-expansion.ts` (`user-invocable`), `skill-alias-state.ts`, `command-invocation.ts`, `skill-hooks.ts`, `skill-invocation.ts` (`disable-model-invocation`, the fork, the run settings) | need nothing: they read the staged file, which holds the repaired text |
| `orchestrators/fork/plugin-agent.ts` | needs nothing: it reads the generated agent file |

`info` does not read the inline `content` of a command, before or after this fix.

## Harm check

- No value becomes a limit that the author did not write. `[*]` limits nothing, and a valid list keeps its items.
- A nested block, a list item, a quoted value, a block scalar, and a valid one-line list or mapping keep their bytes. Unit rows cover each one beside a value that is quoted.
- A one-line `hooks:` mapping that YAML refuses becomes text. The hooks do not run, as before, and the install names the unreadable `hooks` value.
- An agent's `tools: [Read`, with no closing bracket, now names no tool, so the install of its plugin is refused, as for each agent whose `tools` map to no tool. Before, the agent loaded with every tool and a note. This follows from D-RG17-09, which applies the rule for `[` to all three kinds. Claude Code refuses only the launch of an agent with no tool.

## Changed inputs of existing tests

Tests and scenarios that expect `malformed skill`, `malformed command`, or an unreadable agent used values that the repair now reads, such as `name: [unterminated` and `title: A: B: C`. They now use text after a closing quote mark, such as `name: 'one' two`. A run of Claude Code 2.1.357 with such a line applied no limit of the block, so it stays broken there too. Their assertions are the same, except for the text of the YAML error.

## Claude Code measurements

2.1.357 ran in a copy of the probe rig, with a temporary home and no network. Skills and commands gave the same results. `docs/research/claude-skill-run-settings.md` holds the table: the repeated key, `[*]`, `[Read, *, Bash]`, a list in quote marks, a comment beside a refused value, and the blocks that stay unreadable. The rows `s8` to `s12` are the runs of the review, not of this fix.

## Documents

- `docs/research/claude-skill-run-settings.md`: the first four rows of the review's table, the table above, two rows on where this extension departs, and `mcp__*__*` among the measured rules (IN-01). `*(x)` stays unverified.
- `.planning/BACKLOG.md`: AGTREPAIRSET-01 names what remains of Claude Code's retry for all three kinds.
- `docs/skills-commands-compatibility.md` and `docs/mcp-compatibility.md`: the sentences that this fix made wrong. `docs/agents-compatibility.md` and the PRD needed nothing.

## Left for the executor of the planning files

- `.planning/PROJECT.md`: a row for D-RG17-09. The row of D-PG7-01/02/03 names `repairSingleLineScalars` and a trigger parameter, which are gone, and says that the skills bridge stays byte-identical. The row of D-PG7-18/19 says "for agents only" and "skills keep refusing it". The row that names the SKFM-01 repair for D-SKN-01 needs a look.
- `.planning/codebase/ARCHITECTURE.md` and `STRUCTURE.md`: `domain/skill-source-frontmatter.ts` also serves commands, `info`, and skill preloads.
- `.planning/codebase/STACK.md`: the bullet on YAML says that only `bridges/agents/frontmatter.ts` retries after the shared repair.

## Deviations

- `domain/tool-list.ts` was not named in the task. It changed for `[*]`.
- The scenario for a command is in `features/slash-command/run-tool-limits.feature`, beside the other limits of a command.
- A list in quote marks, such as `"[Read, Write, Bash]"`, still limits every tool that it names. Claude Code limits only `Write`. This was so before, and a limit must not fail open (D-RG5-04).
- A `#` comment on a line that is not quoted stays a comment here. Claude Code reads its words as names, so it refuses more tools.

## Threat Flags

None -- no security-relevant surface outside the finding was introduced. The repair only quotes lines of a block that YAML refuses, the staged text is parsed again before it is written, and values that fill a variable are escaped when the repair quotes their line.

## Self-Check

PASSED. The commits `20cde773` (code) and `2e47b5f0` (one corrected test row) are on the branch. The commit hook ran `npm run check:commit` for both.

| Check | Exit code |
| --- | --- |
| `npm run check:static` | 0 |
| `npm run test:coverage:direct -- <module>` for each of the eight changed modules | 0 |
| the unit tests of `test/bridges/{agents,commands,skills}`, `test/domain`, and `test/shared/frontmatter-repair.test.ts` | 0 |
| the unit tests of `test/orchestrators` and `test/edge`, 9,877 tests | 1: two tests used `title: A: B: C`. With the changed input, their two files pass |
| cucumber, `adapter` profile: `features/skill`, `features/slash-command`, `features/agent`, and three more files, 595 scenarios | 1: one scenario used `tools: [Read`. With the changed input, that scenario passes |
| cucumber, `builtin` profile, the five changed feature files | 0 |

`npm run check` and the whole cucumber suite did not run here. They run after the merge.

## Second pass

This section covers CR-02, CR-03, WR-01, WR-02 and IN-02 of the second pass in `17-REVIEW.md`. It corrects the first part of this file in two points. The variables are no longer filled before the repair. And a source with an indented comment line, or with a value that starts with a quoted word, no longer stays broken when Claude Code repairs it. D-RG17-09 still waits for the maintainer's review.

### What changed

- **CR-02, IN-02:** `domain/skill-source-frontmatter.ts` has a new function, `fillSkillSource`, that both kinds use. The source is read and repaired first, and only then filled, once. A line that the repair quoted gets its value filled and quoted again, so a line break or a quote mark in it is escaped. Every other line is filled as text. Then the filled frontmatter is parsed and compared with the source. The install is refused when it does not parse, when it has other keys, when it closes earlier, or when a name in `disallowed-tools` is gone.
- **CR-03:** `shared/frontmatter-repair.ts` reads a value as one line when only blank lines and indented comment lines follow it. A value that starts with a quoted word is quoted when YAML refuses it alone and it holds one of the characters for which Claude Code quotes a value. `"a" b` holds none, so it stays unreadable, as in Claude Code. The tests that use `name: 'one' two` as unreadable input did not change.
- **WR-01:** the filling runs outside the step that writes the `malformed` placeholder, so a failure after it refuses the install.
- **WR-02:** a skill fills its text once. The skill's `description` was filled twice before the first fix too, and it is now filled once.
- A lone CR in a value becomes a space inside quote marks, because Pi reads it as a line break.

The check on names in `disallowed-tools` goes further than a comparison of keys. In `disallowed-tools: ${user_config.x}, Read`, the value `Bash #` keeps the key but turns `Read` into a comment.

### Results

The rows of the review, now the same for a skill and a command:

| Source and option value | Result |
| --- | --- |
| a source that parses, limit `Read`, value `a\ndisallowed-tools: Foo` | install refused, `Map keys must be unique` |
| `argument-hint: Use: ${user_config.x}` after or before the limit, with that value, `a\n---\nb`, or `a\ncontext: fork` | limit `Read` holds, and the value is text of the hint |
| `argument-hint: [a] [b]` and `when_to_use: 'in <value>'`, value `/o'b` | install refused |
| the same hint, `x` = `${user_config.y}` | `${user_config.y}` stays text |
| `argument-hint: ${user_config.x}`, value `a: b` | install refused |
| `disallowed-tools: ${user_config.x}`, value `*` | install refused |
| the five forms of CR-03 | repaired, and the limit holds |

### Red output

Both scenarios are in `features/slash-command/run-tool-limits.feature`. They ran against the source of the base commit and failed, with exit code 1 (`3 scenarios (1 passed, 2 failed)`):

- "A command whose bare \* has a comment on the next line has each call of its run refused (D-RG17-09)": `read returned: kept` in place of `read failed: Permission to use Read has been denied.`, and the same for `bash` and `pi_claude_marketplace_list`.
- "Installing a command whose limit an option value would replace is refused (D-RG17-09)": severity `info` in place of `error`, because the install went through.

The new unit rows ran against the same source. In the two stage test files, 20 new rows failed. Four passed, because the base commit already gave the right result: a command keeps `${user_config.y}` as text, and a skill refuses a repeated key, `a: b`, and `*` when its source parses. The rows for the repair failed for each form of CR-03.

### Agents

The agents bridge fills variables only in an agent's body and in the bodies of its preloaded skills (`bridges/agents/convert.ts`, `bridges/agents/skill-preload.ts`). Its frontmatter is never filled, so CR-02, WR-01 and WR-02 do not apply. It gets the fix of CR-03 through the shared repair.

### Changed test

`cleans the partial staging tree when substituted frontmatter is invalid` in `test/bridges/skills/stage.test.ts` expects another line number in the YAML error, because the text is now checked before the record line is added.

### Left for the executor of the planning files and guides

- `.planning/PROJECT.md`: the row for D-RG17-09 needs the rule about filled values and the two forms of CR-03.
- `.planning/codebase/ARCHITECTURE.md` and `STRUCTURE.md`: `domain/skill-source-frontmatter.ts` also fills the variables. In `bridges/skills/stage.ts`, the reference rewrites now run before the name and description, and the filling runs last.
- `docs/skills-commands-compatibility.md`: say that a filled value that would change the frontmatter refuses the install. The divergence table's row for frontmatter that does not parse can name it too.
- `docs/mcp-compatibility.md`: "quotes each one-line value that is not quoted" leaves out a value such as `"file" [options]`, and the list of what stays unreadable names every value with text after its closing quote mark. Only one with none of Claude Code's characters stays unreadable.
- `CHANGELOG.md`: check whether the entry describes option values in frontmatter.

### Notes

- A command still rewrites `<plugin>:<skill>` references after the filling, as before, so an option value that spells one is rewritten. A skill rewrites them before the filling.
- `"a" [b] "c"`, which starts and ends with a quote mark, is quoted here. Claude Code was not measured for it.

## Threat Flags (second pass)

None -- no security-relevant surface outside the findings was introduced. A filled value is checked against the author's source before anything is staged.

## Self-Check (second pass)

PASSED, with one deviation. The commit `610c55c7` holds the code, the tests and the two scenarios. Its hook ran `npm run check:commit`.

| Check | Exit code |
| --- | --- |
| `npm run check:static`, first run | 1: ESLint named one source line and one test title. After the two edits, `npm run lint` passes, and the commit hook ran the whole static check again |
| `npm run test:coverage:direct -- <module>` for each of the five changed modules | 0 |
| the unit tests of `test/bridges`, `test/domain`, `test/shared`, `test/orchestrators` and `test/edge`, 474 files, 25,540 tests | 0 |
| cucumber, `adapter` profile: `features/skill`, `features/slash-command` and `features/agent`, 478 scenarios | 0 |

Deviation: the first run of the 474 unit test files, and the smaller runs before it, did not load `scripts/isolated-pi-home.mjs`, so they saw the real home folder. 20 tests of `workflow-claims.test.ts` failed for that reason, and all pass with the preload. No file under `~/.pi` changed. The preload also replaces `ssh`, so a test that reaches the ssh probe without a double could have started the real `ssh -T git@github.com`. That was not checked.

The `builtin` profile, `npm run check` and the whole cucumber suite did not run here.

## Third pass

This section covers WR-03 and WR-04 of the third pass in `17-REVIEW.md` and U-1 and residual risk 3 of `17-SECURITY.md`. D-RG17-09 still waits for the maintainer's review.

### What changed in the third pass

- **WR-03:** when filling would change an entry of `disallowed-tools`, `fillSkillSource` in `domain/skill-source-frontmatter.ts` takes the value that Pi parsed from the author's file, fills it, and writes it as one line of JSON. A text is then in quote marks, and a list is a JSON list of its strings. Pi reads back the same value. Then the staged entries are compared with the author's entries, each filled once. When they differ, the install is refused.
- **WR-04:** the top-level keys are compared, and the nested keys only under `hooks`. Both rows of the review install again.
- **U-1:** `topLevelNodeSpan` in `shared/frontmatter-repair.ts` finds the lines of a key's value with the helpers that the repair already used. The reference rewrite in `domain/skill-tokens.ts` leaves those lines alone, and its own line scanner is gone. The step of WR-03 uses the same function.
- The step of WR-03 also covers a form that no line scan can follow, because it starts from the author's value. A skill writes the value again when the rewrite renamed an entry, for example through an alias of another field. A command takes the value from before the rewrite.
- A path into a sibling skill, such as `Edit(${CLAUDE_SKILL_DIR}/../beta/**)`, still follows the sibling to its staged folder.
- The text of the refusal changed, because the old one named only an option or a path: `cannot be staged, because writing plugin options, paths and names into its frontmatter would change its keys or its tool limits`.

### Results of the third pass

The rows are the same for a skill and a command, except where the table names one.

| Source and value | Result |
| --- | --- |
| `Edit(<v>/**), Write(<v>/**)`, value `docs #1` | both limits hold |
| `"Edit(<v>/**), Write"`, value `a\b` | both limits hold, with the backslash |
| `Edit(<v>/**)`, value `a), Read` | install refused |
| `Read(<v>/s/**)`, value `/a) b` | install refused |
| `disallowed-tools: <v>`, value `*` | limits every tool; it was refused before |
| `disallowed-tools: <v>`, value `Read, Bash` | install refused; it was installed before |
| `disallowed-tools: <v>, Read`, empty value | `Read` holds, and the empty entry names no tool |
| `argument-hint: <v>`, value `{"level": 2}` | installs |
| `allowed-tools` with the item `- Bash(echo <v>)`, value `Note: hi` | installs |
| `argument-hint: <v>`, value `a: b` | install refused, because the frontmatter does not parse |
| a quoted key, `key :`, a blank line, a comment at column 0, or a bracketed list over several lines | the names stay as written, and the lines keep their bytes in a skill |
| `? disallowed-tools` with a name of the plugin | holds in a command; the install of a skill is refused |

A script ran the staging of the base commit and of this fix on 48,672 combinations of a source, a value, and a kind. For a skill it ran the rewrite and the filling, and for a command the whole writer. The sources had 26 forms of the limit, nine other fields, both orders, and LF or CRLF. In each result that was staged, the limits were exactly the author's entries, each filled once. No source without a variable or a plugin name in its limit got other bytes. The script is not in the repository.

### Red output of the third pass

Both scenarios ran against the source of the base commit and failed (`41 scenarios (39 passed, 2 failed)`, exit code 1):

- "A command whose two limits name a folder with a # from an option refuses a write into it (D-RG17-09)" in `features/slash-command/run-tool-limits.feature`: `write returned: Successfully wrote to docs #1/a.txt` in place of `write failed: File is in a directory that is denied by your permission settings.`
- "A Skill name limit refuses a plugin command under a quoted key and after a blank line of the list (D-RG17-09)" in `features/skill/run-tool-limits.feature`: `run_plugin_command returned: Lint the branch.` in place of `run_plugin_command failed: Skill execution blocked by permission rules`, and the same for `Ship the branch.`

In the four test files of the staging, 43 of 249 tests failed against the same source. Eleven of them are refusals that the base commit made too, so they failed only for the new text.

### Changed tests

In `test/domain/skill-source-frontmatter.test.ts`, the rows for nested keys now use `hooks`, because a nested key of another field no longer refuses the install. The two rows that expected a refusal for the value `*` now expect a limit on every tool.

### Notes on the third pass

- The scenarios stand at the end of their files, because `docs/skills-commands-compatibility.md` names scenarios by line number.
- One option cannot hold several entries any more. This follows the rule that a value must not change the list. No published plugin with such an option was looked for.
- A command still rewrites `<plugin>:<skill>` references after the filling, outside `disallowed-tools`.

## Threat Flags (third pass)

None -- no security-relevant surface outside the findings was introduced. The change narrows what a filled value and the reference rewrite can do to a tool limit.

## Self-Check (third pass)

PASSED. The commit `1f96d986` holds the code, the tests, and the two scenarios. Every unit test ran with `scripts/isolated-pi-home.mjs`.

| Check | Exit code |
| --- | --- |
| `npm run test:coverage:direct -- <module>` for each of the six changed modules | 0 |
| the unit tests of `test/bridges`, `test/domain`, `test/shared`, `test/orchestrators` and `test/edge`, 474 files, 25,595 tests | 0 |
| cucumber, `adapter` profile: `features/skill`, `features/slash-command` and `features/agent`, 480 scenarios | 0 |
| the commit hook with `npm run check:commit`, first run | 1: Fallow named a private type in an exported signature |
| the commit hook, second run | 0 |

After the unit tests and the scenarios ran, the code changed once more: a type alias was written out, and one test got another title. Neither changes what the code does, and the second hook run checked the result, with direct coverage of the changed modules.

The `builtin` profile, `npm run check` and the whole cucumber suite did not run here.
