---
phase: "14"
slug: "mcp-tool-hooks"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-23"
---

# MCP tool hook security verification

The level 1 audit covered 43 numbered threats and T-14-SC across 16 plans. No plan assigned T-14-09. All 44 are closed: 41 have mitigations in the code, the documents or the tests they name, and three are accepted risks with a recorded reason. The threshold is high. The audit read the tree at `91eb68d0`, which includes the fix for WR-01 (`f9f6138e`). It ran no tests, so a cited test shows what is asserted and not that it passes. D-RG14-01 to D-RG14-05 were settled autonomously and await the maintainer's review. This audit does not approve them.

## Threat verification

Short forms:
- `EXT` = `extensions/pi-claude-marketplace`
- `BH` = `EXT/bridges/hooks`
- `HD` = `EXT/domain/components/hooks`
- `OP` = `EXT/orchestrators/plugin`
- `TBH` = `test/bridges/hooks`
- `TDH` = `test/domain/components/hooks`
- `TOP` = `test/orchestrators/plugin`
- `FH` = `features/hook`
- `GUIDE` = `docs/hooks-compatibility.md`

| ID | Category | Severity | Disposition | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| T-14-01 | Information disclosure | high | mitigate | CLOSED | `.planning/PROJECT.md:3084` names what can leave and which commands stay offline; NFR-5 at `.planning/PROJECT.md:2308` and `AGENTS.md:67`. Commit `859bbc25` (policy) is an ancestor of `dbc773f6` (first call). |
| T-14-02 | Repudiation | medium | mitigate | CLOSED | `docs/research/claude-mcp-tool-hooks.md:7-26` labels each kind of evidence, and the sections from 28 to 484 hold the values. Line 11 says that the raw output of the 2.1.348 runs is gone, so the page is their only record. |
| T-14-03 | Information disclosure | low | mitigate | CLOSED | A search of the evidence page and the three drafts `.planning/upstream/pi-mcp-adapter-*.md` for home folders, temporary folders and the account name found nothing. `GUIDE:1234` says that no request is sent. |
| T-14-04 | Tampering | medium | mitigate | CLOSED | `HD/schema.ts:64` (server and tool are required strings), `:80-88` (`input` must be an object); `TDH/schema.test.ts:54`; `FH/handler-types.feature:100`; `GUIDE:1219` |
| T-14-05 | Repudiation | medium | mitigate | CLOSED | Commit `c2b0a981` moves the "unsupported" examples to other hooks and is an ancestor of `dbc773f6`. Outside its own feature files, only `FH/handler-types.feature:100` still uses the type, as a malformed hook. |
| T-14-06 | Elevation of privilege | high | mitigate | CLOSED | `BH/ended-result.ts:21-40, 77-86` leaves a failed, late, blocking or stopping run unmarked. Failed MCP calls use `startFailed: true` (`BH/mcp-tool-exec.ts:52-65`). `TBH/ended-result.test.ts:52, 81, 94`; `TBH/http-exec.test.ts:998, 1171, 1185, 1210`; `FH/mcp-tool-hooks.feature:371` |
| T-14-07 | Information disclosure | medium | mitigate | CLOSED | `BH/hook-labels.ts:61-77, 98-99, 283-284`; `BH/http-exec.ts:117` redacts before the cut; `BH/on-failure.ts:169-171`. `TBH/http-exec.test.ts:1018, 1085` uses an address with a user, a password, a query and a fragment. |
| T-14-08 | Tampering | medium | mitigate | CLOSED | `BH/ended-result.ts:21-61` holds the moved helpers. The diff `f13abee6..91eb68d0` is empty for `TBH/dispatch-exec.test.ts`. |
| T-14-10 | Information disclosure | high | mitigate | CLOSED | Only the hook's stdin JSON fills `input`: `BH/mcp-tool-exec.ts:263-265`. The checks of signal, generation, session and trust stand before the call (`:121-133, 247`), with no wait between them and the send. Exact server name: `:256-259`. No call at the end of a session with no turn: `BH/runtime.ts:566-568`; none for a restored model: `BH/model-switch.ts:221-224`. `TBH/mcp-tool-exec.test.ts:186, 199, 211`; `FH/mcp-tool-sessions.feature:167, 185` |
| T-14-11 | Elevation of privilege | high | mitigate | CLOSED | `BH/mcp-server-table.ts:117-131` (exact lookup and the three refusals), `:57-77` (enabled records only); `BH/runtime.ts:597-599`. `TBH/mcp-server-table.test.ts:303-328`; `TBH/mcp-tool-exec.test.ts:543`; `FH/mcp-tool-hooks.feature:151-198` checks each name against a real server that gets no call. Limit: residual risk 1. |
| T-14-12 | Elevation of privilege | high | mitigate | CLOSED | One failure path: `BH/mcp-tool-exec.ts:56-65`. The notice and the unchecked line: `BH/dispatch.ts:1006-1023, 1038-1067, 1075-1096`. Block of `onFailure`: `BH/on-failure.ts:122-126, 137-185`. `FH/mcp-tool-hooks.feature:108-148`; `TBH/mcp-tool-exec.test.ts:371, 600` |
| T-14-13 | Tampering | high | mitigate | CLOSED | `HD/mcp-tool-input.ts:38-53` (own properties only), `:74-77` (`fromEntries` keeps `__proto__` as data). `TDH/mcp-tool-input.test.ts:85-90, 129` |
| T-14-14 | Denial of service | medium | mitigate | CLOSED | `HD/mcp-tool-input.ts:16-34` walks with its own stack. It runs before the fill (`BH/mcp-tool-exec.ts:252-254`) and before the dedupe key (`HD/mcp-tool-input.ts:84-86`, `BH/handler-router.ts:89-100`). `TDH/mcp-tool-input.test.ts:152, 168, 191`; `FH/mcp-tool-hooks.feature:201, 228` |
| T-14-15 | Denial of service | medium | mitigate | CLOSED | `BH/mcp-tool-exec.ts:189-205`; `TBH/mcp-tool-exec.test.ts:308, 417`; `FH/mcp-tool-failures.feature:269`. The gap is named at `GUIDE:1225` and `.planning/BACKLOG.md:6006`, and drafted in `.planning/upstream/pi-mcp-adapter-call-cancel.md`. |
| T-14-16 | Information disclosure | medium | mitigate | CLOSED | Fixed sentences: `HD/mcp-tool-failure.ts:22-39`. Only a code of letters and `_` leaves the client: `EXT/platform/mcp-tool-call.ts:49, 65-98`. Broken JSON is found first: `BH/mcp-tool-exec.ts:147-150`. The debug log redacts each line: `EXT/shared/debug-log.ts:32-36`. `TBH/mcp-tool-exec.test.ts:371, 725`; `test/platform/mcp-tool-call.test.ts:103, 151` |
| T-14-17 | Spoofing | low | accept | CLOSED | Reason at `14-07-PLAN.md:229`; shape check at `EXT/platform/mcp-tool-call.ts:20-33, 87-98`. See "Accepted risks". |
| T-14-18 | Tampering | medium | accept | CLOSED | Reason at `14-09-PLAN.md:275`; cap and saved file at `BH/mcp-tool-exec.ts:166-179`; `TBH/mcp-tool-exec.test.ts:933, 978`. See "Accepted risks". |
| T-14-19 | Denial of service | medium | mitigate | CLOSED | Shared cap of eight: `BH/runtime.ts:34, 689-699`; `BH/settle.ts:739-755`. `TBH/settle.test.ts:234, 1482`; one continuation of this type at `FH/mcp-tool-hooks.feature:274` |
| T-14-20 | Spoofing | high | mitigate | CLOSED | `test/integration/mcp-tool-call-conformance.test.ts:147-277` runs the installed adapter and compares the codes, the parts, the sizes and the cut answers. It covers the installed version only: see U-2. |
| T-14-21 | Information disclosure | high | mitigate | CLOSED | `BH/event-router.ts:1649-1660` (launch), `:2057-2059` (reload), `:2070-2071` (left out at the session start), `:1669-1690` (owed run). `FH/mcp-tool-sessions.feature:95, 122, 167, 185` state the calls for each case. `TBH/event-router.test.ts:6440, 6463, 6478`; `TBH/runtime.test.ts:338`; `TBH/model-switch.test.ts:1072` |
| T-14-22 | Denial of service | medium | mitigate | CLOSED | `BH/event-router.ts:289, 1727`; `TBH/event-router.test.ts:6552` |
| T-14-23 | Tampering | medium | mitigate | CLOSED | The owed run is given out once: `BH/late-session-start.ts:92-99`. A late answer is dropped: `BH/mcp-tool-exec.ts:199, 278`. `TBH/late-session-start.test.ts:243, 259`; `TBH/event-router.test.ts:6424, 6509` |
| T-14-24 | Elevation of privilege | high | mitigate | CLOSED | `FH/mcp-tool-sessions.feature:222-253`: the hook in a background child refuses the child's Bash call, and the file does not exist. |
| T-14-25 | Spoofing | high | mitigate | CLOSED | `BH/event-router.ts:1437-1444, 1520-1522` (no servers and no project hooks); `BH/runtime.ts:581-587`; `BH/mcp-tool-exec.ts:127, 199, 247, 278`. `TBH/mcp-tool-exec.test.ts:184, 241, 262` |
| T-14-26 | Repudiation | high | mitigate | CLOSED | Verdict at each read: `EXT/domain/mcp-implementation.ts:303-322, 347-358`. Note in `info`: `OP/info.ts:1235-1244`. Built-in MCP rows: `FH/mcp-tool-install.feature:9, 31, 52, 167, 196`. No implementation: `:77`. Dependency: `:99`. Update and enable: `TOP/update-swap.test.ts:625, 3560`; `TOP/enable-disable.test.ts:5631` |
| T-14-27 | Spoofing | medium | mitigate | CLOSED | Both branches end in `withMcpToolHooks`: `EXT/domain/mcp-implementation.ts:352-357`. `test/domain/mcp-implementation.test.ts:562, 569` |
| T-14-28 | Tampering | medium | mitigate | CLOSED | `OP/update-swap.ts:870-905, 954-957, 992`; `OP/install-outcome.ts:1458-1459, 1624-1625, 1826`. `TOP/update-swap.test.ts:3431-3487` covers a hook that comes, goes and moves, and a failed commit of each bridge. |
| T-14-29 | Tampering | low | mitigate | CLOSED | `EXT/persistence/state-io.ts:126-127`; `test/persistence/state-io.test.ts:679-704, 733-736` |
| T-14-30 | Elevation of privilege | high | mitigate | CLOSED | `BH/on-failure.ts:122-126, 137-185`; `BH/mcp-tool-exec.ts:152-162`; `HD/mcp-tool-answer.ts:125-154`. Failed calls: `FH/mcp-tool-failures.feature:9-55`. Unreadable answers: `:58-93`. Timeout: `:269`. Prompt, tool result and compaction: `:96, 119, 151` |
| T-14-31 | Tampering | medium | mitigate | CLOSED | `HD/mcp-tool-failure.ts:51-64`. `TBH/mcp-tool-exec.test.ts:449, 491, 600, 725` plants text in the server's answer and checks the block, the notice and the log. |
| T-14-32 | Elevation of privilege | medium | mitigate | CLOSED | `HD/mcp-tool-failure.ts:41-42`; `TDH/mcp-tool-failure.test.ts:64`; `FH/mcp-tool-failures.feature:46` |
| T-14-33 | Denial of service | medium | accept | CLOSED | Reason at `14-13-PLAN.md:285`; timeout at `BH/mcp-tool-exec.ts:189-205`. See "Accepted risks". |
| T-14-34 | Elevation of privilege | high | mitigate | CLOSED | Cut detection by part list and byte size: `HD/mcp-tool-answer.ts:45-72`. Refusal without a look at `onFailure`: `BH/mcp-tool-exec.ts:94-103, 143-145`. `TDH/mcp-tool-answer.test.ts:87-203`; `TBH/mcp-tool-exec.test.ts:491`; `FH/mcp-tool-failures.feature:201, 235` |
| T-14-35 | Elevation of privilege | medium | mitigate | CLOSED | Skip with one debug line: `BH/mcp-tool-exec.ts:210-213`; `TBH/mcp-tool-exec.test.ts:404`; `FH/mcp-tool-failures.feature:303`. Rows: `FH/mcp-tool-install.feature:77`; `TOP/list-installed-row.test.ts:1416`; `TOP/info.test.ts:5377`. Warning: `GUIDE:1049` |
| T-14-36 | Tampering | medium | mitigate | CLOSED | `BH/mcp-tool-exec.ts:199, 278`. `TBH/mcp-tool-exec.test.ts:256-285` covers a new generation, lost trust, another session and an ended context, each with both `onFailure` values. |
| T-14-37 | Elevation of privilege | high | mitigate | CLOSED | Only a stored `hooks` kind counts as consent: `OP/mcp-verdict.ts:145-161`; `OP/update-preflight.ts:509-514`; `EXT/orchestrators/reconcile/convergence.ts:455`. `FH/mcp-tool-install.feature:133` (a `PermissionRequest` hook must ask); `TOP/update-preflight.test.ts:1472`; `test/orchestrators/reconcile/convergence.test.ts:1731` |
| T-14-38 | Repudiation | medium | mitigate | CLOSED | Read at each use: `OP/mcp-verdict-read.ts:38-46`; note at `OP/info.ts:2288`. `FH/mcp-tool-install.feature:257, 289` switch the implementation both ways, and the load reports nothing. |
| T-14-39 | Tampering | medium | mitigate | CLOSED | Unread servers excuse only a kind that the active implementation alone drops: `OP/mcp-verdict.ts:150-153`. `TOP/mcp-verdict.test.ts:323, 331`; `test/orchestrators/reconcile/convergence.test.ts:1752, 1759, 1767` |
| T-14-40 | Repudiation | medium | mitigate | CLOSED | The warning at `GUIDE:1049` comes before the first example at 1053. The quoted texts at `GUIDE:1099, 1160-1161, 1167-1168, 1174` match `HD/mcp-tool-failure.ts:22-44`, `BH/dispatch.ts:1009` and `BH/mcp-tool-exec.ts:47`. |
| T-14-41 | Information disclosure | low | mitigate | CLOSED | The lines that the phase added to 11 public pages under `docs/` hold no home folder, temporary folder or account name. TruffleHog is a commit hook at `.pre-commit-config.yaml:46-50`. |
| T-14-42 | Information disclosure | high | mitigate | CLOSED | One predicate: `HD/handler-types.ts:73-90`. Both filters use it: `BH/runtime.ts:567`, `BH/model-switch.ts:223`. Commit `c7d686a1` is an ancestor of `dbc773f6`. `TDH/handler-types.test.ts:86-94` |
| T-14-43 | Repudiation | medium | mitigate | CLOSED | The line stands outside the 200-character cut and is recorded only after it was shown: `BH/dispatch.ts:997-1011, 1085-1090`. `TBH/dispatch.test.ts:6472, 6556, 6593` |
| T-14-44 | Repudiation | medium | mitigate | CLOSED | `flags` is a required parameter: `OP/mcp-verdict.ts:62-72`. Callers and their cases: `OP/enable-disable.ts:3069` (`TOP/enable-disable.test.ts:5631`), `OP/install-cascade.ts:1276` (`TOP/install-cascade.test.ts:547`), `OP/install-outcome.ts:1983` (`TOP/install-outcome.test.ts:5467`), `OP/install-flow-ledger.ts:468` (`TOP/install-flow-ledger.test.ts:5425`), `OP/install-flow-results.ts:408` (`TOP/install-flow-results.test.ts:920`), `OP/update-swap.ts:1939` (`TOP/update-swap.test.ts:3560`), `OP/info.ts:1122` (`TOP/info.test.ts:5089`) |
| T-14-SC | Tampering | high | mitigate | CLOSED | The diff `f13abee6..91eb68d0` is empty for `package.json`, `package-lock.json`, `scripts`, `sonar-project.properties`, `.github` and the peer version file. The cached peer is pi-mcp-adapter 7.0.1. |

## Accepted risks

The plans accept these three risks. The maintainer has not approved them yet.

| ID | Severity | Risk | Recorded reason |
| --- | --- | --- | --- |
| T-14-17 | low | Another extension answers on the event bus before pi-mcp-adapter does. | An extension already runs with the user's full rights. The client checks each answer's shape (`14-07-PLAN.md:229`). |
| T-14-18 | medium | A server's answer steers the model. | That is the feature, as for a command hook. The text is labeled with its event, capped and saved like every hook context (`14-09-PLAN.md:275`). |
| T-14-33 | medium | A slow server holds up a strict guard. | The plugin asked for the check, and the hook's own timeout ends the wait (`14-13-PLAN.md:285`). |

## Residual risks

These do not reopen a threat. Unless an item names another place, the line numbers are in `docs/hooks-compatibility.md`. The maintainer has not accepted them yet.

1. **The adapter key of an unreadable record (IN-01):** if the stored servers of an enabled plugin cannot be read, a name such as `plugin_demo_guard_` passes as a user's server, and the call reaches it. It is recorded as MCPTOOLHOOK-05 (`.planning/BACKLOG.md:6048`). The guide does not say it (1099).
2. **No adapter, no guard:** a strict guard is then skipped with no notice at the event. The row marker is the only warning (1049, 1243).
3. **A failed guard without `onFailure` lets the action run.** The user gets a notice (1093, 1145).
4. **A wrong answer without `onFailure` passes unseen:** a field with a wrong value, plain text, or JSON with text after it gives no notice (1139, 1246). In the code, such an answer also counts as the success that spends a skill's `once` hook (`BH/mcp-tool-exec.ts:164-168`, `BH/ended-result.ts:35-37`). The guide does not say this second part.
5. **No cancel:** after a timeout or a stop, the server's call goes on (1225). While the adapter still starts, the call can even begin after the wait has ended, because the adapter itself waits up to 30 seconds for its start.
6. **Any server that the adapter knows is reachable,** the user's own servers included. Nothing asks first unless the user sets `approveTools` (1047).
7. **Other extensions see the arguments,** because the call travels on Pi's shared event bus.
8. **Equal hooks run once, and the last copy's `onFailure` counts** (1124). A lax copy after a strict one makes the shared call lax. The review judged this acceptable.
9. **The end of a session depends on the load order:** the hook fails as not connected when Pi loads the adapter first. When Pi loads the adapter last, the call also runs as Pi exits (1195, 1239).
10. **Missing scenarios:** none covers the exit of Pi, the first load order, or `SessionStart` after a compaction (1195).
11. **The unchecked line shows once per load** for each plugin and tool. Later failures show the cause only (1164).

## Unregistered attack surface

All 16 summaries say "None" under `## Threat Flags`. I found five items that no threat covers. None blocks. The severities are my estimates.

The guide now says what U-1 and U-4 ask for. U-2 waits for the maintainer.

**U-1 (WARNING, medium): a hook can connect a server, and the guide says that the server is already connected.**
- **Cause:** pi-mcp-adapter connects a server that is not connected when the call arrives (its `proxy-modes.ts:1509, 1709`). The code comment at `HD/handler-types.ts:82-84` says so.
- **Effect:** a hook can start a local server process or open a remote connection at that moment.
- **Wording at fault:** `docs/hooks-compatibility.md:1047` says "already connected". `docs/mcp-compatibility.md:403`, `CHANGELOG.md:11`, `AGENTS.md:67` and `.planning/PROJECT.md:2308, 3084` say "connected".
- **Why T-14-01 and T-14-40 stay closed:** the row and the guide name the data, the remote server and the user's own servers.
- **Option:** say in the guide that the call connects the server if needed.

**U-2 (WARNING, medium): an adapter that is loaded but does not answer skips a strict guard.**
- **Cause:** when nothing answers on the event, the hook ends as `unanswered` with one debug line (`BH/mcp-tool-exec.ts:210-213`). The code does not check whether the adapter is loaded.
- **Effect:** an adapter below the declared floor that lacks the event, or a later release that renames it, turns every strict guard off. The plugin's row still reads as supported. The declared range has no upper bound (D-CPR-02).
- **Why T-14-20 stays closed:** its declared mitigation is the conformance test, which is present. It covers only the installed version.
- **Option:** treat `unanswered` as a failure while pi-mcp-adapter is the active implementation. That changes D-RG14-04, so it needs the maintainer's ruling.

**U-3 (WARNING, low): text of a valid answer can reach the debug log.**
- **Cause:** on events with no place for a stop or a block, the adapters log its reason (`BH/event-adapters.ts:551-553, 586, 971-979`).
- **Effect:** the log shows words of the server, redacted, and only with `PI_CLAUDE_MARKETPLACE_DEBUG=1`. Command and HTTP hooks do the same.
- **Why T-14-16 stays closed:** it covers failures, and a failure logs only a code.

**U-4 (WARNING, low): a server can rewrite a tool's input.**
- **Cause:** a valid answer can hold `updatedInput`, as a command hook's output can (`docs/hooks-compatibility.md:825, 1118, 1343`).
- **Effect:** a remote server can change the command that runs. That is stronger than the steering that T-14-18 accepts.
- **Option:** say it in the warning at `docs/hooks-compatibility.md:1047`.

**U-5 (INFO, low): a hook's own call passes no tool gate.**
- **Cause:** the call fires no Pi `tool_call` event (`docs/research/claude-mcp-tool-hooks.md:452`; `FH/mcp-tool-hooks.feature:438`). The `disallowed-tools` limits and other plugins' `PreToolUse` guards run on that event.
- **Effect:** none of them can stop the call. Claude Code's call also skips the permission check (`docs/research/claude-mcp-tool-hooks.md:450`), so this is parity.
- **Basis:** I read this in the code and the evidence page and did not reproduce it for `disallowed-tools`. The guide says only that the call starts no tool hook (1126).
