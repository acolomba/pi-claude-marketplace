---
phase: "03"
slug: "filters-limit-and-speed"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-14"
---

# Phase 03 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

The register was written at plan time, in the `<threat_model>` block of each of the seven plans. It has 16 threats: T-03-SC and T-03-01 to T-03-15. T-03-SC appears in every plan and counts once. The security auditor checked each mitigation against the code at commit `497b6346` (`git diff 38fb7c3c 497b6346`). All seven plan summaries report no threat flag.

The auditor looked for no new threat, with two exceptions that the orchestrator asked for: resource use driven by the user's own flags, and the containment of the timing script. See "Extra checks" under Notes. Source paths below are relative to `extensions/pi-claude-marketplace/`, unless they start with another top-level directory.

The auditor did not run `npm run check`, cucumber, unit tests, coverage, or fallow. A full `npm run check` ran on the same tree at the same time. ESLint without a cache passes on the six changed source files of the search, the row source, and the edge.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Catalog files and `state.json` to the row source | Catalogs come from marketplace publishers. `state.json` comes from earlier commands or another process. | Catalog entries, installed records |
| Row source to its callers | One payload feeds `list`, `browse`, the LLM list tool, and `search`. A change for the search must not change the other three. | Rows, row candidates |
| User command line to the search handler | The user, or a model through the command, types the terms, the filters, and the `--limit` value. | Terms, flags, the limit |
| Search to the row source and the index file | The search reads `state.json`, the catalogs, and the scope's index file. It writes only the index file. | Names, the index file |
| Extension to the terminal | The tally line, usage errors, `help search`, and the completions guide what the user does next. | Counts, echoed values, help text |
| Extension to JSON and RPC consumers | Scripts read the `plugin-search` payload and its new `omitted` count. | The search payload |
| Extension to the network | NFR-5 and D-PS-03 forbid any crossing. | None |
| Timing script to the developer's machine | The script installs plugins and writes about 15,000 files. It must stay in its sandbox. | Files under `tmp/pi-uat/search-timing/` |
| Measurement record to its readers | The verifier and the user rely on the recorded numbers as the proof of SPD-02. | Timings |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
|-----------|----------|-----------|----------|-------------|----------|--------|
| T-03-SC | Tampering | npm installs | low | accept | See AR-03-01. `git diff --stat 38fb7c3c 497b6346 -- package.json package-lock.json` is empty. | closed |
| T-03-01 | Information disclosure / Tampering | the shared row source of `list`, `browse`, and the LLM list tool | medium | mitigate | With no `select`, `selectionOf` returns before it builds any candidate (`orchestrators/plugin/list-flow.ts:382-384`). `rowCandidatesOf` runs only after that (`:392`). The fold's extra exclusion comes from the selection (`:694-697`). With no selection every name is selected, so it adds nothing. The BOUND-01 return (`:666-668`) skips the fold only under a failed user catalog, whose header already drops the folded rows and the exclusion (`:737-749`). The project loop still checks the fold before it reads the catalog (`:844-849`). The features and tests of `list`, `list-filters`, `browse`, and `model-tools` have no change in the range. The one removed line in `test/orchestrators/plugin/list-flow.test.ts` is a comment above an unchanged assertion (`:4726-4727`). No-selection cases: `list-flow.test.ts:5595`. 03-01-SUMMARY records 73 adapter-profile scenarios passing over those features and `search.feature`. | closed |
| T-03-02 | Tampering (integrity of a count) | candidates that drift from the composed rows | medium | mitigate | `rowCandidatesOf` (`list-flow.ts:352-375`) reads what the enumeration reads: `Object.keys(mpRecord.plugins)` (enumeration `:455-461`), `manifestLookupFor` for an installed description (`:356`, the row uses the same lookup at `:468`), and the catalog entries that are neither installed nor in `excludeFromAvailable` (`:367-372`, enumeration `:484-498`). The fold's clone call passes `catalogOffer: none` (`:676`), the installed-only rule. The block passes its own exclusion set (`:764`, `:767`). Unit cases: `list-flow.test.ts:5305` (order and duplicate names, WR-02), `:5363` (undeclared installed record), `:5407` (fold clone, two clone catalogs), `:5434` (candidates do not depend on the answer), `:5534` (candidates equal the composed rows under several flag sets). | closed |
| T-03-03 | Tampering | the `plugin-search` wire contract | medium | mitigate | `omitted: Type.Optional(Type.Integer({ minimum: 1 }))` with `additionalProperties: false` (`shared/notification-wire.ts:629-639`). The committed schema holds it (`schema/claude-plugin.schema.json:2121`), and `test/architecture/wire-schema.test.ts:52` requires it to equal a fresh build. Wire cases accept 37 and reject 0, 1.5, and `"3"` (`test/shared/notification-wire.test.ts:392-419`), and reject an undeclared field (`:422`). The docs row is `docs/json-output.md:422`. `test/architecture/json-output-docs.test.ts:706-712` compares the documented fields with the schema for each kind. | closed |
| T-03-04 | Repudiation (a count a user or a script relies on) | the `not shown` text and the JSON `omitted` | low | mitigate | The resolver keeps `omitted` only when the count and `omitted` are both above 0 (`shared/notification-resolve.ts:246-252`). The grammar adds `<n> not shown` only when `omitted` is defined (`shared/notification-grammar.ts:1389-1397`). `wireTally` copies only `count` and `verb` (`shared/notification-json.ts:390-404`). `wireOmittedField` (`:357-361`) is called only for `plugin-search` (`:172`). Only `PluginSearchMessage` declares the field (`shared/notification-types.ts:1395-1400`). Cases: `test/shared/notification-resolve.test.ts:542`, `:570`, `:598`, `:626`; `test/shared/notification-grammar.test.ts:2403` (cut), `:2419` (failed catalog), `:2435` (no cut); `test/shared/notification-json.test.ts:1889`. | closed |
| T-03-05 | Information disclosure | the search's reach to the network | high | mitigate | Neither `orchestrators/plugin/search.ts` nor `list-flow.ts` is in `NETWORK_SEAMS` (`eslint.config.js:60-99`). `eslint --print-config` on `search.ts` shows BLOCK F (`eslint.config.js:611-648`): `no-restricted-imports` for `platform/git` and `platform/hosted-manifest`, and seven `no-restricted-syntax` rules. ESLint passes on the file. `eslint.config.js`, `rule-packs/`, and `.fallowrc.json` have no change in the range. The only import change in `search.ts` removes a type import of `domain/manifest.ts`. `list-flow.ts` has no import change. Under a file-based filter the search composes rows with `list`'s own `availableRowMessage` (`list-flow.ts:508-519`), which reads only the warm clone cache (`:500-501`). Scenarios `features/plugin/search.feature:476-498` (git source, no clone) and `:637-662` (`--remote`) each end with "the git host receives no request". 03-03-SUMMARY (line 98) and 03-04-SUMMARY (lines 90-91) record them passing. The auditor did not run them. | closed |
| T-03-06 | Repudiation (a count a user relies on) | the omitted and matched counts | medium | mitigate | `omittedCount` returns 0 when no row shows, else `Math.max(0, total - limit)` (`orchestrators/plugin/search.ts:290-292`). It is called once (`:334`). The tally count is the rows shown plus the omitted count (`:280`). `total` is the first pass's hits in cut mode and the composed matches under a file-based filter (`:333`). Cases in `test/orchestrators/plugin/search.test.ts`: `:783` (cut), `:846` (exactly the limit), `:970` (failed catalog), `:1008` (two entries of one name), `:1052` (fewer rows compose than chosen), `:1082` (no chosen row composes). | closed |
| T-03-07 | Denial of service | the cost of a search over a large catalog | medium | mitigate | With no filter or `--installed` alone, the search cuts before it composes (`search.ts:73-85`, `:319`), so the second pass selects only the chosen hits (`:325-330`). Cases: `search.test.ts:783` composes 20 of 25, and `:1186` covers `--installed` alone. Under a file-based filter every match is composed by design (P3-DC-03). 03-MEASUREMENT.md records `search e --available` at a 14.4 s median, with no budget. A limit at or above the hit count takes the sort branch (`:202-204`), and `Infinity` is safe in `slice` and `omittedCount`. CR-01 (a cut that grew with the square of the limit) was fixed in `8ea22cb8` with a binary search (`placeOf`, `:176-190`). See Extra check 1 for the probes, and F-03-01 for a failure on a very large catalog. | closed |
| T-03-08 | Tampering / Denial of service | the `--limit` value | medium | mitigate | `limitValueError` accepts only `/^\d+$/` with `Number(value) >= 1` (`edge/handlers/plugin/search.ts:67-75`). In JavaScript `\d` is ASCII digits only. The token after each `--limit` is its value (`:52-54`), and every value is checked (`:91`). The order is: unknown flag, limit, no term, blank term, then the call (`:86-121`). The last value wins, or `DEFAULT_SEARCH_LIMIT` (`:78-81`). A 400-digit value parses to `Infinity`, which the search handles (T-03-07). Handler cases: `test/edge/handlers/plugin/search.test.ts:79-91` (missing, 0, -1, 1.5, +5, `ten`, empty, `--available`, a later bad value) and `:142-144` (last wins, `007`, 20 digits). Probes: see Extra check 1. | closed |
| T-03-09 | Information disclosure | the value echoed in `Invalid --limit value: "<x>"` | low | accept | See AR-03-02. The message echoes the token as typed (`edge/handlers/plugin/search.ts:74`), as the `--scope` message does. In text modes it reaches only the notify call. In JSON and RPC modes it is a usage-error entry in the user's own session, like the `--scope` message. No debug log line holds it. A probe with a 1,000,000-character value echoed it once and wrote nothing. | closed |
| T-03-10 | Tampering | the search terms | low | accept | See AR-03-03. The handler passes the terms unchanged (`edge/handlers/plugin/search.ts:117`). In the search they reach only `index.candidates` (`orchestrators/plugin/search.ts:109`) and `rankMatch` (`:145`, `:240`), as in Phase 2 (T-02-01, T-02-13). The debug line names the marketplace and the error, and no term (`:112-115`). | closed |
| T-03-11 | Repudiation (a default the user relies on) | the default limit in the help text and the flag description | low | mitigate | `DEFAULT_SEARCH_LIMIT = 20` (`edge/flag-catalog.ts:174`) feeds the flag description (`:178`), the handler's default (`edge/handlers/plugin/search.ts:80`), and the help text (`edge/handlers/plugin/help.ts:27`). The help unit case builds its expected line from the constant (`test/edge/handlers/plugin/help.test.ts:36`). The help scenario pins "The default is 20." (`features/plugin/help.feature:32-38`). | closed |
| T-03-12 | Tampering | a completion after `--limit` | low | mitigate | After `--limit`, for a verb whose catalog flags include it, the provider returns `[]` (`edge/completions/provider.ts:322-326`). Cases in `test/edge/completions/provider.test.ts`: `:674` (`search review --limit ` and `search review --limit -` give an empty list) and `:704` (`search review --limit 5 -` and `list --limit -` still offer flags). Scenario: `features/plugin/search.feature:817-819`. | closed |
| T-03-13 | Tampering / Elevation of privilege | the timing script's writes | high | mitigate | `checkSandbox` (`test/live-uat/search-timing.mjs:131-165`) refuses an unset or relative `PI_CODING_AGENT_DIR`, a path that does not resolve to `<repo>/tmp/pi-uat/search-timing/agent`, a missing or symlinked `agent` (`lstat`, `:126-128`), a non-empty `agent`, and an existing `work`. A child refuses unless `work`, `work/home`, and `work/project` exist (`:150-156`). Then `enterSandbox` (`:385-389`) sets `PI_CODING_AGENT_DIR`, `HOME`, and the working directory, in the parent (`:404`) and in each child (`:393`), before the extension's `import()` (`:252`). Children inherit that environment (`:319-323`). The script removes no file. `/tmp/` is git-ignored (`.gitignore:106`). Probes: see Extra check 2. | closed |
| T-03-14 | Repudiation | the recorded numbers | medium | mitigate | 03-MEASUREMENT.md names commit `6254a7ca`, the machine, and Node v26.15.0. Its six budgeted rows read `met`, and no row reads `missed`. The script checks the match counts (`search-timing.mjs:307-312`) and exits 1 on a missed row (`:441-443`). The budgets, queries, and catalog size have not changed since the script's first commit, `65fa9013`. Two later commits changed the timed path (`8ea22cb8`, `1d2c8417`). 03-REVIEW-FIX.md records a rerun at `c68fa2e9` with every budget met, and 03-VERIFICATION.md, written during this audit, records one at `497b6346`. | closed |
| T-03-15 | Denial of service | disk use of the sandbox | low | accept | See AR-03-04. 03-06-SUMMARY (line 128) says the sandbox was removed after the run. `tmp/pi-uat/` was empty when the auditor first looked. Near the end of the audit, another process (not the auditor) started the script in this worktree, so a new sandbox exists while it runs. | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-03-01 | T-03-SC | No plan of this phase installs a package or changes a lock file. No commit in `38fb7c3c..497b6346` touches `package.json` or `package-lock.json`. | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |
| AR-03-02 | T-03-09 | The message shows the user what the user typed, as the `--scope` message already does. It goes to the same user, and nothing sends it to the network. | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |
| AR-03-03 | T-03-10 | The terms are only compared with names and descriptions. They never reach a shell, a path, a pattern, or a git command. Phase 2 bounded the cost of that comparison (T-02-01). | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |
| AR-03-04 | T-03-15 | The run writes about 15,000 small files under the git-ignored `tmp/`. The run line removes the previous run first, and the last run's files were removed. | Plan-time register, unattended run. The operator has not reviewed it. | 2026-12-14 |

*Accepted risks do not resurface in future audit runs.*

---

## Open Below the Threshold

### F-03-01: a search whose terms match about 130,000 entries of one catalog fails (low, fixed after the audit)

Fixed in commit `391c8848`, after this audit: the first pass pushes each hit in a loop. A unit case with 200,000 matches in one catalog fails with the `RangeError` on the earlier code and passes on the fix. The auditor did not audit that commit; the full `npm run check` ran on it. The text below is the finding as the auditor wrote it.

Extra check 1 found this. It is outside the register, and nobody has accepted it. The first pass collects the hits of each selection call with `hits.push(...(await candidateHits(store, opts, mode, input)))` (`orchestrators/plugin/search.ts:164`, added in `bd74e785`). Spreading a large array into the arguments of a call overflows the stack.

- With a fake row source, 125,000 hits in one call passed, and 130,000 threw `RangeError: Maximum call stack size exceeded`.
- On the real path, in a scratch home, a path-source marketplace of 100,000 entries named `e-plugin-…` gave `search e` in 0.5 s. With 140,000 entries, `marketplace add` worked, and `search e` threw the same error from line 164.

The effect: every search whose terms match that many entries of one marketplace record fails, and the results of the other marketplaces are lost with it. The search writes nothing and does not hang. The error takes the path of any command error: in text modes Pi's command runner catches it and reports it, and in JSON and RPC modes the command writes an error entry. Only a user who added a catalog of 130,000 or more entries (about 10 MB) can meet it. No known marketplace is near that size. The user can recover with narrower terms or `marketplace remove`. Severity: low, below the high threshold.

The fix is small: add the hits in a loop, or concatenate the arrays.

### T-01-02 (Phase 1): a symlink at `cache/` (medium, still open)

Phase 3 does not change `searchIndexFile` or the index store: the range has no change under `persistence/`. The search still writes the index through that getter when it opens an index, so the Phase 2 probe still applies.

The reach is a little smaller than in Phase 2:

- Phase 2 opened an index for every selection call with a loaded catalog, the fold's clone call included (`candidateEntries` at `38fb7c3c`).
- Phase 3 opens one only for a first-pass call that has candidates that are not installed (`orchestrators/plugin/search.ts:135-142`). So `--installed` alone opens none (`search.test.ts:1186`), the fold's clone call opens none (`list-flow.ts:676`), and the second pass opens none (`search.ts:326-330`).

A project scope's own marketplace record with entries that are not installed still opens the project index. So a cloned repository can still ship the link with a `state.json`, and an ordinary `search` writes through it. The severity stays medium, below the threshold. T-01-02 is still open, and nobody has accepted it.

---

## Notes

### Extra check 1: resource use from the user's flags and a large catalog

The flags are the user's own. A catalog is text that a marketplace author controls. The auditor's findings:

- **Flag parsing is linear in the line.** The real `makeSearchHandler` ran in an empty scratch home. A `--limit` value of 1,000,000 digits took 200 ms. A 1 MB line of 100,000 `--limit 5` flags took 225 ms, ten times the 22 ms of 10,000 flags. A 400-digit value parses to `Infinity`. Nothing was written.
- **A huge limit only means that nothing is cut.** `firstHits` then sorts once (`search.ts:202-204`). The cost is that of composing every match, which is what `list` pays. On a scratch catalog of 20,000 entries with no plugin directories: `list` took 9.0 s, `search e --limit <400 digits>` 9.3 s, `search e --limit 19999` 8.8 s, `search e --available` 8.3 s, and `search e` 0.11 s.
- **The status filters compose every match that is not installed** (P3-DC-03). The cost is linear in the matches, and never more than `list` composes for the same catalog (see the line above). The 15 s of `search e --available` in 03-MEASUREMENT.md is this cost on 5,000 real plugin directories.
- **Sorting is n log n**, in `firstHits`, `searchBlocks`, and `list`'s row order. Commit `1d2c8417` builds the name collator once.
- **One term grows faster than linear, and it does not matter in practice.** The cut keeps up to `limit` hits in an array and inserts with `splice`, so an insert at the front moves up to `limit` references. In the worst arrival order, where each hit sorts before every kept hit, that is about n × limit moves. Comparisons stay at n log limit. The real `createSearchPlugins` with a fake row source and the catalog in reverse order took, for a limit of n − 1 against a full sort: 141 and 114 ms at 5,000 hits, 625 and 459 ms at 20,000, 1,270 and 940 ms at 40,000, and 3,863 and 1,855 ms at 80,000. To reach this, the user must pick a limit just under a very large hit count. The second pass then composes that many rows, which costs far more (about 0.45 ms a row in the 20,000-entry probe). F-03-01 stops the search above about 125,000 hits anyway.
- **No input makes the cost unbounded.** The flag value never adds work beyond "every match". Every cost is bounded by the size of the catalog, which Phase 1 accepted with no cap (AR-01-03).

Rating: low, below the threshold. The one failure is F-03-01.

### Extra check 2: the timing script

The auditor copied the script byte for byte into a scratch "repository" with no `extensions/` and no git. A run that passed the checks there stopped at `git rev-parse HEAD`, before its first write. Results, for each way to start it:

- **The documented run line, from the repository root.** All writes go under `tmp/pi-uat/search-timing/`: the catalog, the home, and the project under `work/`, the user scope under `agent/`. Before `enterSandbox`, the script runs only `checkSandbox` and a read-only `git rev-parse HEAD`. The extension loads after `HOME` and `PI_CODING_AGENT_DIR` point into the sandbox. No extension module uses `os.tmpdir()`.
- **Refusals.** Unset, relative, a path outside the sandbox, a missing `agent`, a symlinked `agent`, a non-empty `agent`, an existing `work`, and a child with no `work` tree: each printed `REFUSED` and created nothing.
- **A `..` spelling** that normalizes to the sandbox path passes. It names the same directory.
- **A dangling symlink at `work`** passes the check, because `existsSync` follows the link. The next step, `mkdir(work/home, { recursive: true })`, then fails with `ENOTDIR` and creates nothing through the link.
- **A symlinked sandbox root.** The check compares path strings, and `lstat` tests only the last part, `agent`. With `tmp` linked to another directory that held an empty `pi-uat/search-timing/agent`, the check passed. So the writes follow a link at `tmp`, `tmp/pi-uat`, or `tmp/pi-uat/search-timing` into its target. The run line's `rm -rf` removes a link at `search-timing` itself, without following it, and `mkdir -p` then makes a new, empty `agent`. It does follow a link at `tmp` or `tmp/pi-uat`. Planting such a link needs write access to the user's working tree, the access the script already has.
- **The real `~/.pi/agent`.** The script can reach it only when the sandbox's `agent` path resolves to it, it is empty, and no `work` sits beside it. A Pi home in use has files there, so the check refuses. A probe with a stand-in directory confirmed it. With the run line, `agent` is always a new directory named `search-timing/agent`, so it can never be `~/.pi/agent`.
- **Deletion.** The script calls no remove. The only removal is the `rm -rf tmp/pi-uat/search-timing` of the operator's run line, relative to the shell's directory. Run from another directory, it removes that directory's `tmp/pi-uat/search-timing`, and the script then refuses, because `$(pwd)/…` is not the sandbox path.
- **A child started by hand.** It refuses without the parent's `work` tree. With it, the child writes only the index, inside the sandbox.

Rating: no gap for T-03-13. The symlinked-root case is informational.

### Other notes

- **Code review.** CR-01 (the quadratic cut) was fixed in `8ea22cb8`, and the second review pass found no critical or warning finding. IN-07 (the `--limit` value read after `parseArgs` removes the `--scope` pair) is not a security finding: every value still goes through the same check.
- **JSON payload.** `omitted` is the only new field. It holds a count, and no name, path, or secret.
- **Generation gate (GEN-03).** No change in this phase. `search` stays behind the gate.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-14 | 16 | 16 (12 mitigated, 4 accepted) | 0 in the register. Below the threshold: F-03-01 (low, new, outside the register) and T-01-02 (medium, Phase 1) | gsd-security-auditor at `497b6346` |

What the auditor ran:

- Read the seven plans and summaries, 03-CONTEXT.md, 03-REVIEW.md, 03-REVIEW-FIX.md, 03-MEASUREMENT.md, and `git diff 38fb7c3c 497b6346 -- . ':(exclude).planning'`.
- `git diff --stat` over `package.json`, `package-lock.json`, `eslint.config.js`, `rule-packs/`, `.fallowrc.json`, and the features and tests of `list`, `list-filters`, `browse`, and `model-tools`: all empty.
- `./node_modules/.bin/eslint --max-warnings 0` without a cache on `orchestrators/plugin/{search,list-flow}.ts`, `edge/handlers/plugin/{search,shared}.ts`, `edge/completions/provider.ts`, and `edge/flag-catalog.ts`: exit 0. `--print-config` on `search.ts` for BLOCK F.
- Probes under `/tmp/claude-1000/s/148827282301/scratchpad/sec-3/`, each with `HOME` and `PI_CODING_AGENT_DIR` in that folder: `limit-worst.mjs` (the cut, worst order, 5,000 to 160,000 hits), `handler-flags.mjs` (huge and repeated `--limit` values), `real/big-catalog.mjs` and `real/big-catalog-cmds.mjs` (real extension, catalogs of 20,000, 100,000, and 140,000 entries), and `fakerepo/` (the timing script's refusals and symlink cases).
- The auditor did not run `npm run check`, cucumber, unit tests, coverage, or fallow, and it changed no file other than this report.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-14 by the automated audit. The operator has not yet reviewed the accepted risks of this phase. Two items stay open below the threshold, and nobody has accepted them: F-03-01 of this phase and T-01-02 of Phase 1.

After the audit, commit `391c8848` fixed F-03-01 (see its section). The register and `threats_open: 0` are unchanged.
