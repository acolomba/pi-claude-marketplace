---
phase: 15-agent-starts-forks-and-worktrees
verified: 2027-01-02T17:41:30Z
status: gaps_found
score: 25/30 must-haves verified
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
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-06-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-06-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-07-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-07-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-08-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-08-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-09-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-09-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-10-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-10-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-11-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-11-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-12-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-12-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-13-PLAN.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-13-SUMMARY.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-CONTEXT.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-DISCUSSION-LOG.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-RESEARCH.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-REVIEW.md",
  ".planning/phases/15-agent-starts-forks-and-worktrees/15-VALIDATION.md",
  "docs/agents-compatibility.md",
  "docs/env-vars.md",
  "docs/hooks-compatibility.md",
  "docs/parity/README.md",
  "docs/parity/agents.md",
  "docs/parity/settings-and-variables.md",
  "docs/parity/skill-and-command-fields.md",
  "docs/parity/skills.md",
  "docs/prd/pi-claude-marketplace-prd.md",
  "docs/research/claude-skill-hooks.md",
  "docs/research/claude-skill-run-settings.md",
  "docs/skills-commands-compatibility.md",
  "extensions/pi-claude-marketplace/bridges/agents/convert.ts",
  "extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/if-field/bash-paths.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/if-field/shell-lexer.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/payloads/worktree-create.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/tool-input.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts",
  "extensions/pi-claude-marketplace/child-hooks.ts",
  "extensions/pi-claude-marketplace/domain/file-mentions.ts",
  "extensions/pi-claude-marketplace/domain/fork-plan.ts",
  "extensions/pi-claude-marketplace/domain/model-scope.ts",
  "extensions/pi-claude-marketplace/edge/agent-model.ts",
  "extensions/pi-claude-marketplace/edge/agent-names.ts",
  "extensions/pi-claude-marketplace/edge/agent-runtime.ts",
  "extensions/pi-claude-marketplace/edge/child-tool-limits.ts",
  "extensions/pi-claude-marketplace/edge/command-tool.ts",
  "extensions/pi-claude-marketplace/edge/handlers/plugin/apply.ts",
  "extensions/pi-claude-marketplace/edge/run-settings.ts",
  "extensions/pi-claude-marketplace/edge/skill-read.ts",
  "extensions/pi-claude-marketplace/fork-child.ts",
  "extensions/pi-claude-marketplace/index.ts",
  "extensions/pi-claude-marketplace/orchestrators/agent-models/agent-discovery.ts",
  "extensions/pi-claude-marketplace/orchestrators/agent-models/agent-file.ts",
  "extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts",
  "extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts",
  "extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts",
  "extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts",
  "extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts",
  "extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts",
  "extensions/pi-claude-marketplace/platform/subagent-bus.ts",
  "extensions/pi-claude-marketplace/shared/child-hooks-slot.ts",
  "features/agent/frontmatter.feature",
  "features/agent/invocation.feature",
  "features/agent/project-trust.feature",
  "features/agent/worktree-isolation.feature",
  "features/hook/prompt-stops.feature",
  "features/hook/worktree-create.feature",
  "features/lib/upstream/subagents.ts",
  "features/plugin/tui/configure.feature",
  "features/skill/bash-paths.feature",
  "features/skill/fork.feature",
  "features/skill/hooks.feature",
  "features/skill/linked-paths.feature",
  "features/skill/run-tool-limits.feature",
  "features/slash-command/run-tool-limits.feature",
  "features/step_definitions/hook/worktree-create.steps.ts",
  "features/step_definitions/project.steps.ts",
  "package-lock.json",
  "package.json",
  "parity/agents.json",
  "parity/hook-events.json",
  "parity/settings-and-variables.json",
  "parity/skill-and-command-fields.json",
  "parity/skills.json",
  "test/bridges/agents/convert.test.ts",
  "test/bridges/agents/frontmatter.test.ts",
  "test/bridges/hooks/dispatch.test.ts",
  "test/bridges/hooks/event-router.test.ts",
  "test/bridges/hooks/if-field/bash-paths.test.ts",
  "test/bridges/hooks/skill-hook-overlay.test.ts",
  "test/bridges/hooks/worktree-create.test.ts",
  "test/domain/model-scope.test.ts",
  "test/edge/agent-model.test.ts",
  "test/edge/agent-names.test.ts",
  "test/edge/child-tool-limits.test.ts",
  "test/edge/command-tool.test.ts",
  "test/index.test.ts",
  "test/orchestrators/agent-models/agent-discovery.test.ts",
  "test/orchestrators/agent-models/agent-file.test.ts",
  "test/orchestrators/agent-models/agent-start.test.ts",
  "test/orchestrators/fork/run-fork.test.ts",
  "test/orchestrators/run-settings/limit-rules.test.ts",
  "test/orchestrators/run-settings/linked-paths.test.ts",
  "test/orchestrators/run-settings/mcp-limits.test.ts",
  "test/orchestrators/run-settings/start-limits.test.ts",
  "test/orchestrators/run-settings/tool-limits.test.ts"
]
covered_digest: "v5:sha256:feec9d84506aac669a0bff9cceff8ac25335269fc37d9e90e12bfbf67e597428"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 24/29
  gaps_closed:
    - "Group 10 ordering investigation and native same-message command timing under D-CPL15-03."
  gaps_remaining:
    - "Ordinary built-in agent fallback (PAGT-06)"
    - "Unsupported isolation launch routes and native checkout, revision and retention differences (PAGT-08)"
    - "Effort inheritance, provider ID and workflow visibility limits, and child limits without a proven parent (PSKL-02, PHRN-09)"
    - "Waiting-fork MCP, nested forks and background completion text (PSKL-10)"
    - "Search-result filtering and remaining Bash and linked-path limits (PHRN-09)"
    - "Same-message skill hooks and tool limits after parallel built-in reads (PHRN-09, FM-02)"
  regressions: []
gaps:
  - truth: "The model names installed agents without a search, an @agent mention starts one, a named agent receives later messages, and the built-in names resolve in ordinary calls (PAGT-06)."
    status: partial
    reason: "Discovery, user mentions and unique session labels are wired through pi-subagents. Explore, Plan and general-purpose still resolve only in the extension's skill and command fork route."
    artifacts:
      - path: extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
        issue: "The built-in definitions are registered per fork. No safe fallback runs after ordinary companion lookup."
    missing:
      - "An ordinary-call fallback that preserves configured and native agent lookup, with evidence for all three names."
  - truth: "Agent worktree isolation follows Claude Code or PAGT-08 has a maintainer closure decision ID."
    status: partial
    reason: "D-CPL15-02 approves and ships both placement routes for verified direct local calls. The ledger retains unsupported launches and native checkout, revision and retention differences. The decision sets the implemented scope and leaves PAGT-08 open."
    artifacts:
      - path: extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts
        issue: "The scope excludes non-direct, pinned, remote, restricted and ambiguous calls. The native fallback remains under pi-subagents."
      - path: parity/agents.json
        issue: "Frontmatter and per-call isolation are shipped with limits retained under PAGT-08."
    missing:
      - "Parity for deferred launch paths and the remaining native worktree semantics, or explicit disposition of those ledger limits."
  - truth: "A skill's limits hold for user MCP servers and every child, including in-process children, and its effort reaches children with no level (PSKL-02, PHRN-09)."
    status: partial
    reason: "User MCP rule matching improved and a foreground child with a verified saved parent inherits the rules, including after a worktree hook selects its directory. Children without that link lack this handoff. Skill effort reaches forks, while ordinary and workflow child inheritance is incomplete. IN-12 covers visible explicit input. Provider-specific IDs do not imply a Claude tier, and hidden launch requests remain outside the check."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/child-tool-limits.ts
        issue: "The new judge requires the saved parent's file to match the current child header. Unsupported launch paths get no handoff."
      - path: extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
        issue: "Ordinary model selection omits active skill effort and the workflow launch branch returns before model selection."
      - path: extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts
        issue: "The checker handles observable launch requests and matches explicit model text. Hidden workflow requests and equivalent provider IDs remain outside the matching guarantee."
    missing:
      - "SK-13 and FM-10 support for the remaining in-process child routes with reliable provenance."
      - "SK-17 effort inheritance that preserves explicitly selected levels, including for workflow children."
      - "IN-12 coverage for equivalent provider IDs or hidden workflow child requests, or a disposition of the retained ledger limits."
  - truth: "A fork waits when background tasks are off, offers plugin MCP tools, can start another fork and ends with Claude Code completion text (PSKL-10)."
    status: partial
    reason: "FK-05 uses the waiting lane. The waiting branch lacks the plugin MCP grant, the child guard prevents recursive forks, and the companion owns the background completion notice."
    artifacts:
      - path: extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
        issue: "The waiting launch passes rules and hooks. The child guard prevents recursion and the background watcher cleans up registrations."
    missing:
      - "FK-12 supported plugin MCP grants in waiting forks."
      - "FK-13 a supported nested route with a depth limit, inherited restrictions and cycle prevention together."
      - "FK-14 structured per-run results before notification for Claude Code completion text."
  - truth: "Path rules cover grep and find results and the file commands, redirections and symbolic links required for parity (PHRN-09)."
    status: partial
    reason: "Supported literal Bash operands and linked paths are judged, including the narrowed parent traversal. Search result paths are not filtered, other shell forms remain open, and Pi opens files after the extension check."
    artifacts:
      - path: extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
        issue: "Checks search request paths before execution. Result dispatch lacks structured per-hit paths."
      - path: extensions/pi-claude-marketplace/bridges/hooks/if-field/bash-paths.ts
        issue: "The parser covers supported literal operands and redirects."
      - path: extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts
        issue: "Path identity is checked before Pi opens the file."
    missing:
      - "Structured search result paths and path-rule filtering for grep and find, plus a resolution of remaining shell and link limits."
  - truth: "A skill's hooks and tool limits cover later calls in the same model message as the skill start (PHRN-09, FM-02)."
    status: failed
    reason: "Group 10 is resolved. D-CPL15-03 uses Pi native sequential execution for the extension's command and retains FM-02 for parallel skill reads. Pi prepares parallel calls before the read succeeds. The built-in reader exposes no supported per-request ordering option."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/skill-read.ts
        issue: "Hooks and run settings follow a successful staged read result, which may arrive after sibling calls were judged."
      - path: parity/skills.json
        issue: "The parallel read limit remains recorded under PHRN-09."
    missing:
      - "A supported Pi ordering path for staged skill reads that respects successful activation and keeps failed reads and earlier calls unaffected."
---

# Phase 15 · Agent Starts, Forks, and Worktrees Verification

**Goal** — The model and the user can start and name an agent as in Claude Code, and a skill's limits and a fork hold in every child.

**Verdict** — `gaps_found`. All 25 plan truths have evidence, and all five broader roadmap criteria remain incomplete. The agreed work is ready for integration. This re-verification covers Marbles, `features/gaps18`, at `8a41c4ec53d1af6b87df27bf5cc2e69a6521a519`. Phases 13 and 14 passed. Group 10 is resolved under D-CPL15-03, with FM-02 open for parallel reads. [Roadmap](../../ROADMAP.md#phase-15-agent-starts-forks-and-worktrees) · [Phase 13 verification](../13-model-message-and-worktree-hooks/13-VERIFICATION.md) · [Phase 14 verification](../14-agent-fields-and-context/14-VERIFICATION.md)

## Roadmap criteria

| # | Contract | Verdict | Code evidence |
| --- | --- | --- | --- |
| 1 | The model names an installed agent without a search, the user starts one with `@agent-<plugin>:<name>`, a named agent gets a later message, and `Explore`, `Plan`, and `general-purpose` in a plugin's text reach an agent. | FAILED | The main prompt includes enabled, winning plugin agents when the selected tool belongs to pi-subagents. The input listener captures explicit user mentions before expansion and directs the model to delegate with the full message. Single successful plugin runs can bind a unique session label for steer and resume. A safe ordinary-call fallback for the three built-in names remains open. [Prompt registration](../../../extensions/pi-claude-marketplace/edge/agent-model.ts#L257) · [Inventory and mentions](../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-discovery.ts#L78) · [Session labels](../../../extensions/pi-claude-marketplace/edge/agent-names.ts#L117) · [Fork aliases](../../../extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts#L131) |
| 2 | An agent with `isolation: worktree` changes files in a worktree of its own and leaves the user's checkout as it was, or PAGT-08 is closed with the maintainer's decision ID. | FAILED | D-CPL15-02 is implemented. Conversion writes the exact worktree declaration into generated metadata. Verified direct local calls use the Phase 13 hook or the native worktree. The native scenario writes in a linked checkout and verifies the file is absent from the original checkout. Unsupported launch paths and native checkout, base commit and patch retention differences remain. The decision leaves the broader requirement open. [Conversion](../../../extensions/pi-claude-marketplace/bridges/agents/convert.ts#L934) · [Routing](../../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts#L2699) · [Scenarios](../../../features/agent/worktree-isolation.feature) · [Ledger](../../../parity/agents.json#L722) |
| 3 | A skill's `disallowed-tools` hold for the user's own MCP servers and in every child, including one in Pi's own process, and its effort reaches a child whose agent sets none. | FAILED | The MCP judge distinguishes supported direct, gateway and namespace identities. The existing registration now adds an early and late judge when the child's header identifies the saved parent and keeps the parent's rule anchor after the child moves to the hook-selected folder. Children without that provenance lack this handoff. IN-12 matches explicit model text and worktree requests seen by the checker. Hidden workflow parameters and provider names outside the text rule remain limits. Forks receive skill effort, while the ordinary resolver has no active skill effort input and skips model selection for workflow launches. [MCP judge](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts#L602) · [Child judge](../../../extensions/pi-claude-marketplace/edge/child-tool-limits.ts#L26) · [Agent model path](../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts#L497) · [Parameter judge](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts#L229) |
| 4 | A fork waits when background tasks are off, offers the plugin's MCP tools, can start another fork, and ends with Claude Code's text. | FAILED | The environment switch forces the existing waiting lane. That launch supplies rules and optional hooks. It lacks the plugin MCP grant. The child guard still prevents recursive launches, and the watcher handles cleanup while pi-subagents emits its own completion notice. The companion evidence supplies no route with depth, inherited restrictions and cycle prevention together. [Waiting and guard](../../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts#L695) · [Background completion](../../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts#L655) · [Companion limits](15-RESEARCH.md#follow-up-on-companion-support) |
| 5 | Path rules hold for `grep` and `find` results and the Bash file commands and redirections Claude Code reads. Symbolic links are treated as in Claude Code. | FAILED | Supported literal Bash operands and redirects reach the path judge. The Bash matcher drops an unrelated normalized candidate only after proving different parent directory identities. Search tool results still lack structured file paths for filtering. Pi opens files after the last check, and opaque shell forms remain outside this parser. [Path judge](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts#L231) · [Result routing](../../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts) · [Shell paths](../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/bash-paths.ts#L137) · [Bash matcher](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts#L110) |

## Plan truths

| # | Plan | Truth | Verdict | Evidence |
| --- | --- | --- | --- | --- |
| 6 | 15-01 | With `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, skill or command forks wait for the child. | VERIFIED | The shared runner forces the wait before selecting a transport. Owner cases check the completed result in RPC and TUI, and the scripted skill checks the returned result with explicit background enabled. [Owner](../../../test/orchestrators/fork/run-fork.test.ts#L607) · [Scenario](../../../features/skill/fork.feature#L1676) |
| 7 | 15-01 | With the switch off, ordinary background and waiting rules apply. | VERIFIED | The off values reach `forkLane`. Owner controls assert a launch ID, and the existing fork cases exercise the ordinary waiting lane. [Lane](../../../extensions/pi-claude-marketplace/domain/fork-plan.ts#L64) · [Owner](../../../test/orchestrators/fork/run-fork.test.ts#L627) |
| 8 | 15-01 | A child cannot launch another fork under the existing contract. | VERIFIED | The nested guard precedes delegation and an owner case checks inline return with no emission. This plan constraint conflicts with roadmap criterion 4 while the approved depth, inherited limits and cycle guarantees are unavailable. [Guard](../../../extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts#L695) · [Owner](../../../test/orchestrators/fork/run-fork.test.ts#L172) |
| 9 | 15-02 | A skill or command can deny one tool of a user-configured MCP server. | VERIFIED | The direct and gateway scenarios check the specific refusal and the tool's output after the run. [Direct](../../../features/skill/run-tool-limits.feature#L1959) · [Gateway](../../../features/skill/run-tool-limits.feature#L2011) |
| 10 | 15-02 | A server-wide rule covers direct tools, gateway calls and the namespace proxy. | VERIFIED | The MCP judge handles all three call shapes. The proxy outline includes a namespace containing a double underscore, and owner cases cover the direct/gateway split. [Judge](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts) · [Proxy scenario](../../../features/slash-command/run-tool-limits.feature#L409) |
| 11 | 15-02 | Unrelated servers and lookalike tools owned by other extensions remain usable. | VERIFIED | Ownership and known identity checks preserve foreign calls. Owner cases exercise unrelated identities and an ambiguous direct/proxy shape. [Owner](../../../test/orchestrators/run-settings/mcp-limits.test.ts) |
| 12 | 15-03 | A deny rule blocks a file reached through a link or named by the link itself. | VERIFIED | The matcher compares both spellings. The feature checks denial before hooks and a permitted control. [Matcher](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts#L88) · [Scenario](../../../features/skill/linked-paths.feature#L33) |
| 13 | 15-03 | A write through a linked parent leaves the denied file absent. | VERIFIED | Missing leaves use the existing parent chain. The scenario checks the destination stays absent. [Scenario](../../../features/skill/linked-paths.feature#L53) |
| 14 | 15-03 | A hook rewrite into a denied target produces the existing two-line explanation. | VERIFIED | The late judge recomputes the path match and the scenario checks both lines. [Scenario](../../../features/skill/linked-paths.feature#L66) |
| 15 | 15-04 | A skill Stop prompt hook with omitted `once` stops checking after its first success. | VERIFIED | The implicit slot is spent through the dispatch success signal. The scenario checks exactly one hook request across two turns for both outcomes treated as success. [Overlay](../../../extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts#L224) · [Scenario](../../../features/skill/hooks.feature#L1218) |
| 16 | 15-04 | An unsuccessful check leaves the hook active, and starting the skill again rearms it. | VERIFIED | Dispatch spends only on success, and the owner case verifies rearming. The local retry probe below verifies the denied check runs again. [Dispatch](../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts#L626) · [Rearm owner](../../../test/bridges/hooks/skill-hook-overlay.test.ts#L620) · [Stop denial](../../../features/hook/prompt-stops.feature#L19) |
| 17 | 15-04 | Plugin hooks, explicit `once` values and other events retain their behavior. | VERIFIED | Owner cases keep a plugin prompt, a skill prompt with explicit false, a command Stop and a non-Stop prompt, and exercise explicit single-use behavior. [Owner](../../../test/bridges/hooks/skill-hook-overlay.test.ts#L620) |
| 18 | 15-05 | Read limits cover literal inputs to `cat`, `head`, `tail` and input redirection. | VERIFIED | The parser supplies paths to Read judgment. The feature checks the refusal and permitted reads. [Scenarios](../../../features/skill/bash-paths.feature#L30) · [Parser owner](../../../test/bridges/hooks/if-field/bash-paths.test.ts) |
| 19 | 15-05 | Edit limits cover literal `tee` destinations and output redirects. | VERIFIED | The feature asserts refusal and unchanged files. The parser owner also covers a literal dash for `tee`. [Scenario](../../../features/skill/bash-paths.feature#L60) · [Parser owner](../../../test/bridges/hooks/if-field/bash-paths.test.ts) |
| 20 | 15-05 | The Bash path judge runs before and after rewrites, and unsupported syntax adds no guessed path refusal. | VERIFIED | Both passes share the matcher. A rewritten Bash command gets a fresh denial. Parser cases return no paths for opaque input. [Judge](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts#L363) · [Rewrite scenario](../../../features/skill/bash-paths.feature#L90) · [Parser owner](../../../test/bridges/hooks/if-field/bash-paths.test.ts#L82) |
| 21 | 15-06 | The main model sees enabled plugin agents before its first pi-subagents call. | VERIFIED | The main prompt contains the scoped winning description and the child retains its own prompt. A scripted model calls the real companion without searching. Project-trust cases cover visibility in both scopes. [Scenario](../../../features/agent/invocation.feature#L7) · [Trust scenarios](../../../features/agent/project-trust.feature) |
| 22 | 15-06 | An explicit mention guides the model to delegate the full request. | VERIFIED | User input is captured before expansion. The scenario checks before- and after-punctuation mention forms, the verbatim user prompt, the child task and the companion return. [Scenario](../../../features/agent/invocation.feature#L7) |
| 23 | 15-06 | A session resumes one plugin run by its unique label. | VERIFIED | The run ID comes from a successful companion result. The label scenario observes completion after sending a resume by name. Owner cases verify duplicate and native-ID handling, session resets and resume rebinding. Full resumed conversation continuity is a separate open ledger item. [Scenario](../../../features/agent/invocation.feature#L1641) · [Owner](../../../test/edge/agent-names.test.ts) |
| 24 | 15-07 | A directly linked foreground child honors the parent skill's whole-tool and path limits. | VERIFIED | The real child scenario checks a denied Bash command, absence of the output, a denied private read and a permitted public read. Owner cases check a whole-tool rule, rewritten input, snapshot lifetime and unrelated headers. [Scenario](../../../features/skill/run-tool-limits.feature#L2057) · [Owner](../../../test/edge/child-tool-limits.test.ts#L85) |
| 25 | 15-08 | Bash follows a directory link before a parent step and ignores a proven unrelated normalized candidate. | VERIFIED | The matcher uses real parent identity and keeps both candidates when it cannot prove a difference. The regression reads the actual public file and retains linked-target denial coverage. [Matcher](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts#L110) · [Scenario](../../../features/skill/bash-paths.feature#L109) |
| 26 | 15-09 | A proven proxy is judged by its actual server and tool, and short direct names remain subject to the rule. | VERIFIED | Proof requires an adapter-owned, matching proxy with a self-only declaration. Tests exercise short direct names, suffix lookalikes, an overlapping namespace and alternate D-CPL16-04 splits. [Proxy proof](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts#L533) · [Scenarios](../../../features/skill/run-tool-limits.feature#L1959) · [Controls](../../../features/skill/run-tool-limits.feature#L2103) |
| 27 | 15-10 | An explicit worktree call retains the linked parent's file limits in a hook-selected folder. | VERIFIED | The foreground child starts after the hook selects `review`. Its read of `../private/key` is denied by the original parent's rule. Its read of `notes` returns the file in `review`. The case uses a saved session and the real peer. [Scenario](../../../features/skill/run-tool-limits.feature#L2143) · [Child hookup](../../../extensions/pi-claude-marketplace/index.ts#L221) |
| 28 | 15-11 | Verified direct local agents with `isolation: worktree` use `WorktreeCreate` or the native companion fallback. | VERIFIED | The final handler checks the winning local agent file, preserves explicit settings and applies the marker only to eligible calls. The hook scenario checks its request and the child folder. The native scenario checks a linked checkout and the original tree. Owner cases check opt-out, machine and revision pins, lookup and session changes. [Hook scenario](../../../features/agent/worktree-isolation.feature#L19) · [Native scenario](../../../features/agent/worktree-isolation.feature#L38) · [Owner](../../../test/bridges/hooks/event-router.test.ts#L9360) |
| 29 | 15-12 | Skill Agent and Task parameter rules deny matching explicit model and worktree requests on companion starts. | VERIFIED | The late judge matches visible input before agent defaults and preserves existing tool ownership checks. The two companion scenarios assert the exact refusal. Owner cases exercise both rule spellings, visible `subagent_launch` inputs, case-sensitive stars, and passing controls for omitted or unrelated values. [Scenario](../../../features/skill/run-tool-limits.feature#L1867) · [Owner](../../../test/orchestrators/run-settings/start-limits.test.ts#L1259) · [Isolated Claude Code trial](15-RESEARCH.md#in-12-skill-rules-on-agent-input-parameters) |
| 30 | 15-13 | Pi orders the extension's own command natively, and the staged skill read gap is measured and documented. | VERIFIED | The tool definition requests sequential execution. The same-message scenario verifies the earlier write succeeds, the command returns its body, and the later write is denied. Temporary controls show that an unknown command leaves the later write allowed, a parallel staged read misses it, and an independently sequential batch lets the skill rule deny it. [Tool registration](../../../extensions/pi-claude-marketplace/edge/command-tool.ts#L317) · [Scenario](../../../features/slash-command/run-tool-limits.feature#L453) · [Ordering evidence](../../../docs/research/claude-skill-run-settings.md#tool-order-within-one-model-message) |

## Artifacts, wiring and data flow

All 18 artifact declarations passed existence and substance checks. The key-link query reported fourteen misses on full target paths. Inspection confirmed the production and test links, including the indexed worktree registration and the command test's assertion on the registered tool definition. The linked handlers consume live session state, tool input or companion results.

| Plan | Required artifacts | Verified link |
| --- | --- | --- |
| 15-01 | `run-fork.ts`, `features/skill/fork.feature` | The shared runner uses `forkLane` for ordinary scheduling and returns the child reply on the waiting path. |
| 15-02 | `mcp-limits.ts`, `features/skill/run-tool-limits.feature` | Early and late tool judges call `mcpRefusal` using active rules and observed tool identities. |
| 15-03 | `tool-limits.ts`, `features/skill/linked-paths.feature` | `fileMatcher` passes `toolPaths` spellings, cwd and home into filesystem-backed matching. |
| 15-04 | `skill-hook-overlay.ts`, `features/skill/hooks.feature` | Dispatch collects `onceCopiesOf` and retires the matching slot through `spendOnceHooks` on success. |
| 15-05 | `bash-paths.ts`, `features/skill/bash-paths.feature` | `literalBashPaths` calls `lexShell` and the judge matches parsed Read and Edit operands. |
| 15-06 | `features/agent/invocation.feature` | `registerAgentDiscovery` calls `pluginAgentPrompt` from the parent session. Session label handlers resolve IDs from companion tool results. |
| 15-07 | `features/skill/run-tool-limits.feature` | The existing child attachment calls `registerChildToolLimits` with the active parent limits and registers the late judge after the hooks. |
| 15-08 | `features/skill/bash-paths.feature` | `bashMatchers` calls `createBashPathMatcher` for each applicable access type. |
| 15-09 | `features/skill/run-tool-limits.feature` | `mcpRefusal` classifies supported direct and proxy spellings from live registry metadata and the tool input. |
| 15-10 | `features/skill/run-tool-limits.feature` | The merged registration keeps the early and late child judges around the attached hooks. The worktree bridge runs after parent tool checks. The child judge applies the saved parent's rules when the header matches. |
| 15-11 | `features/agent/worktree-isolation.feature` | Agent conversion emits `claudeWorktree`. `index.ts` passes `localPluginAgent` to `registerWorktrees` after the preceding tool checks. The late handler reads the verified file and either uses the hook result or leaves the request for pi-subagents. [Registration](../../../extensions/pi-claude-marketplace/index.ts#L978) |
| 15-12 | `features/skill/run-tool-limits.feature` | The late tool-limit handler calls `judgeAgentCall` with the live call after hooks and before final agent model selection and worktree defaults. The judgment uses explicit parameters and existing ownership proof. [Late handler](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts#L398) · [Registration order](../../../extensions/pi-claude-marketplace/index.ts#L971) |
| 15-13 | `features/slash-command/run-tool-limits.feature` | The owner test asserts the registered `executionMode`. The real Pi scenario uses the tool, which starts the current run's limits after successful expansion. Pi completes each sequential call and its result before preparing the next one. [Owner](../../../test/edge/command-tool.test.ts#L320) · [Command execution](../../../extensions/pi-claude-marketplace/edge/command-tool.ts#L291) |

## Requirements coverage

| Requirement | Claiming plans | Verdict | Evidence |
| --- | --- | --- | --- |
| PAGT-06 | 15-06 | BLOCKED | AR-05, AR-07 and AR-11 have evidence. AR-12 can follow a run by label through companion resume, with full retained context tracked separately in the ledger. AR-19 ordinary built-in lookup remains open. [Agent ledger](../../../parity/agents.json) |
| PAGT-08 | 15-10, 15-11 | BLOCKED | The direct local default is shipped with limits under D-CPL15-02. AF-24 remains open beyond that scope. The workflow deferral and the remaining native isolation differences stay in the ledger. [Agent ledger](../../../parity/agents.json#L722) |
| PSKL-02 | 15-02, 15-07, 15-09, 15-10, 15-12 | BLOCKED | SK-12 user MCP routes and proven foreground links have evidence. IN-12 visible explicit parameters are shipped with provider-ID and workflow visibility limits. SK-17 child effort and unproven child routes remain open. [Parameter ledger](../../../parity/skills.json#L5) · [Effort ledger](../../../parity/skill-and-command-fields.json#L640) |
| PHRN-09 | 15-03, 15-04, 15-05, 15-07, 15-08, 15-10, 15-13 | BLOCKED | FM-07 Stop lifetime is verified for omitted `once`. FM-10 and SK-13 now cover children linked to a saved parent, with other in-process routes open. D-CPL15-03 verifies same-message command limits. FM-02 remains open for parallel staged skill reads. Search results and remaining shell and path limits are open. [Skill ledger](../../../parity/skills.json#L352) · [Child limits ledger](../../../parity/skill-and-command-fields.json#L707) |
| PSKL-10 | 15-01 | BLOCKED | FK-05 landed. FK-12, FK-13 and FK-14 remain open. [Settings ledger](../../../parity/settings-and-variables.json) · [Skill ledger](../../../parity/skills.json#L99) |

## Behavioral evidence

| Recorded check | Result |
| --- | --- |
| Locked `npm run check` on clean `8a41c4ec` | Exit 0 on Node 24.15.0 with 673 direct coverage records. Adapter passed 5,573 with five skips, seed 467195. Builtin passed 402, seed 268641. `tmp/fm10full.log` |
| Focused Group 10 ordering checks | The previous command and parallel staged read each allowed the later write, seed 222724. The new command scenario and three temporary controls passed within the focused run of 169 scenarios and 2,511 steps, seed 84854. `tmp/fm10red.log`, `tmp/fm10focused.log` |
| Locked `npm run check` retry on clean `7ffd5339` | Exit 0 on Node 24.15.0 and 673 direct coverage records. Adapter passed 5,572 with five skips, seed 17005. Builtin passed 402, seed 385338. `tmp/full12retry.log` |
| Earlier full run and focused TUI retry at `7ffd5339` | The first adapter run had one browser-status mismatch in `features/plugin/tui/configure.feature:500`, seed 133423. The focused file passed all 12 scenarios, seed 992237, followed by the full pass. `tmp/full12.log`, `tmp/tui12.log` |
| Focused Agent parameter scenarios | Both parameter scenarios failed on the earlier commit, seed 474297. All eight focused scenarios passed with the implementation, seed 340216. The isolated Claude Code 2.1.332 trial supplies the requested-text, glob and omitted-default controls. `tmp/before12.log`, `tmp/after12.log`. [Trial](15-RESEARCH.md#in-12-skill-rules-on-agent-input-parameters) |
| Worktree default regression | All three scenarios failed before implementation (seed 374519) and passed afterward (seed 687157). The broader focused runs passed 203 adapter and 16 builtin scenarios. `tmp/isolation15-red.log`, `tmp/isolation15-green.log`, `tmp/isolation15-focus.log`, `tmp/isolation15-builtin.log` |
| Focused worktree and linked child scenarios | Six scenarios and 103 steps passed, seed 754639, including the explicit hook-selected worktree regression. `tmp/focus10.log` |
| Focused agent, foreground child and skill-limit scenarios | 245 passed, seed 257518. The saved-child regression created the output file before the handoff and passed with it. `tmp/focus8.log`, `tmp/child6-before.log`, `tmp/child6-after.log` |
| Focused adapter skill and command limit scenarios | 88 passed, seed 507043, after the earlier name-matching failures. `tmp/green-mcp9.log` |
| Local omitted-`once` skill Stop retry probe | One scenario and all 16 steps passed, seed 135870. It denied Draft with “Try again.”, accepted Finished, and checked both calls and the transition of `stop_hook_active` from false to true. The merged dispatch still spends Stop hooks on the same success signal. The new acceptance branch applies to other events. It remains outside the committed suite and the full-run totals. `tmp/implicit-retry4.log` |

I reused the recorded runs, including the local Stop retry probe, and did not start tests. The linked active cases assert returned values, refusals, file absence and permitted controls. Companion scenarios use pi-subagents or the adapter with scripted inputs and stub data. The resume scenario asserts the companion completion and the owner cases check ID routing. Full conversation continuity remains open. [Validation](15-VALIDATION.md)

## Other checks and decisions

The changed implementation files contain no unresolved debt markers or placeholder implementations. No new-scope advisory, override, deferred-plan human checkpoint, or standalone phase-declared probe script was found. The decision-coverage query found no structured decisions. The prose decision record matches the implemented and held paths. Phase 22 concerns workflow-script effort and does not transfer skill effort inheritance out of this phase. [Discussion](15-DISCUSSION-LOG.md) · [Phase 22 roadmap](../../ROADMAP.md#phase-22-workflows)

Ordinary built-in fallback, unsaved or unproven child parent links, waiting MCP grants, grouped background results, effort inheritance and structured search results still depend on supported integration paths. Phase 13 supplies the direct hook, and D-CPL15-02 resolves the decision for supported agent-file defaults. Unsupported launches and remaining native differences still block full PAGT-08 parity. D-CPL13-03 defers workflow creator support. The nested-fork guard stays in place until a supported route can enforce depth, transitive limits and cycle prevention together. These holds leave the five requirements pending. [Context](15-CONTEXT.md) · [Companion trials](15-RESEARCH.md#companion-trials-on-marbles)

## Integration readiness

The agreed changes are ready for integration. I found no material blocker outside the recorded compatibility deferrals. The worktree guide gives the supported restaging paths, and the skill guide describes the provider-ID and workflow visibility limits for IN-12. [Agent guide](../../../docs/agents-compatibility.md#worktree-isolation) · [Skill guide](../../../docs/skills-commands-compatibility.md#disallowed-tools)

Group 10 is resolved under D-CPL15-03. On the installed Pi 1.11.0, a sequential tool definition orders the entire top-level assistant batch that includes it, even if the command later fails. The command activates settings only after successful expansion. Nested tool calls use separate scheduling rules. The extension changes neither Pi's reader nor session scheduling. FM-02 stays open when Pi prepares a parallel batch before the built-in read completes. The ledger retains that limit. [Decision](../../PROJECT.md#L3506) · [Ordering trials](../../../docs/research/claude-skill-run-settings.md#tool-order-within-one-model-message) · [Skill ledger](../../../parity/skills.json#L352)

The earlier TUI failure stayed absent from the focused retest and the full retry on `7ffd5339`. The final locked run on `8a41c4ec` also passed. [Validation](15-VALIDATION.md)

_Verified 2027-01-02T17:41:30Z by the GSD verifier._
