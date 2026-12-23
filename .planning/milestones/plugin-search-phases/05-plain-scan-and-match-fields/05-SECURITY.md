---
phase: "05"
slug: "plain-scan-and-match-fields"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
threats_total: 12
threats_closed: 12
asvs_level: 1
audited: "2026-12-15T18:30:00Z"
created: "2026-12-15"
---

# Phase 05 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

The register was written at plan time, in the `<threat_model>` block of each of the six plans. It has 12 threats: T-05-SC and T-05-01 to T-05-11. T-05-SC appears in every plan and counts once. The security auditor checked each mitigation against the tree at commit `96824c95` (`git diff d2b49fa2..96824c95 -- . ':(exclude).planning'`). The summaries of all six plans and `05-REVIEW-FIX.md` report no threat flag.

The orchestrator asked for two extra checks of changes that no plan foresaw: a catalog entry whose `displayName` is not text is now set aside as an unsupported stub (`domain/manifest.ts`, commit `25c9a12c`), and the search records display names under a JSON key (`orchestrators/plugin/search.ts`, commit `a810626c`). Both come from the code review fixes. See "Extra checks" under Notes. Source paths below are relative to `extensions/pi-claude-marketplace/`, unless they start with another top-level directory.

The auditor did not run `npm run check`, ESLint, fallow, cucumber, or the unit tests. A full `npm run check` ran on the same worktree at the same time. During the audit the worktree stopped matching `HEAD`: another process staged older copies of the files of `25c9a12c` and edited `orchestrators/plugin/search.ts`, `orchestrators/plugin/list-flow.ts`, `domain/components/plugin.ts`, `features/plugin/search.feature`, and one test file. The auditor did not read or run that state. Every line number below was taken again from `git show HEAD:<path>` or from a `git archive HEAD` copy in the scratchpad. The edit of `search.ts` appears to address F-05-01, and nobody has audited it.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| A project's `.pi/` tree to the extension | A cloned repository can ship files and links under `<cwd>/.pi/pi-claude-marketplace/`, `cache/search/` included. | Files and links under the extension root |
| A catalog's text to the search | Plugin names, display names, descriptions, and marketplace names come from a marketplace that the user added. | Entry text, the `displayName` field |
| The typed command line to the search | Any text that the user pastes reaches the handler as terms. | Terms |
| The npm registry to `package-lock.json` | A lock file rewrite can pull versions that nobody reviewed. | Lock entries |
| A marketplace record to the search | The user chooses which marketplaces to add. A marketplace name comes from its catalog or the add command. | Marketplace names |
| The decision log to later agents | `AGENTS.md` includes the codebase map, and later work trusts the recorded decisions and concerns. | Decision rows, CONCERNS.md entries |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
|-----------|----------|-----------|----------|-------------|----------|--------|
| T-05-SC | Tampering | npm installs | low | accept | See AR-05-01. `git log d2b49fa2..96824c95 -- package.json package-lock.json` lists one commit, `aa2aa601`, the reviewed removal of plan 05-03 (see T-05-05). No other plan changes a package file. | closed |
| T-05-01 | Tampering | a file left under `<extensionRoot>/cache/search/` by an earlier build | low | mitigate | No code opens an index file. `orchestrators/plugin/search.ts:19-30` imports no file-system, persistence, or index module. `createSearchPlugins(loadRows = loadPluginListPayload)` takes no store (`:345-347`), and `orchestrators/plugin/operations.ts:219` binds `createSearchPlugins()`. `git grep -n -i -E 'searchIndex\|search-index\|minisearch\|cache/search' -- extensions` finds only the unrelated `searchIndex` parameter of `domain/submodule-selection.ts` and `orchestrators/marketplace/submodule-step.ts` (the submodule step's own parameter). The test `test/orchestrators/plugin/search.test.ts:1604-1652` seeds `cache/search/tools.json` holding `{` (`:1608-1610`), then checks the same rows as `list`, the same sorted tree of the hermetic root before and after the search (`:1615`, `:1648`), and the same file bytes (`:1649`). `test/orchestrators/plugin/operations.test.ts:1206` checks that the bound `searchPlugins` writes no file. Commit `1e302ab6`. | closed |
| T-05-02 | Tampering | the T-01-02 surface: index writes and deletes through a linked `cache/` directory | medium | mitigate | Every writer is gone. `1e302ab6` removed the store from the search. `eae1b508` removed the `refresh` of `marketplace add` (`orchestrators/marketplace/add.ts`, settle step). `a51d8376` removed the `refresh` of `marketplace update` and of plugin update's sync (`orchestrators/plugin/update-flow.ts`, `refreshFramed` and `syncMarketplaceBySwap` are back to `void`) and the `drop` of `marketplace remove`. `aa2aa601` removed the `drop` of `reset` (`orchestrators/reset/reset.ts:200-214`) and the two index modules. `891ee9c6` removed `ScopedLocations.searchIndexFile` from `persistence/locations.ts`. `git grep -n -E 'searchIndexStore\|search-index-io\|searchIndexFile' -- extensions test` finds nothing. Whole-tree assertions that fail on any file under `cache/search/`: `test/orchestrators/reconcile/apply.test.ts:2149-2158` (its tree holds `cache/`, `cache/plugins/`, and `cache/plugins/mp.json/`) and `test/orchestrators/marketplace/add.test.ts:3285-3289` (`cache/` with `unrelated.json` only). The completion cache files under `cache/` still follow a link at `cache/`. T-05-11 tracks them. | closed |
| T-05-03 | Denial of service | the substring scan of `rankMatch` over catalog text | medium | mitigate | `termError` refuses a term of more than 256 code points (`edge/handlers/plugin/search.ts:80-92`, the cap `:28`, the count `:89` with `Array.from`, which counts code points). The handler returns at `:114-118`, before it calls `searchPlugins` (`:120`), and `searchPlugins` has one caller (`git grep` of `extensions`). The check runs after the unknown-flag, `--limit`, no-term, and blank-term checks. Tests in `test/edge/handlers/plugin/search.test.ts`: refusals at `:95-130` (257 letters, 257 astral characters, 257 after a short term, a quoted phrase of 257 code points, and the order against a blank term, an unknown flag, and `--limit 0`), run in a boundary with one emission and no `cwd` (`:132-143`), so the handler reads nothing; 256 letters and 256 astral characters still search (`:200-208`). Scenario `features/plugin/search.feature:81-88`. Measured on the real `rankMatch` (see Notes, Extra check 3): a term at the cap costs at most 0.4 s per megabyte of text. Commits `249549d3` and `672a39c9`. | closed |
| T-05-04 | Information disclosure | the refusal message | low | mitigate | The message is fixed text with the limit and no term (`edge/handlers/plugin/search.ts:90`). The tests compare the exact text (`TERM_TOO_LONG`, `test/edge/handlers/plugin/search.test.ts:30`) for terms of 257 characters. The scenario checks it in JSON (`features/plugin/search.feature:87`). The catalog state `search-term-too-long` (`docs/output-catalog.md:794-797`) has a fixture (`test/architecture/catalog-uat/fixtures/plugin-search.ts:188`). | closed |
| T-05-05 | Tampering | `package-lock.json` | medium | mitigate | `git diff --numstat d2b49fa2..96824c95 -- package.json package-lock.json` prints `0 7` for the lock and `0 1` for `package.json`, in one commit (`aa2aa601`). The seven removed lines are the lines that `8f68cc8c` added: the `minisearch` line of the root `dependencies` and the `node_modules/minisearch` block with its `integrity` hash (`git show 8f68cc8c -- package-lock.json`). No other line moved. | closed |
| T-05-06 | Tampering | files left under `<extensionRoot>/cache/search/` by an earlier build | low | accept | See AR-05-02. Nothing reads, follows, or deletes them (T-05-01). `reset` removes them with the extension root: `clearExtensionRoot` (`orchestrators/reset/sweep-removals.ts:79-98`) removes every child of the root except the lock, `git-neutral`, `state.json`, and `data/`, and `childrenRemoval` (`:163-179`) removes a linked child as a link, without following it. The sweep test seeds `cache/search/mp.json` (`test/orchestrators/reset/sweep.test.ts:112`) and expects a root of only `data/`, `data/_shared/`, and `git-neutral` (`:158-175`). | closed |
| T-05-07 | Spoofing | a display name that copies another plugin's name | low | mitigate | The display name reaches one consumer, `rankMatch` (`domain/search-match.ts:101-109`, `:122-134`). `git grep -n displayName -- extensions` finds it in the schema (`domain/components/plugin.ts:36-39`, `:80`), the loader (`domain/manifest.ts`), the candidate (`orchestrators/plugin/list-flow.ts:203`, `:351-352`, `:363`, `:377`), the search, and the ranking, and in no row, selection, or notification module. Every key and row uses the plugin `name`, the marketplace, and the scope (`orchestrators/plugin/search.ts:83-85`, `:91-98`, `:276-278`). A key holds the scope and the marketplace, so a display name never reaches a row of another marketplace or scope. Tests: `test/orchestrators/plugin/search.test.ts:1105-1126` (a display name alone selects an entry and an installed plugin, and the row shows the plugin name), `:1129-1161` (the row of `zeta-deploy` is by its name). Scenario `features/plugin/search.feature:263-292`. | closed |
| T-05-08 | Denial of service | a catalog whose entry has a display name that is not text | low | accept, superseded by a mitigation | See AR-05-04. The plan accepted that one such entry fails its catalog "as upstream refuses it". The review found that upstream sets the entry aside, and commit `25c9a12c` did the same. A named entry with a display name that is not text, `null` included, becomes the stub `{ name, source: { source: "unsupported" } }`. An entry with no name is dropped. The other entries load. Code: `domain/manifest.ts:59-61`, `:74-97`, `:99-124`, called from the one reader of marketplace files (`:158`). Tests: `test/domain/manifest.test.ts:251-271` (`42` and `null`), `:273-285` (no name), `:287-305` (a good entry beside a bad one), `:307-322` (invalid dependencies stay on the stub), `:109-110` (an entry that is not an object still fails the schema). Scenario `features/plugin/search.feature:350-375`. The accepted risk no longer exists. | closed |
| T-05-09 | Denial of service | a marketplace whose broad name makes its whole catalog match common terms | low | accept | See AR-05-03. A match through the marketplace name alone returns `NO_CREDIT` (`domain/search-match.ts:118`, `:125-127`), and the rank compares `pluginFieldMatches` after the two older numbers (`:190-195`). `--limit` (20 by default) cuts the list. Tests: `test/domain/search-match.test.ts:483-557`, `test/orchestrators/plugin/search.test.ts:1321-1360` (a description match sorts above a marketplace-only match) and `:1362-1420` (a marketplace-only match selects the plugin, an installed plugin that its catalog dropped included). Scenario `features/plugin/search.feature:329-347`. | closed |
| T-05-10 | Repudiation | the reversal of D-PS-01 | low | mitigate | `.planning/PROJECT.md:2810` keeps the D-PS-01 text, adds "Reversed by D-PS-10 on 2026-12-15", and ends with `-- Reversed 2026-12-15 (maintainer, D-PS-10)`. D-PS-10 (`:2819`) records the maintainer decision of 2026-12-15 and the measured medians (a scan takes 0.3 ms at 300 plugins, 2 to 3 ms at 5,000, and 25 to 40 ms at 50,000). D-PS-03 ends "It writes no file (D-PS-10)." | closed |
| T-05-11 | Tampering | the open containment concern T-01-02 | medium | mitigate | `.planning/codebase/CONCERNS.md:60-65` keeps `T-01-02 ... medium, open` and re-scopes it to the completion cache files (`pluginCacheFile`, `marketplaceNamesCacheFile`). The auditor checked its caller list against the code: `dropMarketplaceCache` and `invalidateMarketplaceNames` are called from `orchestrators/marketplace/{add:1386-1391, update:1013, remove:1215-1216}.ts`, `orchestrators/plugin/{install-flow-results:208, uninstall:1288, update-swap:1860}.ts`, and `orchestrators/reset/reset.ts:210-213`, and `getPluginIndex` from `edge/completions/data.ts:398`, `:460`, `:516`. Those are the files that the entry names. It also says that D-PS-10 removed the search's part. | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Where the reason is recorded | Accepted By | Date |
|---------|------------|-----------|------------------------------|-------------|------|
| AR-05-01 | T-05-SC | No plan of this phase installs a package. Plan 05-03 removes one dependency by a reviewed reverse patch, and T-05-05 checks that patch line by line. | The `<threat_model>` of each of the six plans. | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-15 |
| AR-05-02 | T-05-06 | No code reads, follows, or deletes a leftover `cache/search/` file. A delete through a linked `cache/` would leave the scope, so no cleanup code is added. `reset` removes the files with the extension root. | `05-03-PLAN.md` `<threat_model>`; D-PS-10 (`.planning/PROJECT.md:2819`); P5-DC-04 (`.planning/DUBIOUS-CHOICES.md:1496`). | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-15 |
| AR-05-03 | T-05-09 | A match through the marketplace name alone gets no name, whole-word, or plugin-field credit, so with one term it sorts after every match in a plugin's own text. `--limit` cuts the list. The user added the marketplace and can remove it. For several terms the claim is narrower: a plugin with more whole-word matches can sort above one whose terms all match its own text (D-PS-11, review IN-01). | `05-05-PLAN.md` `<threat_model>`; D-PS-11 (`.planning/PROJECT.md:2820`); P5-DC-02 (`.planning/DUBIOUS-CHOICES.md:1475`). | Plan-time register, unattended run. The operator has not reviewed it. D-PS-11 itself is a maintainer decision. | 2026-12-15 |
| AR-05-04 | T-05-08 | Withdrawn. The plan accepted that a display name that is not text fails its catalog. Its reason, "as upstream refuses it", was wrong: Claude Code 2.1.322 sets the entry aside. Commit `25c9a12c` did the same, so there is no risk left to accept. | The plan text is stale (`05-04-PLAN.md`, `05-04-SUMMARY.md`), and so is P5-DC-07 (`.planning/DUBIOUS-CHOICES.md:1513-1520`). See F-05-02. D-PS-11 carries the current rule. | Not applicable. | 2026-12-15 |

*Accepted risks do not resurface in future audit runs.*

---

## Open Below the Threshold

### F-05-01: many entries of one name and one description cost the square of their number in the search (medium, new)

The extra check of the JSON key found this. It is outside the register, and nobody has accepted it. The block threshold is high, so it does not count toward `threats_open`.

`recordDisplayNames` adds each distinct display name of a catalog entry to the set under its key (`orchestrators/plugin/search.ts:106-118`). `bestHit` then ranks a plugin once for each name in that set (`:125-144`). Both passes call it for every candidate (`:166`) and every composed row (`:277`). A catalog of N entries that share one name and one description and carry N different display names gives N candidates and N rows, and each ranks N times, in both passes. Before `a810626c`, the key kept one display name, so the cost was linear.

Measured on a `git archive HEAD` copy, with a fake row source that returns the N candidates and N rows that `list`'s row source gives for such a catalog, and the term `variant`:

| Entries | Search time |
|---------|-------------|
| 500 | 0.31 s |
| 1,000 | 1.05 s |
| 2,000 | 3.8 s |

The time grows about four times for each doubling. At 20,000 entries (a catalog of about 2 MB) it would be about 6 minutes. That figure is extrapolated, not measured. The search holds Pi's single thread for that time. Only a marketplace that the user added can ship such a catalog, and it needs no special value, only distinct display names. T-02-01 had the same precondition and was rated medium.

Fix: the terms are fixed for the whole search, so the best display name of a key is the same for every row of that key. Rank each key once, for example by keeping the best-ranking display name when the name is recorded, or by keeping the hit of each key. The cost then returns to linear. The uncommitted edit of `search.ts` in the worktree (`hitOfEachKey`) seems to do the second. The auditor did not audit it. Add a cost test with a few thousand entries of one key.

### F-05-02: two DUBIOUS-CHOICES entries still describe behavior that the review fixes removed (low, new)

`.planning/DUBIOUS-CHOICES.md` P5-DC-07 (`:1513-1520`, "Medium, open") says that a display name that is not text fails its catalog in every command. P5-DC-08 (`:1522-1526`) says that the first entry's display name counts for two entries of one key, and that a test states the limit. Commit `25c9a12c` and commit `a810626c` removed both behaviors. D-PS-11 (`.planning/PROJECT.md:2820`) was amended, and the two entries were not. The plan text of T-05-08 has the same stale reason (AR-05-04). A reader of the log would think that a divergence from upstream still stands. The code is right, and the records are not.

Fix: mark P5-DC-07 and P5-DC-08 as resolved by the review fixes, with the commit IDs, or rewrite them. No code change.

### F-05-03: the term cap bounds the length of a term and not the number of terms (low, new)

T-05-03 names the length of one term, and the cap closes that. The handler sets no limit on how many terms a line holds, and `rankMatch` tests every term of a candidate until one fails. A line of repeated terms that every candidate holds costs time in proportion to the number of terms. Measured on the real `rankMatch` with a plausible description of about 80 characters and the term `e`, for 500 candidates: 1,000 terms (a 2 KB line) 0.27 s, 10,000 terms (20 KB) 2.4 s, 50,000 terms (100 KB) 12 s. The cost is linear in the candidates, so 5,000 candidates cost ten times as much. A 20-word sentence over 5,000 candidates costs 3 ms, because the first word that a candidate lacks ends its work. Only the user's own command line can cause this. 03-SECURITY.md accepted the cost of the user's own flags in the same way. The note there that "every cost is bounded by the size of the catalog" does not hold for this shape, which is catalog times terms. It is not in the register and nobody has accepted it.

Fix, if the operator wants one: a cap on the number of terms, or on the total length of the line, in `termError`.

### T-01-02 (Phase 1): a symlink at `cache/` (medium, still open, re-scoped)

Phase 5 removes the search's part of this risk. The search writes no file, `marketplace add`, `marketplace update`, plugin update's sync, `marketplace remove`, and `reset` no longer write or delete under `cache/search/`, and `searchIndexFile` is gone. The completion cache files still follow a link at `cache/`: `pluginCacheFile` starts its containment walk at `cache/`, and `marketplaceNamesCacheFile` has no check. CONCERNS.md names them and the commands that reach them (T-05-11). The severity stays medium, below the threshold. T-01-02 is still open, and nobody has accepted it.

---

## Notes

### Extra check 1: a display name that is not text, set aside as a stub

- **Where it runs.** `loadMarketplaceManifestUncached` is the one reader of `marketplace.json` (`domain/manifest.ts:137-169`, CACHE-06). It calls `isolateInvalidEntries` (`:158`) before the schema check (`:159`), so every consumer sees `displayName` as text or absent. `PLUGIN_ENTRY_SCHEMA` still declares `Type.Optional(Type.String())` (`domain/components/plugin.ts:36-39`, `:80`), and only the catalog entry schema has it. `MARKETPLACE_VALIDATOR` is private to the module, so no other path validates a catalog.
- **Fail closed, per entry.** The stub `source` is `{ source: "unsupported" }`. `list`, `info`, and the search show `(unavailable) {unsupported source}` (scenario `features/plugin/search.feature:350-375`), and the resolver cannot install it. An entry with no name is dropped. No installed plugin can have an entry with no name, so a drop orphans nothing. The comparison text (`comparisonJson`) is taken before the isolation (`:157`), so the cache check sees the real file.
- **The debug line.** `hookDebugLog` gets the fixed text `Invalid <dependencies|displayName> in marketplace entry <index>; isolating the entry.` (`:81`). The field is one of two literals and the index is a number, so no catalog text reaches the log.
- **A named entry with valid dependencies and a bad display name loses those dependencies** (`test/domain/manifest.test.ts:287-305`). The stub cannot be installed, so nothing reads them.
- **Not probed.** `update` of an installed plugin whose entry becomes a stub. The stub path is the one that invalid `dependencies` have used since earlier phases. `info.ts` keeps the recorded install state for a stub (`invalidManifestBlock`, `orchestrators/plugin/info.ts:1625`).
- **Guard test.** `test/architecture/partial-vocabulary-guard.test.ts` now masks the exact stub text with `replaceAll`, not `replace`. It still masks only that string, in the same two files (`manifest.ts` and `manifest.test.ts`). The gate is not weaker for any other text.
- **Result.** Not a threat of its own. It removes the accepted risk of T-05-08. The register's severity for T-05-08 (low) stands.

### Extra check 2: the JSON key of the display names

- **The key is unambiguous.** `displayNameKey` is `JSON.stringify([scope, mpName, name, description])` (`orchestrators/plugin/search.ts:91-98`). JSON escapes quotes and control characters, so a name cannot forge another key. A probe of nine keys, including `a","b`, a name with U+0000, `__proto__`, a marketplace of `tools","a`, and a description that is absent, empty, or the text `null`, gave nine different keys. An absent description becomes `null`, and the text `null` becomes `"null"`. The schema allows a description only as text or absent, so `null` cannot come from a catalog.
- **No prototype risk.** The store is a `Map` keyed by strings, with a `Set` of strings as value (`:88`, `:183`, `:365`). A plugin named `__proto__` made an ordinary key and polluted nothing.
- **No sharing across a boundary.** The key holds the scope and the marketplace, so a display name never helps a row of another marketplace or scope. Entries of one catalog that share the name and the description share their display names, on purpose (D-PS-11).
- **A key that fails to match finds no display name.** The row then ranks by its own name, description, and marketplace. The result is a smaller match set, not a larger one. The candidate and the row take the description from the same field of the same entry (`list-flow.ts:364`, `:378`, `list-candidate-row.ts:51`, `list-installed-row.ts:261-262`), so the two keys are equal for a catalog entry.
- **The cost.** See F-05-01.

### Extra check 3: the cost at the term cap

Measured on the real `domain/search-match.ts` (a pure module). `String.prototype.indexOf` compares the whole term at each occurrence, so the cost is text length times term length when the term matches at many places. One 256-character term over text made of `a` took 38 ms at 100,000 characters, 383 ms at 1 MB, and 1.7 s at 4 MB. A term that does not match took under 10 ms at every size, for the shapes tried (`b` plus 255 `a`, `a` x 127 plus `b` plus `a` x 127, and 255 `a` plus `b`). For contrast, the refused sizes took 0.76 s (5,000 characters over 200,000) and 2.8 s (20,000 over 200,000). The cap lowers the cost by the ratio of the term lengths. It does not remove it: a 4 MB description still costs 1.7 s for each term. The size of a catalog stays uncapped (AR-01-03).

### Other notes

- **NFR-5 and D-PS-03.** `eslint.config.js`, `rule-packs/`, `.fallowrc.json`, `tsconfig.json`, and `AGENTS.md` have no change in the phase (`git diff --stat` is empty for them). `orchestrators/plugin/search.ts` imports no platform, git, or fetch module (`:19-30`) and stays outside `NETWORK_SEAMS`, so BLOCK F still lints it. The search writes no file. T-03-05 (high, Phase 3) is not weakened.
- **Search match cannot become a pattern.** `domain/search-match.ts` builds no pattern from a term. The four regular expressions are constants (`:22-25`).
- **The timing script.** The phase edits only budgets and comments in `test/live-uat/search-timing.mjs`. The sandbox checks of T-03-13 are unchanged.
- **Unregistered flags.** No summary lists a flag. Two changes of the review fixes have no threat of their own: the stub (Extra check 1) and the key (Extra check 2). The stub replaces the accepted risk of T-05-08. The key adds F-05-01. Neither is a blocker.
- **Local leftover.** `node_modules/minisearch` is still on disk in this worktree. It is not tracked, and `package-lock.json` no longer names it.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-15 | 12 | 12 (9 mitigated, including T-05-08, which the plan accepted and `25c9a12c` replaced by a mitigation; 3 accepted) | 0 in the register. Below the threshold: F-05-01 (medium, new), F-05-02 (low, new), F-05-03 (low, new), and T-01-02 (medium, Phase 1, re-scoped) | gsd-security-auditor at `96824c95` |

What the auditor ran:

- Read the six plans, the six summaries, `05-REVIEW.md`, `05-REVIEW-FIX.md`, `05-CONTEXT.md`, `04-SECURITY.md`, and `03-SECURITY.md`, and `git diff d2b49fa2..96824c95 -- . ':(exclude).planning'`.
- `git grep` of `extensions`, `test`, `features`, the documents, and `package*.json` for the index, the store, the path getter, and MiniSearch. `git diff --numstat` over `package.json` and `package-lock.json`, and over `AGENTS.md`, `eslint.config.js`, `rule-packs/`, `.fallowrc.json`, and `tsconfig.json`.
- A caller check with `git grep` of the completion cache functions, `pluginCacheFile`, `marketplaceNamesCacheFile`, and `searchPlugins`.
- Probes in `/tmp/claude-1000/s/148827282301/scratchpad/sec-5/`, each with `HOME` and `PI_CODING_AGENT_DIR` in that folder: `key-probe.mjs` (the nine keys), `cost-probe2.mjs`, `cost-probe3.mjs`, `cost-probe4.mjs`, and `terms-probe.mjs` (the real `rankMatch`), and `dup-probe.mjs` and `dup-probe-head.mjs` (the real `createSearchPlugins` over a fake row source, the second one on a `git archive HEAD` copy under `sec-5/head/`). The first run of `cost-probe.mjs` was stopped, because its largest shapes ran for minutes. It produced no result.
- The auditor did not run `npm run check`, ESLint, fallow, cucumber, unit tests, or coverage. It did not run the real row source over a catalog of repeated entries. It did not probe `update` of an installed plugin with a stub entry. It changed no file in the repository, and it never touched the real `~/.pi/agent`.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-15 by the automated audit, for commit `96824c95`. The operator has not yet reviewed the accepted risks of this phase. Four items stay open below the threshold, and nobody has accepted them: F-05-01 (medium), F-05-02, and F-05-03 of this phase, and T-01-02 of Phase 1. F-05-01 deserves a fix before the milestone closes: it came in with the review fix of WR-01.

## Changes after the audit

The orchestrator changed the audited code after `96824c95`.

- **T-05-08:** the stub for a display name that is not text is taken out, because it hid the plugin's dependencies from the dependents index (second code review, B-1). The entry schema accepts any value, and the search reads the display name only when it is text. No catalog fails, and no other command reads the field. The threat stays closed, with this mitigation. The text of Extra check 1 describes the code at `96824c95` only.
- **F-05-01:** fixed. `hitOfEachKey` in `orchestrators/plugin/search.ts` ranks each key once.
- **F-05-02:** fixed. P5-DC-07 and P5-DC-08 describe the code.
- **F-05-03:** accepted, and logged as P5-DC-12. Only the user's own command line can give that many terms.
