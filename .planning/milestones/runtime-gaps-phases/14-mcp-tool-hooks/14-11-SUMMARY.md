---
phase: 14-mcp-tool-hooks
plan: "11"
subsystem: testing
tags: [mcp_tool, pi-mcp-adapter, peer-conformance, integration]
requires:
  - phase: 14-mcp-tool-hooks
    provides: callMcpTool, the one client of pi-mcp-adapter's tool call event, and the stub server's scripted answers
provides:
  - A conformance test of the adapter's tool call event against the installed package in a real Pi
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [A probe extension that reports each answer of a peer as a row, which the test compares whole]
key-files:
  created:
    - test/integration/mcp-tool-call-conformance.test.ts
    - test/integration/mcp-tool-call-probe.ts
  modified: []
key-decisions: []
requirements-completed: []
actuals:
  tokens: 2744
  tasks: 1
  commits: 1
plan_head_before: 2fb450ab4e30ca3605dfe68188af2942155831b3
plan_head_after: c7617907a04e5847aed4e940463453fe23215439
duration: 26min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 11: The adapter's contract against the real package Summary

One integration test now runs `callMcpTool` against the installed pi-mcp-adapter in a real Pi and compares ten answers. A release of the adapter that changes the event, a code or the shape of a result turns it red.

## What was built

- `mcp-tool-call-probe.ts` is a Pi extension that calls through `callMcpTool` at `session_start`, at `resources_discover`, and from its command. The command appends one custom entry with a row for each call.
- `mcp-tool-call-conformance.test.ts` starts one Pi in RPC mode in a sandbox of its own, with the probe before the adapter and three local stdio servers of the user. It compares all ten rows with one `assert.deepStrictEqual`.
- The adapter comes from the peer cache through `resolveCompanion`. No file names its version. The weekly job that writes the newest version to `optional-peer-suite-versions.json` runs the same test.
- The one wait has a limit of 180 seconds, which covers Pi's start on a busy machine. There is no sleep. The test took 10 to 19 seconds while other work kept the load average at 12 to 19.

## Rows

| Row | Answer |
| --- | --- |
| `session_start`, adapter loaded last | failed, `not-connected`, `no_session` |
| `resources_discover` | a result, raw text `echo:load` |
| a server that exits | failed, `not-connected`, `server_backoff` |
| an error result | failed, `tool-error`, `tool_error` |
| an unknown server | failed, `not-connected`, `server_not_found` |
| an unknown tool | failed, `call-failed`, `tool_not_found` |
| 16,000 characters | the raw list has the whole text |
| 17,000 characters | no raw list, the whole text in `content`, no output guard |
| 60,000 characters | no raw list, a short notice in `content`, the output guard |
| `image` | a raw text part and a raw image part |

## Differences from the research

No row differs in its kind, cause, code or shape. So `platform/mcp-tool-call.ts` and its unit test did not change.

One detail for plan 14-16: `docs/research/claude-mcp-tool-hooks.md` gives the notice for 60,000 characters as 248 characters. Here it had 252. The notice names the path of the adapter's temporary file, so its length depends on the machine. The page should say "a short notice" and give no count.

For plan 14-09: the last text part of the `image` answer's `content` is a part of its own that starts with `structuredContent:` and a line break, as the research says. The test pins that part too.

## Task commits

1. `c7617907` test(hooks): check the MCP tool call against pi-mcp-adapter

## First failure

The client already existed, so the test passed once its expected rows were in place. To see it fail, the channel in `platform/mcp-tool-call.ts` was changed to `pi-mcp-adapter:runtime-tool-call:v2` in the working tree and put back afterwards. The test ended with exit code 1, and all ten rows were `unanswered`. It starts:

```text
✖ D-RG14-01: the installed pi-mcp-adapter answers each call as the client reads it (15172.851727ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    [
      {
  +     kind: 'unanswered',
  -     cause: 'not-connected',
  -     code: 'no_session',
  -     kind: 'failed',
        name: 'session_start'
      },
      {
  +     kind: 'unanswered',
  -     content: [
  -       {
  -         length: 9,
  -         start: 'echo:load'
  -       }
  -     ],
```

## Verification

Node v26.15.1, Pi 1.9.1, pi-mcp-adapter 7.0.1 from the peer cache. The plan's command ran as one chain and exited with 0: the test and 33 unit cases, direct coverage of `mcp-tool-call.ts`, `typecheck`, `lint` and `fallow`. A first run of the chain exited with 1 on two lint errors in the new files, which were then fixed.

After each run, no stub server ran and no sandbox was left in the temporary folder.

The commit hook ran `npm run check:commit`. The full `npm run check` and the behavioral tests were not run here. The test was not run with a newer adapter or with another Node version.

## Deviations from Plan

**1. The probe loads in place of the real extension**

The Pi loads the probe and the adapter, and not this extension. The test needs only the client, which the probe imports, and the start is shorter. The order that matters, a caller before the adapter, is the same.

**2. The test holds the calls, and the command gets them as JSON**

Eight of the ten calls stand in the test beside their expected rows. The probe has only the two calls of its event handlers.

**3. Two texts of the adapter are compared by what they are, not word for word**

The notice for 60,000 characters counts as "a short notice" when it has under 1,000 characters and does not start with the server's text. The structured content counts by its first line. The adapter can word both as it likes, and the weekly job must not fail on that. The rest of each row is compared whole.

**4. The optional peers were copied, not installed**

The worktree had no `node_modules/.cache/optional-peers`. It was copied from the coordinator's checkout. Nothing was downloaded, and git ignores the folder.

## Known Stubs

None.

## Known limit

The adapter itself gives up on its start after 30 seconds. On a machine that needs longer to start three small Node processes, the row for `resources_discover` would read `still_starting`. No limit of the test can change that.

## Threat Flags

None -- the plan adds test code only. T-14-20 is covered by the comparison of each code and shape, and T-14-SC by the local peer cache.

## Self-Check: PASSED

Both files exist, and `c7617907` is an ancestor of `HEAD`.
