# Phase 7: Submodules and Marketplace Pins - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md. This log keeps the alternatives that were considered.

**Date:** 2026-11-29
**Phase:** 07-submodules-and-marketplace-pins
**Areas discussed:** Submodule cache, directoryPin, URL rules, Scope

## Submodule cache

| Option | Description | Selected |
|--------|-------------|----------|
| Fresh clone (Recommended) | Upstream's model for repos with `.gitmodules`: a fresh recursive shallow clone each time; those repos need the network on every install | |
| Mirror + local update | Keep the mirror; after the per-commit copy, `git submodule update` from the mirror's submodule clones, network fallback | ✓ |
| Network after copy | Keep the mirror; fetch submodules over the network after each copy | |

## directoryPin

| Option | Description | Selected |
|--------|-------------|----------|
| Port it (Recommended) | `@anthropic-plugin-directory` plugin with a listed `sha` clones with `--no-recurse-submodules` | ✓ |
| Leave it out | Every plugin gets submodules; recorded as a capability gap | |

## URL rules

| Option | Description | Selected |
|--------|-------------|----------|
| Match upstream (Recommended) | Upstream's settings and `GIT_ALLOW_PROTOCOL` conversion; git's default refuses `file://` | ✓ |
| Also force file=never | `protocol.file.allow=never` on the submodule step | |

## Scope (Q21)

| Option | Description | Selected |
|--------|-------------|----------|
| Ship all three (Recommended) | SG-SUB-01, SG-SUB-02, SG-PIN-01 | ✓ |
| Ship pins + marketplace | Defer SG-SUB-01 | |

## Claude's Discretion

- The parity defaults from the analysis's gray-area list: both flags always on, the selection rule ported exactly, SHA-pinned plugins without submodules plus the repair-path discard, a failed submodule step fails the add, the reserved-name SHA refusal, full history on the SHA path, no git version floor in code, and `submodule.recurse=false` dropped only from submodule-fetching commands.

## Deferred Ideas

None.
