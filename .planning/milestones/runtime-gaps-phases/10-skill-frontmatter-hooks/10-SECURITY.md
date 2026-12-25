---
phase: "10"
slug: "skill-frontmatter-hooks"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-21"
---

# Phase 10 security review

The level 1 review covered the planned threats through `e55f7c15`. The blocking threshold is high.
The register counts the shared dependency row once across the 15 plans.

## Trust boundaries

- Plugin files supply hook declarations. Staging and resolution check the skill path and event names.
- A staged skill crosses into the active session only after the runtime checks trust and ownership.
- Session entries supply identities and slots. Replay reads the commands from the staged skill.
- Installation messages, debug lines and documentation expose selected details to readers.

## Threat register

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
|---|---|---|---|---|---|---|
| T-10-01 | Tampering | `dedupeHooks` in `dispatch.ts` | low | mitigate | dispatch.ts keeps the later handler and origin together and tracks all once copies. | closed |
| T-10-02 | Denial of service | the scripted test edit | low | mitigate | 10-01-SUMMARY records the measured file set and the three excluded projections. Type checks passed. | closed |
| T-10-03 | Tampering | `writeSkillRecord` | medium | mitigate | skill-names.ts serializes the record on one line and checks the parsed result. | closed |
| T-10-04 | Information disclosure | the staged `SKILL.md` | low | accept | See AR-10-01. | closed |
| T-10-05 | Elevation of privilege | `storeSkillHooks` | high | mitigate | skill-hook-overlay.ts checks project trust before accepting the share. | closed |
| T-10-06 | Tampering | `readSkillHooks` | medium | mitigate | skill-hooks.ts filters own entries against the pinned event set. | closed |
| T-10-07 | Denial of service | the idle clock | medium | mitigate | The skill event filter excludes Notification. The idle scenario failed with an extra skill notice when that guard was removed. | closed |
| T-10-08 | Elevation of privilege | a removed plugin | medium | mitigate | event-router.ts drops the plugin shares when removing cached config. Three lifetime scenarios exercise removal. | closed |
| T-10-09 | Tampering | `domain/skill-discovery.ts` | medium | mitigate | skill-discovery.ts checks names and uses lstat for directories and regular skill files. | closed |
| T-10-10 | Elevation of privilege | `createSkillHookStarter` | high | mitigate | startInScope checks trust before reading project state and rejects disabled owners. | closed |
| T-10-11 | Elevation of privilege | `index.ts` wiring | high | mitigate | index.ts passes the no-op starter to the child. Changing that choice fails the child case in test/index.test.ts at b26497f1. | closed |
| T-10-12 | Information disclosure | the starter's debug lines | low | mitigate | The starter logs a reason and skill name. The T-10-12 unit case checks that the command stays out. | closed |
| T-10-13 | Denial of service | the `input` handler | medium | mitigate | The starter catches failures. The refused-start cases in test/orchestrators/skill-hooks.test.ts cover read and routing errors. | closed |
| T-10-14 | Tampering | the scenario world | low | mitigate | The recording fixtures use the scenario marketplace and isolated Pi home. Both test profiles passed. | closed |
| T-10-15 | Elevation of privilege | `stagedSkillStart` | medium | mitigate | trustedReadSkill requires a matching staged skill path. modelMayStart excludes disabled model invocation. | closed |
| T-10-16 | Denial of service | the read handler | low | mitigate | The read handler catches start errors separately from the returned text. | closed |
| T-10-17 | Information disclosure | `prepareHookEnv` | medium | mitigate | hook-env.ts deletes inherited CLAUDE_PLUGIN_DATA for a skill. | closed |
| T-10-18 | Tampering | `planSpawn` | medium | mitigate | spawn-helpers.ts checks the command and string arguments before starting the process. | closed |
| T-10-19 | Elevation of privilege | `dedupeHooks` | low | mitigate | dispatch.ts carries the later skill origin through deduplication. The shared command scenario runs it once. | closed |
| T-10-20 | Elevation of privilege | the `once` success rule | medium | mitigate | dispatch-exec.ts marks successful results. Failure, block, timeout and spawn failure cases keep the slot available. | closed |
| T-10-21 | Denial of service | `skillHookChanges.emit` | low | mitigate | runtime.ts catches listener errors and logs the change kind. | closed |
| T-10-22 | Denial of service | `storeSkillHooks` | medium | mitigate | The overlay checks the totals against 1,024 hooks and 16,384 matcher characters. Boundary tests cover both limits. | closed |
| T-10-23 | Denial of service | `skillHookCounts` | low | mitigate | skillHookCounts loops over own entries and counts each matcher once per handler. | closed |
| T-10-24 | Tampering | the replay's path lookup | high | mitigate | Replay calls assertSafeName and assertPathInside before reading the file. Tests cover an escaping link. | closed |
| T-10-25 | Elevation of privilege | a forged `started` entry | high | mitigate | Replay checks project trust, staged digest, owner and enabled state. The session supplies no command. | closed |
| T-10-26 | Information disclosure | the entries in JSON mode | low | mitigate | The closed entry schema holds identity, digest and slot fields. It excludes hook commands. | closed |
| T-10-27 | Denial of service | a session file with many entries | low | accept | See AR-10-02. | closed |
| T-10-28 | Elevation of privilege | the lifetime of a removed plugin's skill hooks | medium | mitigate | Disable, uninstall and update scenarios failed when the drop call was removed. | closed |
| T-10-29 | Repudiation | a hook that runs in a session the user did not start it in | low | mitigate | Session boundaries end prior starts. Continue and fork cases fail without the boundary. Pi rebuilds extensions for a new session. | closed |
| T-10-30 | Denial of service | `resolveSkillHooks` | low | mitigate | resolveSkillHooks uses local reads. The 2,000-skill benchmark found a 3.55x slowdown. See the residual cost below. | closed |
| T-10-31 | Tampering | the skill directories the stage reads | medium | mitigate | Resolution uses the same discovery and symlink checks as staging. | closed |
| T-10-32 | Spoofing | the hooks install line | medium | mitigate | invocation-frontmatter.ts quotes unknown names through shownValue and limits the list to ten. | closed |
| T-10-33 | Tampering | `runnableSkillHooks` | low | mitigate | The event filter uses the pinned table and Object.fromEntries. | closed |
| T-10-34 | Information disclosure | `docs/research/claude-skill-hooks.md` and the edited pages | medium | mitigate | The documentation gates checked for local paths and internal planning references in published text. | closed |
| T-10-35 | Repudiation | the D-RG10 rows | low | mitigate | All five decision rows mark the choices as autonomous and pending maintainer review. | closed |
| T-10-36 | Elevation of privilege | `spendOnceHooks` | medium | mitigate | spendOnceCopy matches the original start number and ignores stale or already spent slots. | closed |
| T-10-37 | Tampering | the replay's spent marks | medium | mitigate | Replay compares the current digest before applying spent marks. | closed |
| T-10-38 | Elevation of privilege | `liveSkillStarts` and the session's memory of live starts | medium | mitigate | endRecordedStarts removes saved starts by scope and skill even when the owner cannot be read. liveSkillStarts applies those removals on reload. | closed |
| T-10-SC | Tampering | npm installs | low | accept | See AR-10-03. | closed |

## Additional checks

The initial review closed T-10-38 too early. The live router cleared refused
starts, but a disabled owner or a state read failure left the previous start
in the session. Both regression cases failed before `e55f7c15`. At that commit
they pass, and replay leaves the other scope and other skills alone.


The race recorded in 10-05 is covered by the plugin drop counter. The starter reads
the counter before loading state. The overlay refuses a changed counter. The
orchestrator tests cover both the same plugin and another plugin dropping during that read.

The residual cost of T-10-30 needs maintainer review. Discovery reads skill names
and resolution reads hooks separately. The median list time rose from 691.78 ms
to 2,456.10 ms on 200 plugins with 2,000 skills. The plan required measurement
and local reads. It left optimization for review.

## Accepted risks log

These low risks retain the dispositions in the plans, pending maintainer review.

| ID | Threat | Reason | Source |
|---|---|---|---|
| AR-10-01 | T-10-04 | The staged record repeats commands already visible in the skill frontmatter. | 10-02 |
| AR-10-02 | T-10-27 | Session length can increase replay time. Registration limits apply to each replayed start. | 10-11 |
| AR-10-03 | T-10-SC | No dependency changed. The package manifest and lockfile match the phase baseline. | All plans |

## Security Audit Trail

| Date | Unique threats | Closed | Open | Reviewer |
|---|---|---|---|---|
| 2026-12-21 | 39 | 39 | 0 | Codex |

## Sign-off

The planned controls and recorded risk dispositions account for all 39 entries.
The full check passed at `e55f7c15`, including 3,170 scenarios.

## Session history after tree navigation

T-10-38 also depends on retaining removal records across branch changes.
At `b49e3b2d`, replay and boundary detection read entries in append order.
Moving to an earlier branch no longer hides a spend, removal or boundary.
Five regression tests failed with branch-only replay and passed after the fix.

## Invalid hook starts

At `f77b9ad1`, only a registered hook writes a start. An invalid restart
retires the prior identity. The independent session probe recorded one
start and one removal. Both regression tests failed before the change.
All 69 session tests and the combined `npm run check` passed.
