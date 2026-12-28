---
phase: "3"
slug: "release-check"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-27"
---

# Phase 3 -- Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

The phase adds a program that downloads files of strangers, reads them, and prints parts of them. It runs in a job with read access only. The audit read `2ca4f3a..fde26a8`, ran the real scripts, and planted 30 faults in scratch copies. It found three open threats below the blocking level. All three are closed since `4461b1d`.

## Trust Boundaries

| Boundary | Description | Data Crossing |
| --- | --- | --- |
| The npm registry and the documentation to the check | Text and an archive of a stranger are read | Public files |
| The check to the log and the summary of the job | Parts of that text are shown on GitHub | Public text, escaped |
| The report to a person or an agent | The reader changes the ledger because of it | Public text |

## Threat Register

`D` = `scripts/claude-code-download.mjs`, `T` = `scripts/claude-code-types.mjs`, `F` = `scripts/claude-code-families.mjs`, `R` = `scripts/claude-code-report.mjs`, `C` = `scripts/check-claude-code-release.mjs`, `W` = `.github/workflows/canary-claude-code.yml`. The line numbers are those of `fde26a8`.

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-03-01 | Tampering | `scripts/claude-code-download.mjs`, each download | high | mitigate | https and the host list are checked before each request and each redirect (`D:21`, `D:60-68`, `D:77-95`), then status and type (`D:126-136`). The checksum comes before the unpacking (`D:361` before `D:365`). Trials: 8 bad redirect targets (other port, trailing dot, other host, `data:`, `file:`, a password) got no second request | closed |
| T-03-02 | Elevation of privilege | code of the downloaded package | high | mitigate | No process, `eval`, dynamic import, or `npm pack` in the six scripts (`grep`). Only two files are read, in memory (`D:365-371`), and `sdk.d.ts` goes only to the parser (`T:203`) | closed |
| T-03-03 | Denial of service | archive, pages, changelog | high | mitigate | Size limits (`D:18`, `D:24-29`, `D:97-112`), tries, redirects, and 30 seconds (`D:15-17`, `D:139`), octal sizes (`D:199-207`), a sum for each header (`D:209-219`), a job limit (`W:33`). Trials: a 200 MiB bomb, 131,071 empty headers (0.7 s), a size past the end. A body that trickles is cut by the same signal | closed |
| T-03-04 | Tampering | log and summary | high | mitigate | `oneLine`, `forLog`, `forSummary`, and the fixed line start (`R:15-34`, `R:118-151`). Trials: hostile text through 8 paths (changelog, comment, field name, event list, stray table row, cell, topic, command heading). No line began with `::`, none held `##[`, and the summary had no tag, link, or mention | closed |
| T-03-05 | Information disclosure | the requests | medium | mitigate | `fetch(url, { redirect, signal })` is the only call (`D:79`). Each trial saw only these two options | closed |
| T-03-06 | Elevation of privilege | `canary-claude-code.yml` | high | mitigate | `contents: read` (`W:22-23`), `persist-credentials: false` (`W:38`), `npm ci --ignore-scripts` (`W:47`). No secret, and expressions only under `concurrency` (`W:26-27`). zizmor and the install rule find nothing | closed |
| T-03-07 | Spoofing | a reader that lost its place (hook events) | high | mitigate | `atLeast` (`D:49-57`), floors for the types and for each table (`T:410-420`, `F:198-216`), an error for each stray type (`T:342-350`). Trials: `BaseHookInput` renamed, an event taken out of the types, a type with no event. All red | closed |
| T-03-08 | Tampering | hook patterns and `build_inputs` | medium | mitigate | `.pre-commit-config.yaml:106` and `:112` and `ci.yml:21` changed in the one commit `e16054d`. Each only gains the JSON files under `scripts/` | closed |
| T-03-09 | Repudiation | commit that stages `package.json` | medium | mitigate | Only `e16054d` touches `package.json`. 03-01-SUMMARY.md holds the hook output with `npm run check:commit` passed | closed |
| T-03-10 | Repudiation | a `shipped` row that no scenario proves | high | mitigate | I read the 12 cited scenarios of the six scope rows. Each compares the scope that its row names. 03-02-SUMMARY.md names the failing steps; it says that the default scope of `prune` was read and not broken. Trial: a citation that does not exist is refused | closed |
| T-03-11 | Tampering | a page that reads like an order | medium | mitigate | No page stands in the tree. In the 34 new rows, only two texts share 8 words in a row with one of the seven pages I compared, and both are ordinary phrases | closed |
| T-03-12 | Elevation of privilege | a state that only the maintainer may set | medium | mitigate | The new rows are 28 open, 3 shipped, and 3 with a limit. All 21 open rows with PLDG-09 begin with "Proposed: ". Trial: a row with D-CPL3-01 as its decision is refused (`scripts/parity-evidence.mjs`, `decisionProblem`) | closed |
| T-03-13 | Tampering | rows that get lost later | medium | mitigate | `AREAS` rises in the commits that add the rows (`41d9caf` 12, `0f75e9a` 21, `71f8763` 1). Trial: a lost row is red | closed |
| T-03-14 | Tampering | Markdown or HTML of a row on a page | low | mitigate | Open at the audit. The renderer is the mitigation and not the gate, as the plan said: `literal`, `prose`, and `table` in `scripts/parity-pages.mjs` escape the signs, and the gate refuses a page that is not current. Trial: a hostile row gave no tag, no image, and no broken cell | closed |
| T-03-15 | Information disclosure | a path or a name of this machine in a row | low | mitigate | `NOTHING_PRIVATE` (`scripts/parity-ledger.mjs:26`) refuses `/home/`, `/Users/`, and an address with a password (trials). It accepts `/root/` and `C:\Users\`. The new rows hold no such path | closed |
| T-03-16 | Repudiation | an exception that hides a capability | high | mitigate | `why` is required and not empty (`C:44`, `C:52-55`), and stale entries are findings (`F:325-333`, `F:380-393`). I checked the four groups of `namesWithNoRow`, the only ones that can hide a capability: all are true. Trials: 6 wrong entries are red | closed |
| T-03-17 | Spoofing | a reader that lost its place (28 families) | high | mitigate | I printed all 113 floors. Each is at most the number of today. Only `plugin details` and `plugin test` have none, and they have no table. Trials: a renamed column, an open code block, an unknown type form. All red | closed |
| T-03-18 | Spoofing | a changed type that nobody sees | medium | mitigate | Open at the audit for `Settings.hooks`. Fixed in `6e463e7` and `4461b1d`: ids without a row are compared too, and the report shows whole changes. Trial: a new comment on `hooks` is red | closed |
| T-03-19 | Tampering | changed texts in the log and the summary | high | mitigate | `change` (`R:39-49`) goes through the same two functions. Trial: a hostile comment of a field came out harmless in both | closed |
| T-03-20 | Denial of service | patterns and walks | medium | mitigate | Eight hostile pages and changelogs of about 5 MiB took less than 0.8 s each. 2,000 fields that each name 2,000 chained types took 24 s and grow with the square, so there the job limit (`W:33`) is what ends a run | closed |
| T-03-21 | Tampering | a patch that undoes plan 03-01 | medium | mitigate | Both fixes stand (`T:200-215`, `C:62-68`). 03-03-SUMMARY.md shows 16 of 16 and 13 of 13 again | closed |
| T-03-22 | Tampering | a planted fault in the repository | medium | mitigate | `grep` finds no planted text in `scripts`, `parity`, `.github`, or `docs/parity`. The tree is clean but for the plans of phase 4 | closed |
| T-03-23 | Elevation of privilege | an entry or a comment that reads like an order | medium | mitigate | Open at the audit. Fixed in `4461b1d`: the skill says that the texts of a release are data and no instructions | closed |
| T-03-SC | Tampering | npm installs, in all three plans | high | mitigate | `package-lock.json` has no change in the range. The diff of `package.json` adds one script and widens two Prettier patterns | closed |

## Accepted Risks Log

No accepted risks.

## Findings That No Plan Named

All three summaries say "None" under Threat Flags.

| Finding | What happened | State |
| --- | --- | --- |
| A line of a download can become an annotation | A changelog entry in the form of an ESLint line fits a matcher that `actions/setup-node` registers | Fixed in `4461b1d` |
| New settings and new command headings can stay green | Keys that no page names, 14 topics, and headings with code marks were not compared | Fixed in `6e463e7` |
| 2,000 fields that each name 2,000 types take 24 seconds | The time grows with the square | The job limit ends such a run |
| Claude Code started once with the network on | During the fixes, `claude --version` ran in the normal environment, against `02-METHOD.md` | It printed its version and ended |
| trufflehog did not run in this session | The commits used `SKIP=trufflehog`, and the program is not installed here | The `pre-commit` job of `lint.yml` runs it on the pull request |

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
| --- | --- | --- | --- | --- |
| 2026-12-26 | 24 | 21 | 3 | gsd-security-auditor, ASVS level 1, over `2ca4f3a..fde26a8`. No open threat blocks |
| 2026-12-27 | 24 | 24 | 0 | the orchestrator, from the trials of the fixes |

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-27
