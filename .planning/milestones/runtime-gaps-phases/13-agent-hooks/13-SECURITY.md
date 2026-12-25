---
phase: "13"
slug: "agent-hooks"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-22"
---

# Agent hook security verification

The level 1 audit covered 48 numbered threats and T-13-SC across 17 plans. All 49 have mitigations in the code or in the test they name. The threshold is high. The audit read the tree at `82e663e9`, which includes the fixes for CR-01, WR-02 and IN-01. It ran no tests. D-RG13-01 to D-RG13-04 await the maintainer's review, and this audit does not approve them.

## Threat verification

Short forms:
- `EXT` = `extensions/pi-claude-marketplace`
- `BH` = `EXT/bridges/hooks`
- `OP` = `EXT/orchestrators/plugin`
- `TBH` = `test/bridges/hooks`
- `TOP` = `test/orchestrators/plugin`
- `FH` = `features/hook`

All rows have disposition `mitigate` and status CLOSED.

| ID | Category | Severity | Disposition | Status | Evidence |
|---|---|---|---|---|---|
| T-13-01 | Information disclosure | critical | mitigate | CLOSED | `.planning/PROJECT.md:2180, 2952` name ownership, reads outside the directory and protected paths. Policy commit `2a56d04b` precedes the first code commit and the admission commit `17a76495`. |
| T-13-02 | Repudiation | high | mitigate | CLOSED | `docs/research/claude-agent-hooks.md:60-75` |
| T-13-03 | Denial of service | high | mitigate | CLOSED | `docs/research/claude-agent-hooks.md:56-58`; `.planning/upstream/pi-subagents-delegation-limits.md:13-16` (local draft, not sent) |
| T-13-05 | Spoofing | high | mitigate | CLOSED | All three IDs are matched: `EXT/platform/subagent-bus.ts:438-444, 488-491, 561-570, 646-662`. Random IDs: `BH/agent-delegation.ts:119-121`. Tests: `test/platform/subagent-bus.test.ts:1573, 1591, 1825` |
| T-13-06 | Information disclosure | high | mitigate | CLOSED | `EXT/platform/subagent-bus.ts:202-209, 249-254, 498-500, 550-556`; `test/platform/subagent-bus.test.ts:1636, 1650, 1668` |
| T-13-07 | Denial of service | high | mitigate | CLOSED | `EXT/platform/subagent-bus.ts:293-303, 608-628, 663-670, 693-704`; `test/platform/subagent-bus.test.ts:1554, 1700, 1738, 1784, 1804` |
| T-13-09 | Elevation of privilege | critical | mitigate | CLOSED | `EXT/orchestrators/fork/hook-guard.ts:42-59` narrows before launch. Lines 26-38 and 76-93 refuse on doubt, and 105-117 recheck. Mark: `BH/agent-delegation.ts:52-54, 89-90`. `EXT/fork-child.ts:51-54, 99-113` refuses every call until the rules load. Scenarios: `FH/agent-isolation.feature:70, 101` |
| T-13-10 | Tampering | high | mitigate | CLOSED | `EXT/orchestrators/fork/hook-guard.ts:78, 85-100, 118-123`; `EXT/orchestrators/fork/fork-launch.ts:64-80, 147-163`; `test/orchestrators/fork/hook-guard.test.ts` (duplicate and replaced launch cases) |
| T-13-11 | Denial of service | high | mitigate | CLOSED | `BH/event-router.ts:1676` aborts before any early return. `BH/runtime.ts:494-516, 743-744`; `TBH/event-router.test.ts:6675, 6712`; `TBH/runtime.test.ts:162` |
| T-13-13 | Information disclosure | high | mitigate | CLOSED | `BH/hook-labels.ts:81-82, 248-260, 283-285`; `BH/exec-result.ts:83-94`; `BH/dispatch-agent.ts:19-22`; `TBH/hook-labels.test.ts:410, 434` |
| T-13-14 | Denial of service | high | mitigate | CLOSED | `BH/timeout.ts:44, 161-171`; `BH/agent-delegation.ts:200-220`; `TBH/timeout.test.ts:629, 681, 753` |
| T-13-15 | Repudiation | medium | mitigate | CLOSED | `BH/observed-subagent.ts:57-63`; `TBH/observed-subagent.test.ts:150-192`; `FH/agent-isolation.feature:224` |
| T-13-17 | Spoofing | high | mitigate | CLOSED | `test/architecture/agent-hook-script.test.ts:121, 283, 312-338, 340, 358` |
| T-13-18 | Information disclosure | high | mitigate | CLOSED | `test/architecture/agent-hook-script.test.ts:232-281` drops output, arguments, headers and error text. Line 382 refuses paths as keys. |
| T-13-19 | Denial of service | medium | mitigate | CLOSED | Held replies end after 15 seconds: `features/lib/scripted-model/extension.ts:433-457`. Release on failure: `features/step_definitions/hook/agent-limits.steps.ts:60, 81, 121, 168-171`; `test/architecture/agent-hook-script.test.ts:201-204` |
| T-13-21 | Tampering | high | mitigate | CLOSED | `EXT/domain/components/hooks/pi-subagents-need.ts:13-29`, called only on the supported subset at `EXT/domain/hooks-resolution.ts:131` and `EXT/domain/skill-hooks-resolution.ts:67`. Test: `test/domain/skill-hooks-resolution.test.ts:99` |
| T-13-22 | Repudiation | medium | mitigate | CLOSED | `EXT/domain/components/hooks/pi-subagents-need.ts:8-11, 78-97`; `test/domain/components/hooks/pi-subagents-need.test.ts:13, 27, 42, 94` |
| T-13-25 | Elevation of privilege | critical | mitigate | CLOSED | `BH/dispatch.ts:247-255` keeps the whole winner. Lines 278-327 check trust, session and membership, with the CR-01 fix at 303-309. Lines 409-458 recheck after the queue and after the verdict. `BH/dispatch-agent.ts:53-89, 116, 146, 168`; `TBH/dispatch.test.ts:4790, 6633, 6687`; `TBH/dispatch-agent.test.ts:279, 327` |
| T-13-26 | Denial of service | high | mitigate | CLOSED | `BH/dispatch.ts:276, 334-401`; `TBH/dispatch.test.ts:6972, 7101, 7395`; `FH/agent-limits.feature:6` |
| T-13-27 | Tampering | medium | mitigate | CLOSED | `BH/dispatch.ts:492-503`; `BH/skill-hook-overlay.ts:246-256`; `TBH/dispatch.test.ts:4700, 4738`; `FH/agent-install.feature:313, 384` |
| T-13-29 | Tampering | high | mitigate | CLOSED | `EXT/persistence/state-io.ts:118-119`; `test/persistence/state-io.test.ts:674-677, 704` (bytes unchanged on read) |
| T-13-30 | Repudiation | high | mitigate | CLOSED | `OP/update-swap.ts:850-863, 912-915` (WR-02 fix), `950, 1686`; `OP/install-outcome.ts:1334, 1496, 1703`; `TOP/update-swap.test.ts:3253-3372`; `TOP/install-outcome.test.ts:1089, 1131` |
| T-13-33 | Elevation of privilege | critical | mitigate | CLOSED | `BH/agent-delegation.ts:52-54, 89-90, 175-183, 203-216`; `EXT/orchestrators/fork/hook-guard.ts:84` adds rules against `Agent` and `Workflow`; `EXT/platform/subagent-bus.ts:684`; `TBH/dispatch-agent.test.ts:104, 396`; `FH/agent-isolation.feature:28, 132` |
| T-13-34 | Tampering | high | mitigate | CLOSED | `BH/agent-delegation.ts:35-66, 218-227`; `EXT/platform/subagent-bus.ts:463-486`; `EXT/domain/components/hooks/hook-verdict.ts:12-30`; `TBH/agent-delegation.test.ts:83, 105, 164, 198, 267` |
| T-13-35 | Denial of service | high | mitigate | CLOSED | `BH/agent-delegation.ts:69-100, 129-151, 190-197, 228-230`; `TBH/agent-delegation.test.ts:179, 212, 228`; `TBH/dispatch-agent.test.ts:432` |
| T-13-36 | Repudiation | high | mitigate | CLOSED | `BH/dispatch-agent.ts:157-165`; `BH/agent-usage.ts:12-35, 43-78`; `EXT/platform/subagent-bus.ts:654-660`; `TBH/dispatch-agent.test.ts:528-669`; `TBH/agent-usage.test.ts:80, 92` |
| T-13-37 | Repudiation | medium | mitigate | CLOSED | `OP/install-cascade.ts:1269`; `OP/install-flow-ledger.ts:459`; `OP/install-flow-results.ts:386, 406, 1091`; `TOP/install-flow-results.test.ts:227-231, 904-928`; `TOP/install-flow-ledger.test.ts:5350`; `TOP/install-cascade.test.ts:532-542`; `FH/agent-install.feature:784, 818` |
| T-13-38 | Tampering | high | mitigate | CLOSED | `OP/enable-disable.ts:536, 1129` only report; the check writes nothing. `TOP/enable-disable.test.ts:5089` (repeat leaves the bytes unchanged), `6856, 8600`; `FH/agent-install.feature:691` |
| T-13-41 | Information disclosure | high | mitigate | CLOSED | `OP/info.ts:1425-1428, 2197` keep the flags outside the row. `TOP/info.test.ts:5130`; `TOP/list-installed-row.test.ts:173`; `FH/agent-install.feature:156` |
| T-13-42 | Tampering | medium | mitigate | CLOSED | `test/persistence/state-io.test.ts:704`; `TOP/info.test.ts:5162-5168`; `FH/agent-install.feature:844, 923` |
| T-13-45 | Elevation of privilege | high | mitigate | CLOSED | `EXT/domain/components/hooks/handler-types.ts:28-52, 67-80`; `BH/dispatch-agent.ts:100-107`; `test/domain/components/hooks/handler-types.test.ts:74`; `FH/agent-hooks.feature:6`; `FH/agent-install.feature:191` |
| T-13-46 | Spoofing | high | mitigate | CLOSED | `BH/handler-router.ts:68-80`; `FH/agent-hooks.feature:89, 125`; `FH/agent-install.feature:428` |
| T-13-47 | Tampering | high | mitigate | CLOSED | `FH/agent-hooks.feature:80-86` compares the full next request and checks that `blocked` does not exist. `FH/agent-failures.feature:66` |
| T-13-49 | Information disclosure | high | mitigate | CLOSED | `FH/agent-failures.feature:33, 88`; `features/step_definitions/hook/agent-outcomes.steps.ts:137-157` checks the log, transport and parent input for sentinels. `TBH/dispatch-agent.test.ts:360, 496` |
| T-13-50 | Tampering | high | mitigate | CLOSED | `FH/agent-outcomes.feature:12, 44, 76, 108, 143, 178` |
| T-13-51 | Denial of service | medium | mitigate | CLOSED | Cap of eight: `BH/runtime.ts:33, 678-688`; `BH/settle.ts:739-755`; `TBH/runtime.test.ts:607, 687`. Single turn control: `FH/agent-outcomes.feature:298` |
| T-13-53 | Elevation of privilege | critical | mitigate | CLOSED | `test/integration/agent-hook-guard-conformance.test.ts:56, 74` asserts the peer's real tool plan, no restricted data and no accepted verdict. |
| T-13-54 | Information disclosure | critical | mitigate | CLOSED | `FH/agent-isolation.feature:49-68`; `features/step_definitions/hook/agent-isolation.steps.ts:27-35`; `docs/hooks-compatibility.md:947` |
| T-13-55 | Denial of service | high | mitigate | CLOSED | `BH/dispatch.ts:463-471`; `EXT/index.ts:176`; `FH/agent-isolation.feature:132, 171, 201, 224`; `TBH/dispatch.test.ts:6774` |
| T-13-56 | Information disclosure | high | mitigate | CLOSED | `FH/agent-offline.feature:33, 50, 58, 92`; live positive control at `111` |
| T-13-57 | Repudiation | high | mitigate | CLOSED | `FH/agent-usage.feature:6, 40, 74, 111`; `features/step_definitions/hook/agent-limits.steps.ts:264-306, 315-372` |
| T-13-58 | Denial of service | high | mitigate | CLOSED | `FH/agent-limits.feature:6, 47, 88`; `features/step_definitions/hook/agent-limits.steps.ts:375-420` |
| T-13-59 | Tampering | high | mitigate | CLOSED | `BH/agent-delegation.ts:61-63, 85-86`; `FH/agent-limits.feature:129, 160, 215, 248`; `test/integration/agent-hook-budget-conformance.test.ts:138, 158` |
| T-13-61 | Repudiation | high | mitigate | CLOSED | `FH/agent-install.feature:7, 43, 76, 156`; `docs/hooks-compatibility.md:1034` |
| T-13-62 | Tampering | high | mitigate | CLOSED | `FH/agent-install.feature:547, 844, 923`; `test/persistence/state-io.test.ts:704` |
| T-13-63 | Elevation of privilege | high | mitigate | CLOSED | `FH/agent-install.feature:270, 313, 384, 428`; `TBH/dispatch.test.ts:4700, 4738, 4790` |
| T-13-65 | Information disclosure | high | mitigate | CLOSED | `docs/hooks-compatibility.md:945-949` come before the first example at 951. `FH/agent-isolation.feature:49` |
| T-13-66 | Repudiation | high | mitigate | CLOSED | Evidence table and "Not verified" list in `.planning/phases/13-agent-hooks/13-17-SUMMARY.md`; `docs/research/claude-agent-hooks.md:93-95`; `docs/hooks-compatibility.md:1019, 1042` |
| T-13-SC | Tampering | high | mitigate | CLOSED | The diff from `2a56d04b^` to HEAD is empty for `package.json`, `package-lock.json`, `scripts`, `sonar-project.properties` and the peer version file. The cached peer is pi-subagents 0.89.2. |

For `FH/agent-install.feature` I read the scenario titles and assertions throughout, but not every setup line.

## Residual risks

These are recorded in the guide or in `.planning/PROJECT.md:2952-2955`. No threat has disposition `accept`, and the maintainer has not accepted these yet. Line numbers are in `docs/hooks-compatibility.md`.

1. **Files outside the project:** the child can read any file that the Pi process can read, and the provider receives it (947).
2. **Another provider:** an explicit or virtual model can send that data elsewhere (947).
3. **Data on disk:** pi-subagents saves each child's input, output and transcript by default (947).
4. **Prompt injection:** an attacker can write the files and event data that the child reads. The guide says not to use an agent hook to enforce a security rule (949).
5. **Unchecked actions:** a failure, timeout or missing verdict lets the action proceed, even with `onFailure: "block"` (949, 1032).
6. **No notice at the event:** this applies when pi-subagents is missing or another extension supplies `subagent`. Only the row marker warns the user (1034).
7. **Cost:** each match can make many paid calls. A check that Pi cancels adds nothing to the session total, though the provider can bill it (945, 1006).
8. **Cooperative cancellation:** a child or provider can continue for a time (1030). Malformed calls pass the peer's own counter, so the extension also counts.
9. **Partial `disallowed-tools` effect:** `disallowed-tools: Read` leaves `grep`, which can still show file contents (990).
10. **Parent hooks:** the plugin's hooks do not see the child's tool calls (992).
11. **Permission watchdog:** an `ask` rule in pi-subagents adds a model call. No scenario covers it (988).
12. **Held slots:** a stopped check keeps its slot for the rest of the event (1026).
13. **`Stop` denial:** closed after the audit. "Denials on Stop continue the run eight times before the ninth is overridden" in `features/hook/agent-outcomes.feature` covers the denial and the cap.
14. **WR-01:** fixed after the audit. The maintainer decided that an agent hook on `SubagentStop` is unsupported and needs `--partial`.

## Unregistered attack surface

All 17 summaries say "None" under `## Threat Flags`. I found one item that no threat covers.

**U-1 (WARNING, non-blocking, my estimate: medium): the child ignores Pi's own tool restrictions.**
- **Cause:** the guard takes its limits only from `disallowed-tools` of the open run (`EXT/index.ts:176`, `EXT/orchestrators/fork/hook-guard.ts:42-59, 82-83`). It never reads Pi's active tool list.
- **No backstop found:** pi-subagents can apply a capability ceiling, but only one that an extension registers. This extension registers none.
- **Effect:** if a user starts Pi without `read`, for example with `--tools` or `--exclude-tools`, an agent hook's child should still get `read`, `grep`, `find` and `ls`.
- **Basis:** I read this in the code and did not reproduce it. The guide and `13-CONTEXT.md` do not mention it. I did not check what Claude Code does.
- **Why T-13-09 and T-13-33 stay closed:** their declared mitigations are present, and neither promises this limit.
- **Options:** add a sentence to the guide, or narrow the child's tools to the session's active tools. The second changes behavior, so it needs the maintainer's ruling and an upstream check.

**Maintainer decision on U-1, 2026-12-22:** no change. Pi's security model stays as it is, and this extension does not patch around it. Parity covers only what the plugin system can reach.
