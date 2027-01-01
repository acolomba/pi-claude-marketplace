---
phase: 15-agent-starts-forks-and-worktrees
verified: 2027-01-01T22:58:10Z
status: gaps_found
score: 15/20 must-haves verified
covered_files: [
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-01-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-01-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-02-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-02-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-03-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-03-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-04-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-04-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-05-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-05-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-VALIDATION.md",
  "docs/env-vars.md",
  "docs/hooks-compatibility.md",
  "docs/parity/README.md",
  "docs/parity/settings-and-variables.md",
  "docs/parity/skill-and-command-fields.md",
  "docs/parity/skills.md",
  "docs/skills-commands-compatibility.md",
  "extensions/pi-claude-marketplace/bridges/agents/convert.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/if-field/bash-paths.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/if-field/shell-lexer.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/tool-input.ts",
  "extensions/pi-claude-marketplace/child-hooks.ts",
  "extensions/pi-claude-marketplace/domain/file-mentions.ts",
  "extensions/pi-claude-marketplace/domain/fork-plan.ts",
  "extensions/pi-claude-marketplace/edge/agent-runtime.ts",
  "extensions/pi-claude-marketplace/edge/run-settings.ts",
  "extensions/pi-claude-marketplace/fork-child.ts",
  "extensions/pi-claude-marketplace/index.ts",
  "extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts",
  "extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts",
  "extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts",
  "extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts",
  "extensions/pi-claude-marketplace/platform/subagent-bus.ts",
  "features/agent/invocation.feature",
  "features/hook/prompt-stops.feature",
  "features/skill/bash-paths.feature",
  "features/skill/fork.feature",
  "features/skill/hooks.feature",
  "features/skill/linked-paths.feature",
  "features/skill/run-tool-limits.feature",
  "features/slash-command/run-tool-limits.feature",
  "features/step_definitions/project.steps.ts",
  "parity/agents.json",
  "parity/settings-and-variables.json",
  "parity/skill-and-command-fields.json",
  "parity/skills.json",
  "test/bridges/hooks/dispatch.test.ts",
  "test/bridges/hooks/if-field/bash-paths.test.ts",
  "test/bridges/hooks/skill-hook-overlay.test.ts",
  "test/orchestrators/fork/run-fork.test.ts",
  "test/orchestrators/run-settings/linked-paths.test.ts",
  "test/orchestrators/run-settings/mcp-limits.test.ts",
  "test/orchestrators/run-settings/tool-limits.test.ts"
]
covered_digest: "v5:sha256:4f015fd7e5164898d7e1391b36737bc840d583f7f9a482f5d9d581cedfb04e5d"
behavior_unverified: 0
overrides_applied: 0
gaps:
  - truth: "The model names installed agents without a search, an @agent mention starts one, a named agent receives later messages, and the built-in names resolve in ordinary calls (PAGT-06)."
    status: failed
    reason: "Trusted agent lookup serves existing calls. The phase has no model-facing inventory, explicit mention handling, session-local label resolution, or built-in name handling for ordinary agent calls."
    artifacts:
      - path: extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
        issue: "Resolves an agent already named by a companion call."
      - path: extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
        issue: "Built-in names are handled in the skill and command fork path."
    missing:
      - "A maintainer decision on discovery alone versus discovery with mention starts, label-based continuation and built-in aliases through the existing companion APIs."
      - "Implementation and behavioral evidence for the approved scope, with any revised contract recorded explicitly."
  - truth: "Agent worktree isolation follows Claude Code or PAGT-08 has a maintainer closure decision ID."
    status: failed
    reason: "Agent conversion drops the frontmatter field. The existing pi-subagents per-call option has checkout and lifecycle differences. Phase 13 is pending and PAGT-08 has no closure decision."
    artifacts:
      - path: extensions/pi-claude-marketplace/bridges/agents/convert.ts
        issue: "isolation is a dropped source field."
      - path: parity/agents.json
        issue: "Agent frontmatter isolation is open and the per-call route retains three PAGT-08 limits."
    missing:
      - "A maintainer decision on isolation scope and containment, plus Phase 13 worktree-hook integration if implementation proceeds, or a recorded decision closing PAGT-08."
  - truth: "A skill's limits hold for user MCP servers and every child, including in-process children, and its effort reaches children with no level (PSKL-02, PHRN-09)."
    status: partial
    reason: "User MCP limits work on the implemented routes. The ordinary in-process child entry attaches hooks without the parent run's tool judge. Skill effort reaches forks, while ordinary and workflow child inheritance is incomplete. IN-12 remains open."
    artifacts:
      - path: extensions/pi-claude-marketplace/child-hooks.ts
        issue: "Ordinary in-process child attachment does not install the run-settings judge."
      - path: extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
        issue: "Ordinary model selection omits the active skill effort. The workflow launch branch returns before model selection."
      - path: extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts
        issue: "Agent limits judge agent names. The input-parameter forms still need upstream evidence."
    missing:
      - "SK-13 and FM-10 enforcement in ordinary in-process children through the supported child attachment."
      - "SK-17 effort inheritance that respects an explicit level, including workflow children."
      - "IN-12 evidence for Agent model and isolation predicates in skill disallowed-tools and a resolution based on that evidence."
  - truth: "A fork waits when background tasks are off, offers plugin MCP tools, can start another fork and ends with Claude Code completion text (PSKL-10)."
    status: partial
    reason: "FK-05 uses the waiting lane. The waiting branch lacks the plugin MCP grant, the child guard prevents recursive forks, and the background completion notice comes from pi-subagents."
    artifacts:
      - path: extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
        issue: "The waiting child launch lacks plugin MCP registration. The nested guard ends the launch, and the background watcher releases registrations at completion."
    missing:
      - "FK-12 plugin MCP tools in waiting forks."
      - "Maintainer resolution of FK-13 and D-RG6-06 for nested forks."
      - "FK-14 per-run result and Claude Code completion text, or a recorded disposition based on the companion boundary."
  - truth: "Path rules cover grep and find results and the file commands, redirections and symbolic links required for parity (PHRN-09)."
    status: partial
    reason: "Supported literal Bash operands and linked request paths are judged. Search result paths are not filtered. The literal parser covers a bounded set of shell forms, and Pi opens the resolved file after the last extension check."
    artifacts:
      - path: extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
        issue: "Checks the requested search path before tool execution. It has no search result filtering."
      - path: extensions/pi-claude-marketplace/bridges/hooks/if-field/bash-paths.ts
        issue: "Recognizes supported literal operands and redirects. Other Bash file access is outside that coverage."
      - path: extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts
        issue: "Compares requested and resolved paths at judgment time. Opening the file occurs later in Pi."
    missing:
      - "Path-rule handling for grep and find results and resolution of the remaining shell and linked-path limits."
  - truth: "A skill's hooks and tool limits cover later calls in the same model message as the skill start (PHRN-09, FM-02)."
    status: failed
    reason: "Model-originated skill activation follows the tool result, after the same message's tool calls can already have been judged. The ledger also records the analogous tool-started command limit."
    artifacts:
      - path: extensions/pi-claude-marketplace/index.ts
        issue: "Wires model-originated skill activation to the completed skill read."
      - path: parity/skills.json
        issue: "The same-message hook limit remains open under PHRN-09."
    missing:
      - "Same-message skill hook and limit activation and evidence for failed starts, or a maintainer disposition of the remaining lifecycle limit."
behavior_unverified_items: []
---

# Phase 15 · Agent Starts, Forks, and Worktrees Verification

**Goal** — The model and the user can start and name an agent as in Claude Code, and a skill's limits and a fork hold in every child.

**Verdict** — `gaps_found`. All five roadmap criteria remain incomplete. All fifteen narrower plan truths have code and test evidence, including one local probe. The review used Marbles, `features/gaps18`, and implementation commit `d34825747392650b5faaccda377006952d5f095d`. No earlier Phase 15 verification or accepted override was present. Phase 13 is pending and Phase 14 passed. [Roadmap](../../ROADMAP.md#phase-15-agent-starts-forks-and-worktrees) · [Phase 14 verification](../14-agent-fields-and-context/14-VERIFICATION.md)

## Roadmap criteria

| # | Contract | Verdict | Code evidence |
| --- | --- | --- | --- |
| 1 | The model names an installed agent without a search, the user starts one with `@agent-<plugin>:<name>`, a named agent gets a later message, and `Explore`, `Plan`, and `general-purpose` in a plugin's text reach an agent. | FAILED | The installed index resolves a requested name for existing calls. The child runtime uses `before_agent_start` to apply an already selected child's fields. The file mention scanner excludes agent mentions, and fork resolution handles the built-in aliases for forks. General discovery and the mention, label and ordinary alias handlers are absent. [Agent starts](../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts#L438) · [Child runtime](../../../extensions/pi-claude-marketplace/edge/agent-runtime.ts#L129) · [Mentions](../../../extensions/pi-claude-marketplace/domain/file-mentions.ts#L141) · [Fork aliases](../../../extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts#L131) |
| 2 | An agent with `isolation: worktree` changes files in a worktree of its own and leaves the user's checkout as it was, or PAGT-08 is closed with the maintainer's decision ID. | FAILED | Conversion drops the source field. The companion's explicit worktree call has a scenario for a clean checkout. Dirty checkout, base commit and retention differences remain. D-RG15-04 records the existing behavior and direct-install decision. The open roadmap requirement still calls for the Phase 15 decision. [Conversion](../../../extensions/pi-claude-marketplace/bridges/agents/convert.ts#L1222) · [Companion route](../../../features/agent/invocation.feature#L1556) · [Ledger](../../../parity/agents.json#L124) · [Decision history](../../PROJECT.md#L3319) |
| 3 | A skill's `disallowed-tools` hold for the user's own MCP servers and in every child, including one in Pi's own process, and its effort reaches a child whose agent sets none. | FAILED | The parent judge handles user MCP calls, and waiting forks attach a judge of their own. The ordinary in-process child attaches hooks without that judge. The fork applies `start.settings?.effort`; the ordinary start resolver has no skill effort input and skips workflow launch model selection. [Parent judge](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts#L370) · [Ordinary child](../../../extensions/pi-claude-marketplace/child-hooks.ts#L36) · [Fork child](../../../extensions/pi-claude-marketplace/fork-child.ts#L111) · [Agent model path](../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts#L438) |
| 4 | A fork waits when background tasks are off, offers the plugin's MCP tools, can start another fork, and ends with Claude Code's text. | FAILED | `run` waits with the environment switch enabled. Its waiting child launch supplies rules and optional hooks, while plugin MCP tools are still absent in that lane. Its child guard returns inline or refuses the same skill, and its background watcher handles cleanup while the companion emits the completion notice. [Waiting and guard](../../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts#L695) · [Background completion](../../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts#L655) · [Companion trial](15-RESEARCH.md#companion-trials-on-marbles) |
| 5 | Path rules hold for `grep` and `find` results and the Bash file commands and redirections Claude Code reads. Symbolic links are treated as in Claude Code. | FAILED | The judge operates on requested paths before tool execution. Hook result dispatch has no search result filter for this policy. Bash checks take supported literal file operands and redirects. The link match resolves requested paths and anchored prefixes, while Pi opens files after that check. [Path judge](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts#L239) · [Result routing](../../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts#L2451) · [Shell paths](../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/bash-paths.ts#L137) · [Link matcher](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts#L88) |

## Plan truths

| # | Plan | Truth | Verdict | Evidence |
| --- | --- | --- | --- | --- |
| 6 | 15-01 | With `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, skill or command forks wait for the child. | VERIFIED | The shared runner forces the wait before selecting a transport. Owner cases check the completed result in RPC and TUI, and the scripted skill checks the returned result with explicit background enabled. [Owner](../../../test/orchestrators/fork/run-fork.test.ts#L607) · [Scenario](../../../features/skill/fork.feature#L1676) |
| 7 | 15-01 | With the switch off, ordinary background and waiting rules apply. | VERIFIED | The off values reach `forkLane`. Owner controls assert a launch ID, and the existing fork cases exercise the ordinary waiting lane. [Lane](../../../extensions/pi-claude-marketplace/domain/fork-plan.ts#L64) · [Owner](../../../test/orchestrators/fork/run-fork.test.ts#L627) |
| 8 | 15-01 | A child cannot launch another fork under the existing contract. | VERIFIED | The nested guard precedes delegation and an owner case checks inline return with no emission. This plan constraint conflicts with roadmap criterion 4 until the maintainer resolves FK-13. [Guard](../../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts#L695) · [Owner](../../../test/orchestrators/fork/run-fork.test.ts#L172) |
| 9 | 15-02 | A skill or command can deny one tool of a user-configured MCP server. | VERIFIED | The direct and gateway scenarios check the specific refusal and the tool's output after the run. [Direct](../../../features/skill/run-tool-limits.feature#L1959) · [Gateway](../../../features/skill/run-tool-limits.feature#L2011) |
| 10 | 15-02 | A server-wide rule covers direct tools, gateway calls and the namespace proxy. | VERIFIED | The MCP judge handles all three call shapes. The proxy outline includes a namespace containing a double underscore, and owner cases cover the direct/gateway split. [Judge](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts) · [Proxy scenario](../../../features/slash-command/run-tool-limits.feature#L409) |
| 11 | 15-02 | Unrelated servers and lookalike tools owned by other extensions remain usable. | VERIFIED | Ownership and known identity checks preserve foreign calls. Owner cases exercise unrelated identities and an ambiguous direct/proxy shape. [Owner](../../../test/orchestrators/run-settings/mcp-limits.test.ts) |
| 12 | 15-03 | A deny rule blocks a file reached through a link or named by the link itself. | VERIFIED | The matcher compares both spellings. The feature checks denial before hooks and a permitted control. [Matcher](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts#L88) · [Scenario](../../../features/skill/linked-paths.feature#L33) |
| 13 | 15-03 | A write through a linked parent leaves the denied file absent. | VERIFIED | Missing leaves use the existing parent chain. The scenario checks the destination stays absent. [Scenario](../../../features/skill/linked-paths.feature#L53) |
| 14 | 15-03 | A hook rewrite into a denied target produces the existing two-line explanation. | VERIFIED | The late judge recomputes the path match and the scenario checks both lines. [Scenario](../../../features/skill/linked-paths.feature#L66) |
| 15 | 15-04 | A skill Stop prompt hook with omitted `once` stops checking after its first success. | VERIFIED | The implicit slot is spent through the dispatch success signal. The scenario checks exactly one hook request across two turns for both outcomes treated as success. [Overlay](../../../extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts#L224) · [Scenario](../../../features/skill/hooks.feature#L1218) |
| 16 | 15-04 | An unsuccessful check leaves the hook active, and starting the skill again rearms it. | VERIFIED | Dispatch spends only on success, and the owner case verifies rearming. The local retry probe below verifies the denied check runs again. [Dispatch](../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts#L562) · [Rearm owner](../../../test/bridges/hooks/skill-hook-overlay.test.ts#L620) · [Stop denial](../../../features/hook/prompt-stops.feature#L19) |
| 17 | 15-04 | Plugin hooks, explicit `once` values and other events retain their behavior. | VERIFIED | Owner cases keep a plugin prompt, a skill prompt with explicit false, a command Stop and a non-Stop prompt, and exercise explicit single-use behavior. [Owner](../../../test/bridges/hooks/skill-hook-overlay.test.ts#L620) |
| 18 | 15-05 | Read limits cover literal inputs to `cat`, `head`, `tail` and input redirection. | VERIFIED | The parser supplies paths to Read judgment. The feature checks the refusal and permitted reads. [Scenarios](../../../features/skill/bash-paths.feature#L30) · [Parser owner](../../../test/bridges/hooks/if-field/bash-paths.test.ts) |
| 19 | 15-05 | Edit limits cover literal `tee` destinations and output redirects. | VERIFIED | The feature asserts refusal and unchanged files. The parser owner also covers a literal dash for `tee`. [Scenario](../../../features/skill/bash-paths.feature#L60) · [Parser owner](../../../test/bridges/hooks/if-field/bash-paths.test.ts) |
| 20 | 15-05 | The Bash path judge runs before and after rewrites, and unsupported syntax adds no guessed path refusal. | VERIFIED | Both passes share the matcher. A rewritten Bash command gets a fresh denial. Parser cases return no paths for opaque input. [Judge](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts#L370) · [Rewrite scenario](../../../features/skill/bash-paths.feature#L90) · [Parser owner](../../../test/bridges/hooks/if-field/bash-paths.test.ts#L82) |

## Artifact, wiring and data flow

All ten plan artifact declarations passed existence and substance checks. Each implementation is wired to the production handler or test profile shown below. The automated key-link query treats the plan targets as full paths and reported six misses. Inspection confirmed all six links through their relative imports and actual calls.

| Plan | Required artifacts | Key links and data |
| --- | --- | --- |
| 15-01 | `run-fork.ts`, `features/skill/fork.feature` | `index.ts` constructs the shared runner. `run` uses the invocation mode, state and environment and calls `forkLane` for ordinary scheduling. The waiting path returns the real child reply. |
| 15-02 | `mcp-limits.ts`, `features/skill/run-tool-limits.feature` | `createToolLimitJudge` calls `mcpRefusal` before and after hooks, using active rules, tool identity and call input. Refusals reach the Pi tool-call result. |
| 15-03 | `tool-limits.ts`, `features/skill/linked-paths.feature` | `fileMatcher` takes input spelling, cwd and home from `toolPaths`. The matching result is based on filesystem metadata. |
| 15-04 | `skill-hook-overlay.ts`, `features/skill/hooks.feature` | Dispatch collects `onceCopiesOf` and calls `spendOnceHooks` on success. The origin, start and runtime slot determine which copy is retired. |
| 15-05 | `bash-paths.ts`, `features/skill/bash-paths.feature` | `literalBashPaths` calls `lexShell`. `tool-limits.ts` calls `createPathMatcher` for Read or Edit paths parsed from the live Bash input. |

## Requirements coverage

| Requirement | Claiming plans | Verdict | Ledger evidence |
| --- | --- | --- | --- |
| PAGT-06 | None | BLOCKED · ORPHANED | AR-05, AR-07, AR-11 and AR-19 remain open. AR-12 has companion continuation by ID and lacks the name-based phase behavior. [Agent ledger](../../../parity/agents.json) |
| PAGT-08 | None | BLOCKED · ORPHANED | AF-24 remains open. Per-call isolation has documented limits, and the Phase 15 closure decision is pending. [Agent ledger](../../../parity/agents.json#L713) |
| PSKL-02 | 15-02 | BLOCKED | SK-12 user MCP enforcement landed. SK-17 child effort and IN-12 agent parameter rules remain open. [Skill fields ledger](../../../parity/skill-and-command-fields.json#L640) · [Skill ledger](../../../parity/skills.json#L6) |
| PHRN-09 | 15-03, 15-04, 15-05 | BLOCKED | FM-07 is verified for omitted `once` after success. FM-10 and SK-13 remain open for in-process child limits, and FM-02 remains open for same-message activation. Search results, remaining shell forms and link stability retain their limits. [Skill ledger](../../../parity/skills.json#L338) · [Skill fields ledger](../../../parity/skill-and-command-fields.json#L463) |
| PSKL-10 | 15-01 | BLOCKED | FK-05 landed. FK-12, FK-13 and FK-14 remain open. [Settings ledger](../../../parity/settings-and-variables.json) · [Skill ledger](../../../parity/skills.json#L99) |

## Behavioral evidence and test quality

The recorded locked `npm run check` exited 0 on clean commit `d34825747392650b5faaccda377006952d5f095d` with Node v24.15.0 and `NODE_OPTIONS=--max-old-space-size=8192`. I checked the log and coverage data against the current implementation. The adapter profile passed 5,479 and skipped five, and builtin passed all 399. The log reports 645 direct coverage records. The six changed implementation pairs each have full recorded line, branch and function coverage. The only tracked change before the report was planning Markdown. [Validation](15-VALIDATION.md)

The linked tests assert concrete return text or IDs, refusals, file absence, hook calls and successful controls. Their expected values are independent fixtures and explicit assertions. The fork owner exercises the actual runner logic with companion event fixtures, alongside the scripted scenario that uses the real companion. The MCP scenarios use real adapter routes with a stub MCP server. I found no disabled marker in the phase-linked cases or standalone phase-declared probe script. After the full run, a local adapter probe (`tmp/implicit-retry.feature`, seed 135870, `tmp/implicit-retry4.log`) passed all 16 steps under the shared lock. It used the installed guard skill from the omitted-`once` outline with a Stop prompt of `Check completion: $ARGUMENTS`. The judge denied Draft with “Try again.” and accepted Finished. The probe asserted both calls, the expanded skill transcript, the feedback, and the transition of `stop_hook_active` from false to true. This probe is outside the committed suite and the full-run totals.

## Other checks and maintainer decisions

The implementation scan found no unresolved debt markers or placeholder implementations in the Phase 15 changes. The decision-coverage query found no trackable structured decisions. The prose decisions in the context record are consistent with the existing waiting route and the held agent, worktree and nested-fork changes. No later roadmap criterion explicitly takes ownership of the Phase 15 gaps. Phase 22's workflow effort criterion concerns effort declared by a workflow script. [Phase context](15-CONTEXT.md) · [Phase 22 roadmap](../../ROADMAP.md#phase-22-workflows)

PAGT-06 awaits the maintainer's choice between discovery alone and the larger proposal that preserves the user message and uses pi-subagents for starts and continuation. PAGT-08 awaits the isolation decision and Phase 13. FK-13 awaits review of nested forks. The companion trials also leave open the waiting MCP grant, background completion payload and the route for effort and limits in workflow and ordinary in-process children. The structured gaps retain these decisions with the related evidence. [Companion trials](15-RESEARCH.md#companion-trials-on-marbles)

_Verified 2027-01-01T22:58:10Z by the GSD verifier._
