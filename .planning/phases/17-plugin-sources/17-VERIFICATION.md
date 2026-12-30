---
phase: 17-plugin-sources
verified: 2026-12-30T18:58:07Z
status: passed
score: 20/20 must-haves verified
behavior_unverified: 0
overrides_applied: 0
decision_coverage:
  honored: 3
  total: 3
  not_honored: []
covered_files: [".planning/phases/17-plugin-sources/17-01-PLAN.md",".planning/phases/17-plugin-sources/17-01-SUMMARY.md",".planning/phases/17-plugin-sources/17-02-PLAN.md",".planning/phases/17-plugin-sources/17-02-SUMMARY.md",".planning/phases/17-plugin-sources/17-03-PLAN.md",".planning/phases/17-plugin-sources/17-03-SUMMARY.md",".planning/phases/17-plugin-sources/17-04-PLAN.md",".planning/phases/17-plugin-sources/17-04-SUMMARY.md",".planning/phases/17-plugin-sources/17-05-PLAN.md",".planning/phases/17-plugin-sources/17-05-SUMMARY.md",".planning/phases/17-plugin-sources/17-06-PLAN.md",".planning/phases/17-plugin-sources/17-06-SUMMARY.md",".planning/phases/17-plugin-sources/17-07-PLAN.md",".planning/phases/17-plugin-sources/17-07-SUMMARY.md",".planning/phases/17-plugin-sources/17-08-PLAN.md",".planning/phases/17-plugin-sources/17-08-SUMMARY.md",".planning/phases/17-plugin-sources/17-09-PLAN.md",".planning/phases/17-plugin-sources/17-09-SUMMARY.md",".planning/phases/17-plugin-sources/17-10-PLAN.md",".planning/phases/17-plugin-sources/17-10-SUMMARY.md","docs/parity/README.md","docs/parity/commands.md","docs/parity/marketplaces.md","docs/parity/plugin-components.md","eslint.config.js","extensions/pi-claude-marketplace/domain/clone-key.ts","extensions/pi-claude-marketplace/domain/components/plugin.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/domain/resolver-types.ts","extensions/pi-claude-marketplace/domain/source.ts","extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts","extensions/pi-claude-marketplace/edge/handlers/plugin/update.ts","extensions/pi-claude-marketplace/edge/register.ts","extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts","extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts","extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts","extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts","extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts","extensions/pi-claude-marketplace/orchestrators/plugin/info.ts","extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-cascade-context.ts","extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts","extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts","extensions/pi-claude-marketplace/orchestrators/plugin/list-candidate-version.ts","extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts","extensions/pi-claude-marketplace/orchestrators/plugin/own-manifest-read.ts","extensions/pi-claude-marketplace/orchestrators/plugin/recorded-snapshot.ts","extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts","extensions/pi-claude-marketplace/orchestrators/plugin/source-consent.ts","extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts","extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts","extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts","extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts","extensions/pi-claude-marketplace/persistence/source-approvals.ts","extensions/pi-claude-marketplace/persistence/state-io.ts","extensions/pi-claude-marketplace/platform/archive-download.ts","extensions/pi-claude-marketplace/platform/archive-writer.ts","extensions/pi-claude-marketplace/platform/archive-zip.ts","extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts","extensions/pi-claude-marketplace/platform/npm-source.ts","extensions/pi-claude-marketplace/platform/package-manager.ts","extensions/pi-claude-marketplace/platform/package-tar.ts","extensions/pi-claude-marketplace/platform/source-command.ts","extensions/pi-claude-marketplace/platform/source-directory.ts","extensions/pi-claude-marketplace/shared/atomic-json.ts","extensions/pi-claude-marketplace/transaction/with-state-guard.ts","features/lib/npm-registry.ts","features/lib/plugin-archive.ts","features/plugin/archive-source.feature","features/plugin/command-source.feature","features/plugin/info.feature","features/plugin/install-dependencies.feature","features/plugin/list-filters.feature","features/plugin/list.feature","features/plugin/model-tools.feature","features/plugin/npm-source.feature","features/plugin/search.feature","features/plugin/source-metadata.feature","features/step_definitions/plugin/archive-source.steps.ts","features/step_definitions/plugin/command-source.steps.ts","features/step_definitions/plugin/npm-source.steps.ts","features/step_definitions/plugin/source-metadata.steps.ts","package-lock.json","package.json","parity/commands.json","parity/marketplaces.json","parity/plugin-components.json","rule-packs/architecture.json","test/architecture/compat-01-no-expansion.test.ts","test/domain/clone-key.test.ts","test/domain/components/plugin.test.ts","test/domain/plugin-resolver.test.ts","test/domain/source.test.ts","test/edge/handlers/plugin/install.test.ts","test/edge/handlers/plugin/update.test.ts","test/edge/register.test.ts","test/orchestrators/mcp/recorded-servers.test.ts","test/orchestrators/plugin/candidate-facts.test.ts","test/orchestrators/plugin/clone-gc.test.ts","test/orchestrators/plugin/dependency-declaration-read.test.ts","test/orchestrators/plugin/dependency-index.test.ts","test/orchestrators/plugin/info.test.ts","test/orchestrators/plugin/install-flow-cascade-context.test.ts","test/orchestrators/plugin/install-flow-ledger.test.ts","test/orchestrators/plugin/install-outcome.test.ts","test/orchestrators/plugin/list-candidate-version.test.ts","test/orchestrators/plugin/list-installed-row.test.ts","test/orchestrators/plugin/own-manifest-read.test.ts","test/orchestrators/plugin/recorded-snapshot.test.ts","test/orchestrators/plugin/shared.test.ts","test/orchestrators/plugin/source-consent.test.ts","test/orchestrators/plugin/source-snapshot.test.ts","test/orchestrators/plugin/update-flow.test.ts","test/orchestrators/plugin/update-preflight.test.ts","test/orchestrators/plugin/update-swap.test.ts","test/persistence/source-approvals.test.ts","test/persistence/state-io.test.ts","test/platform/archive-download.test.ts","test/platform/archive-writer.test.ts","test/platform/archive-zip.test.ts","test/platform/hosted-manifest-fetch.test.ts","test/platform/npm-source.test.ts","test/platform/package-manager.test.ts","test/platform/package-tar.test.ts","test/platform/source-command.test.ts","test/platform/source-directory.test.ts","test/shared/atomic-json.test.ts","test/transaction/with-state-guard.test.ts"]
covered_digest: "v5:sha256:8790928084fa499eb823f8facbc86cab5e45bb77ccbfebde9cfc0e21aa7d52af"
---

# Phase 17 Plugin Sources verification

**Passed** on 2026-12-30T18:58:07Z. Initial verification on `features/gaps5`. No previous report, overrides, deferred human checks, backstop tags or formal prohibitions were present.

**Goal** — A plugin with an `npm`, `archive`, or `command` source installs, and nothing of a foreign package runs or leaves its folder without the user's consent.

## Goal achievement

The four roadmap criteria and the distinct checks in the ten plans all passed. The table combines overlapping plan statements. Each plan reference uses its last two digits. Paths below start at `extensions/pi-claude-marketplace/`, `test/` or `features/plugin/` as appropriate.

### Observable Truths

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | An npm plugin installs, updates and uninstalls with scripts off. | VERIFIED | SC1, 01/07/09. `npm-source.feature:6,34,64` checks registry requests, the move from 1.0.0 to 2.0.0, skill availability across reloads, uninstall and absence of the six-hook marker. |
| 2 | HTTPS ZIP installation succeeds. A wrong checksum or an escaping entry leaves no plugin files. | VERIFIED | SC2, 02. `archive-source.feature:10,26,41` checks the staged skill or compares saved records and files after refusal. `acquire` removes work in its finally block. |
| 3 | The exact producer and warning appear before execution. A changed command asks again. | VERIFIED | SC3, 03/07/09. `command-source.feature:23,34,67` reads the Pi screen and launch marker, then checks refusal of a changed command leaves the first skill and only the original launch. |
| 4 | List, search, ordinary info, uninstall and ordinary load stay offline. | VERIFIED | SC4, 05/08. `source-metadata.feature:113` compares registry and HTTPS request histories plus helper and producer logs across reload, commands and marketplace removal for each provider. |
| 5 | The client selects one verified release and leaves unrequested dependencies idle. | VERIFIED | 01. `npm-source.ts` validates the exact selector, metadata, regular tarball and extracted name/version. The fixture includes an unavailable dependency. The large scoped registry test checks exact requests. |
| 6 | Invalid npm references and unsafe TAR members fail before publication. | VERIFIED | 01. `npm-source.test.ts` checks zero pack calls on invalid input. `package-tar.test.ts` and `archive-writer.test.ts` exercise the wrapper, member types, path checks and limits. Promotion follows extraction. |
| 7 | ZIPs allow a plugin root or a single wrapper with bounded extraction. | VERIFIED | 02. `archive-zip.test.ts:23,40,101,113` verifies exact content, limits, internal links and rejection of an escaping wrapper link. |
| 8 | Cross-origin redirects drop credentials and failures conceal sensitive details. | VERIFIED | 02. `archive-download.test.ts:51,125,222` inspects outgoing headers, blocked redirects and a signed URL error. `archive-source.steps.ts:183` checks the helper credential. |
| 9 | Unproven callers need a fresh human answer even for a known producer. Helpers always ask again. | VERIFIED | 03/07. `command-source.feature:81`, `archive-source.feature:56,65` and `source-consent.test.ts:100,119,160` exercise repeat prompts, refusal and changed helper URLs. The producer digest supplies a reminder only. |
| 10 | Automated, bulk, model, browser, configuration and startup callers lack execution authority. | VERIFIED | 03. `edge/register.ts:258–274` grants confirmation only on direct TUI routes. `register.test.ts:4174,4232` exercises browser, missing UI and bulk requests. The automated client scenario at line 54 checks no launch. |
| 11 | Individual installs feed all three sources into normal plugin resolution and stage independent copies. | VERIFIED | 04. `plugin-resolver.ts:606–615` uses a copy boundary. The install scenarios check staged skills. Removing the original producer directory leaves the saved skill readable. |
| 12 | One malformed entry leaves other catalog entries visible. Unknown kinds remain unsupported. | VERIFIED | 04/09. `domain/components/plugin.ts:321` checks each entry. `command-source.feature` includes valid and refused link entries together. The info and list fixtures retain unknown-source errors. |
| 13 | An installed copy survives reload and a mismatched owner cannot redirect reads or collection. | VERIFIED | 05/08. `clone-key.ts:35–49`, `recorded-snapshot.ts`, `info.test.ts:16153`, `source-snapshot.test.ts:33` and the recorded-server tests exercise direct-child, revision, directory and path checks. |
| 14 | Uninstall and collection preserve live and reserved copies. | VERIFIED | 05. `clone-gc.test.ts:119,136,164,185` exercises full and targeted sweeps, a second operation, forged markers and redirected roots. The swap test checks replacement, retired and unrelated directories. |
| 15 | Preview and installation share one acquisition per target. | VERIFIED | 06. `source-snapshot.test.ts:141` counts one adapter invocation and checks object identity. Command and helper scenarios count one real launch or request. |
| 16 | Manifest-only dependencies install before the root. Dependencies requiring a shell need their own approval. | VERIFIED | 06/08. `install-dependencies.feature:2228,2269,2298` checks installed records, prune, refused disable, the blocked shell and retry after separate installation. |
| 17 | A refused, cancelled or failed install discards its candidate without a partial install. | VERIFIED | 04/06. The deferred collection abort test checks the candidate set. Timeout and decline scenarios check the store, and both archive refusal scenarios compare saved files and records. |
| 18 | Failed and identical updates preserve the working release. A missing copy can be restored. | VERIFIED | 04/07/09. `archive-source.feature:80` compares pre-update files. `update-preflight.test.ts:3727` checks unchanged then repair. `update-swap.test.ts:5190` checks durable replacement and selective retirement. |
| 19 | Readers can find tested source and header support and its limits. | VERIFIED | 10. Marketplace rows cite specific scenarios. Command rows cover interactive approval and blanket yes. The components row documents separate dependency installation. Generated page checks pass. |
| 20 | The reviewed build inputs pass all phase gates. | VERIFIED | 10. Both full gate logs identify the same tree and runtime. Git comparison and focused checks below confirm applicability. |

### Required Artifacts and Key Link Verification

All 34 declared artifact occurrences passed `verify.artifacts` across ten plans. The generic `verify.key-links` check returned exit 1 on each plan. It found two literal feature paths in the parity JSON and reported “Target not referenced in source” for 28 links. Inspection of relative imports, callbacks, step bindings and the parity generator resolved those 28 links. The table records all 30 connections, including indirect ones.

| Plan | Required artifacts | Status | Call or data path checked |
|---|---|---|---|
| 01 | npm-source.ts, archive-writer.ts, npm-source.feature | VERIFIED | `materializeNpm` → `createPackageManagerRunner` → shell-free spawn. `extractPackage` → `createArchiveWriter` for each TAR member. |
| 02 | archive-download.ts, archive-zip.ts, archive-source.feature | VERIFIED | `checkArchiveUrl` → hosted manifest host predicate at every hop. `extract` → writer for files, directories and deferred links. |
| 03 | source-consent.ts, source-approvals.ts, source-command.ts | VERIFIED | Registration → install handler → install ledger options. `approve` → `producerApproval` after eligibility. `runShell` → bounded `runProcess`. |
| 04 | source.ts, plugin-resolver.ts, source-snapshot.ts, install-outcome.ts | VERIFIED | `install-outcome` → `resolveStrict` with snapshot callback. `populate` dispatches to consent, npm and archive providers. Helper approval precedes download. |
| 05 | state-io.ts, clone-key.ts, clone-gc.ts | VERIFIED | Collection and recorded MCP server reads each call `snapshotKeyOf`. Dependency index → `readInstalledCopy` → checked declaration reader. |
| 06 | install-flow-ledger.ts, install-outcome.ts, own-manifest-read.ts | VERIFIED | Ledger → `withSourceSnapshots`. Dependency ledger → `readCandidateDeclaration` → `readBoundedManifest`. Outcome adds snapshot and resolved path to the locked state record for one save. |
| 07 | update.ts, update-preflight.ts, update-swap.ts | VERIFIED | Registration → update handler → individual target options via update flow. Preflight → `prepareSnapshot`. Swap → `retireSnapshot` → deferred collection after save. |
| 08 | list-candidate-version.ts, info.ts, source-metadata.feature, install-dependencies.feature | VERIFIED | List → `parseSnapshotSource` for cold entries. Info → `installedCopyReadOptions` → bounded local manifest read. |
| 09 | command-source.feature, archive-source.feature, npm-source.feature, info.feature | VERIFIED | Producer scenarios → command-source steps → world’s `PiTuiSession`. Archive scenarios → archive steps → `pluginArchive` fixture. |
| 10 | parity/{marketplaces,commands,plugin-components}.json, docs/parity/README.md | VERIFIED | Marketplace and component rows → named archive and dependency scenarios. Command rows → rendered commands page checked by the parity script. |

### Data-Flow Trace (Level 4)

| Output | Real source and path | Result |
|---|---|---|
| Installed skill and version | Validated package, downloaded ZIP or copied producer tree → strict resolution → staged resources and persisted installation → Pi reload | FLOWING |
| Terminal confirmation | Named entry and exact command → eligibility, optional reminder or masked helper URL → Pi confirmation → reread entry and canonical scope → launch on acceptance | FLOWING |
| Offline metadata | Local catalog or validated installed manifest → candidate facts, list and info → command result fields | FLOWING |
| Update and cleanup | Prepared revision, identity and version → locked replacement → saved state → live key and reservation checks → selective removal | FLOWING |

### Behavioral Spot-Checks

Each row passed as one named test, with exit 0, one test selected, no skips and an individual runtime under ten seconds. The command was `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern '<title>' test/<module>.test.ts` under Node 26.15.1.

| Module | Exact test title | Result |
|---|---|---|
| `platform/npm-source` | packs demo@next as one literal argument with scripts disabled | PASS |
| `platform/archive-download` | sends approved headers on the first origin and drops them permanently on a redirect | PASS |
| `platform/archive-zip` | rejects a link to the enclosing directory that would leave the selected plugin | PASS |
| `orchestrators/plugin/source-consent` | asks every time and masks the archive query in the prompt | PASS |
| `orchestrators/plugin/source-snapshot` | promotes one copy for preview and install and removes private staging | PASS |
| `orchestrators/plugin/clone-gc` | on abort only the union of preview and install candidates is collected | PASS |
| `orchestrators/plugin/source-snapshot` | a matching installed source is reused offline and a forged root is refused | PASS |
| `orchestrators/plugin/update-swap` | a swap records the new snapshot and retires only the previous copy | PASS |
| `edge/register` | only a named terminal update offers the command again after installation | PASS |
| `orchestrators/plugin/update-preflight` | an update replaces a missing copy even when its revision is unchanged | PASS |

`npm run check:parity` also passed independently with exit 0.

### Full gate evidence

Verified commit `79dc78464704d985598c0307af35023a7612fb98` has tree `62b2913b08c7045668f2a6418643075e3df7b04a`. Both logs identify this tree and Node 26.15.1. At verification HEAD `d246b38a1`, the working tree was clean and `git diff 79dc78464 -- . ':(exclude,glob).planning/**/*.md'` was empty. The phase therefore qualifies for reuse under the repository's local verification rules.

| Command | Exit | Evidence |
|---|---|---|
| `npm run check:merge` | 0 | `tmp/17-merge.log` records passing typecheck, lint, workflows, Fallow, formatting, pairing, feature and parity checks, unpaired and integration runs and the final merged LCOV with 582 records. |
| `npm run test:cucumber` | 0 | `tmp/17-suite6.log` records adapter 4,535/4,535 scenarios and 61,937/61,937 steps, builtin 359/359 scenarios and 5,144/5,144 steps. Both profiles passed all 32 hooks. |

These commands together satisfy the full phase check. The review corrections are present in the inspected tree. CR-01 uses the installed snapshot for dependency indexing. CR-02 reserves the directory before promotion. CR-03 checks that the stored copy exists. CR-04 includes raw bytes, executable bits, kinds and links in the revision. CR-05 filters the reported connection strings and token names. CR-06 uses matching revision suffixes in the owner fixtures. WR-01 allows 32 MiB of pack JSON while retaining the smaller diagnostic limit.

### Probe Execution

No plan or summary declares a shell probe. No conventional `scripts/**/tests/probe-*.sh` files were found. The phase uses Node and Cucumber checks.

### Requirements Coverage

| Requirement | Plans | Description | Status | Evidence |
|---|---|---|---|---|
| PSRK-01 | 01, 04–10 | npm install, update and uninstall with lifecycle scripts disabled | SATISFIED | 1, 5, 6, 11, 18 |
| PSRK-02 | 01–10 | HTTPS ZIP, optional SHA-256 and contained extraction | SATISFIED | 2, 7, 8, 9, 17 |
| PSRK-03 | 03–10 | Approval of the exact command and renewed consent after change | SATISFIED | 3, 9, 10, 15, 16 |
| NFR-5 | Cross-cutting SC4 | Network-free reads, removal and ordinary load | SATISFIED | 4, 13 |

The requirements traceability table maps exactly PSRK-01 through PSRK-03 to Phase 17. No orphaned requirement or failure deferred to Phases 18–24 was found.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts.

The decision check found 3/3 matches. D-CPL17-01 covers the npm invocation and private staging. D-CPL17-02 covers the ZIP limits, headers and fresh helper approval. D-CPL17-03 covers copy-only producers, exact consent and interactive fallback. Pi cannot authenticate who supplied a slash command, so even a known producer needs another answer. The user-approved process runs with the user's permissions. The copy rules constrain the installed tree.

### Test Quality Audit

| Test file | Linked requirement | Active scenarios | Skipped | Circular | Strongest assertion | Verdict |
|---|---|---:|---:|---:|---|---|
| npm-source.feature | PSRK-01 | 5 | 0 | 0 | Registry traffic, shared marker for six scripts, versions, skills and removal | PASS |
| archive-source.feature | PSRK-02 | 6 | 0 | 0 | Headers, helper count, saved state and files before and after rejection | PASS |
| command-source.feature | PSRK-03 | 7 | 0 | 0 | Exact Pi prompt, launch log, refusal, timeout and independent copy | PASS |
| source-metadata.feature | NFR-5 | 4 | 0 | 0 | Result fields and before/after traffic and process logs | PASS |
| install-dependencies.feature | PSRK-02, PSRK-03 | 3 phase scenarios | 0 | 0 | Prune and disable outcomes, separate approval and successful retry | PASS |

No disabled requirement tests, circular expectations or insufficient assertion sets were found. The test writers create inputs and independent markers. The archive refusal checks compare the pre-operation store with the result. The five package versions in the lockfile match the five OK entries in the phase research.

### Anti-Patterns Found

No unresolved debt markers or production stubs were found. Empty collections populate during extraction or operation cleanup. The existing synthetic update name labels enumeration failures. TypeScript scan hits on `arguments` inspect Node mock call records.

### Human Verification Required

No manual verification remains for these criteria. The real Pi terminal harness checks the specified prompt, choices and effects. The local registry and HTTPS fixtures exercise the protocols without a public service. The report makes no visual design or live service availability claim. The maintainer's pre-integration review of the repeated-confirmation policy is separate from the phase checks.

### Gaps Summary

No blocking gaps or unverified behaviors. The implementation and parity evidence satisfy all four roadmap criteria.
