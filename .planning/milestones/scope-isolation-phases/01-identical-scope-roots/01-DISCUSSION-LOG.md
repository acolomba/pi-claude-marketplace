# Phase 1: Identical Scope Roots - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-18
**Phase:** 01-identical-scope-roots
**Areas discussed:** Ownership policy, What the user sees, Load and background work, Reset and recovery

The run was started as `/gsd-autonomous` with the instruction to collect questionable decisions for later review, so no question was put to the operator. Each choice below was made by the run and is listed for review in the untracked dubious-choices log of the run.

---

## Ownership policy

| Option | Description | Selected |
|--------|-------------|----------|
| Refuse writes while shared (A) | Every command that can write either scope refuses until the user separates the roots; reads show the store once. Closest to upstream's one guard (symlink write refusal); house precedent GEN-03. | ✓ |
| One explicit owner (B) | The shared store counts as the user scope; user commands work, project commands refuse. No upstream precedent; a shared `state.json` cannot tell which label installed a record. | |
| Do what Claude Code does (C) | Nothing: both labels act on one store. Keeps the reproduced data loss. | |

**Choice:** A, with uncertain identity treated as shared (fail closed).
**Notes:** Claude Code 2.1.352 probes: no detection; a project uninstall at home disables the user install everywhere (`01-UPSTREAM.md`).

## What the user sees

| Option | Description | Selected |
|--------|-------------|----------|
| Read commands run, rows once under user, one warning | Meets "sees at most one installation" and keeps listing usable. | ✓ |
| Read commands refuse too (as GEN-03 does) | Simpler gate; contradicts success criterion 1. | |

## Load and background work

| Option | Description | Selected |
|--------|-------------|----------|
| Read once as user, skip project with a warning, write nothing | No double load; no autoapply, hold-back, grants rewrite or autoupdate while shared. | ✓ |
| Read once as user and keep user-scope load writers | Keeps autoapply and autoupdate working; inconsistent with refusing user commands. | |

## Reset and recovery

| Option | Description | Selected |
|--------|-------------|----------|
| Reset refuses like every write; guidance names the way out | Protects records when ownership is ambiguous (ISO-05); retry after separating roots. | ✓ |
| Reset exempt (as under GEN-03) | Reset would sweep and rebuild a store both labels claim. | |

## Decided autonomously

[auto] [Detection] — Q: "How are the two roots compared?" → Selected: "realpath, nearest-existing-ancestor walk for a missing leaf, dev/ino when both exist, never a prefix test" (reversible technical — decided autonomously: internal function behind one interface)
[auto] [Detection] — Q: "Where and when does the check run?" → Selected: "async read-only check outside locationsFor, once per command/load/background pass, rechecked before destructive locked steps" (reversible technical — decided autonomously: few local call sites)
[auto] [Detection] — Q: "Does the lock change?" → Selected: "No" (reversible technical — decided autonomously: nothing changes)
[auto] [Tests] — Q: "How is it tested?" → Selected: "cucumber alias, symlink, symlinked-parent, dangling-link scenarios with byte checks, distinct-roots controls, unit tests for identity; harness passes the agent dir unresolved" (reversible technical — decided autonomously: test-only)

## Claude's Discretion

Message wording within the grammar rules, notification kind names, module placement of the identity check.

## Deferred Ideas

- Claude Code's last-record rule for plugin data on uninstall.
- The shared saved workflow directory at home (Phase 2).
