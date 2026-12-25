---
phase: 02-hook-sources
plan: 05
subsystem: hooks
status: complete
tags: [hooks, plugin-json, info, refusal, catalog, redaction]
requires:
  - phase: 02-hook-sources
    provides: "02-04: a refused manifest hooks source makes the plugin unavailable with the note `malformed hooks.json: <reason>`"
provides:
  - "domain/hooks-composition.ts: the refusal of a manifest element carries `refusal`, Claude Code's reason without the note prefix; a refusal of hooks/hooks.json carries none"
  - "hooksRefusal on HooksResolution; refusal on the resolver's unavailable arm (never saved)"
  - "info: the reason is the first note of an unavailable row (path and warm git sources) and of an installed row, through redactAbsolutePaths"
  - "catalog state unavailable-with-hooks-source-note"
  - "features/lib/published-marketplace.ts: linkPublishedPluginFile; linkPublishedMcpFile calls it"
  - "the hooks-file symbolic link step in features/step_definitions/hook/sources.steps.ts"
affects: [02-06, 02-07, 02-08]
tech-stack:
  added: []
  patterns:
    - "A resolver reason that info shows rides on the unavailable arm as a typed field and is never saved"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/hooks-composition.ts
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - docs/output-catalog.md
    - features/lib/published-marketplace.ts
    - features/lib/mcp-server-files.ts
    - features/step_definitions/hook/sources.steps.ts
    - features/hook/sources.feature
    - features/hook/configuration.feature
    - test/domain/hooks-composition.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/plugin-resolver.test.ts
    - test/orchestrators/plugin/info.test.ts
    - test/architecture/catalog-uat/fixtures/plugin-info.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
    - test/architecture/cross-surface-reason-parity.test.ts
key-decisions:
  - "Info shows Claude Code's reason for a refused manifest hooks source as the first note of the row, with the path as the manifest writes it and an absolute path reduced to its last segment; the reason stays {unsupported hooks} (HSRC-02, D-RG2-02)"
  - "A refusal of hooks/hooks.json itself adds no note, so its output stays as before"
  - "previewFileAdvisories owns the note, so every info row that reads a plugin's advisories (not installed, warm git, installed) gets it from one place"
requirements-completed: [HSRC-02]
duration: 80 min
completed: 2026-12-15
estimate:
  tokens: 85000
  tasks: 2
actuals:
  tokens: 11500
  tasks: 2
  commits: 2
plan_head_before: 97ec5c21976a19c8dd5fa93a434fec7b21f47ef0
plan_head_after: 5374baf07369ce9085130523e4fe2f596dd18078
coverage:
  - id: D1
    description: "Info on a plugin that a manifest hooks source makes unavailable shows Claude Code's reason as the first note"
    requirement: HSRC-02
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HSRC-02 / D-RG2-02: info shows Claude Code's reason for a refused hooks source as the first note"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HSRC-02 / D-RG2-02: a warm unavailable git plugin shows Claude Code's reason for a refused hooks source"
        status: pass
      - kind: e2e
        ref: "features/hook/sources.feature#Info on a plugin whose named hooks file has no hooks wrapper shows Claude Code's reason"
        status: pass
      - kind: e2e
        ref: "features/hook/sources.feature#Info on a plugin whose manifest hooks path leaves the plugin shows Claude Code's reason"
        status: pass
      - kind: e2e
        ref: "features/hook/sources.feature#Info on a plugin whose manifest hooks path is a symbolic link shows the escape reason"
        status: pass
      - kind: e2e
        ref: "features/hook/configuration.feature#Info on a plugin whose manifest names a missing hooks file names it unavailable with unsupported hooks"
        status: pass
    human_judgment: false
  - id: D2
    description: "No absolute path of the machine reaches the note (T-02-13)"
    requirement: HSRC-02
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HSRC-02 / T-02-13: info shows an absolute path of a refused hooks source redacted"
        status: pass
    human_judgment: false
  - id: D3
    description: "An installed plugin whose plugin.json now names a refused hooks source shows the same first note"
    requirement: HSRC-02
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HSRC-02 / D-RG2-02: an installed plugin whose plugin.json now names a refused hooks source shows Claude Code's reason first, redacted"
        status: pass
      - kind: e2e
        ref: "features/hook/sources.feature#Info on an installed plugin whose plugin.json now names a missing hooks file shows Claude Code's reason"
        status: pass
    human_judgment: false
  - id: D4
    description: "Author text in the note never changes the reason (T-02-14)"
    requirement: HSRC-02
    verification:
      - kind: unit
        ref: "test/architecture/cross-surface-reason-parity.test.ts (lspServers and source rows)"
        status: pass
    human_judgment: false
---

# Phase 2 Plan 05: Info shows Claude Code's reason for a refused hooks source Summary

**When a `hooks` source in `plugin.json` makes a plugin unavailable, `info` now shows Claude Code's reason as the first `note:` line, for example `Path not found: ./extra/hooks.json (hooks)`. The row keeps `{unsupported hooks}`. The path is the one the manifest writes, and an absolute path shows as its last segment.**

## Performance

- **Duration:** about 80 min
- **Started:** 2026-12-15T05:42:40Z
- **Completed:** 2026-12-15T06:02Z
- **Tasks:** 2
- **Files modified:** 20

## Accomplishments

- `composeHooks`: every refusal of a manifest element (a path rule, a named file, an inline object) carries `refusal`, the text after `malformed hooks.json: `. A refusal of `hooks/hooks.json` returns only the note, so its output does not change.
- `resolveHooks` copies it to `hooksRefusal`. The structural branch of `decideResolution` passes it to `unavailable()`, which sets `refusal` on the arm only when it is present. `STATE_SCHEMA_VERSION` stays 4, and `persistence/state-io.ts` is unchanged.
- `info.ts`: `previewFileAdvisories` puts `redactAbsolutePaths(refusal)` before every other note. `unavailableHookFields` carries the arm's `refusal` into the stand-ins of `buildNonInstallableRowFields` and `buildWarmGitNonInstallableRow`. `nonInstallablePathFacts` carries it into the installed row (Task 2).
- Catalog state `unavailable-with-hooks-source-note`, under `### Info -- a hooks source Claude Code refuses (D-RG2-02)`, placed after `available-with-hook-type-mismatch-note` in the catalog and in the fixture. Pins: states 348 to 349, parser examples 348 to 349, presented 362 to 363, emitted keys 348 to 349, UTF-8 bytes 64,234 to 64,433 (the value the contract test reported).
- `linkPublishedPluginFile` in `features/lib/published-marketplace.ts` holds the former body of `linkPublishedMcpFile`, which now calls it. `mcp-server-files.ts` no longer imports `symlink`.
- Four new scenarios in `features/hook/sources.feature`, and a `plugin notes` row in the missing-file outline of `features/hook/configuration.feature`.
- Two parity rows pin that `malformed hooks.json: Path not found: ./lspServers/x.json (hooks)` and `malformed hooks.json: Path escapes plugin directory: ./source/../../x.json (hooks)` classify as `unsupported hooks` on the install and read-only surfaces.

## Task Commits

1. **Task 1: Info on a plugin with a refused hooks source shows Claude Code's reason** - `e3029a2d` (feat)
2. **Task 2: Installed rows show the reason too, and author text never changes a reason** - `5374baf0` (feat)

## Verification

All files are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

- RED before the source change. Each title guard gave 1. For Task 1, I set the five source files aside (`02-05-src-keep/`), wrote their HEAD versions back, ran the scenarios, and copied the new versions back.
  - `02-05-red1.txt` (no hooks wrapper), `02-05-red2.txt` (path leaves the plugin), and `02-05-red3.txt` (symbolic link) each failed at `Then the result has these fields:`, with only the `plugin notes` row missing.
  - `02-05-red4.txt`: the four Examples rows of the configuration outline failed at the same step for the same reason (4 scenarios, 4 failed).
  - `02-05-red5.txt` (installed row, after Task 1 and before the Task 2 source change) failed at the same step, with only the `plugin notes` row missing.
  - Unit RED: `02-05-info-red.txt` (the three Task 1 info cases failed on the missing note) and `02-05-info-red2.txt` (the installed-row case).
- GREEN: `02-05-green1.txt` to `02-05-green3.txt` and `02-05-green5.txt`, 1 scenario passed each, adapter profile.
- Task 1 `<verify>`: the seven node test files passed (730 cases). Direct coverage passed for `hooks-composition`, `hooks-resolution`, `plugin-resolver`, and `info` (`02-05-cov-*.txt`). The five grep gates and the three title gates passed. `npm run check:features` passed (`02-05-t1-features.txt`). The three named scenarios passed. `configuration.feature`, `mcp-server/listing.feature`, and `skill/root-source-entries.feature` passed under the adapter profile: 42 scenarios (`02-05-t1-cuke.txt`). Tracer gate: the same `<verify>` passed on the committed tree (the commit left nothing changed), so Task 2 went ahead.
- Task 2 `<verify>`: `info.test.ts` and the parity test passed (356 cases). Direct coverage of `info.ts` passed (`02-05-t2-cov.txt`). The parity grep and the title gate passed. `check:features` passed. The installed-row scenario passed, and `features/hook/sources.feature` passed under the adapter profile: 16 scenarios (`02-05-t2-cuke.txt`). `npm run check:static` first failed on `format:check` for the parity test (`02-05-t2-static.txt`). Every other check in it passed. I ran Prettier on the file, and `format:check` then passed.
- The commit hook's `check:commit` passed on both commits.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Prettier line length in the parity test**
- **Found during:** Task 2 (`npm run check:static`)
- **Issue:** One of the new parity rows was written on one line longer than 100 characters.
- **Fix:** `npx prettier --write` on the file. The row now spans three lines.
- **Files modified:** `test/architecture/cross-surface-reason-parity.test.ts`
- **Commit:** `5374baf0`

### Notes

- **The parity rows passed before any change.** The `malformed hooks.json:` prefix arm already runs before the `lspServers` arm and the `source` arm, so the rows only pin that order. No classifier changed.
- **The installed-row scenario needs a `plugin scope` row.** An installed info row prints `plugin scope`, so the scenario states it with `project`. Its reasons are empty, because the row keeps the reasons of its record.
- **The directory marketplace is read in place.** The harness publishes a `dir` marketplace under `{home}/marketplaces/<name>`, and `CLAUDE_PLUGIN_ROOT` of an installed plugin is that directory (`sources.feature` already shows it). So the installed-row scenario edits the published `plugin.json` and needs no refresh step. The planner's assumption holds.
- **Extra unit cases.** `info.test.ts` gained a warm git case, because `buildWarmGitNonInstallableRow` is a second stand-in path. The D-57-04 schema-mismatch case in `plugin-resolver.test.ts` now compares the whole arm, so it also proves that a refusal of `hooks/hooks.json` carries no `refusal`.

**Total deviations:** 1 auto-fixed, plus notes. **Impact:** no production file outside the plan's list changed.

## Questionable decisions

1. **The note lives in `previewFileAdvisories`.** The plan says the row's notes start with the refusal, before every note that `previewFileAdvisories` builds. I put the refusal at the top of that function's list, so all three rows get it from one place. The other option is to prepend it in each caller.
2. **`refusal` rides on `ResolvedHookFields`.** The info stand-in type for hook fields carries `refusal`, because `unavailableHookFields` builds both stand-ins. The other option is a separate field next to the hook fields in each stand-in.
3. **The redaction keeps only the last segment.** `redactAbsolutePaths` reduces an absolute path to its basename, so `/home/u/secret/hooks.json` shows as `hooks.json`. Claude Code refuses such a path at manifest validation with another sentence. Here the note keeps our escape sentence with the reduced path.
4. **The symbolic-link scenario names the target relatively.** `link.json` links to `extra.json`, a relative target inside the plugin. Claude Code would follow it and load the file. This project refuses it (D-14), and the records plan logs the divergence.
5. **`linkPublishedMcpFile` stays as a one-line wrapper.** The plan asks it to call the generic helper, so its MCP step keeps its name. The other option is to call `linkPublishedPluginFile` from the MCP step and delete the wrapper.
6. **The catalog example has a skill line.** The catalog state shows `skills: guard`, as the scenarios show `demo-skill`, so the example matches a real row. The other option is a row with no component line.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Ready for 02-06. Info now names the reason Claude Code gives for every refused manifest hooks source, on not-installed and installed rows.

## Self-Check: PASSED

- Files found: this SUMMARY, `docs/output-catalog.md`, `features/lib/published-marketplace.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts`.
- Commits found in HEAD: `e3029a2d`, `5374baf0`. No commit deletes a file.
