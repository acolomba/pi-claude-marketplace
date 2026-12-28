---
phase: 05-secrets-in-mcp-servers
review: the maintainer's answer on AR-05-13
part: G
status: complete
fixed: [AR-05-13 (1), AR-05-13 (2), AR-05-13 (3), AR-05-13 (4), AR-05-13 (5), AR-05-13 (6), HOOKODDNAME-01]
documented: [the rest of each case, with a way out]
skipped: [HOOKDASHKEY-01]
commits: 2
base: 48e2972bda165681d3fde2fd5543794819b16bbd
---

# Phase 5: Fixes of part G, the calls that a hook could miss

All six cases are closed for a server in memory, with one mechanism. pi-mcp-adapter sends an approval request just before each call, and the request names the server and the tool's own name. The `PreToolUse` hooks that did not run for the call yet now run at that moment and can deny it.

## Why one mechanism and not six name rules

`tool-approval.ts` of pi-mcp-adapter 7.0.1 emits `pi-mcp-adapter:tool-approval-request` on Pi's event bus in `requestBrokerApproval`. `ensureToolCallApproved` calls it first, before it looks at `approveTools`, so the request comes for every call: from a direct tool, from a proxy, from `pi-mcp-adapter:runtime-tool-call:v1`, and from the page of an MCP app. The first extension that claims a request answers it, and the answer can be a denial with a reason. So nothing about the tool has to be guessed.

`platform/mcp-approval.ts` reads the request, `bridges/hooks/open-calls.ts` keeps which hooks ran for which open call, and `reachedToolCheckFor` in `bridges/hooks/dispatch.ts` runs the others.

The commits are `ccc2a5b1` (code, scenarios, and tests) and `4d05e274` (documents).

## Each case

| Case | Result | Test that failed before |
| --- | --- | --- |
| 1. A tool whose own name starts with the full name of another server | Closed | Scenario and unit case |
| 2. A `-` in a name with more than six `_`, or in a cut name | Closed. The number of tested spellings did not grow | Scenario and unit case |
| 3. Other characters in the tool's own name | Closed, also for a server with an entry up to 64 characters (HOOKODDNAME-01) | 2 scenarios, unit cases, and 4 conformance cases |
| 4. Another extension sends the call over the adapter's event | Closed. The first estimate was wrong: the adapter asks for approval of this call too | Scenario and unit case |
| 5. Pi still lists a tool of a server that is off | Closed | Unit case only, see below |
| 6. `(?!get_).*` and a tool `get-issue` | Closed. The request gives the real name | Scenario and unit case |

The scenarios are in `features/hook/mcp-reached-tools.feature`, and the unit cases are in `test/bridges/hooks/dispatch.test.ts`.

The order of the adapter for a call through `mcp` with no `server` (`executeCall` in `proxy-modes.ts`): the displayed name on each enabled server, then the tool's own name on each server, then the longest server prefix, then a looser match. Only the adapter knows the tools of each server, so the target is not certain from outside. The hooks of the server that the text names still run first, as before.

Case 5 has no scenario, because this harness cannot build it. `/mcp-adapter disable` works only after `/reload`, and then Pi does not list the tool anymore. The hooks then run for every server in memory and already stop the call, which a run in real Pi showed. Pi keeps an old name only when a server changes its tool list while the tools are frozen, and the stub server cannot do that.

## New cases in which a hook runs for a call that is meant for another tool

There is none for `PreToolUse`: the check runs only the hooks that select the tool that the call reaches. These calls run hooks that did not run before, and they are meant for that tool: a call from another extension, and a call from the page of an MCP app. A `PostToolUse` hook is tested with the tool's own name beside the name in Pi, so it runs for each name that selects the tool.

One case runs a hook a second time: Pi or the adapter makes several calls at once, and the arguments that reach the server fit none of them. Then the check runs the hook again.

## New text for AR-05-13

> A `PreToolUse` hook can miss a call to a server without an entry only when another extension answers pi-mcp-adapter's approval requests first, so that the check just before the call does not run. Then the six cases of the first text apply again. A hook with `*` still runs for each call that the model makes. At that check, a hook can deny the call, but it cannot change its input, and `continue: false` does not end the turn. `PostToolUse` and `PostToolUseFailure` hooks do not run for a call from another extension or from the page of an MCP app, and a `PostToolUseFailure` pattern can miss a direct call, because a failed result does not give the tool's own name. For a direct call, a script must accept `_` for `-`. All of this is in `docs/hooks-compatibility.md`, "Calls that a hook can miss".

For a server with an entry, these gaps are older than the milestone and stay: no hook runs for a call from another extension or from a page, or for a call that stays inside the proxy. A full name does not match a tool whose name is over 64 characters and holds a character such as `/`, because the adapter's hash covers the own name, which Claude Code's name does not hold.

## Evidence

| Check | Result |
| --- | --- |
| `features/hook/*.feature`, profile `adapter`, in parts | 834 scenarios passed |
| `features/hook/*.feature`, profile `builtin` | 27 scenarios passed |
| `features/skill/run-tool-limits.feature` | 48 passed (`adapter`), 2 passed (`builtin`) |
| `secrets.feature`, `subagent-child.feature`, `tool-results.feature`, profile `adapter` | 51, 39, and 9 scenarios passed |
| Three adapter conformance files under `test/integration/` | 65 cases passed |
| `npm run check:static` and `npm run test:unpaired`, after the first commit | Passed |
| Direct coverage of the 8 changed source files | 100% each |

`npm run check` was not run as a whole, and neither were the other integration tests. The end of the phase runs them.

Each of the 7 scenarios failed without the change, because the guarded call reached the stub server or its input did not stop it. With the check switched off, 13 of the new cases in `dispatch.test.ts` failed.

## Deviations

- Files outside the list were changed: `platform/mcp-approval.ts` and `platform/mcp-tool-call.ts`, because names of adapter events stand only in `platform/`, their tests, `test/integration/adapter-tool-name-conformance.test.ts`, `features/lib/` and `features/step_definitions/hook/` for an extension that sends the event, `.planning/BACKLOG.md`, `COVERAGE.md` of this phase, and `CHANGELOG.md`.
- `COVERAGE.md` said OPT-OUT for the approval request, because the extension decided no call. The row now says INTEGRATE.
- `CHANGELOG.md` has one line about HOOKODDNAME-01, because users of the released version see that change.
- `05-SECURITY.md` was not changed. The new text for AR-05-13 stands above.
- `.planning/codebase/ARCHITECTURE.md` does not name the two new modules yet.

## Questionable decisions

1. The extension now answers approval requests. It claims a request only when a hook has to run, and it passes the request on to the next extension and to `approveTools` when no hook denies the call. The alternative is better name rules, but these leave cases 4 and 6 open. To go back, remove one subscription in `event-router.ts`.
2. Hooks now run for calls that the model did not make, from another extension or from a page. Claude Code has no such calls. A guard on a tool that a second way can pass is the worse error. To leave them out, test `isToolCall`.
3. The calls of the extension's own `mcp_tool` hooks run no hook, so that no hook starts itself.
4. A changed input stops the call at the check, also when the hook only changes a detail. The adapter gives no way to change the arguments. The message says how to repeat the call.
5. When two parallel calls have the same arguments, the hooks that ran for either one count for both.
6. For a tool of a server with an entry such as `get/it`, a hook now reads `get_it` in `tool_name`, as in Claude Code. A script that compares `get/it` must change. A matcher with `get/it` still works.
7. No `PostToolUse` hook runs for a direct call to a server in memory that was refused before the tool ran, as for a call through a proxy.

## Threat Flags

| Flag | File | Description |
| --- | --- | --- |
| threat_flag: event listener | `extensions/pi-claude-marketplace/platform/mcp-approval.ts` | The extension reads and can answer pi-mcp-adapter's approval requests. The request is checked against a schema, a check that throws denies the call, and the extension never approves a call itself |

## After the review

A code review and a security audit of `ccc2a5b1` found twelve points. All are fixed in `c607b119` (code, tests, and one scenario) and in the commit of documents that holds this section.

| Point | What changed | Evidence |
| --- | --- | --- |
| 1. The mark of an own call lived too long | The mark holds `{ live }` and ends when `callMcpTool` settles. A call is own only while it is live and has the origin `script` | New scenario in `mcp-reached-tools.feature`, 8 unit cases, a conformance test, and the auditor's page probe |
| 2. A claim after an `await` was accepted | A claim counts only while the event runs, also for an extension that loaded first | 2 unit cases. In the probe, the adapter now asks its `approveTools` question |
| 3. A hook counted before it answered | A call counts only after its hooks let it pass | Unit cases in `open-calls.test.ts` and `dispatch.test.ts`, and the race probe |
| 4. The denial of a later extension was lost | The wrapper goes onto the request before the claim. If that fails, nothing is claimed. A stopped call asks no further extension | 4 unit cases and the probe: the denial stays |
| 5. The id could be that of another tool's call | A call that shows the tool comes first, then a call of a proxy that can reach it, then the request's id | 6 unit cases |
| 6. Arguments were read late | A copy is taken when the hooks let the call pass. Over 10,000 values or 256 levels there is no copy, and the hooks run again | 6 unit cases |
| 7. A page got the reason of a denial | A page and another extension get a plain denial. The user reads the reason as a hook notice | 2 unit cases for the denial, 4 for the notice, and the new scenario |
| 8. An unknown request left no trace | One debug line, and `test/integration/mcp-approval-conformance.test.ts` | 3 unit cases and the conformance test |
| 9. `duration_ms` held the hooks at the check | The time of the check moves the start mark of the call and of the call that it issued | 2 unit cases |
| 10. The line in the changelog | It names the `_` in `tool_name` and the limit of 64 characters | `CHANGELOG.md` |
| 11. The document | The spellings of `tool_name`, the limits of `*`, the calls of `mcp_tool` hooks, and what a page sees | `docs/hooks-compatibility.md` |
| 12. The codebase documents and D-PO5-04 | Both new modules are named, and the changed rules stand in the row | `ARCHITECTURE.md`, `STRUCTURE.md`, `PROJECT.md` |

Each new test case for a changed rule failed on the old code, and so did the scenario: the late call reached the stub server. The cases that only pin what already held, such as the order of several checks, passed before too. The cases in `open-calls.test.ts` use a new interface, so they cannot run on the old code. The cases in `dispatch.test.ts` show the same rules there.

The origin of an own call was read in the source of pi-mcp-adapter 7.0.1. The handler of `pi-mcp-adapter:runtime-tool-call:v1` in `index.ts` is the only code that gives `script`, and it gives it for each call, also for a tool that reads a resource. The conformance test holds this: a call through `callMcpTool` is not checked, and the same call from another extension is.

### A red test that the first commit left

`test/index.test.ts` failed on the base with 86 of 117 cases, because its strict event bus did not know the new subscription. The hook of `ccc2a5b1` ran only the staged pairs, so it did not show this. The bus now states the subscription, and all pairs passed in the hook of `c607b119`.

### Runs

| Check | Result |
| --- | --- |
| `features/hook/*.feature`, profile `adapter`, in 12 parts of under a minute each | 835 scenarios passed |
| `features/hook/*.feature`, profile `builtin` | 27 scenarios passed |
| `npm run check:commit` in the hook, with every source-test pair | Passed |
| `npm run test:integration` | Passed |

The other feature files were not run. The end of the phase runs them.

### What stays

- Another extension that answers the request first ends the check, and so does one that freezes the request. One debug line tells it.
- The result of a call that another extension or a page makes reaches no `PostToolUse` hook.
- When two calls with equal arguments have both passed their hooks, the hooks of either one count for both.
- A page still reads that the call was blocked, with the names of the server and the tool. These are the adapter's own words.
- No scenario opens a page of an MCP app, because the stub servers have none. The scenario for point 1 starts late work from an own call. A page is covered by the unit cases and by the auditor's probe against the real adapter.

### Questionable decisions after the review

1. A call of another extension gets no reason, as a page gets none. pi-mcp-adapter does not pass the reason on to it, so nothing is lost today, and a later release cannot start to show it. To give it back, let `TOOL_CALL_ORIGINS` hold `script`.
2. With a request that cannot be changed, no hook judges the call. A claim with no wrapper would keep the hook's denial and lose the denial of the next extension. The task asked for this choice.
3. To refuse a late claim of an extension that loaded first, the listener marks its asynchronous context with `AsyncLocalStorage.enterWith`. A microtask alone comes too late for it. The mark holds only the id of the request.
4. The limit of 10,000 values is a guess and not a measurement. Over it, a hook runs twice for one call, which is the safe side.
5. The user reads a reason for each refused call of another extension. An extension that repeats a refused call repeats the notice.

### Threat Flags after the review

None -- the fixes add no surface. The user now reads the reason of a denied call from another extension or a page, through the hook notice that other hooks use.

## After the second audit

The auditor ran the probes again. T-05-73 to T-05-79 are closed. One new weakness came from `enterWith`: a claim that does not find the request's id was refused, so the denial of a permission extension was lost when its listener has a context of its own, or when it sends a request itself before it claims (T-05-84). A claim in `process.nextTick` could also count when no microtask sent the request.

A doubtful claim can now only make the answer stricter: a denial counts, and a permission counts as no answer, so pi-mcp-adapter follows its own rules. A tick or a microtask ends the emit, whichever comes first. The cases in `test/platform/mcp-approval.test.ts` fail without the change. The document now also names the limit of 256 levels and a request that another extension made read-only.
