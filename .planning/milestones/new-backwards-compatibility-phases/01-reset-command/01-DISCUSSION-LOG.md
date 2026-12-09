# Phase 1: Reset Command - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-05
**Phase:** 01-reset-command
**Areas discussed:** Command surface and output, Removal set and identification, Rebuild path and safety

The user ran `/gsd-autonomous` and asked for every decision to be taken autonomously, with questionable ones collected for later review. No question was put to the user.

---

## Command surface and output

| Option | Description | Selected |
|--------|-------------|----------|
| No confirmation | Runs as typed, like uninstall and apply | ✓ |
| Confirm in tui | Prompt before the sweep; json/rpc need a flag | |

| Option | Description | Selected |
|--------|-------------|----------|
| Rows for declared items only | Literal RST-07 | |
| Declared rows plus removed rows | The user also sees what disappeared | ✓ |

**RST-04:** no typed option values exist (D-PG10-04 step 1, D-PG10-23); `--keep-data` keeps `<extensionRoot>/data/` only.

## Removal set and identification

| Option | Description | Selected |
|--------|-------------|----------|
| Sweep by ownership marker and extension root | Works when records are inconsistent | ✓ |
| Per-record uninstall loop | Reuses uninstall; breaks on bad records | |

| Option | Description | Selected |
|--------|-------------|----------|
| Unreadable state refuses | Fail closed; workflow names unknown | ✓ |
| Proceed without workflow removal, warn | Remedy for corrupt state, leaves envelopes | |

## Rebuild path and safety

| Option | Description | Selected |
|--------|-------------|----------|
| Lock for the sweep, apply's own locks for the rebuild | No nested guard; empty state between converges | ✓ |
| One lock for both | Needs guard-free variants of every apply step | |

## Decided autonomously

[auto] [Module layout] — Q: "Where does the reset module live?" → Selected: "orchestrators/reset/ plus edge/handlers/plugin/reset.ts" (reversible technical — decided autonomously: a rename within orchestrators/)
[auto] [Module layout] — Q: "NETWORK_SEAMS / BLOCK C membership" → Selected: "only if needed; prefer injected deps" (reversible technical — decided autonomously: one-line list change)
[auto] [Surface] — Q: "Flag parsing" → Selected: "reuse flag-catalog; other tokens are usage errors" (reversible technical — decided autonomously: handler-local)
[auto] [Surface] — Q: "Help and completions" → Selected: "add reset with its flags" (reversible technical — decided autonomously: text-only)
[auto] [Tests] — Q: "Behavioral coverage" → Selected: "features/plugin/reset.feature per criterion" (reversible technical — decided autonomously: test files are local)
[auto] [Built-in MCP] — Q: "Removal of built-in registrations" → Selected: "existing resync after sweep and rebuild" (reversible technical — decided autonomously: reuses a seam)

## Claude's Discretion

Message type names and grammar; sweep module split; plan decomposition for maximum parallelism.

## Deferred Ideas

Earlier-release leftovers and the no-config scope (Phase 2); typed option values (USRCFG-01).
