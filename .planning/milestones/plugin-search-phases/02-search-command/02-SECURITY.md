---
phase: "02"
slug: "search-command"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-14"
---

# Phase 02 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

The register was written at plan time, in the `<threat_model>` block of each of the four plans. The security auditor checked each mitigation against the code at commit `c42382d4`. It then checked T-02-01 again, and the line numbers of every row, at commit `3440058a`. It looked for no new threats. All four plan summaries report no threat flag. Source paths below are relative to `extensions/pi-claude-marketplace/`, unless they start with another top-level directory.

The auditor did not run `npm run check`, cucumber, or coverage. A full `npm run check` ran on the same tree at the same time. ESLint without a cache passes on the five search source files.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| User terms to the match | Terms come from the command line or from a script in RPC mode. Any text is possible, including regex syntax. | Search terms |
| Catalog text to the match | Names and descriptions come from catalogs that a third party publishes. | Plugin names and descriptions |
| Selection to the list row source | The search tells `list`'s row source which rows to build. `list`, `browse`, and the LLM list tool must not change. | Plugin names |
| Catalog text to the terminal | Catalog strings reach Pi's terminal through the row grammar. | Names, marketplace names, versions, descriptions |
| Extension to JSON consumers | The `plugin-search` payload is a public contract for scripts. | The search payload |
| Catalog files on disk to the search | Catalogs and their index files sit in scope directories that a publisher or another process can change. | Catalog entries, index files |
| Search to the scope directories | The index file is the only write of the command. | The index file |
| Extension to the network | NFR-5 and D-PS-03 forbid any crossing. | None |
| Scenario harness to the user's machine | Scenarios start real Pi processes that read and write a home. | The user's Pi state |
| Search to the loopback git host | A git-source plugin must not reach the git host during a search. | None |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
|-----------|----------|-----------|----------|-------------|----------|--------|
| T-02-SC | Tampering | npm installs | low | accept | See AR-02-01. No commit in `29b6b9d2..3440058a` touches `package.json` or `package-lock.json`. | closed |
| T-02-01 | Denial of service / Tampering | `rankMatch` over user terms (ReDoS, pattern injection) | medium | mitigate | No term becomes a pattern, a path, or a shell argument. Terms reach only `indexOf` and `toLowerCase` (`domain/search-match.ts:72-87`, `:101-106`) and the MiniSearch query (`domain/search-index.ts:127-141`). The four patterns are fixed constants (`search-match.ts:22-25`). Commit `06be6977` makes each whole-word check read only the code points next to an occurrence. `startsWord` reads two code units (`:47-49`) and runs first (`:79`). `endsInWord` walks back over the marks just before the occurrence, then tests one code point (`:29-44`). Four cost-guard rows each run 200,000 repeats and must finish in under 5 s (`test/domain/search-match.test.ts:242-279`). The fix record shows that each row fails on the old code. The re-audit measured a linear cost. See Notes. | closed |
| T-02-02 | Information disclosure / Tampering | the shared row source of `list`, `browse`, and the LLM list tool | medium | mitigate | `select` is optional (`orchestrators/plugin/list-flow.ts:192-197`), and `ListPluginsOptions` omits it (`:205-208`). Without it, `selectionOf` picks every name (`:330-332`), and the fold adds no name (`:628-629`). The other three callers pass none (`edge/handlers/tools.ts:443-466`, `edge/handlers/plugin/browse.ts:101-107`, `list-flow.ts:917-920`). The handler is the only caller of `searchPlugins` (`orchestrators/plugin/operations.ts:220`). | closed |
| T-02-03 | Tampering (gate erosion) | the temporary fallow route for `domain/search-match.ts` | low | mitigate | Commit `521d7da7` added one entry file and its four exports to `.fallowrc.json`. Commit `55d01928` removed both. That commit also adds the first importer, `orchestrators/plugin/search.ts`. `.fallowrc.json` now has one `entry` and no `ignoreExports` key. | closed |
| T-02-04 | Information disclosure | row and block names in text and JSON (NFR-9) | medium | mitigate | `presentPluginSearch` (`shared/notification-present.ts:333-341`) resolves rows through `resolveRows`. `resolveRows` redacts each block name with `redactCredentials` and each row name with `redactRowName` (`shared/notification-resolve.ts:395`, `:412`). A JSON row takes `marketplace` from the redacted block name (`shared/notification-json.ts:185-191`). The text body reads the same resolved names (`shared/notification-grammar.ts:1097-1102`). Tests: `test/shared/notification-present.test.ts:578`, `test/shared/notification-json.test.ts:1889`. | closed |
| T-02-05 | Tampering | the `plugin-search` wire contract | medium | mitigate | `SEARCH_ROW` and `PLUGIN_SEARCH_PAYLOAD` set `additionalProperties: false` (`shared/notification-wire.ts:618-621`, `:627-636`). `test/architecture/wire-schema.test.ts:52-73` requires that the committed schema equals a fresh build, byte for byte. Wire cases reject a row with no `scope`, with no `marketplace`, or with an extra field, and a payload with an extra field (`test/shared/notification-wire.test.ts:363`, `:368`, `:375`, `:392`). | closed |
| T-02-06 | Repudiation | outcome classification for JSON consumers | low | mitigate | `isStructuredOutcome` returns true for `plugin-search` (`shared/notification-dispatch.ts:118`). Both jq examples list the kind (`docs/json-output.md:38`, `:87`). The docs test runs the example over the kind (`test/architecture/json-output-docs.test.ts:450`). | closed |
| T-02-07 | Tampering / Spoofing | control characters in catalog text on the terminal | low | accept | See AR-02-02. The search does not make the risk worse. Its rows use `list`'s row helpers on the same strings (`formatRowTokens`, `composeRowTailLines`, `shared/notification-grammar.ts:1097-1102`). No output repeats a term. | closed |
| T-02-08 | Information disclosure | network access from `search` (NFR-5, D-PS-03) | high | mitigate | `orchestrators/plugin/search.ts` and `domain/search-match.ts` are not in `NETWORK_SEAMS` (`eslint.config.js:60-99`). BLOCK F (`eslint.config.js:610-648`) applies to `search.ts`, as `--print-config` shows, and ESLint passes on it. The rule pack bans network modules everywhere, and `fetch` everywhere except one file (`rule-packs/architecture.json:110`, `:131`). The modules that `search.ts` imports for values do not include `clone-cache.ts`, `hosted-catalog.ts`, or `package-manager.ts`. They include `platform/git.ts` only through an import that `list-flow.ts` already had, of `orchestrators/marketplace/shared.ts`. Only `listPlugins` calls the two functions of that import (`list-flow.ts:899-902`). `loadPluginListPayload` calls neither. The store imports no network module (`persistence/search-index-io.ts:24-41`). `eslint.config.js` and the rule pack have no net change since `29b6b9d2`. | closed |
| T-02-09 | Spoofing | a look-alike or invalid catalog (D-PL5-28) | medium | mitigate | When the loader rejects a catalog, the row source returns a failed block before the selection runs (`list-flow.ts:665-677`). The selection runs only after that check (`:687`). With no loaded catalog, the selection opens no index (`orchestrators/plugin/search.ts:99-100`). Test: `test/orchestrators/plugin/search.test.ts:523-539`. | closed |
| T-02-10 | Tampering | a stale or edited index file | medium | mitigate | The index only proposes names. The search keeps a name only if the loaded catalog has it (`search.ts:67-68`). It then checks the name with `rankMatch` (`:101-105`) and checks each built row again (`:114-125`). Rows come only from `list`'s row builders. When `open` fails, the search checks the whole loaded catalog (`:69-75`). Test: an index that proposes `ghost` and `deploy` selects only `code-review` (`search.test.ts:192-218`). | closed |
| T-02-11 | Tampering / Elevation of privilege | the index write path (NFR-10) | medium | mitigate | The search passes `locationsFor(input.pluginScope, opts.cwd)` and a marketplace name from `state.json` (`search.ts:62-66`). The store writes through `searchIndexFile` (`persistence/search-index-io.ts:127`). That getter runs `assertSafeName` and `assertPathInside` (`persistence/locations.ts:441-446`). The store then writes with `atomicWriteText` (`search-index-io.ts:206`). The search builds no path. With `--scope`, the other scope's selection returns before `open` (`search.ts:95-97`). Test: `search.test.ts:436-473`. The T-01-02 gap, a symlink at `cache/`, also applies to this write. See Notes. | closed |
| T-02-12 | Repudiation | an unreadable `state.json` shown as no match | medium | mitigate | `createSearchPlugins` has no `catch` (`search.ts:150-169`). The rejection reaches `edge/command-run.ts`, which calls `notifyCommandError` (`:61`, `:78`). Tests: `search.test.ts:757-776`, `test/edge/handlers/plugin/search.test.ts:120-134`. | closed |
| T-02-13 | Tampering | unvalidated input (flags, empty terms) | low | mitigate | The handler refuses an unknown flag, no term, and a blank term before any file is read (`edge/handlers/plugin/search.ts:22-37`). There are eight refusal cases (`test/edge/handlers/plugin/search.test.ts:61-85`). A search of the four search modules finds no run-time `RegExp`, no `path.`, no file write, no process start, and no `fetch`. | closed |
| T-02-14 | Tampering / Information disclosure | scenario runs and the real `~/.pi/agent` | medium | mitigate | `features/support/isolated-pi-home.ts:38-41` points `HOME` and `PI_CODING_AGENT_DIR` at the sandbox. The one new step (`features/step_definitions/marketplace/publishing.steps.ts:197-202`) calls the existing `offer` helper (`:100-106`). The only harness change adds a `description` field (`features/lib/path-marketplace.ts`). The unit and handler tests use `createHermeticEnvironment`. | closed |
| T-02-15 | Information disclosure | network access from `search`, proven in Pi | high | mitigate | The scenario at `features/plugin/search.feature:420-442` searches for a git-source plugin that has no clone. It expects a `remote` row, then asserts that the git host receives no request. The step asserts no request and no connection (`features/step_definitions/git-host.steps.ts:671-673`). The auditor did not run it. The fix report records that all `search.feature` scenarios passed under the adapter profile. | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-02-01 | T-02-SC | No plan of this phase installs a package or changes a lock file. No commit in `29b6b9d2..3440058a` touches `package.json` or `package-lock.json`. | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |
| AR-02-02 | T-02-07 | `list` prints the same catalog strings with the same row helpers, and does not remove terminal control characters. The search adds no new path for these strings, and it repeats no term. The fix belongs to `list` and `search` together. This is recorded as P2-DC-16 (`.planning/DUBIOUS-CHOICES.md:554-561`, `02-CONTEXT.md:81`). | Plan-time register (P2-DC-16), unattended run. The operator has not reviewed it. | 2026-12-14 |

*Accepted risks do not resurface in future audit runs.*

---

## Notes

- **T-02-01, found and closed.** The first audit, at `c42382d4`, found that the whole-word scan grew with the square of the field length. For each occurrence, it ran a pattern with no start anchor over all the text before the occurrence. A 60,000-character description of `a`, searched with `a`, took 6.2 s. One 1 MB description could hold Pi's single thread for about half an hour. Only a catalog that the user added can hold text that long. The third code review pass found the same problem (WR-08). Commit `06be6977` replaced the scan with the checks described in the T-02-01 row. At `3440058a`, the auditor re-ran its probes against the real module, at the earlier sizes and at 1 MB, while `npm run check` ran on the same machine:
  - With a term of 1 to 4 code units, every shape tried is linear. The shapes were the earlier ones; long runs of marks, BMP and astral; terms made of marks; terms that start or end with a mark; lone high and low surrogates; and overlapping occurrences. The worst result at 1 MB was about 0.4 s: a letter, 1,000 marks, and a space, repeated, searched with a mark. Doubling the text to 2 MB and 4 MB doubled the time.
  - Some earlier cases, now at 1 MB: `a` searched with `a` took 92 ms, `a` plus U+0301 took 109 ms, and plain English searched with `e` took 18 ms.
  - One shape still grows faster than linear: a long term that overlaps itself, over a long text that repeats it. `String.prototype.indexOf` compares the whole term at each occurrence, so the cost is the text length times the term length. A 1,000-character term over 1 MB took 0.87 s. A term of 1,000 marks over 1 MB of marks took 1.1 s. A 100,000-character term over 200,000 characters took 7.4 s.
  - That last shape needs the user to type a very long term, so a catalog alone cannot cause it. A term that is longer than the field stops at once. The auditor does not count it as an open threat.
- **T-01-02 and the search.** The search changes the exposure of T-01-02. `store.open` rebuilds and saves the index whenever the saved file is missing or out of date (`persistence/search-index-io.ts:217-233`). So `search`, an ordinary command that changes no installation, now triggers a write through `searchIndexFile`. A probe in a scratch home linked the project scope's `<extensionRoot>/cache` to a directory outside the scope. `store.open` then wrote `<outside>/search/tools.json`. The precondition is the same as in Phase 1: the attacker must be able to write the extension root. For the project scope, that root is in the working tree (`<cwd>/.pi/`), so a cloned repository could ship the link with a `state.json`. The tab-completion cache already wrote through `cache/` before this phase (`shared/completion-cache.ts:338`, `:350`). The severity stays medium, below the threshold. T-01-02 is still open, and nobody has accepted it.
- **T-02-08 evidence.** The plan listed an `https.request` trap in the handler test. Commit `52b898aa` removed it (WR-05), because it could not fail: the rule pack bans `https` in every extension file. The BLOCK F lint and the git-host scenario of T-02-15 now carry the proof.
- **Generation gate (GEN-03).** `plugin search` is not in `EXEMPT_COMMAND_IDS` (`edge/state-generation-gate.ts:22-27`). `edge/register.ts:232` runs every routed handler through the gate, and `search` is routed at `edge/router.ts:326`. Tests: `test/edge/state-generation-gate.test.ts:44` and `features/plugin/state-generation-refusal.feature:44`.
- **JSON payload.** A search row is `list`'s `wireRow` with two added fields: `marketplace`, the redacted block name, and `scope` (`shared/notification-json.ts:185-191`, `:423`). The failed blocks use `list`'s `toWireMarketplaces`. The payload has no field, path, or secret that `list`'s payload lacks.
- **Debug log.** When the index does not open, the search logs it through `hookDebugLog` (`orchestrators/plugin/search.ts:70-73`). `hookDebugLog` redacts every line with `redactShownText` (`shared/debug-log.ts:32-36`). The line holds the marketplace name and the error message, and no term.
- **Changes since the first audit.** Besides `06be6977`, the commits `3f966dd8` and `f8f28aa6` change only tests and the duplicate-name scenario. They change no other row's evidence. Line numbers have been updated in `domain/search-match.ts`, `test/orchestrators/plugin/search.test.ts`, and `features/plugin/search.feature`.
- **Severity label.** `.planning/DUBIOUS-CHOICES.md:554` marks P2-DC-16 as "Medium", but the plan row T-02-07 says low. This audit uses the plan's value. Both values are below the threshold.
- **Code review.** WR-03, IN-02, and IN-03 stay open by operator decision. None of them is a security finding.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-14 | 16 | 15 (13 mitigated, 2 accepted) | 1 (T-02-01, medium, below the high threshold) | gsd-security-auditor at `c42382d4` |
| 2026-12-14 | 16 | 16 (14 mitigated, 2 accepted) | 0 | gsd-security-auditor at `3440058a` (re-audit of T-02-01 after `06be6977`) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-14 by the automated audit. The operator has not yet reviewed the accepted risks of this phase, or T-01-02 of Phase 1, which is still open below the threshold and not accepted.
