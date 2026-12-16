---
phase: "06"
slug: "shared-status-cache"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
threats_total: 28
threats_closed: 28
asvs_level: 1
audited: "2026-12-16T04:34:00Z"
created: "2026-12-15"
---

# Phase 06 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

The register was written at plan time, in the `<threat_model>` block of each of the ten plans. It has 28 threats: T-06-SC and T-06-01 to T-06-27. T-06-SC appears in every plan and counts once. The security auditor checked each one against the tree at commit `8519c039`, with `a961b4dc` as the phase base. All ten summaries report no threat flag.

All 28 threats are closed. At the audit, 25 were closed, and T-06-07, T-06-09, and T-06-17 were open below the threshold, because a probe made each of them happen. They were fixed after the audit (`4f456e6e`, `92791e45`). See F-06-01 and F-06-02. One part of F-06-02 stays open below the threshold: the general writer, which is older than this phase.

Source paths below are relative to `extensions/pi-claude-marketplace/`, unless they start with another top-level directory. The probes ran on `git archive` copies of both commits, each with a temporary home. The auditor did not run `npm run check`, ESLint, fallow, or cucumber, because a full check was running in the checkout.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| A cloned repository to the project scope | `<project>/.pi/pi-claude-marketplace/` can come from the repository, with any file and any link in it. | `state.json`, cache files, links |
| A plugin's files to its row | A marketplace that the user added decides the names, versions, and files of its plugins. | Entry text, resolver notes, versions |
| A cache file to a printed row and to the model | `list`, `search`, the browser, the LLM tool, and the completions compose rows from it. | Facts |
| A read command to the disk | `list`, `search`, the browser, the LLM tool, and a key press can now write the cache file. | The cache file |
| One Pi process to another | Both read and replace the same cache file and the same catalog. | Facts, check values |
| The debug log to its reader | The log shows error texts when the user turned it on. | Error texts |
| The tests and the timing script to the machine | They start the real extension, which runs git and writes under a Pi home. | Files, git commands |
| The records to later agents | Later work trusts the decisions and the list of open concerns. | Decision rows, CONCERNS.md |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
|-----------|----------|-----------|----------|-------------|----------|--------|
| T-06-01 | Information disclosure | `failed` facts | low | mitigate | `pluginFactReader` keeps only `narrowProbeError(error)` (`orchestrators/plugin/candidate-facts.ts:61-63`), one of five literals that the schema also closes (`shared/completion-cache.ts:57-69`). Test: `test/orchestrators/plugin/candidate-facts.test.ts:218`. | closed |
| T-06-02 | Tampering | a catalog replaced during its read | low | mitigate | `domain/manifest-cache.ts:83-116` keeps an entry only when the identity (inode, size, both times) is equal before and after the load. `readCatalogFacts` also calls `isCurrent()` after the load (`candidate-facts.ts:118`). Tests: `test/domain/manifest-cache.test.ts:197`, `:225`, `:509`, `:534`. | closed |
| T-06-03 | Tampering | `pluginCacheFile` | medium | mitigate | The walk starts at `extensionRoot` (`persistence/locations.ts:413-422`) and checks each part, the file itself included (`shared/path-containment.ts:122-142`). Tests: `test/persistence/locations.test.ts:420`, `:428`. See Extra check 1. | closed |
| T-06-04 | Tampering | a folder replaced by a link between the check and the use | low | accept | See AR-06-01. | closed |
| T-06-05 | Denial of service | `dropCompletionCaches` of `reset` | low | mitigate | One `try` for each marketplace (`orchestrators/reset/reset.ts:204-220`). Test: `test/orchestrators/reset/reset.test.ts:324-352`. | closed |
| T-06-06 | Tampering | a cache file that a repository ships or a program edits | medium | mitigate | A file serves only when its stamp equals the check values of this machine (`completion-cache.ts:169-177`, `:237-243`), and its schema is closed (`:55-102`). No install, update, or enable reads a fact. See Extra checks 2 and 3. | closed |
| T-06-07 | Tampering | `save`, a write outside the scope through a link | medium | mitigate | The declared check exists and works: the one path comes from `pluginCacheFile` (`candidate-facts.ts:91`), and a linked `cache/` or `cache/plugins/` gives direct reads and no write (`candidate-facts.test.ts:822`). But a link at the temporary name of the atomic write still sends the write outside. See F-06-02. Fixed after the audit in `92791e45`: a random temporary name that is opened with `wx`. | closed (fixed after the audit) |
| T-06-08 | Information disclosure | absolute paths in the check values and the notes | low | accept | See AR-06-02. Credentials are not part of what was accepted: see F-06-03. Since `4f456e6e` and `a8fd07bd`, the file holds neither the notes nor the check values as text. | closed |
| T-06-09 | Denial of service | a broken, unreadable, or very large cache file | low | mitigate | The first two hold: a broken or unreadable file, a folder at its path, and a file at `cache/` all give the plugin files and log lines. The size claim ("a file grows only with the catalog") is false: a 16 KB catalog made a 400 MB file. See F-06-01. Fixed after the audit in `4f456e6e`. | closed (fixed after the audit) |
| T-06-10 | Tampering | two processes that write at the same time | low | mitigate | `atomicWriteJson` (`completion-cache.ts:207-221`). Probe: four processes, 1,351 writes of one file, no torn or missing read, no temporary file left. | closed |
| T-06-11 | Repudiation | a failed drop that no row reports | low | accept | See AR-06-03. | closed |
| T-06-12 | Information disclosure | the path in the error of a refused link | low | mitigate | The drop failure goes to `hookDebugLog` only (`orchestrators/plugin/install-flow-results.ts:206-216`), which redacts each line (`shared/debug-log.ts`). Test: `test/orchestrators/plugin/install-flow-results.test.ts:271-311`. See Extra check 5. | closed |
| T-06-13 | Tampering | a test that writes into the real scope | medium | mitigate | The test scripts load `scripts/isolated-pi-home.mjs` first (`package.json:103-111`), which sets a temporary `HOME` and `PI_CODING_AGENT_DIR`. | closed |
| T-06-14 | Tampering | a false fact that hides an available update | low | accept | See AR-06-04. | closed |
| T-06-15 | Information disclosure | facts of one scope used for a row of the other | low | mitigate | `loadMarketplaceManifestSoftly` takes the scope of the record and builds that scope's locations (`orchestrators/plugin/list-flow.ts`). Test: `test/orchestrators/plugin/list-flow.test.ts:6360`. | closed |
| T-06-16 | Tampering | a shipped cache file, read by a model through the tool | low | accept | See AR-06-05. | closed |
| T-06-17 | Tampering | a write outside the scope by a command that only read before | medium | mitigate | The declared facts hold: the surfaces pass the cache and no path, and only `candidate-facts.ts:90` opens the store. But `search` and the LLM tool wrote outside the scope in the probe of F-06-02. Before this phase they wrote nothing. Fixed after the audit in `92791e45`. | closed (fixed after the audit) |
| T-06-18 | Denial of service | a one-letter search with a filter on an empty cache | low | accept | See AR-06-06. | closed |
| T-06-19 | Denial of service | a lookup that rejects ends the Pi process | medium | mitigate | `pluginRows` has one `catch` around its body (`orchestrators/edge-deps.ts:198-252`), and `completionsOrNone` is the outer net (`edge/register.ts:112`, `:254`). Tests: `test/orchestrators/edge-deps.test.ts:612`, `:616`, `test/edge/register.test.ts:2354`. No `catch` helps against F-06-01, which ends the process by memory. | closed |
| T-06-20 | Tampering | a write behind a linked cache folder, started by a key press | medium | mitigate | Scenario `features/plugin/linked-cache.feature:53`. The probe of Extra check 1 asked five kinds of completion with each link shape. The base wrote through the link, and this commit does not. | closed |
| T-06-21 | Spoofing | states of one MCP implementation offered under another | low | mitigate | The implementation is part of the stamp (`completion-cache.ts:175`). Tests: `edge-deps.test.ts:695`, `candidate-facts.test.ts:670`. | closed |
| T-06-22 | Denial of service | slower key presses in a very large marketplace | low | accept | See AR-06-07. | closed |
| T-06-23 | Spoofing | a row that shows an old version or state | low | mitigate | `test/integration/plugin-status-freshness.test.ts` reads in a second extension load first. It passed on the scratch copy. `06-09-SUMMARY.md:87-154` records broken copies that fail 15 and 25 of its 26 cases. | closed |
| T-06-24 | Tampering | the developer's real Pi home, settings, or ssh | medium | mitigate | `createHermeticEnvironment` and `useAllowlistedProcessEnvironment` (`plugin-status-freshness.test.ts:110-118`), a local folder for every GitHub address, and the refusing ssh of `scripts/isolated-pi-home.mjs`. | closed |
| T-06-25 | Tampering | the timing script outside its sandbox | medium | mitigate | `checkSandbox` (`test/live-uat/search-timing.mjs`, refusals at `:139-168`). Probe: an unset, a relative, and a foreign `PI_CODING_AGENT_DIR` were each refused, and no file was made. | closed |
| T-06-26 | Repudiation | T-01-02, closed while a command still follows a link | medium | mitigate | T-01-02 as recorded (a link at `cache/`) no longer holds for any command (Extra check 1). D-PS-14 records what closed it (`.planning/PROJECT.md:2828`). F-06-02 is another link with another cause, and it needs its own entry. | closed |
| T-06-27 | Repudiation | a decision of the maintainer that this phase changes | low | mitigate | D-PS-13 names the answer, the reason, and that the maintainer was told on the same day (`.planning/PROJECT.md:2827`). The amended rows have dated notes. | closed |
| T-06-SC | Tampering | npm installs | low | accept | See AR-06-08. | closed |

*Status: open · closed · open — below high threshold (non-blocking). The evidence describes commit `8519c039`, the one that the audit read, and names each later fix.*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

Each risk was accepted at plan time, in an unattended run. The operator has not reviewed any of them.

| Risk ID | Threat Ref | Rationale | Where the reason is recorded | Date |
|---------|------------|-----------|------------------------------|------|
| AR-06-01 | T-06-04 | Whoever can replace the folder in that moment can already write the scope's files. Every path getter has the same limit (`shared/path-containment.ts:98-102`). The gap is longer than the word "moment" suggests: the path is checked at the open and used again at the save. With 600 plugins and no cache, a link made 120 ms after the start of a 2.7 s `list` was followed. With 5,000 plugins the run takes about 15 s. A `git pull` in another terminal could bring such a link. A second `pluginCacheFile` call just before the write would make the gap very short. `92791e45` added that call, and the short gap that stays is the accepted part. | `06-02-PLAN.md` | 2026-12-15 |
| AR-06-02 | T-06-08 | `state.json` in the same folder holds the same paths. No row prints a note: `narrowResolverNotes` maps notes to closed reasons (`orchestrators/plugin/list-candidate-row.ts:94`). | `06-03-PLAN.md` | 2026-12-15 |
| AR-06-03 | T-06-11 | The debug log keeps the failure. No reader depends on a drop, because each read compares the check values. | `06-04-PLAN.md`; D-PS-14 | 2026-12-15 |
| AR-06-04 | T-06-14 | The row is a display. `update` reads the plugin files. Extra check 3 proves it. | `06-06-PLAN.md` | 2026-12-15 |
| AR-06-05 | T-06-16 | The stamp holds an inode and nanosecond times of this machine, so a shipped file does not serve. A repository that ships `state.json` controls the rows anyway. | `06-07-PLAN.md` | 2026-12-15 |
| AR-06-06 | T-06-18 | It reads the files of every match, as before, and stores the facts. `06-MEASUREMENT.md` records 15.6 s for one run on 5,000 plugins. | `06-07-PLAN.md` | 2026-12-15 |
| AR-06-07 | T-06-22 | About 10 to 14 ms more with 5,000 plugins, as the plan measured. | `06-08-PLAN.md` | 2026-12-15 |
| AR-06-08 | T-06-SC | No plan installs a package. `git diff a961b4dc..8519c039 -- package.json package-lock.json` is empty. | All ten plans | 2026-12-15 |

---

## Open Below the Threshold

The audit found these three items, and nobody had accepted them. They were fixed after the audit, except for the general writer of F-06-02. Each item ends with its state. The text above that line describes commit `8519c039`.

### F-06-01: a small catalog can fill the disk and the memory, and end the Pi process (medium, new; keeps T-06-09 open)

A fact keeps `resolved.notes` and the version as they are (`orchestrators/plugin/candidate-facts.ts:54-60`). The notes hold text of the plugin's author with no limit, such as an option key of `userConfig`. Many catalog entries can name the same folder, and each gets its own copy. The copies stay in memory for the life of the process and go into the cache file. Before this phase, `list` reduced the notes to closed reasons for each row and dropped them.

Measured with one `plugin.json` that has one long, invalid option key:

| Entries × note | Catalog | Command | Phase base | `8519c039` |
|---|---|---|---|---|
| 200 × 256 KB | 8 KB | `list` | 1.0 s, no file, heap 57 MB | 1.4 s, file of 50 MB, heap 107 MB |
| 400 × 1 MB | 16 KB | `list` | 3.0 s, no file, heap 58 MB | 7.1 s, file of 400 MB, heap 458 MB |
| 1,200 × 1 MB | 48 KB | `list`, heap limit 1 GB | 9 s, completes | out of memory, the process aborts |
| 4,500 × 1 MB | not recorded | one `install ` completion, default heap (4,192 MB) | 34 s, completes | out of memory, the process aborts |

The last row is one key press, so it breaks the aim of NFR-2 and T-06-19. No `catch` can stop it, and it happens again at each lookup. Only a marketplace that the user added can do this. F-05-01 had the same precondition and the same rating.

A large honest catalog is not a problem: 50,000 ordinary facts took 8.6 MB on disk and about 13 MB of heap, with 148 ms to save and 222 ms for the first read.

Fix: keep in the fact what the row needs, the result of `narrowResolverNotes`, and close the schema on those reasons. A trial of this on a scratch copy finished the 1,200-entry case in the 1 GB heap, with a file of 0.2 MB. It also takes the absolute paths of the notes out of the file. The version needs a limit too: 300 entries with a version of 1 MB gave a file of 300 MB at a completion. On the base, `list` already held such versions, and the completions did not. Not keeping a fact with a version above about 1 KB would do. The format number must rise.

**Fixed:** `4f456e6e`. A fact holds the closed reasons and not the notes, and a fact with a version longer than 256 characters is not kept. The format number stays 9, because no release wrote format 9 and the closed schema refuses the old form. The executor ran the cases again: 400 × 1 MB gives a file of 63 KB and a heap of 57 MB, and 1,200 × 1 MB completes in the 1 GB heap with a file of 187 KB. The 4,500 × 1 MB case was not run again.

### F-06-02: a link at the temporary file name sends a write outside the scope (medium, older cause, wider reach; keeps T-06-07 and T-06-17 open)

`atomicWriteJson` uses `write-file-atomic` 8.0.0. It first opens `<file>.<number>` in the same folder with the flag `w`, which follows a link. `pluginCacheFile` checks the final name and not this one. The number is a hash of the path of the `write-file-atomic` module, the process ID, the thread ID, and a counter, so it can be computed for a guess of these values. A repository can ship many links with such names in `.pi/pi-claude-marketplace/cache/plugins/`, beside a `state.json`.

The probe planted links for its own process ID and 200 counter values, all to one file outside the scope:

| Trigger | Phase base | `8519c039` |
|---|---|---|
| `list` | no write | file outside overwritten |
| `search` | no write | file outside overwritten |
| the LLM tool `pi_claude_marketplace_plugin_list` | no write | file outside overwritten |
| `install` completion | file outside overwritten | file outside overwritten |
| `state.json`, written by `marketplace add` | file outside overwritten | file outside overwritten |

The cause is older than this phase and holds for every file that `atomicWriteJson` writes. This phase adds three triggers that wrote nothing before, and one of them is a tool that a model calls. It also puts author text into the file. An overwritten file whose notes held `$(touch ...)` ran that command when `bash` read the file, so a shell startup file as the target would give code execution. The base file held no such text, and there the command did not run.

The likelihood is low. The attacker must guess the install path and the process ID. The ID space is 4,194,304 on this machine. It is much smaller in a container, where IDs are low. The rating is medium because of the impact.

Fix: in `shared/atomic-json.ts`, write to a temporary name with random parts, opened with `wx`, which refuses an existing name and a link, and then rename. This covers `state.json` and the other callers of that module. The two rollback paths that call `write-file-atomic` directly need the same. If it is not fixed, add an entry to CONCERNS.md, because the entry for T-01-02 is gone.

**Fixed for the status cache:** `92791e45`. `writeCacheJson` writes the cache file to a random name that is opened with `wx`. The executor ran the link probe again for `list`, `search`, the LLM tool, and an `install` completion: the file outside stayed as it was.

**Open, below the threshold:** the general writer, so `state.json` and the other files of `atomicWriteJson`, `atomicWriteText`, and the two rollback paths. CONCERNS.md has the entry, and the backlog has ATOMICTMP-01. Nobody has accepted this risk.

### F-06-03: the cache file copies a token from a marketplace address (low, new)

The stamp holds `request.source` as text (`shared/completion-cache.ts:169-177`). For a marketplace added as `https://user:token@host/...`, `state.json` holds the token, and now the cache file holds it too, with mode 644. In a probe, `state.json` had mode 600, and one Pi ran `list` while another ran `marketplace remove`. After both ended, `state.json` had no token, and a cache file with mode 644 still held it. The file stays until a marketplace of that name is added or removed again, or `reset` runs. T-06-08 accepted paths, not credentials.

Fix: store a SHA-256 of the stamp. The comparison needs only equality, and the paths leave the file too.

**Fixed:** `a8fd07bd`. The memory and the file hold a SHA-256 of the check values. A cache file that an earlier development build wrote keeps the old text until the next save replaces it. No release wrote one.

---

## Notes

### Extra check 1: links, for every command (T-01-02)

- One probe ran 38 steps with each of five shapes: a link at `cache/`, at `cache/plugins/`, and at the cache file (to an existing file and to a missing one), and a folder at the cache file. It did so for the user scope and the project scope, 380 checks in all. It planted the shape again before each step and compared the folder behind the link by names, inodes, times, and the first bytes of each file.
- The steps were: `marketplace add`, `update`, `info`, and `remove`; `list` and `search` with and without filters; the LLM tool; JSON output; the browser; completions for `install`, `install --partial`, `info`, `fetch`, `update`, and `uninstall`; `install`, `info`, `fetch`, `disable`, `enable`, `reinstall`, `update`, `pending`, `apply`, `prune`, and `uninstall`; a load; and `reset` with and without `--keep-data`.
- Result at `8519c039`: no change behind any link, and no command failed or reported the link. The same probe on the base, for the project scope, found 5 changes, so it does see the fault.
- Every read, write, and removal takes its path from `pluginCacheFile`: one open (`candidate-facts.ts:91`) and seven drops (`marketplace/add.ts:1386`, `marketplace/update.ts:1019`, `marketplace/remove.ts:1214`, `plugin/install-flow-results.ts:208`, `plugin/uninstall.ts:1288`, `plugin/update-swap.ts:1861`, `reset/reset.ts:213`). Each drop has its own `catch`. The sweep of `reset` removes a linked child as a link (`reset/sweep-removals.ts`).
- **The extension root itself is trusted.** With `.pi` or `.pi/pi-claude-marketplace` as a link, `list` writes the cache file behind it, and `install` writes there too. D-PS-14 says so. `install` did this before. `list` is new here. The target must already hold a `state.json` of this extension, so the gain for an attacker is small.

### Extra check 2: the content of a cache file

- 22 hostile files, each with a current stamp except where the stamp was the subject. These gave the plugin files: a version that is not text, an unknown state or reason, an extra key, `__proto__` as a position, in a fact, and at the top, `constructor`, the positions `00`, `-0`, and `1e0`, an array for `facts`, a `checkedAt` that is infinite, in the future, or 11 minutes old, another stamp, text that is not JSON, an empty file, `null`, and deep nesting. No prototype changed. Positions live in a `Map` with number keys.
- The position 2^64 fits the pattern. No catalog has it, so nothing reads it.
- **Terminal escapes.** A version with escape sequences in a cache file with a current stamp reaches the terminal. The same version in a `plugin.json` reaches it without any cache. This is the accepted risk AR-02-02 of Phase 2, and the cache adds no new way in.
- A file with mode 000 is replaced by one with mode 000, because the writer copies the mode. The cache then stays off for that marketplace, and the rows are right.

### Extra check 3: a false fact changes no command

The probe ran 25 commands and one load in a clean world and in a world where each cache file was falsified under a current stamp before each step. Installable plugins read as unavailable, the others as installable, and every version as 9.9.9. `list` showed the false rows. The printed results, the install records, and `claude-plugins.json` were equal in all 26 steps. The commands included `install` (with and without `--partial`, with a dependency, and for a missing folder), `enable`, `disable`, `update`, `apply`, `pending`, `marketplace update`, `reinstall`, `fetch`, `uninstall`, `prune`, and `reset`. In the source, the readers of facts are `list-flow.ts`, `search.ts` through it, and `edge-deps.ts`. `install-outcome.ts:825` and `update-preflight.ts:535` call `resolveStrict` on the files. `import` and `bootstrap` were not run; they name no fact reader.

### Extra check 4: the fixes after the review

- `shared/file-identity.ts` is one rule for both caches: inode, size, and both times in nanoseconds. `canHideNextChange` fails safe, because a doubtful time means that nothing is kept. A catalog with a whole-second time in the future only turns the cache off.
- The root folder is a check value (`completion-cache.ts:164`). Tests cover both orders of a swap that is put back (`test/shared/completion-cache.test.ts:534`). It relies on a rename that changes the folder's change time. That was seen on Linux tmpfs only, not on macOS.
- `domain/manifest-cache.ts` keeps no outcome of a file that changed or vanished during its load. Its known limit, two edits in place with equal size in one clock step, gives an old row and no write.
- Ten named test files, with the cache, the catalog memory, the facts, the paths, the completions, `reset`, and the freshness test, passed on the scratch copy: 699 tests, 0 failures.

### Extra check 5: the network and the debug log

- **NFR-5.** Eleven readers ran with an empty and with a filled cache. `git`, `ssh`, `npm`, `bun`, and `curl` were traps on the `PATH`, and `fetch`, sockets, and DNS were trapped in the process. No process started and no call was made, also with git sources that were not downloaded. `fetch cold@market` did reach the `git` trap, so the traps work. `eslint.config.js` and `rule-packs/` have no change in the phase, and `candidate-facts.ts` is not in `NETWORK_SEAMS`, so BLOCK F lints it.
- **Debug log.** With the log on, five kinds of broken cache gave one to four different lines each. No line held the token of the marketplace address or the absolute path of the test root. A JSON error quotes the first ten characters of a broken cache file.

### Other notes

- **Unregistered flags.** None. No summary lists a flag.
- **T-01-02.** Closed for what it named: the link at `cache/`, the link below it, and `marketplaceNamesCacheFile`, which is gone. F-06-02 replaces it as the open item on writes through a link.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-15 | 28 | 25 (17 mitigated, 8 accepted) | 0 at or above the threshold. Below it: T-06-07 and T-06-17 (medium, F-06-02) and T-06-09 (low in the register, F-06-01 rated medium). Outside the register: F-06-03 (low, new) | gsd-security-auditor at `8519c039` |
| 2026-12-16 (fixes, not an audit) | 28 | 28 (20 mitigated, 8 accepted) | 0 in the register. Outside it: the general writer of F-06-02 (medium, older than this phase) | The executor of the fixes checked them with its own tests and probes on `4f456e6e`, `92791e45`, and `a8fd07bd`. The security auditor did not run again. |

What the auditor ran:

- Read the threat models of the ten plans, the threat flags of the ten summaries, `06-REVIEW.md`, `06-CONTEXT.md`, `06-MEASUREMENT.md`, `05-SECURITY.md`, the source of the cache and its callers, and `git diff a961b4dc..8519c039` for the changed production files that touch the cache.
- Probes on the real extension with local git repositories in place of GitHub: links, temporary names, the linked extension root, the gap between check and use, false facts, hostile content, growth, concurrent writers, a token in an address, the debug log, and network traps. The link, temporary-name, and growth probes also ran on the base.
- The ten test files named above, and three refused starts of the timing script.
- The auditor did not run `npm run check`, ESLint, fallow, cucumber, or coverage, and did not test on macOS or Windows. It changed no file in the repository and never touched the real `~/.pi/agent`.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-15 by the automated audit, for commit `8519c039`. The audit left F-06-01, F-06-02, and F-06-03 open below the threshold. They were fixed on 2026-12-16 in `4f456e6e`, `92791e45`, and `a8fd07bd`, and the executor of the fixes checked them with tests and probes. No second audit ran. The general writer of F-06-02 stays open below the threshold, and nobody has accepted it. The operator has not yet reviewed the accepted risks of this phase.
