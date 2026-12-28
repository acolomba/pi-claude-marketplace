---
phase: 05-plugin-names-manifest-and-catalog
plan: "06"
subsystem: notifications
tags: [catalog, terminal, json, unicode, typebox]
requires:
  - phase: 05-05
    provides: Typed catalog fields and a count of entries without usable names
provides:
  - Single-line author text and visible hidden characters in refusal reasons
  - Catalog owner, version, metadata fallback and omitted entry count
  - Parity evidence and output contracts
affects: [05-14, 05-15, 05-16, marketplace-info, plugin-info]
actuals:
  tokens: 258617
  tasks: 3
  commits: 3
  plan_head_before: 974ef3cd81bed4846dc00e367c06519606f98298
  plan_head_after: 904294dc931111d824aa89bfd60cbda846180f29
tech-stack:
  added: []
  patterns: [Shared presentation before terminal and wire rendering, canonical web URLs]
key-files:
  created:
    - extensions/pi-claude-marketplace/shared/display-text.ts
    - test/shared/display-text.test.ts
  modified:
    - extensions/pi-claude-marketplace/shared/notification-present.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/errors.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/info.ts
    - schema/claude-plugin.schema.json
    - features/marketplace/info.feature
    - docs/output-catalog.md
    - docs/json-output.md
    - parity/marketplaces.json
key-decisions:
  - "D-CPL5-05 cleans author text at display time and preserves ranking inputs."
  - "D-CPL5-08 selects each catalog field independently and reports omitted entries."
patterns-established:
  - "An owner with no visible name is absent. An overlong URL is omitted whole."
requirements-completed: [PMNF-01, PMNF-04]
coverage:
  - id: D1
    description: Rows, info results, alias menu text and causes resist forged terminal lines.
    requirement: PMNF-01
    verification:
      - kind: integration
        ref: "features/plugin/list.feature, features/plugin/info.feature, features/plugin/enable.feature, features/hook/sources.feature, features/skill/aliases.feature (adapter)"
        status: pass
      - kind: unit
        ref: "test/shared/display-text.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: Marketplace info shows safe owner fields, versions, fallback text and positive omission counts.
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: "features/marketplace/info.feature (adapter)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/info.test.ts"
        status: pass
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: Four shipped ledger rows cite scenarios and the generated pages agree.
    requirement: PMNF-04
    verification:
      - kind: other
        ref: "CI=1 npm run --silent check:parity"
        status: pass
    human_judgment: false
duration: 35 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 06: Author text and marketplace info Summary

**Pi displays author text on one plain line and reports who maintains a catalog, its version and how many entries lacked a usable name.**

## Performance

- Started 2026-12-28T06:08:25Z
- Completed 2026-12-28T06:43:43Z
- Duration 35 min
- Three tasks, 60 files before this summary

## Accomplishments

- Rows, info results and alias menu fields display clean text. Refusal messages expose hidden characters without changing stored reasons.
- Marketplace info selects the first visible description and version independently, restricts owner links and reports positive omission counts in both outputs.
- Four marketplace capabilities have scenario evidence, generated pages and matching decision records.

## Task Commits

1. `5b51256f8` fix: show plugin author text on one plain line
2. `7d56ab228` feat: show owners, versions and omitted entries in marketplace info
3. `904294dc9` docs: record how Pi displays author text and catalog details

## Files Created/Modified

- Added `shared/display-text.ts` and its paired test. Updated the notification modules, errors, browser, tools, skill alias state and marketplace info with their tests.
- Updated feature tables, scenarios, schema, catalog fixtures, architecture tests and both output documents.
- Updated the marketplace ledger, generated page and index, project decisions, backlog, codebase maps and changelog.

## Callers and review decisions

`resolveRows` serves three cascade paths and search after ranking. It cleans `description`, `version`, `from` and `to` by name. Background updates clean versions before masking. Browser `loadPlugins` and tool `renderPluginPayload` read versions directly. Tool details pass through `presentCascade`. The text line keeps its format.

`presentNotification` calls `redactPluginInfo` and `redactMarketplaceInfo` directly and through `redactBlocks`. They clean every plugin text and every catalog text except the exact source, then apply credential masking. Both renderers consume these messages. `buildBlock` reads `loadMarketplaceManifestDocument`. `renderMarketplaceInfo` and `wireMarketplaceInfo` serve single and multi-scope output. The shared schema fields apply to both forms.

`PluginShapeError` escapes reasons in its message. Preflight, enable and install still read raw reasons. Grammar, command discovery and install use `formatCauseChain` directly or through the trailer. It and `wireCause` use `shownCauseEntry`. Serialization stays unchanged. Alias descriptions and argument hints use `menuString`. Pi itself controls the staged skill row such as `/skill:demo-review`, outside the alias rows.

## Decisions Made

D-CPL5-05 and the marketplace info extension of D-CPL5-08 await maintainer review. `displayText(text, limit?)` counts code points, trims the new end and adds no mark. Sequence bodies exclude openers to avoid quadratic rescanning. `displayLink` returns a canonical HTTP(S) address without credentials. `shownPerson` projects only the name, email and URL of `InfoPerson`. `renderPerson` prints them. A blank name hides the owner. A URL longer than 4,096 characters is omitted, since truncation can change the destination. No link is opened.

## How the scenarios failed before the change

- List displayed the forged installed plugin on a separate line.
- Plugin info returned the color escapes and newline in JSON.
- Enable split the cause after `./../x` and put the fake row on its own line.
- The hooks note retained four spaces after the escaped newline.
- Pi already stripped color in the initial alias example. A direction control remained in both the hint and description and made the strengthened test fail.
- Catalog info omitted version and all three owner fields.
- Metadata-only info omitted the description, version and owner name.
- The malformed-entry example omitted the count of two and the owner name.

## Verification

All four task commands passed again at `904294dc9`. The tracer also passed at `5b51256f8`. The final static check passed typecheck, lint, workflow lint, Fallow, formatting, pairing, feature and parity checks. The feature gate counted 3,935 scenarios and 850 steps. All acceptance checks passed. Their counts in plan order were 1, 1, 1, 4 / 1, 1, 1, 2, 2, 1 / 4, 1, 1, 2.

Direct coverage was 100% for lines, functions and branches in each changed source pair.

| Group | Sources |
| --- | --- |
| Shared | display-text, errors, notification-json, notification-present, notification-resolve, notification-types, notification-grammar, notification-wire |
| Edge | browser/plugin-browser, handlers/tools |
| Orchestrators | skill-alias-state, marketplace/info |

Direct checks also covered command discovery, marketplace info handler and registration. The plugin info owner test passed. Adapter groups passed 144, 258 and 292 scenarios, including search, browse, model tools, pending, update and marketplace add and update. Built-in import and update passed 5 scenarios.

The catalog contract now counts 386 states and 74,383 UTF-8 bytes. The parser counts 386 examples. Wire checks count 404 presentations and 386 distinct emitted keys. Schema version stays 1. The marketplace page has 31 open, 11 limited, 0 impossible, 0 deferred, 1 declined, 13 inapplicable and 38 shipped rows.

Task 2 hook output, relevant lines:

```text
TruffleHog...............................................................Passed
mdformat.................................................................Passed
markdownlint-cli2........................................................Passed
prettier.................................................................Passed
npm run check:commit.....................................................Passed
gitlint..................................................................Passed
[agent-p06-1798438053 7d56ab228] feat: show owners, versions and omitted entries in marketplace info
 35 files changed, 687 insertions(+), 66 deletions(-)
```

## Deviations from Plan

**[Rule 3 - Generated index]** Task 3 also changed `docs/parity/README.md` because the renderer updates the totals. The parity gate passed in `904294dc9`. One additional generated file, no behavior change. This IPv6-capable host ran the normal hooks directly.

## Issues Encountered

The first commit attempt flagged a number concatenated into a test title. Explicit conversion fixed lint. The draft counts were stale, so the tests use the measured totals. The final hook passed for each commit.

## Threat Flags

None -- no security-relevant surface outside the plan's threat model was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-07. Later display work can reuse the helpers above. The short ID query returned both frontmatter IDs. The full plan path correctly blocks shared completion of PMNF-01 and PMNF-04 until sibling plans finish. The orchestrator owns the shared records and combined gate.

## Self-Check: PASSED

Both created files exist and all three task commits are ancestors of HEAD. The coverage classifier checks the three deliverables before the metadata commit.
