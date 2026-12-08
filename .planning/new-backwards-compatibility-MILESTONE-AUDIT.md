---
milestone: new-backwards-compatibility
audited: 2026-12-07
status: tech_debt
scores:
  requirements: 24/24
  phases: 7/7
  integration: 11/11
  flows: 2/2
gaps:
  requirements: []
  integration: []
  flows: []
tech_debt:
  - phase: milestone
    items:
      - "A bare `/claude:plugin reset` clears both scopes whatever their generation, so running it in a second project after an upgrade deletes the user scope's plugin data again unless `--keep-data`; documented (README tells other projects to use `--scope project`), behavior unchanged"
      - "CHANGELOG reset entry has no PR number yet; the version bump is offered before the PR"
      - "`loadState` still threads the optional `lastReconciledExtensionVersion` field, which nothing reads or writes"
      - "A reset of a scope with no config and no records leaves no `state.json` (correct under GEN-04: a missing file is the current generation)"
      - "Runtime UAT low findings left open: `list --scope user` also prints the project-scope refusal; the reset result does not say whether plugin data was kept; `list` groups a project row under a user-scope marketplace heading (pre-existing)"
      - "`reset --scope project` alone still fails `{unreadable}` while the user scope is another generation (no remedy suggests it); PRD TC-9 row not yet amended for the completion change (completion never rejects, NFR-2)"
  - phase: 06-legacy-fence
    items:
      - "The CLAUDE_PROJECT_DIR marker-tail guard (`PARTIAL_MARKER_TAIL`, `shared/session-env.ts`) stays, against RMV-06's list: `mcp.json` entries an earlier release wrote outlive the generation gate until `reset`, and pi-mcp-adapter and Pi's built-in MCP read them (accepted deviation, 06-VERIFICATION.md)"
      - "IN-02 skipped: generic fence names (`persistMigration`, `manifestContentKey`, `RefreshCheckout`) may flag unrelated future code, and the module check misses a directory `index.ts` form"
      - "`features/agent/frontmatter.feature` keeps scenarios where update or reinstall rewrites an old-format agent file; GEN-03 now refuses those commands in an earlier-generation scope, so the code path may be unreachable for users"
      - "The restored marker-tail outline has no plain-name control row: no scenario starts Pi in a subdirectory with a plain name"
  - phase: 07-documentation
    items:
      - "WR-04 deferred: docs/output-catalog.md has no section for `/claude:plugin reset` output or the state-generation skipped/refused texts (needs contract tests)"
      - "PRD NFR-10 still lists only four write roots; AGENTS.md and PROJECT.md name every root"
      - "About 17 older PROJECT.md Key Decisions rows (D-21-04, D-77-01, D-BG-802/808/901/904/906/907, D-CF6-02, D-MB-04, D-MB-12, D-P3-01, D-PG10-25, D-PG1-12, D-PG9-01, D-SG-11, D-UTR-07) and the `## Context` migrate.ts console.warn bullet still name removed items"
      - "Older PRD drift outside this milestone: ST-2/ST-3 field lists, NFR-11 peer range, section 12 test list, no reset section"
---

# Milestone Audit: new-backwards-compatibility

**Status:** tech_debt. Every requirement is satisfied and every flow is wired; the items above are accepted, non-blocking debt.

## Requirements (3-source cross-reference)

| Requirements | Phase | VERIFICATION | REQUIREMENTS.md | Final |
|---|---|---|---|---|
| RST-01..04, RST-07, RST-08 | 1 | passed | [x] | satisfied |
| RST-05, RST-06 | 2 | passed | [x] | satisfied |
| GEN-01..04, RMV-01 | 3 | passed | [x] | satisfied |
| RMV-02, RMV-03 | 4 | passed | [x] | satisfied |
| GEN-05, RMV-04, RMV-05 | 5 | passed | [x] | satisfied |
| RMV-06..08 | 6 | passed (1 accepted deviation) | [x] | satisfied |
| DOC-01..03 | 7 | passed | [x] | satisfied |

No orphaned requirements: every traceability row is covered by its phase's VERIFICATION.md.

## Phases

All seven phases have a VERIFICATION.md with `status: passed`. Each phase had a code review whose Critical and Warning findings were fixed or explicitly deferred (see each `*-REVIEW.md` `## Fixes`).

## Integration (11/11 seams)

The integration checker traced: the command gate (`edge/state-generation-gate.ts`) over both scopes; the load warning and skip (`orchestrators/reconcile/load.ts`); the reset command wiring (`index.ts` → `edge/register.ts` → `orchestrators/reset/**`); the sweep of every earlier-release leftover through `reset/legacy/*`; the rebuild and generation stamp; required complete records (`lastSuccessfulManifest`); the shared `holdsListedDirectoryPin` predicate across list, update, and pending; zero callers of any removed migration; the `local/no-legacy-name` fence and its exact exemptions; the README against the code; and the tool-side refusal.

## Flows (2/2)

1. **Upgrade:** load warns once and changes nothing → commands refuse except reset, help, reload → `reset` sweeps and rebuilds at generation 4 → next load is silent. Proof: `features/plugin/state-generation.feature`, `state-generation-refusal.feature`, `reset-upgrade.feature`, `reset-earlier-releases.feature`.
2. **Fresh install:** writes the current generation; next load reports nothing. Proof: the fresh-install scenario in `state-generation.feature`.

## Runtime UAT

A sandboxed real-Pi UAT (`new-backwards-compatibility-UAT.md`) found two High bugs: argument completion crashed Pi in an earlier-generation scope, and a bare `reset` failed the project rebuild when both scopes were old. Both were fixed (quick task `261207-uat-reset-upgrade-fixes`, with cucumber scenarios) and the re-run passed.

## Gate

`npm run check` passed on the final tree (static checks, unit, integration, cucumber 2577 + 249 scenarios, direct coverage).
