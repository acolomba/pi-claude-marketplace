---
phase: 15-agent-starts-forks-and-worktrees
verified: 2027-01-02T15:07:47Z
status: gaps_found
score: 22/27 must-haves verified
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
  "docs/skills-commands-compatibility.md",
  "extensions/pi-claude-marketplace/bridges/agents/convert.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/if-field/bash-paths.ts",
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
  "extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/linked-paths.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts",
  "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts",
  "extensions/pi-claude-marketplace/platform/subagent-bus.ts",
  "extensions/pi-claude-marketplace/shared/child-hooks-slot.ts",
  "features/agent/invocation.feature",
  "features/agent/project-trust.feature",
  "features/hook/prompt-stops.feature",
  "features/hook/worktree-create.feature",
  "features/skill/bash-paths.feature",
  "features/skill/fork.feature",
  "features/skill/hooks.feature",
  "features/skill/linked-paths.feature",
  "features/skill/run-tool-limits.feature",
  "features/slash-command/run-tool-limits.feature",
  "features/step_definitions/hook/worktree-create.steps.ts",
  "features/step_definitions/project.steps.ts",
  "parity/agents.json",
  "parity/hook-events.json",
  "parity/settings-and-variables.json",
  "parity/skill-and-command-fields.json",
  "parity/skills.json",
  "test/bridges/hooks/dispatch.test.ts",
  "test/bridges/hooks/event-router.test.ts",
  "test/bridges/hooks/if-field/bash-paths.test.ts",
  "test/bridges/hooks/skill-hook-overlay.test.ts",
  "test/bridges/hooks/worktree-create.test.ts",
  "test/domain/model-scope.test.ts",
  "test/edge/agent-model.test.ts",
  "test/edge/agent-names.test.ts",
  "test/edge/child-tool-limits.test.ts",
  "test/index.test.ts",
  "test/orchestrators/agent-models/agent-discovery.test.ts",
  "test/orchestrators/agent-models/agent-file.test.ts",
  "test/orchestrators/agent-models/agent-start.test.ts",
  "test/orchestrators/fork/run-fork.test.ts",
  "test/orchestrators/run-settings/limit-rules.test.ts",
  "test/orchestrators/run-settings/linked-paths.test.ts",
  "test/orchestrators/run-settings/mcp-limits.test.ts",
  "test/orchestrators/run-settings/tool-limits.test.ts"
]
covered_digest: "v5:sha256:59b9cc5e9b34115c493b9cdaa1d683be13df81e8cc81bb01fe05d639254f8d1d"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 21/26
  gaps_closed:
    - "Phase 13 direct worktree-hook prerequisite for PAGT-08. Plan 15-10 verifies linked parent limits after explicit directory selection."
  gaps_remaining:
    - "Ordinary built-in agent fallback (PAGT-06)"
    - "Agent-file worktree default and residual per-call isolation parity (PAGT-08)"
    - "Effort inheritance, Agent rule parameters and universally inherited tool limits (PSKL-02, PHRN-09)"
    - "Waiting-fork MCP, nested forks and background completion text (PSKL-10)"
    - "Search-result filtering and remaining Bash and linked-path limits (PHRN-09)"
    - "Same-message skill hooks and tool limits (PHRN-09, FM-02)"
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
    reason: "The merged Phase 13 hook handles eligible explicit local worktree calls. The focused regression proves inherited file limits in the selected directory. Agent conversion still drops the field. Native checkout and lifecycle differences and the PAGT-08 decision remain open."
    artifacts:
      - path: extensions/pi-claude-marketplace/bridges/agents/convert.ts
        issue: "isolation is a dropped source field."
      - path: extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts
        issue: "Handles only explicitly requested, eligible local calls and uses the directory supplied by the hook."
      - path: parity/agents.json
        issue: "Frontmatter isolation is open and the per-call route retains three PAGT-08 limits."
    missing:
      - "A maintainer decision on the agent-file default and closure of PAGT-08, or an approved implementation resolving the remaining isolation behavior and containment."
  - truth: "A skill's limits hold for user MCP servers and every child, including in-process children, and its effort reaches children with no level (PSKL-02, PHRN-09)."
    status: partial
    reason: "User MCP rule matching improved and a foreground child with a verified saved parent inherits the rules, including after a worktree hook selects its directory. Children without that link lack this handoff. Skill effort reaches forks, while ordinary and workflow child inheritance is incomplete. IN-12 remains open."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/child-tool-limits.ts
        issue: "The new judge requires the saved parent's file to match the current child header. Unsupported launch paths get no handoff."
      - path: extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
        issue: "Ordinary model selection omits active skill effort and the workflow launch branch returns before model selection."
      - path: extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts
        issue: "Agent rules support agent names. Model and isolation parameter forms in skill rules still need upstream evidence."
    missing:
      - "SK-13 and FM-10 support for the remaining in-process child routes with reliable provenance."
      - "SK-17 effort inheritance that preserves explicitly selected levels, including for workflow children."
      - "IN-12 evidence for Agent model and isolation predicates in skill disallowed-tools and a resolution based on that evidence."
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
    reason: "Model-originated skill activation follows the tool result, so the same message's tool calls can already have been judged. The ledger records an analogous limit for tool-started commands."
    artifacts:
      - path: extensions/pi-claude-marketplace/index.ts
        issue: "Wires model-originated skill activation to the completed skill read."
      - path: parity/skills.json
        issue: "Same-message hook activation remains open under PHRN-09."
    missing:
      - "Same-message activation with behavior evidence for successful and failed starts, or a maintainer disposition of the remaining timing limit."
---

# Phase 15 · Agent Starts, Forks, and Worktrees Verification

**Goal** — The model and the user can start and name an agent as in Claude Code, and a skill's limits and a fork hold in every child.

**Verdict** — `gaps_found`. All five roadmap criteria remain incomplete. The 22 narrower plan truths have code and behavioral evidence. This re-verification covers Marbles, `features/gaps18`, at `809a54d5fade300ca236db952d5b739ed526a607`. Phases 13 and 14 passed. Phase 13 landed through PR #429 at `e264e2ab6` and now supplies the direct worktree hook. [Roadmap](../../ROADMAP.md#phase-15-agent-starts-forks-and-worktrees) · [Phase 13 verification](../13-model-message-and-worktree-hooks/13-VERIFICATION.md) · [Phase 14 verification](../14-agent-fields-and-context/14-VERIFICATION.md)

## Roadmap criteria

| # | Contract | Verdict | Code evidence |
| --- | --- | --- | --- |
| 1 | The model names an installed agent without a search, the user starts one with `@agent-<plugin>:<name>`, a named agent gets a later message, and `Explore`, `Plan`, and `general-purpose` in a plugin's text reach an agent. | FAILED | The main prompt includes enabled, winning plugin agents when the selected tool belongs to pi-subagents. The input listener captures explicit user mentions before expansion and directs the model to delegate with the full message. Single successful plugin runs can bind a unique session label for steer and resume. A safe ordinary-call fallback for the three built-in names remains open. [Prompt registration](../../../extensions/pi-claude-marketplace/edge/agent-model.ts#L257) · [Inventory and mentions](../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-discovery.ts#L78) · [Session labels](../../../extensions/pi-claude-marketplace/edge/agent-names.ts#L117) · [Fork aliases](../../../extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts#L131) |
| 2 | An agent with `isolation: worktree` changes files in a worktree of its own and leaves the user's checkout as it was, or PAGT-08 is closed with the maintainer's decision ID. | FAILED | Phase 13 routes eligible explicit worktree calls through `WorktreeCreate`, checks agent identity in the selected directory, and stops on a failed creator. The linked foreground scenario verifies the selected directory and parent limits together. Conversion still drops the agent-file field. The native route retains checkout, base commit and retention differences. The maintainer's PAGT-08 decision is pending. [Worktree routing](../../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts#L2695) · [Conversion](../../../extensions/pi-claude-marketplace/bridges/agents/convert.ts#L1222) · [Worktree scenarios](../../../features/hook/worktree-create.feature) · [Ledger](../../../parity/agents.json#L124) |
| 3 | A skill's `disallowed-tools` hold for the user's own MCP servers and in every child, including one in Pi's own process, and its effort reaches a child whose agent sets none. | FAILED | The MCP judge distinguishes supported direct, gateway and namespace identities. The existing registration now adds an early and late judge when the child's header identifies the saved parent and keeps the parent's rule anchor after the child moves to the hook-selected folder. Children without that provenance lack this handoff. Forks receive skill effort, while the ordinary resolver has no active skill effort input and skips model selection for workflow launches. [MCP judge](../../../extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts#L602) · [Child judge](../../../extensions/pi-claude-marketplace/edge/child-tool-limits.ts#L26) · [Agent model path](../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts#L497) |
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

## Artifacts, wiring and data flow

All 15 artifact declarations passed existence and substance checks. The key-link query reported eleven misses on full target paths. Inspection confirmed each link through its relative import and call. The linked handlers consume live session state, tool input or companion results.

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

## Requirements coverage

| Requirement | Claiming plans | Verdict | Evidence |
| --- | --- | --- | --- |
| PAGT-06 | 15-06 | BLOCKED | AR-05, AR-07 and AR-11 have evidence. AR-12 can follow a run by label through companion resume, with full retained context tracked separately in the ledger. AR-19 ordinary built-in lookup remains open. [Agent ledger](../../../parity/agents.json) |
| PAGT-08 | 15-10 | BLOCKED | Phase 13's direct local route and the linked worktree scenario provide partial evidence. AF-24 frontmatter and the remaining native isolation differences are open. D-CPL13-03 retains the workflow deferral. The maintainer has yet to close PAGT-08. [Agent ledger](../../../parity/agents.json#L722) · [Phase 13 verification](../13-model-message-and-worktree-hooks/13-VERIFICATION.md) |
| PSKL-02 | 15-02, 15-07, 15-09, 15-10 | BLOCKED | SK-12 user MCP routes and the linked foreground worktree route have evidence. Some bare eager direct tool names cannot supply a server identity. SK-17 child effort and IN-12 Agent parameter rules remain open. [Skill fields ledger](../../../parity/skill-and-command-fields.json#L640) · [Skill ledger](../../../parity/skills.json#L6) |
| PHRN-09 | 15-03, 15-04, 15-05, 15-07, 15-08, 15-10 | BLOCKED | FM-07 Stop lifetime is verified for omitted `once`. FM-10 and SK-13 now cover children linked to a saved parent, with other in-process routes open. FM-02, search results and remaining shell and path limits are open. [Skill ledger](../../../parity/skills.json#L348) · [Child limits ledger](../../../parity/skill-and-command-fields.json#L707) |
| PSKL-10 | 15-01 | BLOCKED | FK-05 landed. FK-12, FK-13 and FK-14 remain open. [Settings ledger](../../../parity/settings-and-variables.json) · [Skill ledger](../../../parity/skills.json#L99) |

## Behavioral evidence

| Recorded check | Result |
| --- | --- |
| Locked `npm run check` on clean `809a54d5` | Exit 0 on Node 24.15.0 with `NODE_OPTIONS=--max-old-space-size=8192`. 673 direct coverage records. Adapter passed 5,568 with five skips, seed 132171. Builtin passed 402, seed 739386. `tmp/full10.log` |
| Focused worktree and linked child scenarios | Six scenarios and 103 steps passed, seed 754639, including the explicit hook-selected worktree regression. `tmp/focus10.log` |
| Focused agent, foreground child and skill-limit scenarios | 245 passed, seed 257518. The saved-child regression created the output file before the handoff and passed with it. `tmp/focus8.log`, `tmp/child6-before.log`, `tmp/child6-after.log` |
| Focused adapter skill and command limit scenarios | 88 passed, seed 507043, after the earlier name-matching failures. `tmp/green-mcp9.log` |
| Local omitted-`once` skill Stop retry probe | One scenario and all 16 steps passed, seed 135870. It denied Draft with “Try again.”, accepted Finished, and checked both calls and the transition of `stop_hook_active` from false to true. The merged dispatch still spends Stop hooks on the same success signal. The new acceptance branch applies to other events. It remains outside the committed suite and the full-run totals. `tmp/implicit-retry4.log` |

I reused the recorded runs, including the local Stop retry probe, and did not start tests. The linked active cases assert returned values, refusals, file absence and permitted controls. Companion scenarios use pi-subagents or the adapter with scripted inputs and stub data. The resume scenario asserts the companion completion and the owner cases check ID routing. Full conversation continuity remains open. [Validation](15-VALIDATION.md)

## Other checks and decisions

The changed implementation files contain no unresolved debt markers or placeholder implementations. No new-scope advisory, override, deferred-plan human checkpoint, or standalone phase-declared probe script was found. The decision-coverage query found no structured decisions. The prose decision record matches the implemented and held paths. Phase 22 concerns workflow-script effort and does not transfer skill effort inheritance out of this phase. [Discussion](15-DISCUSSION-LOG.md) · [Phase 22 roadmap](../../ROADMAP.md#phase-22-workflows)

Ordinary built-in fallback, unsaved or unproven child parent links, waiting MCP grants, grouped background results, effort inheritance and structured search results still depend on supported integration paths. Phase 13 closed the direct hook dependency. The maintainer's decision on agent-file isolation and the remaining native isolation differences still block PAGT-08. D-CPL13-03 defers workflow creator support. The nested-fork guard stays in place until a supported route can enforce depth, transitive limits and cycle prevention together. These holds leave the five requirements pending. [Context](15-CONTEXT.md) · [Companion trials](15-RESEARCH.md#companion-trials-on-marbles)

_Verified 2027-01-02T15:07:47Z by the GSD verifier._
