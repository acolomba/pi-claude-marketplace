# Project Research Summary

**Project:** pi-claude-marketplace · Scope Isolation · 2026-12-17
**Baseline:** `59fdfaca`, Node 26.15.0, Pi 1.9.1, Linux
**Confidence:** HIGH for the reproduced failures, MEDIUM for coverage across platforms and entry points.

## Executive Summary

One installation can have two scope labels when the agent directory and
project `.pi` resolve to the same directory. A project uninstall removed
a user installation, even for a skills-only plugin. A shared lock prevents
simultaneous writes but leaves the ownership question open.

At home with `PI_CODING_AGENT_DIR` unset, the roots are different. Only
the saved workflow directory coincides. A fresh second install refused
the occupied name in either order, including a project retry with
`--partial`. Re-enabling a disabled installation bypassed that protection.
Compare the roots and saved directories separately. Discuss the response
to each case with the operator before changing policy or paths.

## Key Findings

- [Stack](STACK.md). Existing Node filesystem APIs suffice for identity
  checks. A symlinked parent can hide an alias before either leaf exists.
  Distinguish a missing leaf from a broken link or denied lookup. Keep
  containment checks and the current lock.
- [Features](FEATURES.md). A scope label should identify an independent
  installation. Preserve two genuine installations of the same plugin.
  The engine can discover the first project workflow installed at home
  as a user workflow elsewhere, even without a name conflict.
- [Architecture](ARCHITECTURE.md). Use the actual working directory.
  Cover explicit commands, automatic apply, background updates and reset.
  The workflow bridge treats a retained name as evidence of ownership.
- [Pitfalls](PITFALLS.md). Trust settings cannot establish directory
  ownership. Explicitly setting the agent path to `~/.pi/agent` leaves
  plugin state in place but changes user workflow discovery. Treat such
  an override as a compatibility risk.

### Confirmed overwrite and deletion

The offline Pi RPC probe used a disposable `HOME` as the working directory,
with the agent override unset. A local path marketplace named `lab`
provided `demo/workflows/check.js`. The table shows the script inside
`~/.pi/workflows/saved/demo:check.json` after each command. The engine was
absent from this install probe. Its discovery behavior was checked separately.

| Fixture version | Command | Saved script |
| --- | --- | --- |
| 1.0.0 | `/claude:plugin marketplace add <fixture> --scope user` | Absent |
| 1.0.0 | `/claude:plugin install demo@lab --scope user` | `return "1";` |
| 1.0.0 | `/claude:plugin disable demo@lab --scope user` | Absent |
| 2.0.0 | `/claude:plugin install demo@lab --scope project` | `return "2";` |
| 1.0.0 | `/claude:plugin enable demo@lab --scope user` | `return "1";` |
| 1.0.0 | `/claude:plugin uninstall demo@lab --scope user` | Absent |

The probe changed the manifest and script in the fixture at each version
change. After removal, `/claude:plugin list` still reported the project
installation at 2.0.0. The failure required no concurrent operations.

## Implications for Roadmap

### Phase 1 — Identical scope roots

Protect the store first because the risk affects every component. Exercise
direct and symlink aliases, including missing leaves. Check listing,
scoped writes, recovery and both reset modes against existing records.
Keep distinct roots working, including the nested default roots at home.
Discuss refusal and recovery guidance versus selecting an explicit owner.

### Phase 2 — Shared workflow paths

Use the identity checks from Phase 1 to assess saved directories even
when the stores differ. Test the sequence above, both fresh install orders,
update, rollback, uninstall and reset. Assert file contents and ownership
after each operation. Verify discovery from home and another project.
Discuss how to protect existing files and prevent new project workflows
from becoming globally visible under D-LOC-01.

### Research Flags

Phase 1 needs checks of automatic operations under both trust decisions
and of uncertain directory identity. Phase 2 needs a two-process test of
the interval between checking occupancy and publishing. That race remains
a hypothesis. Add Cucumber coverage for visible behavior in each phase.

## Confidence Assessment

| Area | Confidence | Evidence and gaps |
| --- | --- | --- |
| Stack | High on Linux | Directory and lock probes. Other platforms and network filesystems remain untested. |
| Features | Medium | Scope semantics are documented. No upstream policy for Pi aliases is known. |
| Architecture | Medium | Command probes and source traces. Background paths need runtime coverage. |
| Pitfalls | High for sequential cases | Reproduced data loss. Competing writers remain untested. |

## Sources

- [Claude Code plugin commands](https://code.claude.com/docs/en/plugins/cli-reference.md) and [project constraints](../PROJECT.md), especially SC-1, D-LOC-01 and D-NBC-07.
- Pi 1.9.1 configuration and settings manager, pi-dynamic-workflows 3.15.0
  storage probes, and the source references in the four reports above.
