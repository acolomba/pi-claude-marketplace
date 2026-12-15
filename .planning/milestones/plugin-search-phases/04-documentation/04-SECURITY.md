---
phase: "04"
slug: "documentation"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
threats_total: 9
threats_closed: 9
asvs_level: 1
audited: "2026-12-15T03:18:23Z"
created: "2026-12-14"
---

# Phase 04 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

The register was written at plan time, in the `<threat_model>` block of each of the three plans. It has 9 threats: T-04-SC and T-04-01 to T-04-08. T-04-SC appears in every plan and counts once. The security auditor checked each mitigation against the tree at commit `09df345b` (`git diff 85122890..09df345b -- . ':(exclude).planning/phases'`). All three plan summaries report no threat flag.

The phase changes documents, the catalog fixtures and tests, and one production line: the `export` of `SEARCH_HELP` in `edge/handlers/plugin/help.ts`. The orchestrator asked for extra checks of the documents: unsafe run lines, private data in examples, safety claims that the code does not hold, the CONCERNS.md entry for T-01-02, new production surface, and test writes. See "Extra checks" under Notes. Source paths below are relative to `extensions/pi-claude-marketplace/`, unless they start with another top-level directory.

The auditor did not run `npm run check`, ESLint, fallow, cucumber, or the unit tests. A full `npm run check` ran on the same tree at the same time.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| The published catalog to its readers | Users and script authors read `docs/output-catalog.md` and `docs/json-output.md` as the contract of what a command prints. | Example output blocks, field meanings |
| The catalog fixtures to the notification code | A fixture proves a block only if it reaches the dispatch code that the command calls. | Structured messages, rendered text |
| The READMEs and the CHANGELOG to users | Users rely on what the docs say a command does, including that it uses no network. | Claims about the command |
| The live UAT guide to an operator's shell | An operator copies the run line into a shell. | The run line, the cleanup line |
| PROJECT.md and AGENTS.md to later agents | Agents read the constraints and decisions first and follow them. | The NFR-5 rule, decision rows |
| The codebase map to later plans | Planners trust the map, including the open T-01-02 entry in CONCERNS.md. | Descriptions of code and risks |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
|-----------|----------|-----------|----------|-------------|----------|--------|
| T-04-SC | Tampering | npm installs | low | accept | See AR-04-01. `git diff --stat 85122890..09df345b -- package.json package-lock.json` is empty. | closed |
| T-04-01 | Tampering | the search example blocks | medium | mitigate | Each of the 15 search states (`docs/output-catalog.md:632-852`) has a fixture in `test/architecture/catalog-uat/fixtures/plugin-search.ts`. The result fixtures call `notifySearchWithContext(ctx, run, SEARCH_CONTEXT, message)` (`:101`), the call the command makes (`orchestrators/plugin/search.ts:282`). The usage fixtures call `notifyUsageError` with `SEARCH_USAGE` (`:118`), and the help fixture calls `notifyUsageInfo` with `SEARCH_HELP` (`:200`). `renderFailure` compares the captured text with the catalog block byte for byte and checks the severity argument (`catalog-contract.test.ts:172-212`). The completeness check fails on a missing or an extra state (`:305`). The counts are pinned in three tests: `catalog-contract.test.ts:19-22` and `:300-304` (25 modules, 26 sections, 361 states, 68,324 bytes), `catalog-parser.test.ts:101-102`, and `catalog-wire.test.ts:545` and `:759`. The wire test maps the section to `plugin search` (`:122`) and lists the `plugin-search` kind (`:532`). The seven usage-error message strings in the fixture are copies. Each one equals the handler's string (`edge/handlers/plugin/search.ts:68-74`, `:99`, `:107`; `edge/handlers/plugin/shared.ts:236`; `edge/args.ts:51-53`). | closed |
| T-04-02 | Information disclosure | the example data | low | mitigate | The search examples use made-up names: `tools`, `extras`, `broken`, `code-review`, `old-review`, `review-bot`, `review-helper`, `reviewer`, and `lint-01` to `lint-20`. A scan of the 652 added lines of the phase diff found no absolute path, no user name, no e-mail address, no URL, and no token shape (`ghp_`, `github_pat_`, `sk-`, `AKIA`, `Bearer`, `Basic`). The only `@host` match is `git@github.com` in the existing NFR-5 text. See the note on machine details. | closed |
| T-04-03 | Tampering | the `help search` lines in the catalog | low | mitigate | The plan's copy was replaced by an import. `SEARCH_HELP` is now exported (`edge/handlers/plugin/help.ts:22-29`), and the fixture imports it (`fixtures/plugin-search.ts:2`, `:200`, `:202`), so the catalog block is compared with the real text. `help.test.ts:30-36` and `:88` pin the text, with the default from `DEFAULT_SEARCH_LIMIT`. `features/plugin/help.feature:32-38` pins it in Pi. The help line takes the default from the same constant (`help.ts:28`). | closed |
| T-04-04 | Tampering | the README claim that a search uses no network | medium | mitigate | The claim is one sentence in each language (`README.md:459`, `README.es.md:459`), one in `CHANGELOG.md:10`, and one in the catalog (`docs/output-catalog.md:628`). They state no other security property. The code holds the claim: `orchestrators/plugin/search.ts` and `list-flow.ts` are not in `NETWORK_SEAMS` (`eslint.config.js:60-99`), and BLOCK F covers every `orchestrators/` module outside the seams (`:611-623`). `search.ts` imports no git or fetch surface (`:19-34`). The only production change to `search.ts` since the Phase 3 audit is the F-03-01 loop (`391c8848`), which adds no import. `eslint.config.js` and `rule-packs/` have no change in the phase. The scenarios `features/plugin/search.feature:476-498` and `:637-662` end with "the git host receives no request". "It reads only the marketplaces that are already on your machine" matches D-PS-03. | closed |
| T-04-05 | Elevation of privilege | the run line in `test/live-uat/README.md` | medium | mitigate | The README's run line (`test/live-uat/README.md:295`) is the script header's line character for character (`test/live-uat/search-timing.mjs:45`), and equals the `RUN_LINE` constant (`:65-67`). A shell comparison of the two lines printed `SAME`. The script refuses an unset, relative, or other `PI_CODING_AGENT_DIR`, a missing, symlinked, or non-empty `agent`, and an existing `work` (`checkSandbox`, `:131-165`). Then it sets `PI_CODING_AGENT_DIR`, `HOME`, and the working directory (`enterSandbox`, `:385-389`). The script has no change in the phase. Two probes with scratch paths refused and wrote nothing: an absolute path outside the sandbox, and the relative sandbox path. The second line, `rm -rf tmp/pi-uat/search-timing` (`README.md:296`), is a relative literal path with no variable and no glob. See Extra check 1. | closed |
| T-04-06 | Tampering | the NFR-5 line of AGENTS.md | medium | mitigate | The NFR-5 line of `AGENTS.md:63` is byte-equal to the one of `.planning/PROJECT.md:2114`. A shell comparison printed `SAME`. Each file has exactly one such line, and both name `search` (D-PS-03). | closed |
| T-04-07 | Information disclosure | the T-01-02 entry in CONCERNS.md | low | accept | See AR-04-02. The entry (`.planning/codebase/CONCERNS.md:60-65`) holds the facts that `01-SECURITY.md`, `02-SECURITY.md`, and `03-SECURITY.md` already hold, in the same tracked tree. The accuracy of the entry is a separate question. See F-04-01. | closed |
| T-04-08 | Repudiation | the decision rows | low | mitigate | Each of D-PS-04 to D-PS-09 (`.planning/PROJECT.md:2821-2826`) names its DUBIOUS-CHOICES entries and says that the autonomous run made the choice. All 20 cited IDs have an entry in `.planning/DUBIOUS-CHOICES.md`. D-PS-06 names `03-MEASUREMENT.md` and commit `497b6346`. Its seven medians and budgets equal the second run in `03-MEASUREMENT.md:62-68`, whose commit line is `:56`. | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-04-01 | T-04-SC | No plan of this phase installs a package or changes a lock file. No commit in `85122890..09df345b` touches `package.json` or `package-lock.json`. | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |
| AR-04-02 | T-04-07 | The repository's security records already describe the gap. The entry adds no new detail, and it helps a later phase fix or accept the gap. | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |

*Accepted risks do not resurface in future audit runs.*

---

## Open Below the Threshold

### F-04-01: CONCERNS.md names only one of the three ways T-01-02 reaches outside the scope (low, new)

The extra check of the CONCERNS.md entry found this. It is outside the register, and nobody has accepted it.

The entry is accurate in what it says:

- The containment walk starts at the cache directory and does not check it (`shared/path-containment.ts:122-142`, called from `persistence/locations.ts:441-446`).
- `marketplaceNamesCacheFile` is a plain path with no check (`locations.ts:281`).
- `atomicWriteText` creates the missing `search/` directory (`shared/atomic-json.ts:44`). So the "Impact" sentence holds. 04-REVIEW.md left this step unchecked. A probe with `cache` linked to an empty outside directory showed that `store.open` created `<outside>/search/tools.json`.

The entry leaves out two ways through the same link. No security record names the first one:

- **A delete.** `marketplace remove` runs `searchIndexStore.drop` (`orchestrators/marketplace/remove.ts:1226`), which removes the file at `searchIndexFile` (`persistence/search-index-io.ts:290-295`). A probe with `cache` linked to an outside directory removed `<outside>/search/tools.json`. So in a cloned repository that ships the link and a `state.json`, a `marketplace remove <name> --scope project` deletes `<link target>/search/<name>.json`. `reset` runs `drop` after its sweep has removed the extension root, link included (`orchestrators/reset/reset.ts:203-219`), so it deletes nothing outside.
- **More writes.** `refresh` writes the index through the link after `marketplace add` (`marketplace/add.ts:1406`), `marketplace update` (`marketplace/update.ts:1031`), and the marketplace sync of plugin update (`plugin/update-flow.ts:385`).

The reach is narrow: one file named `<safe name>.json` in a `search/` directory of the link target. The precondition is the one of T-01-02. A reader who decides whether to accept T-01-02 from CONCERNS.md alone sees a write but no delete. Severity: low, below the threshold. T-01-02 itself stays medium.

Fix: add one bullet to the CONCERNS.md entry: "`marketplace add`, `marketplace update`, and the marketplace sync of plugin update write the same file through the link (`refresh`), and `marketplace remove` deletes `<link target>/search/<marketplace>.json` through it (`drop`)." Name the delete in the T-01-02 text of the next security record. The fix of T-01-02 itself, starting the walk at the extension root, covers all three ways, because all three take the path from `searchIndexFile`.

### F-04-02: the timing guide states the sandbox rule without the case of a linked sandbox root (info, new)

`test/live-uat/README.md:307` says: "The script writes only under `<repo>/tmp/pi-uat/search-timing/`." `checkSandbox` compares path strings, and `lstat` tests only `agent` (`search-timing.mjs:126-128`, `:142`). 03-SECURITY.md (Extra check 2) found that a symlink at `tmp`, `tmp/pi-uat`, or `tmp/pi-uat/search-timing` sends the writes to its target. The run line's `rm -rf` follows a link at `tmp` or `tmp/pi-uat` too, and removes `<target>/[pi-uat/]search-timing`. All names are fixed. Planting such a link needs write access to the working tree, and the operator then runs the repository's own code anyway. So this adds no reach. It is a gap between the guide's sentence and the code.

Fix: add to the sandbox section: "The check compares paths as text. Do not run it when `tmp`, `tmp/pi-uat`, or `tmp/pi-uat/search-timing` is a symbolic link." Or have `checkSandbox` compare `realpath(AGENT)` with the path that it expects.

### T-01-02 (Phase 1): a symlink at `cache/` (medium, still open)

Phase 4 changes no file under `persistence/` and no caller of the index store, so the code reach is the one of Phase 3. F-04-01 adds the delete through `drop`, which has existed since Phase 1. The severity stays medium, below the threshold. T-01-02 is still open, and nobody has accepted it.

---

## Notes

### Extra check 1: the timing script's run line and the `rm -rf`

- **The run line is the one the script checks.** README line `:295` equals the header line `:45` and the `RUN_LINE` constant `:65-67`. Run from the repository root, `PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/search-timing/agent` resolves to the only path the script accepts.
- **The real `~/.pi/agent`.** The script refuses before any write unless `PI_CODING_AGENT_DIR` resolves to `<repo>/tmp/pi-uat/search-timing/agent`, and that directory is empty and not a link. Then each process points `PI_CODING_AGENT_DIR` and `HOME` into the sandbox before it loads the extension (`:385-389`, `:391-404`). Before that point the script runs only `checkSandbox` and a read-only `git rev-parse HEAD`. The guide's sentence "it never touches the real `~/.pi/agent`" holds.
- **The `rm -rf` targets.** Both are the literal relative path `tmp/pi-uat/search-timing`, with no variable, no glob, and no `~`. They cannot expand to `/`, `$HOME`, or the repository root. Run from another directory, the first line removes that directory's `tmp/pi-uat/search-timing` and makes an empty `agent` there, and the script then refuses, because `$(pwd)/…` is not its sandbox path. The second line runs after a missed budget too, because it is a separate line. That is intended: the guide says to keep the printed output, and the script writes no result file. For a linked root, see F-04-02.
- **Shells.** The line needs a POSIX shell, or fish 3.4 or later for `$(...)`. In an older fish it fails to parse, and nothing runs.
- **Probes.** With `HOME` and `PI_CODING_AGENT_DIR` in `/tmp/claude-1000/s/148827282301/scratchpad/sec-4/`, the script refused an outside absolute path and the relative sandbox path. Both exited 1, and the scratch directories stayed empty. `tmp/pi-uat/` in the worktree was empty before and after.

### Extra check 2: safety claims in the documents

- **"Uses no network"** (README, README.es, CHANGELOG, catalog, INTEGRATIONS.md, ARCHITECTURE.md): held. See T-04-04.
- **"Its only write is the index file"** (ARCHITECTURE.md): held. `list-flow.ts`, its three row modules, and `search.ts` call no write function. 02-SECURITY.md (T-02-11) traced the index write as the command's one write.
- **The index file format** (ARCHITECTURE.md): held. The header has `schemaVersion: 2`, `manifestPath`, a `stamp` of size and `mtimeMs`, and the SHA-256 `digest` of the payload (`search-index-io.ts:51-58`, `:137-138`, `:196-206`). `open` answers from memory, then the file, then a rebuild (`:243-262`).
- **The containment of the index file** (ARCHITECTURE.md, STACK.md, INTEGRATIONS.md): "`locations.ts` checks its containment from the cache directory, as it does for `pluginCacheFile`" is exact (`locations.ts:430-446`). The map states no stronger property. CONCERNS.md names the limit. See F-04-01.
- **The debug log** (ARCHITECTURE.md): "Neither rejects: a failure goes to the debug log" holds (`search-index-io.ts:264-299`). Every debug line goes through `redactShownText` (`shared/debug-log.ts:20`, `:30`). No new document claims more about the log.
- **"The handler checks the line before it reads a file"** (catalog, `docs/output-catalog.md:776`): true of the handler. The state-generation gate runs before it and reads each scope's `state.json` (`edge/register.ts:232-234`, `edge/state-generation-gate.ts:35-63`). That read is not a security property, so this is no finding.
- **The `omitted` count** (`docs/json-output.md`): "`count` counts every match, also the matches that `omitted` counts" matches `search.ts:285`.

### Extra check 3: production surface, fixtures, and tests

- **The `SEARCH_HELP` export.** It is a string built at module load (`help.ts:22-29`), so no importer can change it. The handler's behavior is unchanged: the diff of `help.ts` adds only `export` and a `fallow-ignore-next-line unused-export` marker with its reason. Pi loads only the default export of `index.ts`, so the export adds no command, tool, or event.
- **The fixtures and tests.** `fixtures/plugin-search.ts` and the changed catalog tests call no file system write and do not read `HOME`, `PI_CODING_AGENT_DIR`, or a temp directory. A grep of `test/architecture/catalog-uat/` for `writeFile`, `mkdir`, `mkdtemp`, `rm(`, `unlink`, `homedir`, and `tmpdir` matched only an error string in an older fixture. The contract test reads `docs/output-catalog.md`. The notification boundary is a strict mock (`mock-pi.ts`). The `fixture-types.ts` change only lets a raw-surface fixture expect `info`.
- **Machine details.** D-PS-06 (`.planning/PROJECT.md:2823`) names the CPU model, the memory, the kernel build, and the Node version of the measuring machine. They are the details that `03-MEASUREMENT.md`, already tracked, records. They are not a secret or a person's data. No finding.

### Other notes

- **Code review.** 04-REVIEW.md had no critical finding. WR-01, the help copy that could drift, is what the `SEARCH_HELP` export fixed. The reviewer did not check whether `atomicWriteText` creates `search/` under a link. This audit did (F-04-01).
- **Generation gate (GEN-03).** No change in this phase.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-14 | 9 | 9 (7 mitigated, 2 accepted) | 0 in the register. Below the threshold: F-04-01 (low, new), F-04-02 (info, new), and T-01-02 (medium, Phase 1) | gsd-security-auditor at `09df345b` |

What the auditor ran:

- Read the three plans and summaries, 04-REVIEW.md, 03-SECURITY.md, the T-01-02 text of 01-SECURITY.md and 02-SECURITY.md, and `git diff 85122890..09df345b -- . ':(exclude).planning/phases'`.
- `git diff --stat` over `package.json`, `package-lock.json`, `eslint.config.js`, `rule-packs/`, `.fallowrc.json`, and `persistence/` for the phase: all empty. `git diff 497b6346..09df345b -- extensions`: `help.ts` and the F-03-01 loop in `search.ts`.
- Shell comparisons: the README run line against the script header, and the NFR-5 lines of AGENTS.md and PROJECT.md. A grep of the added lines for paths, names, e-mail addresses, URLs, and token shapes. A check that the 20 DUBIOUS-CHOICES IDs exist and that the D-PS-06 numbers match 03-MEASUREMENT.md.
- Probes under `/tmp/claude-1000/s/148827282301/scratchpad/sec-4/`, each with `HOME` and `PI_CODING_AGENT_DIR` in that folder: two refusals of `search-timing.mjs`, `probe-open.mjs` (`store.open` through a linked `cache`), and `probe-drop.mjs` (`store.drop` through a linked `cache`).
- The auditor did not run `npm run check`, ESLint, fallow, cucumber, unit tests, or coverage. It did not run the timing script past its checks. It did not trace every module that importing `help.ts` loads for top-level file access. It changed no file other than this report.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-14 by the automated audit. The operator has not yet reviewed the accepted risks of this phase. Three items stay open below the threshold, and nobody has accepted them: F-04-01 and F-04-02 of this phase and T-01-02 of Phase 1.

## After the audit

- **F-04-01** is fixed in the documents: `.planning/codebase/CONCERNS.md` now names every shared step that writes or deletes the index file through a linked `cache/` directory, and the commands that run them (commits `77384107` and `9a3ceaba`).
- **F-04-02** is fixed: `test/live-uat/README.md` states the case of a linked sandbox directory (commit `ca175f01`).
- **T-01-02** itself is unchanged: open, medium, not accepted. No code under `persistence/` changed.
- The audit ran at `09df345b`. The later commits change documents, one cucumber outline (three more rows), and one fixture comment. They change no production code.
