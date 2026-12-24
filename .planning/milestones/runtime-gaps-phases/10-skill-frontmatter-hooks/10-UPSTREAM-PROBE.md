# Phase 10: Skill Frontmatter Hooks - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI, `claude --version`), Pi `@earendil-works/pi-coding-agent` 1.9.1 (the installed package), pi-subagents 0.89.2 (the copy in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, the declared floor).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/hooks.md`, `skills.md`, and `changelog.md`, downloaded 2026-12-16. Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.348 binary (`grep -a` over `<claude-binary>`). No code is quoted.
- `[probe]`: a sandboxed run of the 2.1.348 binary, the rig of the 06 and 07 probes: `unshare -rnm` (loopback only, a namespace-local tmpfs over the operator's home), `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a dummy API key, and `ANTHROPIC_BASE_URL` at a local stub that logs every request. The stub answers a user message with one `Bash` call (`echo ran-tool`), then `Done.`; `[NO-TOOL]` gets `Done.`; `[SKILL <name>]` gets a `Skill` call; `[BGAGENT]` gets a background `Agent` call; a scripted message gets a `Read` of a named file. Driver: `claude -p --input-format stream-json --output-format stream-json --verbose --model claude-opus-4-6 --plugin-dir <tmp>/plugin --debug-file <tmp>/debug.log`, then a second process with `--resume <id>`; run s8 is a plain `-p`. The settings held a logging `command` hook on every event (`S` lines below). The fixture plugin `probeplug` held skills whose frontmatter hooks call `skh.sh <tag>`, which logs its tag, its arguments, `CLAUDE_PLUGIN_ROOT`, `CLAUDE_SKILL_DIR`, `CLAUDE_PLUGIN_DATA`, `CLAUDE_PROJECT_DIR`, and its stdin (`K` lines): `hsk` (`UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse` `Bash` twice, one with `once: true`, `PreToolUse` `Read`, `PostToolUse` `Bash`, `Stop`, `SessionStart`, `Notification`, `SubagentStop`), `hplain` (no hooks), `hbad` (`hooks:` a string), `hlist` (`hooks:` a list), `hbadev` (an unknown event and a good `PreToolUse`), `hfork` (`context: fork`), `hbang` (an injected `` !`echo injected-ran` `` and its own `PreSkillShellCommand` hook), `hvars`, `hvars2`, `hdupa`, `hdupb`, `hidle`; the legacy commands `commands/hcmd.md` (a nested `hooks` map), `hcmd2.md` (`hooks:` as one JSON flow map), `hcmd3.md` (only a `Stop` hook); the agent `agents/hagent.md` (`skills: [hsk]`); and, from run s4 on, `hooks/hooks.json` with `plugin-pre` and `dup-pre` `PreToolUse` `Bash` hooks. Runs s1, s1b, s2 to s12. No request left the machine, and no model request reached any account.
- `[Pi 1.9.1 <file>:<lines>]`: read in `node_modules/@earendil-works/pi-coding-agent/dist/` this session.
- `[repo <file>:<lines>]`: read with `git show e98ca305:<path>` this session. `<file>` is relative to `extensions/pi-claude-marketplace/` unless it starts with `features/`, `docs/`, or `.planning/`.

Paths: `<tmp>` is a probe tree, `<claude-binary>` the installed CLI, `<id>` a session id.

## 1. The shape Claude Code accepts

- The value is a map keyed by event, in the settings format: `[docs]` skills.md:435 ("Hook definitions as a YAML map keyed by event name"), hooks.md:707-733.
- At load (startup), Claude Code validates every plugin skill's `hooks` `[probe]` s1:
  - `hooks:` a string or a list: `[ERROR] Plugin skill 'probeplug:hbad': ... "Invalid input: expected record, received string" ... — a PreToolUse/PermissionRequest hook that cannot be loaded may be what guards the permissions declared beside it, so nothing it sits in is applied until the entry is fixed or removed (the skill loads with no hooks and no allowed-tools)`; the same for `hlist` with `received array`. Typing `/probeplug:hbad` registered nothing `[probe]` s4.
  - An unknown event: `[WARN] Plugin skill 'probeplug:hbadev': hooks.FooEvent: unknown hook event; entry ignored`; the good `PreToolUse` registered (`Registered 1 hooks from skill 'probeplug:hbadev'`) and ran `[probe]` s1, s4.
- Legacy commands (`commands/*.md`) never registered hooks, typed or not `[probe]` s4, s10, s11:
  - `hcmd` (nested map with `PreToolUse` and `Stop`) and `hcmd2` (`hooks: {"PreToolUse": [...]}`): at load, `[ERROR] Plugin skill 'probeplug:hcmd': PreToolUse/PermissionRequest is declared at the frontmatter top level, outside "hooks" — ... (the skill loads with no hooks and no allowed-tools)`, though both declare it under `hooks`.
  - `hcmd3` (only `Stop`): no error, no registration line, and its hook never ran.
  - Typing each ran the command with no frontmatter hook.
- Events that ran from an active skill: `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `Stop`, and, from `hbang`'s own frontmatter, `PreSkillShellCommand` `[probe]` s1, s6. Events that were registered but never ran: `SessionStart` (no run at `/compact`'s `SessionStart`), `SubagentStop` (no run at `/compact`'s `SubagentStop` nor at a background child's), `Notification` (no run at `idle_prompt`, 09 probe n5) `[probe]` s1, s12. Other events and the `http`, `mcp_tool`, `prompt`, and `agent` hook types were not probed.
- Matchers: a `Bash` matcher selected `Bash` and not `Read` or `Skill` `[probe]` s1, s2. The rules are those of settings hooks `[docs]` hooks.md:707.
- `once: true`: after its first run, `Removing one-shot hook for event PreToolUse in skill 'probeplug:hsk'`; the next turn ran it no more; a second start of the skill registered it again and it ran once more `[probe]` s1. `[docs]` hooks.md:453: removed "after its first successful run. A run that fails, blocks with exit code 2, or times out leaves the hook in place ... Only honored for hooks declared in skill frontmatter"; changelog.md:4914 (a skill's `once` hook no longer removes another skill's identical hook).
- Variables and environment (shell-form `command`) `[probe]` s1, s7, s11:
  - Claude Code puts no value into the command text: `'${CLAUDE_PLUGIN_ROOT}'` in single quotes reached the script as written; in double quotes the shell expanded it. A plugin `hooks.json` hook behaves the same. The debug line shows the command with the root filled in, for display only.
  - The hook's environment holds `CLAUDE_PLUGIN_ROOT` (the plugin root) and `CLAUDE_PROJECT_DIR`; it has no `CLAUDE_SKILL_DIR` (a `"${CLAUDE_SKILL_DIR}"` argument arrived empty) and no `CLAUDE_PLUGIN_DATA`, which a plugin `hooks.json` hook of the same run had.
  - A skill hook whose command names `${CLAUDE_PLUGIN_DATA}` does not run: `Hook failed to run (PreToolUse:Bash): Hook command references ${CLAUDE_PLUGIN_DATA} but only ${CLAUDE_PLUGIN_ROOT} is available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only). Command: ...` in the debug log; nothing in the stream-json output `[probe]` s1; the text is in the binary `[binary-read]`.
  - `[docs]` skills.md:518 lists `${CLAUDE_SKILL_DIR}` substitution in the skill's markdown and `allowed-tools`, not in hooks; hooks.md:725 shows `"${CLAUDE_PROJECT_DIR}"` in a skill hook.
- Order beside the plugin's own hooks: matching hooks start together; the log order of `plugin-pre`, `dup-pre`, and a skill's `PreToolUse` changed from event to event `[probe]` s4, s6. `[docs]` hooks.md:435 ("its matching hooks run in parallel").
- The same handler twice `[probe]` s1, s10:
  - The same skill started twice: one copy (`Registered 10 hooks` again, each hook ran once per event).
  - Two skills of one plugin with the same command (`hdupa`, `hdupb`): one run per event.
  - The same command in the plugin's `hooks.json` and in its skill (`dup-pre`): one run per event, and that run had the skill's environment (no `CLAUDE_PLUGIN_DATA`) on every event after the skill started.
  - `[docs]` hooks.md:437 says "A plugin's or skill's copy of the same handler stays separate"; for a skill of the same plugin, the probe shows one run.

## 2. When the hooks become active

| Start | Hooks registered? | Evidence |
|---|---|---|
| Typed skill `/probeplug:hsk go` | yes, after the line's `UserPromptSubmit` and `UserPromptExpansion` and before the first model request (`Added session hook for event ...` x10, `Registered 10 hooks from skill 'probeplug:hsk'`). The starting line's `UserPromptSubmit` and `UserPromptExpansion` do not reach them; the first tool call of that turn does | `[probe]` s1; `[docs]` changelog.md:5228 ("a skill's own front-matter `UserPromptSubmit` hook to first run on the prompt after the one that invokes the skill") |
| Typed legacy command (`commands/*.md`) | no (section 1) | `[probe]` s4, s10, s11 |
| `Skill` tool call by the model | yes, at the call; the next `Bash` call of the same turn ran them | `[probe]` s2; `[docs]` hooks.md:712, changelog.md:13764 |
| The model's `Read` of the plugin's `SKILL.md` | no: no registration, and no skill hook ran in that turn or the next | `[probe]` s3 |
| Fork (`context: fork`), typed or by the `Skill` tool | no, neither in the child nor in the main session. The debug log shows `Cleared all session hooks for session <agent id>` at the child's start | `[probe]` s4, s11 |
| A skill preloaded by an agent (`skills: [hsk]`) | no: `Preloaded skill 'hsk'`, then only the plugin hooks ran in the child | `[probe]` s5 |
| A subagent started while the skill is active in the main session | the skill's hooks did not run for the child's `PreToolUse`, `PostToolUse`, or `SubagentStop`; they ran again in the main session, including for the automatic `<task-notification>` turn | `[probe]` s12 |

## 3. How long they stay

| Event | Result | Evidence |
|---|---|---|
| Next prompts | stay | `[probe]` s1, s2 |
| A second start of the same skill | registered again, no duplicate run, a removed `once` hook armed again | `[probe]` s1 |
| `/compact` (manual) | stay | `[probe]` s1 |
| `/reload-plugins` (stream-json) | stay; the command answered `Reloaded: 1 plugin · 13 skills · 6 agents · 2 hooks · 0 plugin LSP servers` | `[probe]` s7 |
| `/clear` | removed: `SessionEnd` `clear`, `SessionStart` `clear` with a new session id, and no skill hook after | `[probe]` s1b |
| Process end | `SessionEnd` `other`, gone | `[probe]` s1 |
| `--resume <id>` in a new process | gone: `SessionStart` `resume`, no skill hook on the next prompt | `[probe]` s1 |
| `/resume` inside a session | removed | `[docs]` hooks.md:712 (not probed) |
| `--continue`, plugin disable or uninstall during the session | not probed | |

## 4. Trust, settings, and limits

- A project skill (`.claude/skills/psk`) in a folder whose trust dialog is not accepted, run with plain `-p`: its hook ran `[probe]` s8. `[docs]` hooks.md:731: "Frontmatter hooks in a project skill follow the same workspace trust rule as hooks in settings files, so they can run under `-p` in a folder you haven't trusted."
- `disableAllHooks: true` in the settings: no hook ran, settings, plugin, or skill, though the debug log still said `Registered 10 hooks from skill 'probeplug:hsk'` `[probe]` s9.
- Managed policy: under `strictPluginOnlyCustomization`, a plugin skill keeps its frontmatter hooks `[docs]` hooks.md:739; auto mode ignores approvals from hooks of skills, commands, and agents `[docs]` changelog.md:395.
- Limits: per source (each plugin counts as one), at most 1,024 hooks and 16,384 matcher characters per session; a matcher counts once per hook under it; past the limit, the skill registers none of its hooks and the debug log says `registers none of its hooks` `[docs]` hooks.md:742-749, changelog.md:4859. The binary holds `' registers none of its hooks and grants no tools` and `the skills of one source hold at most` `[binary-read]`. Not probed.
- What the user sees: nothing when a skill registers hooks; a bad `hooks` value or a refused `${CLAUDE_PLUGIN_DATA}` command shows only in the debug log in `-p` stream-json `[probe]` s1. The interactive screen and `/hooks` were not checked; changelog.md:2670 says `/status` lists broken skill files.

## 5. Pi 1.9.1 and this codebase (commit `e98ca305`)

- Where each start reads the frontmatter:
  - Typed skill (`/skill:<name>` or a plugin alias): the `input` handler of `edge/skill-aliases.ts` `[repo edge/skill-aliases.ts:226-242]` calls `invokeBridgedSkill` `[repo orchestrators/skill-invocation.ts:274]`, which parses the staged `SKILL.md` with Pi's `parseFrontmatter` `[skill-invocation.ts:296]` and returns `settings: runSettingsOf(parsed.frontmatter)` `[skill-invocation.ts:242]`; the handler then calls `record.expect(result.text, outcome.settings)` `[repo edge/skill-aliases.ts:135]`.
  - Typed command: the `input` handler of `edge/command-invocation.ts` `[repo edge/command-invocation.ts:132]` calls `invokeStagedCommand` `[repo orchestrators/command-invocation.ts:328]`, parsed at `[command-invocation.ts:318]`, settings at `[command-invocation.ts:258]`, then `record.expect` `[repo edge/command-invocation.ts:126]`.
  - The model's command: `run_plugin_command` calls `expandStagedCommand` `[repo orchestrators/command-invocation.ts:346,372]` and uses only its text `[repo edge/command-tool.ts:1-20]`.
  - The model's skill: Pi has no `Skill` tool; the model reads the staged `SKILL.md`. `registerSkillReadFill` handles the `read` tool's `tool_result` `[repo edge/skill-read.ts:1-89]` and calls `fillSkillRead` `[repo orchestrators/skill-invocation.ts:398]`, which parses the text `[skill-invocation.ts:411]` and skips a project skill in a project Pi does not trust. Phase 5 counts this read as the model's start of a skill for effort and limits (D-RG5-05, `.planning/phases/05-skill-effort-and-tool-limits/05-CONTEXT.md:66`).
- The staged files keep `hooks`: the skills bridge rewrites only `name` and keeps every other key `[repo bridges/skills/rewrite-frontmatter.ts:1-8]`; a staged command writes one JSON line per frontmatter key, so a nested `hooks` value survives `[repo bridges/commands/staged-command.ts:183-237]`.
- `parseHooksValue(value, form)` with `form: "inline"` is pure and returns `{ ok: true, events, declaresModule }` or `{ ok: false, reason }` `[repo domain/components/hooks.ts:328-348]`.
- The hooks runtime keeps parsed configs by key (`setParsedConfig`, `deleteParsedConfig`, `parsedConfigEntries`), routing buckets per event, and a generation counter (`currentGeneration`, `advanceGeneration`) `[repo bridges/hooks/runtime.ts:122-130]`. A `CacheEntry` holds scope, marketplace, plugin id, `resolvedSource`, `config`, `ifPredicates`, and `options` `[repo bridges/hooks/routing-state.ts:96-121]`; a `RoutingEntry` holds the same identity, `claudeEvent`, the matcher, the handler, and `declarationIndex` `[routing-state.ts:52-90]`. `rebuildRoutingTablesWith` walks the parsed configs sorted by name then scope and fills each event's bucket `[repo bridges/hooks/event-router.ts:596-617]`; `createHooksRouting` reads and caches one plugin's staged `hooks.json` under a scope/marketplace/plugin key `[event-router.ts:626-645]`.
- The hook environment exports `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA`, and `CLAUDE_PROJECT_DIR` `[repo bridges/hooks/hook-env.ts:36-40,116]`. A shell-form hook gets no text substitution; an exec-form hook (`args`) gets the three placeholders filled (D-CF5-15, `docs/hooks-compatibility.md`, "Placeholders in `command` and `args`").
- Dedupe today: one run per plugin root, `type`, `shell`, `command`, `args`, and `if`; the copy keeps the first copy's place and the last copy's other fields (D-CF5-10, `docs/hooks-compatibility.md:839`). `once` is accepted and ignored for plugin hooks (D-CF5-17, `docs/hooks-compatibility.md:595`).
- `/reload`: Pi runs the factory again (D-BG-207), and the factory creates a new hooks runtime `[repo index.ts:127]`; the loader imports the extension with `moduleCache: false` `[Pi 1.9.1 core/extensions/loader.js:508-512]`, so module state is fresh too. `session_start` carries `reason: "startup" | "reload" | "new" | "resume" | "fork"` `[Pi 1.9.1 core/extensions/types.d.ts:601-607]`. `pi.appendEntry(customType, data)` writes a custom session entry `[types.d.ts:1326]`; Phase 5's run record already keeps one to heal a killed run (07 probe, section 6).
- Install today: `hooks` is in `UNHONORED_FIELDS` ("Hooks scoped to one component; Pi installs hooks per plugin only.") `[repo domain/invocation-frontmatter.ts:7-24]`, one list for skills and commands, so install warns `[<source>] dropped fields: ...`; `features/skill/frontmatter.feature:57` and `features/slash-command/frontmatter.feature:57` pin `[audit] dropped fields: paths, hooks, background, context, agent, effort, model, disallowed-tools`.

## Decision inputs

### (a) Does the model's read of a `SKILL.md` count as a start?

- Claude Code: the model's `Skill` call registers the hooks; the model's `Read` of the same file does not (section 2).
- Pi: the model has no `Skill` tool; the read of the staged `SKILL.md` is its only way to start a skill, and Phase 5 already treats it as the start (D-RG5-05), as D-CF1-03 does for the fill.
- Options: A. count the read, as Phase 5 does (a read for another reason counts too, Phase 5's accepted cost); B. typed starts only; C. count the read only when the read returned the whole body.
- Recommendation: A. The read stands in for Claude Code's `Skill` call, which does register hooks; B would leave a guarding hook (the docs' own example is a `PreToolUse` security check) off whenever the model starts the skill. Register at the read's `tool_result`, so the hooks cover the next tool call, which matches the `Skill` call: Claude Code's hooks also start after the `Skill` result (s2). A tool called in the same model message as the read is not covered (Phase 5's R13). The read of a project skill in an untrusted project registers nothing, as `fillSkillRead` already skips it.

### (b) Commands

- Claude Code: a legacy command's `hooks` never registers, typed or by the `Skill` tool (section 1); the ROADMAP criterion "typed + `run_plugin_command` tool start" assumes it does.
- Options: A. no overlay for commands; B. register a command's hooks anyway, as the criterion says.
- Recommendation: A, the Claude Code behavior; `hooks` stays in a command's dropped-fields warning (D-CF1-05: the field does nothing, as upstream), and the criterion is amended in the discuss. Claude Code shows only a debug line; whether the extension's warning stays for commands is a discuss point.

### (c) Forks, preloaded skills, and children

- Claude Code: a fork registers nothing anywhere; an agent's preloaded skill registers nothing; an active skill's hooks do not run for a subagent's events (section 2).
- Recommendation: register only for a main-session start; a Phase 6 fork and a pi-subagents child register nothing; overlay entries take no part in the child lane (`childHookIdentityOf`), and in a pi-subagents child (`PI_SUBAGENT_CHILD=1`) the extension's own load registers nothing.

### (d) Lifetime and `/reload`

- Claude Code: stay through later prompts, `/compact`, and `/reload-plugins`; removed by `/clear`, `/resume`, `--resume`, and process end (section 3).
- Pi: `/reload` makes a new runtime and fresh module state (section 5); `/new`, `/resume`, and `/fork` raise `session_start` with those reasons.
- Options: A. keep the overlay in the runtime and also write one custom session entry per start (skill identity and scope); write a boundary entry at each `session_start` whose reason is not `reload`; at `session_start` with `reason: "reload"`, register again from the entries after the last boundary, reading the staged file again; B. memory only, so `/reload` drops the hooks (a named difference); C. keep the overlay on `globalThis` keyed by session file.
- Recommendation: A, the Phase 5 pattern for state that must outlive a load. It gives the `/reload-plugins` result and drops the hooks on `new`, `resume`, and `fork`. A skill that is gone at reload registers nothing, with a debug line. A removed `once` hook needs its own entry so a reload does not arm it again; the discuss may accept that gap.

### (e) Which events an overlay registers

- Claude Code ran `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `Stop`, and its own `PreSkillShellCommand`; it registered but never ran `SessionStart`, `SubagentStop`, and `Notification` (section 1).
- Recommendation: route every admitted event through the overlay except `SessionStart`, `SubagentStart`, and `SubagentStop`, which the probe shows never reach a skill hook (main-session scope makes the subagent pair unreachable); the unprobed admitted events (`PostToolUseFailure`, `StopFailure`, `PreCompact`, `PostCompact`, `SessionEnd`, `PostModelSwitch`) follow the session hook rule and are listed as not verified. An event outside the admitted list is ignored, as Claude Code ignores an unknown one. `Notification` waits on Phase 9 and its section (h).

### (f) Shape errors

- Claude Code: a non-map `hooks` loads the skill with no hooks (and no `allowed-tools`); an unknown event drops only that entry (section 1).
- Recommendation: a value that `parseHooksValue(value, "inline")` refuses registers nothing for that start, with a debug line; an unknown event drops only its entry. Whether the skill's `allowed-tools` (Phase 5's limit) is also dropped is for the discuss: in Claude Code `allowed-tools` grants permission, so dropping it there makes the skill stricter, and Phase 5's limits are not the same field.

### (g) Environment and variables

- Claude Code: `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR` in the environment, no `CLAUDE_PLUGIN_DATA`, no `CLAUDE_SKILL_DIR`; no text substitution in a shell-form command; a command that names `${CLAUDE_PLUGIN_DATA}` fails with the message of section 1 (section 1).
- Recommendation: build the overlay's environment as the plugin hook's without `CLAUDE_PLUGIN_DATA`; refuse a skill hook whose `command` or `args` names `${CLAUDE_PLUGIN_DATA}` as a hook error with Claude Code's message; in exec form fill `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PROJECT_DIR}` only (exec form was not probed).

### (h) Dedupe and `once`

- Claude Code: one run for the same handler across the plugin's `hooks.json` and its skills, with the skill's environment; `once` removes after the first successful run (section 1).
- Recommendation: add the overlay entries to the D-CF5-10 dedupe with the same key (plugin root included), after the plugin's own entries, so "the last copy's other fields" gives the skill's environment, as the probe shows. Honor `once` for overlay entries only (D-CF5-17 stays for plugin hooks): remove after a run that exits 0 without blocking; keep it after a failure, an exit 2, or a timeout; a second start arms it again.

### (i) Trust, `disableAllHooks`, and limits

- Trust: a project-scope plugin's skill registers hooks only when Pi trusts the project (D-LOC-01), as its plugin hooks do; Claude Code's own project-skill rule (`-p` untrusted runs them) concerns `.claude/skills`, which this extension does not install.
- `disableAllHooks`: the extension does not read Claude Code settings (`docs/hooks-compatibility.md`, ✗); no change.
- Limits: Options: A. enforce 1,024 hooks and 16,384 matcher characters per plugin per session, with the `registers none of its hooks` debug line; B. no limit (a recorded difference). Recommendation: A; it is cheap and keeps a plugin from flooding the routing table, but it was not probed, so its exact counting is from the docs.

### (j) Install and `info`

- Recommendation: split `UNHONORED_FIELDS` by kind: drop `hooks` for skills, keep it for commands (b); update `features/skill/frontmatter.feature:57`. A registration shows nothing, as in Claude Code.

## Not verified

- `http`, `mcp_tool`, `prompt`, and `agent` hook types in a skill; exec-form (`args`) skill hooks.
- The admitted events not exercised from a skill: `PostToolUseFailure`, `StopFailure`, `PreCompact`, `PostCompact`, `SessionEnd`, `PostModelSwitch`.
- `--continue`, `/resume` inside a session, plugin disable or uninstall during a session, and a session forked with `--fork-session`.
- The hook limits, `strictPluginOnlyCustomization`, and the interactive screen or `/hooks` view of skill hooks.
- Whether a `once` hook that blocks with exit 2 stays (docs only).
- An interactive-mode run of any skill-hook case (all ran in `-p` stream-json, s8 in plain `-p`).
