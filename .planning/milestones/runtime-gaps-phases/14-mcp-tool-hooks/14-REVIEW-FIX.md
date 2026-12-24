---
phase: 14-mcp-tool-hooks
fixed_at: 2026-12-23T21:54:07Z
review_path: .planning/phases/14-mcp-tool-hooks/14-REVIEW.md
iteration: 1
findings_in_scope: 1
fixed: 1
skipped: 0
status: all_fixed
---

# Phase 14: Code Review Fix Report

One commit, `f9f6138e`, fixes WR-01. The commit hook passed on its nine files. IN-01 was out of scope and stays as it is.

## Fixed

### WR-01: A denial beside a resource is lost with no sign when the whole result is over 16 KiB

`mcpAnswerText` in `domain/components/hooks/mcp-tool-answer.ts` now reads `details.mcpResult.contentSummary`, the adapter's list of the server's own parts. Only the parts of the type `text` and `image` count. The test for a text that starts with `structuredContent:` is gone, so such a text of the server counts too.

The answer is a cut one, which `PreToolUse` refuses, in these cases:

- The adapter gave no list, or no result of the server at all.
- The list ends with `omitted`, because the answer has more than 20 parts.
- The size of a text in `content` is not the size in the list.

The last case goes beyond the finding. In pi-mcp-adapter 7.0.1, `transformMcpContent` makes exactly one part of each original part, in the same order, and a structured result comes last. One case changes a text: for a tool with its own UI, the adapter adds a sentence to the last text. That sentence would hide a denial in the same way. The size check finds it, and also a later adapter that makes several parts of one.

The new scenario "A guard's denial beside a large resource refuses the Bash call" in `features/hook/mcp-tool-failures.feature` runs the real adapter. On the old code it failed with `bash returned: (no output)`. Eleven new unit cases failed first too.

The conformance test in `test/integration/` now compares the adapter's list and the text that a hook reads from it, for each answer. With `bytes` renamed to `size` in the cached adapter, it failed. The cached file was then restored.

## Accepted

### IN-01: The adapter key of a plugin whose servers cannot be read still reaches its server

Accepted as a documented limit. The 14-04 summary records it, and the review calls that acceptable. No code changed.

## Verification

All checks ran in the checkout of `features/runtime-gaps`, not in a separate worktree. Each exited with 0: the unit tests of the three changed modules, direct coverage of `mcp-tool-answer.ts` and `mcp-tool-exec.ts`, `typecheck`, `lint`, `fallow`, `check:features`, the 33 scenarios of `mcp-tool-failures.feature` and `mcp-tool-hooks.feature` under the `adapter` profile, and `mcp-tool-call-conformance.test.ts`. The full `npm run check` was not run.
