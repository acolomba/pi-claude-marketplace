# Phase 1: Search Index - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-13
**Phase:** 1-Search Index
**Areas discussed:** Library, Role of the index, Index layout, File and stamp, Staying current, Writers, Module layout, Tests

The run was autonomous (`/gsd-autonomous`). The operator asked for no prompts and for a log of the questionable decisions, so "User's choice" below reads "decided by the run" and each entry names its ID in `.planning/DUBIOUS-CHOICES.md`.

---

## Library

| Option | Description | Selected |
|--------|-------------|----------|
| MiniSearch `^7.2.0` | TypeScript, MIT, no dependencies, saves and loads an index; the brief's proposal | ✓ |
| A plain scan, no library | 10 times faster per query in the measurement, no index file; contradicts the operator's decision of 2026-12-13 | |
| FlexSearch, Fuse.js, Orama, uFuzzy | Fuzzy or heavier; none ranks by the operator's two rules | |

**User's choice:** decided by the run: MiniSearch, because the operator decided on an established library (P1-DC-01, P1-DC-03).
**Notes:** A push notification told the operator about the measurement. The design keeps removal cheap.

---

## Role of the index

| Option | Description | Selected |
|--------|-------------|----------|
| Rank by MiniSearch score with field boosts | The brief's spike: four fields, boosts 8, 2, 2, 0.5 | |
| Candidate filter, text decides | The index may return too many plugins, never too few; Phase 2 checks and ranks from the text | ✓ |

**User's choice:** decided by the run: candidate filter (P1-DC-02).
**Notes:** Measured: a description match scored 22.2 against 13.3 for a name match inside a word, and scores of two indexes of different sizes did not compare (9.6 against 23.3).

---

## Index layout

| Option | Description | Selected |
|--------|-------------|----------|
| Two fields, word endings of 2 or more characters | Short words skip the index; a word over 64 characters is not expanded and its plugin is always a candidate | ✓ |
| Two fields, endings of 1 or more characters | No special case, but a one-letter query took 259 ms on 5,000 plugins | |
| Four fields as in the spike | The plain fields only serve scoring | |

**User's choice:** decided by the run (P1-DC-09).

---

## File and stamp

| Option | Description | Selected |
|--------|-------------|----------|
| `cache/search/<marketplace>.json`, `schemaVersion` plus catalog size and modification time | Beside the completion cache; `reset` already clears it | ✓ |
| A new directory at the extension root | A new directory to document and to sweep | |
| Stamp with a content hash | Reads the whole catalog on every search | |

**User's choice:** decided by the run (P1-DC-06, P1-DC-10).

---

## Staying current

| Option | Description | Selected |
|--------|-------------|----------|
| Memory, then file, then rebuild; memory trusted while the stamp is equal | One stat per marketplace per search | ✓ |
| Also check that the file exists on a memory hit | One more stat; rewrites a file deleted by hand | |

**User's choice:** decided by the run (P1-DC-07, P1-DC-08).

---

## Writers

| Option | Description | Selected |
|--------|-------------|----------|
| Build at `add`, build at `update` when the catalog changed, delete at `remove` and `reset` | The places where the completion cache is dropped today | ✓ |
| Delete only, and let the next search build | Simpler, but the roadmap's success criteria ask for a file after `add` | |
| Build on every `update` | About 280 ms per marketplace in each background autoupdate | |

**User's choice:** decided by the run (P1-DC-14).

---

## Module layout

| Option | Description | Selected |
|--------|-------------|----------|
| `domain/search-index.ts` and `persistence/search-index-io.ts`, one process-wide store | No callback, few call-site changes | ✓ |
| `shared/`, beside the completion cache, with a rebuild callback | `shared/` cannot import the catalog reader | |
| A store object passed like `completionCache` | Dozens of files and tests change | |

**User's choice:** decided by the run (P1-DC-05, P1-DC-13).

---

## Tests

| Option | Description | Selected |
|--------|-------------|----------|
| Unit tests only in this phase | No user can see the index before `search` exists | ✓ |
| A cucumber scenario that inspects the index file | Tests a file, not a behavior | |

**User's choice:** decided by the run (P1-DC-15).

## Claude's Discretion

Names, the exact envelope shape, how MiniSearch receives the word rules, and the plan decomposition.

## Deferred Ideas

The text check and the rank classes (Phase 2), the time budget (Phase 3), and the codebase documents (Phase 4).
