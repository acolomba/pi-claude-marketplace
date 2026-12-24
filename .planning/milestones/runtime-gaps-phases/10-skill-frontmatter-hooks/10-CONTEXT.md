# Phase 10: Skill Frontmatter Hooks - Context

**Gathered:** 2026-12-16
**Status:** Ready for research and planning

<domain>
## Phase Boundary

The `hooks` of a plugin skill's frontmatter become active when the skill starts, and stay active until the session ends or is replaced.

Out of this phase: skills that no plugin owns; `PreSkillShellCommand` (backlog); any change to Pi (D-RG-02).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review.

### Upstream evidence

- `10-UPSTREAM-PROBE.md`, Claude Code 2.1.348. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### What starts them (D-RG10-01; FMRUN-06, amended)

- A typed skill: after the `UserPromptSubmit` and `UserPromptExpansion` hooks of the starting line, which do not see them.
- The model's read of the skill's staged `SKILL.md`. It is Pi's form of Claude Code's `Skill` call, as in D-RG5-05.
- **A command never registers hooks**, typed or started by the model. Claude Code ignores `hooks` in a command file. FMRUN-06 and the roadmap name `run_plugin_command`: both get an amendment, and install keeps naming `hooks` as a dropped field for a command.
- A fork registers none, in the child and in the main session. Nor does a skill that an agent preloads, nor any start inside a child. The active hooks do not run for a child's events.

### How long (D-RG10-02)

- They stay for later prompts, over a compaction, and over `/reload`. A new session, a resume, a fork of the session, and the end of Pi remove them.
- `/reload` builds a new hooks runtime, so each start is written to the session file, and only a `session_start` with the reason `reload` reads it back. The skill's file is read again then. A plugin that is gone or disabled gives nothing back.
- A disable, an uninstall, or an update takes effect at `/reload`, as for the plugin's other hooks.

### Which hooks (D-RG10-03)

- Every event that the extension admits, except those that Claude Code registers from a skill and never runs: `SessionStart`, `SubagentStart`, `SubagentStop`, and `Notification`. The hook types are those that the plugin's own hooks support at that time.
- `once: true` removes a hook after its first run that succeeds (the research settles what counts as success). A second start of the skill arms it again. `once` in a plugin's `hooks.json` does nothing, as today.
- The same skill started twice gives one copy. A command that also stands in the plugin's `hooks.json` runs once, by the existing rule of D-CF5-10. The plugin's own hooks come first.
- A command of a skill's hook gets `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR`, and not `CLAUDE_PLUGIN_DATA`. One that names `${CLAUDE_PLUGIN_DATA}` is refused with Claude Code's text.
- Claude Code's limits: 1,024 hooks and 16,384 characters, as the research confirms them.
- The trust gate and the off switch of the plugin's other hooks apply unchanged.

### Bad values (D-RG10-04)

- A `hooks` value that is not a mapping gives no hooks, and the skill still runs. An unknown event drops that entry. Install names both, in the words of the existing hook reasons.

### Install (D-RG10-05; FMRUN-08 in part, amends D-CF1-05)

- `hooks` leaves the dropped list for a skill and stays for a command. A hook in a skill that this extension cannot run degrades the plugin as the same hook in `hooks.json` does (`--partial`, the `info` breakdown). The research checks that this fits the resolver.

### Questions for the research

- What counts as success for `once`, the limits, and `/clear` beside Pi's `/new` (from documents and one or two sandboxed runs).
- The overlay: where it joins the routing table, how it stays apart from the fills of a load, and how the epoch guard, the dedupe, and the environment of a command treat it.
- The session entry: its shape beside the Phase 5 entry, the boundary of a session, and what a forged entry could do. It names a skill of an installed plugin and never holds a command.
- The order in a run: a `PreToolUse` hook of a skill that the model reads in the same batch of tool calls.

### Rulings after the research (R1 to R9)

`10-RESEARCH.md` answers the questions above. Where a ruling and an earlier section differ, the ruling holds.

- **R1, the source of the hooks** is a new optional field of the staged skill record, written at install from the raw frontmatter. The staged `SKILL.md` has its variables replaced already, so the refusal of `${CLAUDE_PLUGIN_DATA}` could not work from it. A start reads the record again. A skill that an earlier release installed gets its hooks at the next update or reinstall (HSRC-06, Phase 17).
- **R2, a disable, an uninstall, or an update** removes the plugin's skill hooks at once, as it does for the plugin's other hooks. D-RG10-02 described that wrongly. After an update, the next start of the skill arms the new hooks.
- **R3, success for `once`:** the hook started, ended within its time, exited with 0, and did not block. The executor must report a timeout apart from a success. A `once` hook that ran stays removed over `/reload`.
- **R4, what makes the plugin need `--partial`:** only a hook that Claude Code would run from a skill and this extension cannot. An event that Claude Code ignores there, or does not know, and a value that is not a mapping give a warning at install and no degrade.
- **R5, the reading at resolve time.** The resolver gets the hooks of each skill through one small reader in `domain/`, which the skills bridge uses too, so that both see the same skills. A skill file that cannot be read gives no hook reason. The plan measures `list` over a large catalog before and after, and records both times.
- **R6, the limits** follow the documents (1,024 hooks, 16,384 characters for each plugin and session): above either one, the skill registers none of its hooks, with a debug line.
- **R7, a required field** of the routing entry is better than an optional one that a writer can forget. The planner may keep the origin of a hook in a structure beside the entry if that touches fewer tests.
- **R8, `/new`** is Pi's form of `/clear`. Pi builds each extension again, so the hooks are gone with no code. The session file gets a boundary entry only where a start precedes it.
- **R9, a call in the same model message** as the skill's read is not covered, as in ruling R13 of Phase 5: a named Pi limit.

### Rulings after the research refresh of 2026-12-20 (R10 to R19)

The research was brought up to date with the code after Phases 5 to 9. These rulings answer its open questions. They were settled autonomously and wait for the maintainer's review. Where a ruling and an earlier section differ, the ruling holds.

- **R10, a skill whose frontmatter forks** registers no hooks on any path: the typed start, the model's read, a fork that ends inline, and a fork that is refused. One test in the start reader covers them all. This is D-RG10-01 read literally, and it is what Claude Code does for such a skill.
- **R11, a staged skill record written before this phase** has no `hooks` field: a start registers nothing and writes one debug line. The upgrade text names `/claude:plugin reinstall`, or `update` to a new version, not `reset`: the state generation does not change.
- **R12, the install lines.** One line for each skill in the `[<skill>]` form, beside the other install lines: `[<skill>] hooks: <reason>` for a value that is not a mapping, with the reason of the existing hooks parser, and `[<skill>] hooks: <event> hooks do not run from a skill` for the four events that Claude Code never runs from a skill and for an event name that Claude Code does not know. Neither degrades the plugin (R4).
- **R13, the origin of a routing entry** is a required field (R7), set in its own mechanical plan. A structure beside the entry does not work, because the dedupe builds new entries.
- **R14, `once` on a background hook** (`async` or `asyncRewake`): the hook is removed when its process started. Its end cannot be waited for. Not verified in Claude Code.
- **R15, a plugin installed before this phase whose skill hook now degrades it:** nothing changes at a load. The next `update` or `reinstall` resolves the plugin again and needs `--partial`, as for any plugin that becomes partial. One scenario at `update` pins it.
- **R16, `info`** lists only the skill hooks that are dropped, through the existing breakdown, not the supported ones.
- **R17, one skill set at resolve time and at install (R5):** the pure part of skill enumeration (the first-wins naming and the shadowing rule) and the frontmatter parse move to `domain/`, so the resolver and the skills bridge see the same skills. If the move is too large for its plan, the planner may leave it out and record the limit: a duplicate or shadowed skill may then degrade the plugin.
- **R18, a `hooks` value that is not a mapping** leaves the skill's other run settings (Phase 5) as they are.
- **R19, the replay at `/reload`** finds each staged skill by its path under the scope's staged skills directory, not through Pi's command list: Pi emits `session_start` before it adds the extension's skills again.
- **Claude Code's event names:** the repository has no list of them. One table of the 35 names, pinned to the docs page as read on 2026-12-19, goes in `domain/`. The four events that a skill never runs, and every admitted event, are tested against it.
- **The requirement text:** FMRUN-06 and the Phase 10 success criterion 2 of the roadmap still name `run_plugin_command`. The last plan amends both to "typed, or the model's read of the staged `SKILL.md`", citing D-RG10-01.

### Rulings after the plan check of 2026-12-20 (R20 to R22)

Settled autonomously; they wait for the maintainer's review.

- **R20, a `once` spend reaches only the hook that ran.** Each start of a skill gives its hooks an identity of their own. A run that ends after a later start of the skill, or after the plugin's hooks were dropped, spends nothing: the later start armed the hook again (D-RG10-03). In the session file, a start's entry holds a digest of the `hooks` value that the start read. At `/reload`, a skill whose staged record now holds another value registers none of its hooks and applies no spent mark: the next start of the skill arms the new hooks (R2). The replay never matches a spent mark by position against hooks that changed.
- **R21, what the replay may arm.** The replay at `/reload` arms a skill's hooks only when the skill's last start in this session registered them and nothing ended them since. A start that registers nothing, and a disable, uninstall, or update of the plugin, each end every earlier start of that skill or plugin in the session file, whether or not hooks were registered at that moment. A change made by another Pi process is seen only through R20's digest and through the plugin's state at the reload (gone, disabled, or not trusted registers none): a named limit.
- **R22, the clauses of D-RG10-01 that no test reaches** (the active hooks do not run for a child's events; a skill that an agent preloads registers none) each get a unit case where the code decides them, or a row in the validation file's "Behaviors with no scenario" with the reason, and one sentence in the compatibility page.

### Ruling after the record field was built (R23)

Settled autonomously on 2026-12-20; it waits for the maintainer's review.

- **R23, a `hooks` value that cannot be stored.** A value that JSON cannot write (one that refers to itself through a YAML anchor, for example) is not stored in the skill record, and the install goes on as it did before this phase. The skill then starts no hooks (R11's path), and the install line of R12 names the value as one that is not a usable mapping. An install never fails because of a skill's `hooks` value.

### Ruling after the overlay was built (R24)

Settled autonomously on 2026-12-20; it waits for the maintainer's review.

- **R24, `marketplace remove`** drops the hooks of each plugin it removes at once, the plugin's own hooks and its skills' hooks, as `uninstall` does (R2). Before this phase the removed plugins' own hooks kept running until `/reload`: `marketplace remove` unstaged each plugin and never told the hooks routing. `apply`'s marketplace-remove step runs the same code and gets the same fix. One scenario pins it.

### Ruling after the typed start was built (R25)

Settled autonomously on 2026-12-20; it waits for the maintainer's review.

- **R25, a plugin drop that overlaps a start.** A start reads the scope's state from disk before it registers the skill's hooks. A disable, an uninstall, an update, a marketplace remove, or the background autoupdate can drop the plugin's hooks while that read is in flight, and the start would then register the hooks of a plugin that is gone or changed. The hooks runtime counts its plugin drops. A start whose count changed between the beginning of its read and its registration registers nothing, ends the skill's earlier start (R21), and writes one debug line. The next start of the skill reads the new state.

</decisions>

<canonical_refs>
## Canonical References

- `10-UPSTREAM-PROBE.md`; `05-CONTEXT.md` and summaries; Phase 2 summaries (`composeHooks`, `parseHooksValue`)
- `.planning/PROJECT.md`: D-RG2-01, D-RG2-02, D-CF5-10, D-CF1-05; `docs/hooks-compatibility.md`
- Source: `edge/skill-aliases.ts`, `edge/skill-read.ts`, `orchestrators/skill-invocation.ts`, `bridges/hooks/routing-state.ts`, `bridges/hooks/runtime.ts`, `bridges/hooks/dispatch.ts`, `domain/hooks-resolution.ts`, `domain/invocation-frontmatter.ts`

</canonical_refs>
