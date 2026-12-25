# Phase 8: Typed Command Refusal - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI), Pi `@earendil-works/pi-coding-agent` 1.9.1 (the installed package).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/skills.md`, downloaded 2026-12-16. Line numbers are those of the downloaded `.md` file.
- `[binary-read]`: a string constant in the 2.1.348 binary (`strings -n 6 <claude-binary>`). No code is quoted.
- `[probe]`: the sandboxed rig of `07-UPSTREAM-PROBE.md` (stub answers: one `Bash` call then `Done.`; `[NO-TOOL]` gets `Done.`; `[SKILL <name>]` gets a `Skill` call of `<name>`), session `--model claude-opus-4-6`, hooks logging `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `Stop`. Fixture plugin `probeplug`: skills `uih` (`user-invocable: false`), `uiboth` (`false` plus `disable-model-invocation: true`), `dmi` (`disable-model-invocation: true` alone), `uimodel` (`false` plus `model: sonnet`), `plain` (no field), one skill per other value in section 2, and legacy commands `commands/uicmd.md` (`false`) and `commands/uicmdstr.md` (`"false"`). Runs u1, u3, u4 (`-p` stream-json), u2, u5 (interactive, pseudo-terminal 50 x 160). No request left the machine, and no model request reached any account.
- `[repo <file>:<lines>]`: read with `git show e98ca305:<path>` this session. `<file>` is relative to `extensions/pi-claude-marketplace/` unless it starts with `features/`, `docs/`, or `.planning/`.

Paths: `<tmp>` is a probe tree, `<claude-binary>` the installed CLI.

## 1. A typed `user-invocable: false` call (Claude Code)

| Typed | Result | Evidence |
|---|---|---|
| `/probeplug:uih a b` (skill) | refused | `[probe]` u1, u2 |
| `/uih a b` (skill, no prefix) | refused; the text names `uih` | `[probe]` u1 |
| `/probeplug:uicmd a` (legacy command) | refused with the same text, which says "skill" | `[probe]` u1, u2 |
| `/uicmd a` (legacy command, no prefix) | not a command: sent to the model as plain text, with a `UserPromptSubmit` and no `UserPromptExpansion` | `[probe]` u1 |
| `/probeplug:uiboth x` | refused (the same text) | `[probe]` u1 |
| `/probeplug:uimodel x` | refused before any model switch; no request | `[probe]` u1 |
| `/probeplug:dmi x` | runs | `[probe]` u1 |
| `/probeplug:uih during-run`, typed while another turn runs | waits for that turn, then refused | `[probe]` u1 |

The text, with the name as typed (no arguments):

```text
This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "probeplug:uih" skill for you.
```

`[binary-read]`: the string `This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "` and, nearby, `" skill for you.` and the event name `cmd_not_user_invocable`.

What happens:

- No model request and no model turn. In `-p` stream-json the refusal is an `assistant` message with `model: "<synthetic>"`, then a `result` with `subtype: success` and `is_error: false` whose `result` is the text `[probe]` u1, u3.
- No `UserPromptSubmit` and no `UserPromptExpansion` hook runs for the refused line `[probe]` u1.
- The interactive screen shows the typed name and, under it, the text (`⎿  This skill can only be invoked by Claude, ...`) `[probe]` u2.
- The refusal stays in the transcript as context: the next model request holds, as user-role text parts, `<local-command-caveat>The command below was run directly in Claude Code, not sent to you as a request, and its output goes straight to the user. It's recorded here as context for later messages.</local-command-caveat>`, then `/probeplug:uih` (the name without its arguments), then `<local-command-stdout>This skill can only be invoked by Claude, ... for you.</local-command-stdout>` `[probe]` u1.

## 2. Which values count as false (Claude Code)

| Value of `user-invocable` | Typed call | In `slash_commands` of `system init` | Evidence |
|---|---|---|---|
| absent, `true`, `TRUE`, `"true"`, `"True"`, `yes`, `YES`, `"yes"`, `on`, `1` | runs | yes | `[probe]` u3, u4 |
| `false`, `False`, `"false"`, `"FALSE"`, `no`, `"no"`, `off`, `0`, `2`, `""`, `null`, `[]`, `maybe` | refused | no | `[probe]` u1, u3, u4 |

So a present value is true only when it spells true (`true`, `yes`, `on`, `1`, any case); every other present value, `null` and unknown words included, makes the skill or command not user-invocable. The same table held for the legacy commands tried (`false`, `"false"`) `[probe]` u1.

## 3. The model and the menus (Claude Code)

- The model can still run it: a `Skill` call of `uih` and of the legacy command `uicmd` returned `Launching skill: ...` and the body `[probe]` u1. Both are in the model's list ("The following skills are available for use with the Skill tool: ... probeplug:uicmd: Probe command uicmd ...") `[probe]` u1. `[docs]` skills.md:612 ("`user-invocable: false` | No | Yes") and skills.md:950.
- With `disable-model-invocation: true` as well (`uiboth`), the model's call fails with `Skill probeplug:uiboth cannot be used with Skill tool due to disable-model-invocation. Ask the user to run /probeplug:uiboth themselves — it cannot be invoked via the Skill tool. Do not replicate this skill's workflow by other means — it is reserved for explicit user invocation.` (`is_error: true`), so nobody can run it `[probe]` u1.
- Menus: `system init`'s `slash_commands` and `skills` leave out every refused skill and command `[probe]` u3, u4. In the interactive `/` menu, typing `/uih` showed `No commands match "/uih"` and `/uicmd` showed `No commands match "/uic"`, while `/mcmd` found `/probeplug:mcmd`; typing the full names `/probeplug:uicmd` and `/probeplug:uistr` (a skill with `"false"`) still showed a row for them, and `/probeplug:uih` showed none `[probe]` u2, u5. The screen was read from the raw terminal stream, so the menu rows are medium confidence. `[docs]` skills.md:427: "Claude Code hides it from the `/` menu and doesn't run it when you type `/name`".
- `skillOverrides` `"user-invocable-only"` is the opposite state (hidden from the model, kept in `/`) `[docs]` skills.md:952-965.

## 4. This extension today (commit `e98ca305`)

- Start forms the extension sees in `input` before Pi expands them: a skill as `/skill:<plugin>-<name>` (Pi's own form, intercepted by `registerSkillAliases`), `/<plugin>:<name>`, and a bare `/<name>` alias when unclaimed `[repo edge/skill-aliases.ts:226-264]`; a command as its Pi template name `/<plugin>:<name>` and its aliases, which the alias handler rewrites to the template name for the command handler `[repo edge/skill-aliases.ts:153-159]`, `[repo edge/command-invocation.ts:132-148]`. Both handlers pass `source === "extension"` through.
- The model's forms: a skill through Pi's `<available_skills>` and a `read` of its `SKILL.md`; a command through `run_plugin_command` (`expandStagedCommand`), which lists a command by its description and refuses only `disable-model-invocation: true` `[repo orchestrators/command-invocation.ts:346-377,408-469]`. Neither reads `user-invocable`, so the model can already run such a skill or command.
- Refusal outcomes that exist: a skill's `abort` (reported through `notifyUsageError` with origin `skill`, handled) `[repo edge/skill-aliases.ts:125-147,178-186]`, a command's `refuse` (`notifyUsageError`, handled) `[repo edge/command-invocation.ts:93-101]`. Both happen after the frontmatter is parsed and before the body is filled `[repo orchestrators/skill-invocation.ts:274-310]`, `[repo orchestrators/command-invocation.ts:328-336]`.
- Menus: Pi lists every `/skill:` row and every prompt template; the extension adds alias rows of its own in `aliasProvider`, built from the staged frontmatter `[repo edge/skill-aliases.ts:54-117]`, `[repo orchestrators/skill-alias-state.ts:88-124]`.
- Decisions and pins: D-CF1-09 (a skill stays listed and runnable; "Pi design, accepted as a deviation, not reported"; reason: Pi has no per-skill way to hide a slash command) and D-CF3-02 (a command stays listed and runnable; reason: "In Pi the model cannot run any command (D-CF3-01), so hiding it would leave it unreachable") `[repo .planning/PROJECT.md:2462,2519]`. D-CF3-01 was amended so the model runs commands through `run_plugin_command`, which removes D-CF3-02's reason (`docs/research/parity-gaps/skills-commands.md:300-310`). Pinned by `features/skill/frontmatter.feature:265-298` (listed; runs on `/skill:demo-quiet`) and `features/slash-command/frontmatter.feature:90-135` (listed; runs on `/demo:hidden`), and stated in `docs/skills-commands-compatibility.md:97,137`. FMRUN-07 reopens both.

## Decision inputs

### (a) The refusal text and its form

- Claude Code: the text of section 1, no turn, shown to the user, and kept for the model as local-command context (caveat, name, stdout).
- Options: A. `notifyUsageError` with the text, `handled` (today's refusal path; the model never sees it); B. `pi.sendMessage` of a custom message (display on, no turn) that holds the name and the text, the form Phase 6 chose for a foreground fork's result, so it shows and reaches the next model call as context; C. A for print and JSON modes, B elsewhere.
- Recommendation: B with Claude Code's exact text and the typed name, plus a renderer. A notification is a warning or error in this project's grammar, while Claude Code's refusal is neither an error nor a warning (`is_error: false`). Phase 6's note applies: in `-p` a custom message prints nothing, so the discuss must choose how print mode shows it (C).

### (b) Which start forms refuse

- Claude Code: the prefixed and the bare skill name; the prefixed legacy command (its bare name is not a command).
- Recommendation: every typed form the `input` handlers own, `/skill:<plugin>-<name>`, `/<plugin>:<name>`, and the bare aliases, from `interactive` and `rpc` input; not `extension` input, which no Claude Code path matches. Refuse in `invokeBridgedSkill` and `invokeStagedCommand` before any `!` command or body expansion, and never in `expandStagedCommand` or the `SKILL.md` read. The refusal comes before Phase 7's switch and Phase 5's level (u1: `uimodel` sends no request).

### (c) Which values count as false

- Recommendation: section 2's table: absent or spelling true (`true`, `yes`, `on`, `1`, any case) runs; any other present value refuses. One reader for this field, which the parity research (SKILL-03 / CMD-03) already proposes for `disable-model-invocation`.

### (d) The menus

- Pi fact: Pi offers no way to hide one `/skill:` row or one prompt template (D-CF1-09's reason holds for Pi's own rows).
- Options: A. leave every row; B. drop the extension's own alias rows for such entries (`aliasProvider`), leaving Pi's rows; C. for commands, stage the file outside the prompts directory so Pi has no template, and let the command handler and `run_plugin_command` find it from the extension's own record.
- Recommendation: B, and keep D-CF1-09's residual for Pi's rows as a named Pi gap. C is larger (the tool's listing reads `pi.getCommands()`) and leaves the typed `/demo:hidden` to a handler that Pi no longer routes; Claude Code itself still showed a row for an exactly typed hidden command (section 3, medium confidence).

### (e) A refused line typed during a run

- Claude Code: waits, then refused, no turn.
- Pi: the `input` handler runs when the line is submitted; returning `handled` refuses it at once and adds nothing to the run.
- Recommendation: refuse at once; the difference in timing is not visible as a change in outcome.

## Not verified

- The exact interactive menu rows (read from the raw terminal stream, with partial redraws).
- `user-invocable` values on legacy commands beyond `false` and `"false"`.
- Whether Claude Code refuses a skill named in a `/`-prefixed line from a hook, a scheduled task, or the SDK's `prompt` other than a user message.
- The bare form of a legacy command whose `user-invocable` is true (only `/uicmd` with `false` was typed).
