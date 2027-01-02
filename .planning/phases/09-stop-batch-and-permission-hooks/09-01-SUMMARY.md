---
phase: 09-stop-batch-and-permission-hooks
plan: "01"
subsystem: hooks
tags: [hooks, permissions, subagents, tool-batch]
requires: [08-hook-input-and-session-output]
provides:
  - Post-tool stops and one PostToolBatch event per model message
  - PermissionRequest at the extension's dialog, permission_prompt and Interrupt
  - Child checks that can wait for slow hooks
affects: [10]
requirements-completed: [PHIO-05, PHIO-08, PHEV-01, PHEV-02, PHEV-09, PHEV-12, PHEV-15, PHRN-11, PHRN-12, PHRN-13, PHRN-14, PHRN-15]
status: complete
---

# Stop, batch, and permission hooks

## Implementation and checks

- ed0c95cfd added batch dispatch, child checks, slow stop support, proxy failure coverage and evidence for the companion gaps. The scripted provider confirmed one request on a stop and retained the result and hook warning for the next prompt.
- 8a813b359 handles post-tool stops, permission questions, delayed notifications, interruptions and deferred calls. It covers mixed tool batches, multiple Edit pairs and nested calls, and uses the public signal to cancel a pending question.
- The review caught path selection on Edit, competing denials, lost terminations, a malformed batch input, permission exit 2, batch model checks and cancellation races. Regression cases cover the corrections. The compatibility guide lists each child event.
- The built-in MCP scenario checks server identity at an extension question. The adapter proxy scenarios cover successful, denied and failed calls.

## Decisions

D-CPL9-01 keeps adapter approval independent. A broker request precedes saved grants and settings and cannot identify a prompt. D-CPL9-02 uses Pi's abort signal after a completed tool. An abort by another extension can look like a user stop. Pi cannot automatically replay a deferred call. D-CPL9-03 permits an early child check and keeps feedback at settlement. The runner exposes neither a model-denial event nor background agent delegation.

## Threat Flags

None -- no security-relevant surface outside the plan's threat model was introduced. The changes preserve other extensions' checks, avoid persistent grants and keep child tool limits.

## Verification

The normal commit hooks passed. The serialized npm run check exited 0 at 8a813b359 on Node v26.15.1. See 09-VALIDATION.md for both profiles and 09-VERIFICATION.md for the roadmap criteria.
