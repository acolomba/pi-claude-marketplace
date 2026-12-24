---
phase: "01"
slug: "hook-runtime-foundation"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-14"
---

# Phase 01 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| plugin hooks.json to the extension | A plugin author's hooks file decides which handlers the bridge stages and runs. | Plugin-declared events, matchers, handler types, commands |
| staged hook config to hook execution | The router decides which handler runs a process on the user's machine. | Handler entries |
| Pi process to hook child | Pi builds the environment of a plugin's hook command, which runs plugin code as the user. | Environment variables, Pi's pid |
| Pi launch environment to hook | Values that Pi inherited reach hook children unless `prepareHookEnv` overwrites or removes them. | Inherited environment variables |
| Pi event to hook stdin | The payload builder decides what session data a hook process reads. | Session id, transcript path, tool input and output |
| plugin hooks.json to the rows the user reads | A hook that never runs must be reported on every row that installs, enables, or updates the plugin. | Reasons on notification rows |
| plugin hooks.json to the info output | `info` shows text that a plugin's hooks file decides. | Event, matcher, handler type |
| extension to the debug log | The debug log is written to stderr only when the user enables it. | Plugin name, event, matcher, type (redacted lines) |
| documentation to the user | The documents tell users which environment variables and hooks to rely on. | Documented contracts |
| scenario to launched Pi | The launch file of a test scenario decides the environment that the started Pi inherits. | Test-only environment variables |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-01-01 | Information disclosure | prepareHookEnv `CLAUDE_PID` | low | accept | Claude Code gives hook commands the same value, and a hook child can already read its parent pid; a pid is not a secret | closed |
| T-01-02 | Tampering | prepareHookEnv `CLAUDE_EFFORT` | medium | mitigate | an inherited value is overwritten by the dispatch context's level or deleted when there is none; hook-env.test.ts proves both, and plan 01-10's launch scenarios prove it end to end | closed |
| T-01-03 | Elevation of privilege | process.env | medium | mitigate | the variables live only in the per-hook env object, so the bash tool and MCP servers never get them (D-RG1-03); hook-env.test.ts asserts process.env is unchanged | closed |
| T-01-04 | Information disclosure | test harness | medium | mitigate | quick runs import scripts/isolated-pi-home.mjs; cucumber runs in a sandbox home; the started-pid set lives on the scenario world, never in module state | closed |
| T-01-05 | Tampering | partition.ts | medium | mitigate | a mismatched handler goes to the mismatched list, never to the supported value that the bridge stages; partition.test.ts asserts it | closed |
| T-01-06 | Denial of service | schema.ts | low | mitigate | a known type without its required field fails validation at parse time, so the plugin is unavailable instead of reaching dispatch half-formed | closed |
| T-01-07 | Spoofing | classifyHandler | medium | mitigate | a string outside the five types is unknown-type and is dropped; the full-table test pins every answer | closed |
| T-01-08 | Repudiation | Reason closed set | medium | mitigate | compat-01 and the closed-set lock fail on a partial enrollment, so a hook that does not run cannot be reported with a reason that no renderer or catalog knows | closed |
| T-01-09 | Information disclosure | info note text | low | mitigate | the note names the event, matcher, type, and cause only; the catalog contract pins its bytes, so a path or command cannot slip in | closed |
| T-01-10 | Repudiation | install row | medium | mitigate | the install row names `{hook type mismatch}`, so a hook that never runs is reported (HTYP-01); install-flow-ledger.test.ts and the install scenario prove it | closed |
| T-01-11 | Tampering | staged hooks file | medium | mitigate | the staged value is the partition's supported value, which never holds a mismatched handler; the runs scenario shows the plugin's command hook running alone | closed |
| T-01-12 | Information disclosure | logHookTypeMismatches | low | mitigate | the line names the plugin, event, matcher, and type only, and `hookDebugLog` redacts every line (D-SG-35) | closed |
| T-01-13 | Elevation of privilege | routeHookHandler | high | mitigate | only types in `RUNNABLE_HANDLER_TYPES` have a spec; any other type returns a noop with a debug line and runs nothing; handler-router.test.ts proves it | closed |
| T-01-14 | Tampering | hookDedupeKey | medium | mitigate | the command key is the D-CF5-10 key byte for byte, so two distinct hooks never merge and one hook never runs twice; handler-router.test.ts and the two dedupe scenarios prove it | closed |
| T-01-15 | Denial of service | resolveTimeoutSeconds | medium | mitigate | the command default stays 600 seconds and the event defaults stay; a hung hook still ends at its timeout (the failures outline's timeout row) | closed |
| T-01-16 | Information disclosure | buildPayload | low | mitigate | the payload of each event is moved, not changed; the moved probe cases, the lane-equality case, and the two payload scenarios keep it pinned | closed |
| T-01-17 | Repudiation | apply and cascade rows | medium | mitigate | the reason rides the same carriers as `{orphan rewake}`; notify.test.ts, install-cascade.messaging.test.ts, and the two scenarios prove that no installing row drops it | closed |
| T-01-18 | Tampering | row severity | low | mitigate | the push sits beside the orphan-rewake push and touches no severity variable; the unit cases assert the severity of each row | closed |
| T-01-19 | Repudiation | enable, import, and update rows | medium | mitigate | the reason rides the orphan-rewake carriers of each verb; enable-disable.test.ts, execute.test.ts, update-row.test.ts, and the four scenarios prove it | closed |
| T-01-20 | Information disclosure | update-parse debug line | low | mitigate | `logHookTypeMismatches` names plugin, event, matcher, and type only, and `hookDebugLog` redacts every line (D-SG-35) | closed |
| T-01-21 | Repudiation | reinstall row | low | accept | the reinstall row reads no orphan-rewake signal today either; info names the hook for an installed plugin, and the reinstall parse writes the debug line through `commitUpdateHooks` | closed |
| T-01-22 | Information disclosure | info note | low | mitigate | the note holds the event (a closed set), the matcher, and the type, never a path or a command; the matcher passed the matcher rules before a hook reaches the list Audit note: since `0a60b36e` a matcher that failed the matcher rules can reach the note, so the last clause no longer holds. The note still holds no path and no command. | open — below high threshold (non-blocking) |
| T-01-23 | Tampering | info output | low | accept | a matcher string comes from the plugin's own file and is shown quoted, as other notes show plugin-declared names; the output channel renders text only (IL-2) | closed |
| T-01-24 | Denial of service | info network use | low | mitigate | the note comes only from files the arm already reads; the cold git-source case is a unit test (INFO-05, NFR-5) | closed |
| T-01-25 | Repudiation | docs/env-vars.md | low | mitigate | each of the four variables has a row with its delivery or its reason, and the Bash gap is named under D-RG1-03, so no user relies on a variable that is absent | closed |
| T-01-26 | Spoofing | decision rows | low | mitigate | each row says it was settled autonomously and is pending the maintainer's review, so no reader takes it for a maintainer decision | closed |
| T-01-27 | Tampering | launch-environment Given | low | mitigate | the step writes the variables only into the scenario's launch file and asserts that the started Pi applied exactly them; the cucumber worker's own environment is never changed, so no other scenario inherits them | closed |
| T-01-28 | Information disclosure | launch file | low | mitigate | the launch file lies under the scenario's sandbox home, which the next scenario's `Before()` empties; no scenario reads or writes the real `~/.pi/agent` | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

The auditor checked every mitigation against the code at `09f3ea18`, after both code review fix passes.

**T-01-22 stays open and does not block.** Its severity is low and the gate is `high`. The matcher in the note is text from the plugin's own file, shown quoted, so it cannot hold the user's paths. To close it, the maintainer can accept the risk, or drop the matcher clause from the mitigation. This run made no such choice for the maintainer.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-01-01 | T-01-01 | Claude Code gives hook commands the same `CLAUDE_PID` value. A hook child can already read its parent's pid, and a pid is not a secret. | Plan-time disposition of an autonomous run, pending the maintainer's review | 2026-12-14 |
| AR-01-02 | T-01-21 | The reinstall row reads no orphan-rewake signal either. `info` names the hook for an installed plugin, and the reinstall parse writes the debug line. `docs/hooks-compatibility.md` names the gap. | Plan-time disposition of an autonomous run, pending the maintainer's review | 2026-12-14 |
| AR-01-03 | T-01-23 | The matcher string comes from the plugin's own file and is shown quoted, as other notes show plugin-declared names. The output channel renders text only (IL-2). | Plan-time disposition of an autonomous run, pending the maintainer's review | 2026-12-14 |

*Accepted risks do not resurface in future audit runs.*

Import's install row also carries no `{hook type mismatch}` (review finding IN-01). T-01-19 covers only the verbs that already carry `{orphan rewake}`, so the register has no threat for it. `docs/hooks-compatibility.md` names the gap.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-14 | 28 | 27 | 1 | gsd-security-auditor (ASVS level 1, block on high) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-14 by an autonomous run; one low threat (T-01-22) is open below the gate and waits for the maintainer.
