# Project Research Summary

**Project:** pi-claude-marketplace, milestone `parity-ledger` (Claude Code Parity Ledger)
**Researched:** 2026-12-26
**Versions read:** Claude Code 2.1.358, Agent SDK types 0.3.358, Pi 1.11.0 (floor) and 1.12.0, pi-subagents 0.91.0, pi-mcp-adapter 7.0.1, pi-dynamic-workflows 3.15.0 (floor) and 3.19.1
**Confidence:** MEDIUM. All of it is reading of code, types, documents and strings. No scenario, test or probe ran.

## Executive Summary

The inventory has 1,120 rows in three files. No hook event of Claude Code is unknown to this extension: the SDK types, the documentation and our table name the same 35 events. But 301 rows are not built although an API can carry them, and 81 rows wait only on a rule of this project. No buildable row needs a higher floor of Pi or of a companion.

| State | Skills, commands, agents | Container, MCP, workflows | Hooks | Total |
| --- | --- | --- | --- | --- |
| SHIPPED | 93 | 114 | 214 | 421 |
| SHIPPED-WITH-LIMIT | 6 | 52 | 18 | 76 |
| OPEN-BUILDABLE | 58 | 84 | 159 | 301 |
| QUESTION | 15 | 48 | 18 | 81 |
| GAP-PI | 0 | 3 | 78 | 81 |
| GAP-COMPANION | 1 | 27 | 32 | 60 |
| DECLINED | 2 | 7 | 3 | 12 |
| NOT-APPLICABLE | 22 | 34 | 32 | 88 |
| **Total** | 197 | 369 | 554 | 1,120 |

The hook counts are inflated: each field, exit-code and matcher row follows its event, so one missing event counts several times. STACK.md has 46 more verdicts, which overlap these rows and are not in the total.

## Key Findings

### Expected Features

- [FEATURES-HOOKS.md](FEATURES-HOOKS.md), [FEATURES-SKILLS-AGENTS.md](FEATURES-SKILLS-AGENTS.md) and [FEATURES-CONTAINER.md](FEATURES-CONTAINER.md) hold the rows.
- **First to fix:** since Claude Code 2.1.354, `opus` and `sonnet` mean 5.6. `domain/claude-model.ts` maps them to 5.5, checked on 2026-12-26, and Pi 1.11.0 lists both 5.6 models. The hook table of model names lacks them too.
- Many documents call a capability impossible that an API can carry. Each FEATURES file and STACK.md section 3 list the wrong claims.

### Recommended Stack

[STACK.md](STACK.md): no new dependency and no new floor. Pi 1.12.0 adds no extension surface.

### Architecture Approach

[ARCHITECTURE.md](ARCHITECTURE.md): JSON files for each area in `parity/`, rendered pages in `docs/parity/`, and a `check:parity` gate inside `check:static`. A row id is Claude Code's own name, and a scenario is named by file and title, so a rename fails the gate.

### Critical Pitfalls

1. The Claude Code binary holds bytecode and joined strings. It confirms a known name and does not find a new one. New hook names come from `sdk.d.ts` of the Agent SDK, and the other names from tables in the documentation.
2. An extraction that returns nothing must fail. The old address of `plugins-reference.md` answers with exit 0 and 0 bytes.
3. A row can be marked shipped with a scenario that proves something else.
4. "Not applicable" can become a way out, as "Pi gap" did.
5. A decision that waits for the maintainer's review is no ground for "declined".

## Implications for Roadmap

1. Ledger schema, gate and renderer, with the hook events first.
2. All rows, one state each, and the wrong claims in the documents corrected.
3. The release check, before any building, because it can find forgotten rows.
4. The buildable rows, grouped by the code that they change.
5. The old state columns removed, the audit rule recorded, and the audit against the ledger.

### Try before planning

These routes were read and not run: `CLAUDE_ENV_FILE` for later bash calls, `initialUserMessage`, `PreCompact` instructions, `MessageDisplay`, `terminalSequence`, `continue: false` after a tool, agent `maxTurns` (stop a real child at a limit, foreground and background), and agent `memory: local`.

## Open Questions

- The component kinds that PROJECT.md puts out of scope: output styles, themes, monitors, channels, language servers, hooks modules.
- Tools of our own for the Claude Code tools that Pi lacks (CCTOOLS-01).
- The `npm`, `archive` and `command` plugin sources (PSRC-01).
- Administrator policies (G-05 to G-20 and the policy rows beside them).
- Whether `not-applicable` is a valid closing state, and where a capability of a later release stands.

## Sources

Each file names its sources row by row, with the page, the package file and line, or the binary version.
