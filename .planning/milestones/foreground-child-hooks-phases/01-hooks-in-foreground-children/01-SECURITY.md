---
phase: "01"
slug: "hooks-in-foreground-children"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-24"
---

# Hooks in foreground children security verification

The level 1 audit covered 26 numbered threats and T-01-SC across nine plans. All 27 have disposition `mitigate`. 26 are closed. T-01-06 (medium) is open because its mitigation covers only a part of the launches. The threshold is high, so T-01-06 does not block and `threats_open` is 0.

The audit read the tree at `f98597a6`, which includes the four review fixes (`cee868ff`, `b84c9913`, `2ba702db`, `91a441fe`). It ran ten test files in an isolated home, and all passed: seven unit test files, `TBH/observed-subagent.test.ts` and the two conformance files against pi-subagents 0.89.2. They are listed at the end. It ran no scenario and no `npm run check`. Every other cited test or scenario shows what is asserted and not that it passes. D-FCH-01 to D-FCH-05 were settled autonomously and await the maintainer. This audit does not approve them.

## Threat verification

Short forms:
- `EXT` = `extensions/pi-claude-marketplace`
- `BH` = `EXT/bridges/hooks`
- `TBH` = `test/bridges/hooks`
- `FH` = `features/hook`
- `GUIDE` = `docs/hooks-compatibility.md`
- `PEER` = `node_modules/.cache/optional-peers/node_modules/pi-subagents`

| ID | Category | Severity | Disposition | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| T-01-01 | Elevation of privilege | high | mitigate | CLOSED | The child uses the main session's project and trust: `BH/child-lane.ts:242, 250-262`, `BH/runtime.ts:585-587, 720-722`, `BH/event-router.ts:2067-2079`. `TBH/event-router.test.ts:10174`; `TBH/runtime.test.ts:1803, 1815`; `TBH/http-exec.test.ts:1602`; `FH/foreground-children.feature:205` |
| T-01-02 | Tampering | medium | mitigate | CLOSED | Own runtime for each child: `BH/child-lane.ts:250`. Own journal and no cleanup of the main session's processes: `BH/runtime.ts:980-994`, `BH/async-rewake/registry.ts:342, 906`, `BH/event-router.ts:1644, 2366-2373`. `TBH/async-rewake/registry.test.ts:6698, 6773`; `TBH/event-router.test.ts:10195, 10227`; `FH/foreground-children.feature:241` |
| T-01-03 | Spoofing | medium | mitigate | CLOSED | The call goes to the main session's bus, and a late answer is dropped: `BH/mcp-tool-exec.ts:109-143, 209-211, 262`. `TBH/mcp-tool-exec.test.ts:1069, 1086, 1100, 1118, 1148`; `FH/mcp-tool-sessions.feature:292` |
| T-01-04 | Denial of service | high | mitigate | CLOSED | The entry catches each failure: `EXT/child-hooks.ts:18-37`, `EXT/shared/child-hooks-slot.ts:143-162`. A missing file is withdrawn: `EXT/platform/required-child-extensions.ts:105-112, 199-231`. `test/child-hooks.test.ts:53, 66, 77`; `test/shared/child-hooks-slot.test.ts:257, 298`; `test/platform/required-child-extensions.test.ts:309, 329`. The withdrawal has the limit of T-01-06. |
| T-01-05 | Tampering | medium | mitigate | CLOSED | Version and shape checks: `EXT/shared/child-hooks-slot.ts:72-94, 108-125`, `EXT/platform/required-child-extensions.ts:69-91, 156-197`. `test/shared/child-hooks-slot.test.ts:101, 182, 400`; `test/platform/required-child-extensions.test.ts:87, 176, 471, 487` |
| T-01-06 | Denial of service | medium | mitigate | OPEN, non-blocking | The check exists and works where it runs: `EXT/platform/required-child-extensions.ts:114-135, 212, 224-231`; `EXT/index.ts:172-195, 216-221, 339, 391, 604`. Some launches never reach it. See "Open threat". |
| T-01-07 | Spoofing | low | mitigate | CLOSED | `EXT/shared/notification-dispatch.ts:547-558` cleans the text. Each notice names the child: `BH/child-lane.ts:156-172`, `BH/dispatch.ts:1161-1167`, `BH/settle.ts:126-133`, `BH/subagent-start.ts:64-69`. `TBH/dispatch.test.ts:6260`; `TBH/settle.test.ts:2749`; `TBH/observed-subagent.test.ts:283, 743` |
| T-01-08 | Denial of service | low | mitigate | CLOSED | A stale main session gives no host: `EXT/index.ts:145-152, 205-210`. Each notice is caught: `BH/dispatch.ts:1168-1170`, `BH/subagent-start.ts:71-73`, `BH/child-lane.ts:163-171`. `TBH/dispatch.test.ts:6301`; `TBH/settle.test.ts:2786`; `TBH/async-rewake/registry.test.ts:6816`; `TBH/child-lane.test.ts:531` |
| T-01-09 | Spoofing | medium | mitigate | CLOSED | Readers get copies of the marks: `BH/child-lane.ts:134-143`. Only the child's runtime writes them: `BH/runtime.ts:638-642, 957-968`. `TBH/child-lane.test.ts:315`; `test/shared/child-hooks-slot.test.ts:351` |
| T-01-10 | Repudiation | medium | mitigate | CLOSED | A missing mark means that the main session runs the event: `BH/subagent-lifecycle.ts:441-555, 784`, `BH/observed-subagent.ts:168-180`. The end mark stands before the hooks run: `BH/settle.ts:259-264, 370-371`. A new turn clears it: `BH/event-router.ts:2261-2267`. `TBH/subagent-lifecycle.test.ts:3748, 3837, 3862, 3891, 3962, 4153`; `TBH/observed-subagent.test.ts:660, 690`; `features/skill/fork.feature:1013` |
| T-01-11 | Denial of service | low | mitigate | CLOSED | At most 256 closed reports and decisions stay: `BH/child-lane.ts:92, 147-152, 176-188`; `TBH/child-lane.test.ts:861` |
| T-01-12 | Elevation of privilege | medium | mitigate | CLOSED | The lane stands aside for a second copy, a fork and an agent hook's child: `BH/child-lane.ts:94-99, 204-220`; `EXT/orchestrators/fork/fork-launch.ts:137-163`; `EXT/fork-child.ts:124`. `TBH/child-lane.test.ts:364, 553`; `test/index.test.ts:4170` |
| T-01-13 | Elevation of privilege | high | mitigate | CLOSED | The last judge registers after the hooks: `EXT/fork-child.ts:107-132`. `test/fork-child.test.ts:270, 737, 765, 794, 932`; `features/skill/fork.feature:933` |
| T-01-14 | Elevation of privilege | high | mitigate | CLOSED | Without a readable launch, every call is refused, also after a hook failure: `EXT/fork-child.ts:63-66, 106-130`; `EXT/shared/child-hooks-slot.ts:143-162`. `test/fork-child.test.ts:282, 871, 905, 955, 971`; `features/skill/fork.feature:972, 1013` |
| T-01-15 | Denial of service | high | mitigate | CLOSED | An agent hook's launch permits no hooks: `EXT/orchestrators/fork/hook-guard.ts:87-90`. Its child gets no lane: `BH/child-lane.ts:204-220`, `BH/agent-delegation.ts:23`. No agent check starts in a child: `BH/dispatch.ts:465-477`. `test/orchestrators/fork/hook-guard.test.ts:121`; `TBH/dispatch.test.ts:7191`; `FH/agent-isolation.feature:170` |
| T-01-16 | Tampering | medium | mitigate | CLOSED | `EXT/orchestrators/fork/fork-launch.ts:64-69, 202-222` refuses a launch of another shape. It ignores an unknown extra property. `test/orchestrators/fork/fork-launch.test.ts:184`; `test/fork-child.test.ts:456`; `TBH/child-lane.test.ts:276` |
| T-01-17 | Elevation of privilege | medium | mitigate | CLOSED | A background child makes no offer, and the entry does nothing there: `EXT/index.ts:338`, `EXT/child-hooks.ts:35`. `test/index.test.ts:4305`; `test/child-hooks.test.ts:77` |
| T-01-18 | Tampering | low | mitigate | CLOSED | The session end takes back only its own offer: `EXT/index.ts:205-210, 222`; `EXT/shared/child-hooks-slot.ts:96-113`. `test/index.test.ts:4094, 4281`; `test/shared/child-hooks-slot.test.ts:154` |
| T-01-19 | Repudiation | medium | mitigate | CLOSED | `01-07-SUMMARY.md` records a red control with its first failure for 15 rows, and the scenario counts. The four scenarios that the review fixes added have only a general statement: see residual risk 9. |
| T-01-20 | Tampering | medium | mitigate | CLOSED | Each run has a temporary root for home, agent folder and project: `features/support/pi-process.ts:155-162`, `features/support/isolated-pi-home.ts:38-58`. The new agent files go below it: `features/lib/agent-files.ts` (`userAgentPath`). `01-07-SUMMARY.md` records a clean `extensions` tree after each red control. |
| T-01-21 | Repudiation | medium | mitigate | CLOSED | `GUIDE:47-59` names the children that run no hooks, `GUIDE:63-68` the limits, and "not verified" stands at `GUIDE:52, 57, 68, 109, 508`. One sentence of `GUIDE:65` is wrong: see "Open threat". |
| T-01-22 | Repudiation | medium | mitigate | CLOSED | All five rows at `.planning/PROJECT.md:3162-3166` say that the maintainer has not confirmed them. |
| T-01-23 | Information disclosure | low | mitigate | CLOSED | Line 3 of the four changed drafts says "Nothing sent.": `.planning/upstream/pi-subagents-{background-wake,child-lifecycle-events,hook-lifecycle,launch-approval}.md` |
| T-01-24 | Tampering | high | mitigate | CLOSED | An open offer of another session is not replaced: `EXT/shared/child-hooks-slot.ts:96-113, 131-135`. `test/shared/child-hooks-slot.test.ts:115, 130, 154, 196, 209, 222`; `test/index.test.ts:4234` |
| T-01-25 | Elevation of privilege | medium | mitigate | CLOSED | A child that cannot read a plugin's hooks runs none, and the main session says so: `BH/child-lane.ts:222-228, 297-300`; `BH/runtime.ts:724-732`; `BH/event-router.ts:1209-1215, 1488`. `TBH/child-lane.test.ts:395, 447, 491, 583`; `TBH/runtime.test.ts:1932`; `FH/foreground-children.feature:319, 357` |
| T-01-26 | Tampering | high | mitigate | CLOSED | A refused offer registers nothing: `EXT/index.ts:179-184`; `EXT/shared/child-hooks-slot.ts:108-113`. `test/index.test.ts:4234`; `FH/foreground-children.feature:399` |
| T-01-SC | Tampering | high | mitigate | CLOSED | Covers all nine plans. The diff from `d631488e` to HEAD is empty for `package.json`, `package-lock.json`, `scripts`, `sonar-project.properties`, `rule-packs`, `.github` and the peer version file. |

## Open threat

**T-01-06 (medium, non-blocking): a denying ceiling can refuse more than one launch.**
- **Declared:** the plan says that the ceiling is checked before each launch, and that the remaining race refuses one launch.
- **Present:** the check runs at the end of a load, at each `subagent` tool call, before each fork and before each agent check.
- **Gap:** a launch with no `subagent` tool call behind it gets no check. These are pi-subagents' `/run` and `/prompt-workflow` (`PEER/src/slash/slash-commands.js:415, 605-649`), its RPC, and another extension's delegation. `01-06-PLAN.md` knew this and says that they "use the last offer".
- **Effect:** suppose another extension sets a `denyExtensions` ceiling after the last check. pi-subagents then refuses every such launch (`PEER/src/runs/shared/child-tool-plan.js:190-193`) until a `subagent` call, a fork, an agent check or a reload. An entry file that disappears during the session is withdrawn at the same points only.
- **Safety:** the launch fails closed. No child runs without a guard because of this.
- **Wrong text:** `GUIDE:65`, D-FCH-01 in `.planning/PROJECT.md` and the header of `EXT/platform/required-child-extensions.ts:25-27` say that one launch is refused.
- **Basis:** I read this in the code and did not run `/run`. The conformance test shows that a planned launch keeps failing until a refresh (`test/integration/required-child-extension-conformance.test.ts:152`).
- **Options:** correct the three texts, or also refresh when pi-subagents receives a slash or delegation request. The second needs a test that our refresh runs before pi-subagents reads its registry.

## Residual risks

No threat has disposition `accept`, and the maintainer has not accepted these. Line numbers are in `docs/hooks-compatibility.md`.

1. **Children without a guard:** hooks that could not start leave the child running with no hook. The main session shows one notice for each reason (66).
2. **Sessions that run no own hooks in children:** those under a `denyExtensions` ceiling (65), and every open session of one process after the first (68). No test covers several open sessions.
3. **Files read at the child's start:** a child reads the installation state and the staged hooks from disk, and the main session uses what it loaded. The check compares only which plugins have hooks, not their contents. So a changed `state.json` or staged `hooks.json` changes the guards of the next children without `/reload`. Removing or disabling a plugin does so with no notice (66). Background children already read from disk.
4. **Limits of an open run:** `disallowed-tools` of an open run still do not reach an ordinary foreground child. A waiting fork is covered. The backlog holds this.
5. **An agent that lists this extension:** its child loads a second copy with side effects in the main session (67, FGCHILDCOPY-01).
6. **Repeated and lost events:** a retry within one call runs `SubagentStart` twice (FGCHILDRETRY-01). A `SubagentStop` hook longer than one second loses its block (SAGAP-10).
7. **Cost:** the cost of a child's prompt hooks is in the child's session only (983, FGCHILDCOST-01).
8. **Undocumented registry:** pi-subagents does not document the registry that loads the entry (SAGAP-01). Other extensions in the same process can rewrite it and the `globalThis` slots. A resumed run keeps the path of its first launch.
9. **Proof of the review fixes:** `01-REVIEW-FIX.md` marks all four for human verification and says that `npm run check` was not run after them. It says that each new scenario fails without its fix, but it records no failure text.
10. **Second load during a reload:** a second load that starts while the main session reloads can take the empty place until that reload ends it. The plan of T-01-26 names this.

## Unregistered attack surface

All nine summaries say "None" under `## Threat Flags`. I found two items that no threat names.

**U-1 (WARNING, non-blocking, my estimate: low): remote hooks now receive the data of foreground children.**
- **Cause:** HTTP, prompt and MCP tool hooks run in these children. So the tool inputs and results of a child, and for a `SubagentStop` prompt hook its recent conversation, can go to the hook's address, the model provider or the MCP server.
- **Why low:** the same hooks already did this for the main session and for background children. The guide says that these hooks run in children (`GUIDE:887, 1003, 1281`). The main session's trust and project lists apply (T-01-01).
- **Gap:** no threat in the register covers it, although the phase widens what leaves the machine.
- **Options:** name it in the threat register or in D-FCH-02. No code change is needed.

**U-2 (informational): a third `globalThis` slot.**
- **Cause:** the fix for WR-01 added `pi-claude-marketplace.fork-child.v1`, which marks the sessions of forks (`EXT/orchestrators/fork/fork-launch.ts:55, 142-163`). It came after the threat models.
- **Effect:** none found. A child that cannot be marked refuses every call (`test/fork-child.test.ts:971`). T-01-05 and T-01-14 cover the same kind of risk.

## Tests that this audit ran

`TBH/child-lane.test.ts`, `TBH/observed-subagent.test.ts`, `test/fork-child.test.ts`, `test/child-hooks.test.ts`, `test/shared/child-hooks-slot.test.ts`, `test/platform/required-child-extensions.test.ts`, `test/orchestrators/fork/fork-launch.test.ts`, `test/orchestrators/fork/hook-guard.test.ts`, `test/integration/required-child-extension-conformance.test.ts` and `test/integration/agent-hook-guard-conformance.test.ts`. The two conformance files ran 7 tests and skipped none.
