# Phase 2: Shared Workflow Directories - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-18
**Phase:** 2-shared-workflow-directories
**Areas discussed:** Policy for a shared saved directory, Ownership of a name, What the user sees and recovery, Concurrency and placement

Run autonomously (`/gsd-autonomous`): every hard-to-reverse and preference question was decided by the orchestrator and logged for operator review in the untracked review file (entries P2-DC-01..). Full analysis: `02-UPSTREAM.md`.

---

## Policy for a shared saved directory

| Option | Description | Selected |
|--------|-------------|----------|
| Refuse workflow-placing project operations, no write | Same shape as Phase 1; plugins without workflows still install at home | ✓ |
| Install without the workflows, with a note | "Install and warn" pattern the project avoids | |
| Redirect into the engine's `projects/<key>/saved` | Collides with RST-05 legacy remover; key hashes the cwd string; amends D-LOC-01 | |

**Choice:** refuse; gate per operation, not per command; user scope unrestricted beyond ownership; identity via `directoryIdentity`, uncertain fails closed.

## Ownership of a name

| Option | Description | Selected |
|--------|-------------|----------|
| Recorded name + no claim in the other scope's state.json | Read-only cross-scope read, no schema change | ✓ |
| Recorded content hash | Needs a state schema/generation change | |
| Marker inside the envelope | Changes bytes in the engine's directory | |

Re-enable vs other scope's placement: refuse the whole enable (selected) / drop the name with a warning / keep a false claim (rejected).
Double claims: neither scope unlinks or displaces; removal drops only its own claim (selected) / tie-break by hash / refuse.
Fresh occupied install: keep whole-install refusal incl. `--partial`, typed row (selected) / partial install without the workflow.

## What the user sees and recovery

| Option | Description | Selected |
|--------|-------------|----------|
| Refusal row + load warning only for existing placed project workflows + `info` | Quiet for users with no project workflows | ✓ |
| Warning on every load at home | Noisy | |

Way out: `--scope user` or run Pi from the project folder; no `PI_CODING_AGENT_DIR` recommendation (selected) / offer it with a warning.
Earlier-release global project workflows: leave in place and warn (selected) / auto-move (one-way).

## Decided autonomously

[auto] [Concurrency] — Q: "Close the exists-then-rename race?" → Selected: "link or COPYFILE_EXCL publish, no cross-scope lock" (reversible technical — decided autonomously: inside the bridge)
[auto] [Concurrency] — Q: "Update displace-then-place when shared?" → Selected: "yes, after filtering foreign or doubly claimed names" (reversible technical — decided autonomously: internal filtering)
[auto] [Placement] — Q: "Where is the relation computed?" → Selected: "workflowDirsRelation(cwd) beside persistence/scope-roots.ts, passed through contexts, rechecked under the lock" (reversible technical — decided autonomously: module layout)
[auto] [Tests] — Q: "Test strategy?" → Selected: "failing-first cucumber at home with the variable unset, both orders, lifecycle, seeded double claims, distinct controls; unit tests for the relation" (reversible technical — decided autonomously: test-only)

## Claude's Discretion

Notification kind names and their split.

## Deferred Ideas

Redirect into `projects/<key>/saved`; engine plugin-root source; hand-saved workflows; same plugin name across marketplaces; engines below 3.15.0.
