---
phase: 23-monitors-and-channels
verified: 2027-01-01T22:08:53Z
status: passed
score: 4/4 must-haves verified
covered_files:
  - .planning/phases/23-monitors-and-channels/23-01-PLAN.md
  - .planning/phases/23-monitors-and-channels/23-01-SUMMARY.md
  - .planning/phases/23-monitors-and-channels/23-02-PLAN.md
  - .planning/phases/23-monitors-and-channels/23-02-SUMMARY.md
  - .planning/phases/23-monitors-and-channels/23-CONTEXT.md
  - .planning/phases/23-monitors-and-channels/23-RESEARCH.md
  - .planning/phases/23-monitors-and-channels/23-REVIEW.md
  - .planning/phases/23-monitors-and-channels/23-VALIDATION.md
  - AGENTS.md
  - docs/mcp-compatibility.md
  - docs/parity/README.md
  - docs/parity/manifest.md
  - docs/parity/plugin-components.md
  - extensions/pi-claude-marketplace/bridges/mcp/collision-slots.ts
  - extensions/pi-claude-marketplace/domain/channels.ts
  - extensions/pi-claude-marketplace/domain/components/plugin.ts
  - extensions/pi-claude-marketplace/domain/installed-manifest.ts
  - extensions/pi-claude-marketplace/domain/monitors.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/unsupported-components.ts
  - extensions/pi-claude-marketplace/edge/session-events.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/channels.ts
  - extensions/pi-claude-marketplace/orchestrators/content-fill.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts
  - extensions/pi-claude-marketplace/orchestrators/monitors.ts
  - extensions/pi-claude-marketplace/orchestrators/session-plugins.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
  - extensions/pi-claude-marketplace/persistence/config-io.ts
  - extensions/pi-claude-marketplace/platform/channel-protocol.ts
  - extensions/pi-claude-marketplace/platform/monitor-process.ts
  - extensions/pi-claude-marketplace/platform/process-run.ts
  - features/lib/mcp-stub-server.ts
  - features/mcp-server/channels.feature
  - features/monitor/lifecycle.feature
  - features/step_definitions/mcp-server/channels.steps.ts
  - features/step_definitions/monitor.steps.ts
  - parity/manifest.json
  - parity/plugin-components.json
  - test/bridges/mcp/collision-slots.test.ts
  - test/domain/channels.test.ts
  - test/domain/components/plugin.test.ts
  - test/domain/installed-manifest.test.ts
  - test/domain/monitors.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/unsupported-components.test.ts
  - test/edge/session-events.test.ts
  - test/index.test.ts
  - test/orchestrators/channels.test.ts
  - test/orchestrators/mcp/runtime-servers.test.ts
  - test/orchestrators/monitors.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/session-plugins.test.ts
  - test/orchestrators/skill-invocation.test.ts
  - test/persistence/config-io.test.ts
  - test/platform/channel-protocol.test.ts
  - test/platform/monitor-process.test.ts
  - test/platform/process-run.test.ts
covered_digest: "v5:sha256:5a2fa2fb1a7476c287e4b421e5701c49cce7f905e894a4d7b196b53d987d92bf"
behavior_unverified: 0
overrides_applied: 0
decision_coverage:
  honored: 0
  total: 0
  not_honored: []
---

# Phase 23 · Monitors and Channels

**Goal** — A plugin can feed the session from outside, and nothing from outside starts a turn unless the user allowed it.

**Initial verification** — 2027-01-01T22:08:53Z on `features/gaps20`, commit `60c94c3e8fee08b772a45ec2605eedfaf81dc97d`. All four roadmap criteria passed. Both plans lack additional frontmatter truths, prohibitions and deferred human checks.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | A plugin's monitor starts with the session, or at the first run of the skill that it names, and each line of its output reaches the model (PKND-03). | VERIFIED | The scripted provider received both labeled lines, compiling and ready, on the first explicit prompt. The skill scenario saw zero starts for an unrelated skill and exactly one live PID after two deploy invocations. Check 1 verifies draining and removal. D-CPL23-01 bounds the queue. |
| 2 | When the session ends, or the plugin is disabled or uninstalled, no monitor process is left (PKND-03). | VERIFIED | Four lifecycle scenarios check PID liveness after quit, disable, uninstall and reload. Reload expects the original PID dead and a single live replacement. Check 2 verifies escalation after the shell closes. |
| 3 | A message on a channel that the user did not turn on starts no turn. After the user turned it on, the same message does (PKND-04). | VERIFIED | The adapter scenarios confirm the server actually sent hello. Default and project-only grants produced only the explicit status prompt. A user grant produced one unsolicited labeled model call. Check 3 verifies the precise turn options and ignores a late notification. |
| 4 | Both implementations support channel options and tools. Only pi-mcp-adapter receives channel messages (PKND-04, D-CPL23-02). | VERIFIED | Both clients listed the server's tools and the server read hello from chat.message. Built-in Pi completed tool search and echo:ping, with no unsolicited model call, and reported the limitation on reload. The adapter delivered hello. Check 4 verifies option binding. |

**Score** — 4/4 verified, zero behaviors left untested at the roadmap level.

### Required Artifacts

Both `verify.artifacts` and `verify.key-links` returned 66 for each plan because neither declares those arrays. The following checks trace the executable code under `extensions/pi-claude-marketplace/` from each plan's objective.

| Artifact | Expected | Status | Details |
|---|---|---|---|
| `domain/monitors.ts`, `domain/installed-manifest.ts`, `domain/plugin-resolver.ts` | Supported monitor declarations | VERIFIED | Resolution and session discovery read inline, explicit or conventional declarations. In-place manifests can link within the marketplace. Separate files stay inside the plugin. |
| `orchestrators/session-plugins.ts`, `orchestrators/mcp/recorded-servers.ts` | Eligible owners | VERIFIED | Reads enabled records for persistent parent sessions and checks trust, dependency state and installation boundaries. |
| `orchestrators/monitors.ts`, `platform/monitor-process.ts`, `platform/process-run.ts` | Process lifecycle | VERIFIED | Streams decoded stdout, strips plugin option variables and uses abort, process-group cleanup and Windows taskkill. |
| `domain/components/plugin.ts`, `domain/channels.ts`, `persistence/config-io.ts` | Channel declarations and grants | VERIFIED | Parses channels, qualifies declared environment options by server and validates the optional boolean grant. |
| `orchestrators/channels.ts`, `bridges/mcp/collision-slots.ts`, `orchestrators/mcp/runtime-servers.ts` | Ownership | VERIFIED | Requires a user owner or marked user entry. Checks project and ancestor overrides including argument changes. Ambiguous project imports and alternate configs suppress subscription. |
| `platform/channel-protocol.ts`, `edge/session-events.ts`, `index.ts` | Live observer and lifecycle wiring | VERIFIED | The adapter observes only notifications/claude/channel. Per-server close removes the watch. Disposing the namespace closes the remaining registration. |

### Key Link Verification

| From | To | Via | Status | Details |
|---|---|---|---|---|
| index.ts:816 | session-events.ts:25–38 | registerSessionEvents | WIRED | Parent discovery starts both sources. Shutdown stops subscriptions and awaits monitor cleanup. |
| index.ts:894,919 | monitors.ts:65–78 | skill-invocation.ts:275,599 | WIRED | Typed and read paths pass the staged file. The monitor requires a match and an absent process handle. |
| index.ts:827,877 | session-events.ts:42–54 | followAfter | WIRED | Foreground and background mutations reconcile removals in finally. |
| plugin-resolver.ts:892 | domain/channels.ts:50 | resolveChannels | WIRED | Updates declared and active server environments and the option schema. |
| orchestrators/channels.ts:149–180 | platform/channel-protocol.ts | allowed, ownedChannels, watchChannels | WIRED | Only adapter delivery after user approval. Built-in Pi retains native tools. |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source and destination | Status |
|---|---|---|---|
| Monitor | pending | Shell stdout → decoded complete lines and final fragment → labeled per-monitor buffer → before_agent_start hidden message, then buffer cleared. Limit of 65,536 UTF-16 units including labels per monitor between prompts. | FLOWING |
| Channel | content and meta | Adapter notification → bounded text and filtered metadata → active owner lookup → pi.sendMessage with triggerTurn true and followUp. No command or permission dispatch. | FLOWING |
| Consent | allowChannels | User local override or base plugin entry → enabled user installation → matching recorded server and owner → adapter observer. Project settings cannot grant access. | FLOWING |

### Behavioral Spot-Checks

I ran each pattern separately with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern "<pattern>" <file>` under a nine-second limit.

| # | Pattern | File | Result | Status |
|---|---|---|---|---|
| 1 | A monitor arms once | test/orchestrators/monitors.test.ts | 1 passed, 0 skipped | PASS |
| 2 | stopping twice suppresses | test/platform/monitor-process.test.ts | 1 passed, 0 skipped | PASS |
| 3 | A user grant starts | test/orchestrators/channels.test.ts | 1 passed, 0 skipped | PASS |
| 4 | only the channel server's environment | test/domain/channels.test.ts | 1 passed, 0 skipped | PASS |

**Reused checks** — Linux, Node v26.15.1 at the commit above. The diff outside planning Markdown was empty and no untracked executable inputs were present. I inspected the original logs without repeating Cucumber or the full check.

- Serialized `npm run check` exited 0. `tmp/full.log` records 652 direct coverage records, 5,475 adapter scenarios passed and five Windows hook scenarios skipped on Linux, plus 400 built-in scenarios passed. The new runtime modules have matching hit and total counts for lines, functions and branches in `coverage/direct.lcov`.
- `tmp/monitor-before.log` records six passes and 85 steps. `tmp/channel-check.log` records three adapter passes with 44 steps and one built-in pass with 17 steps. The corresponding baseline logs record six, three and one failures on ee9513fdc. Both commit IDs resolved.
- `tmp/commit5.log` confirms the hooks passed. The full check supplies the phase gate.

### Probe Execution

No shell probes were declared or found. The exploratory trials in 23-RESEARCH.md supplied context. The production scenarios and named tests supply the behavioral evidence.

### Requirements Coverage

| Requirement | Plan | Description | Status | Evidence |
|---|---|---|---|---|
| PKND-03 | 23-01 | Session and first-skill triggers, model input and cleanup | SATISFIED | Criteria 1–2, features/monitor/lifecycle.feature |
| PKND-04 | 23-02 | Explicit adapter consent, server tools and options in both clients | SATISFIED | Criteria 3–4, features/mcp-server/channels.feature |

Both Phase 23 requirements have owners. No orphaned requirements or overrides.

### Decision Coverage

No trackable decisions in CONTEXT.md.

The automated gate found no structured decision entries. Manual comparison to PROJECT.md confirmed D-CPL23-01 and D-CPL23-02, including next-prompt delivery and persistent user consent. PMCP-03 stays deferred. The maintainer lifted the Phase 21 integration hold under D-CPL23-03.

### Test Quality Audit

| Test file or group | Requirement | Active | Skipped | Circular | Assertion level | Verdict |
|---|---|---|---|---|---|---|
| features/monitor/lifecycle.feature | PKND-03 | 6 | 0 | No | Full model transcript and OS PID checks | PASS |
| features/mcp-server/channels.feature | PKND-04 | 4 | 0 | No | Server send log, model transcripts and tool output | PASS |
| test/orchestrators/monitors.test.ts and test/platform/monitor-process.test.ts | PKND-03 | 2 named checks | 0 | No | Trigger, buffer, signals and late output | PASS |
| test/orchestrators/channels.test.ts and test/domain/channels.test.ts | PKND-04 | 2 named checks | 0 | No | Exact Pi arguments and option maps | PASS |

No disabled requirement cases or circular expected values found. The server fixture obtains its message from the configured environment. The scenarios independently specify expected text.

### Anti-Patterns Found

No blocker in the implementation, tests or phase evidence. Empty results guard invalid or missing declarations and absent grants. The roadmap's other unplanned phases and a historical temporary directory pattern in PROJECT.md are unrelated planning data.

I checked the review resolutions against the code. CR-01 through CR-03 have ownership, per-watch and manifest-boundary checks. WR-01 has a final-slice Unicode assertion. For CR-04 the event test observes a successful removal closing a live watch and registration. It reaches shutdown with no live watch. The channel and protocol tests independently cover late delivery and disposal. The wrapper's throwing-command path has no dedicated event test.

### Human Verification Required

None for the four criteria. The tests use real Pi sessions, a local MCP server and a scripted provider. No external account was activated. Interactive presentation, third-party pairing and response latency are outside the acceptance criteria.

### Gaps Summary

No blocking gap. Phase 24 covers ledger closure and does not take over either requirement.

_Verifier — gsd-verifier_
