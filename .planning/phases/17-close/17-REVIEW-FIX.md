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
