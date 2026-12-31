---
phase: "17"
slug: "plugin-sources"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-30"
---

# Plugin source security review

## Trust boundaries

A marketplace can provide a package selector, a remote ZIP or a shell command. Extraction checks untrusted bytes before promotion. Human consent controls shell execution. The extension confines the installed copy. An approved process inherits the user's permissions and can act independently.

## Threat register

The ten plans share the supply chain check. The auditor checked each mitigation against its implementation. The final two evidence checks belong to the verification run.

| Threat | Component | Severity | Evidence |
|---|---|---|---|
| T-17-01 | npm-source | critical | npm-source validates the selector and registry. The process runner closes stdin and uses --ignore-scripts without a shell. |
| T-17-02 | archive-writer | high | archive-writer checks path components and parent directories before exclusive writes. |
| T-17-03 | package-tar | high | package-tar counts decompressed bytes before parsing and cancels the stream on excess. |
| T-17-04 | archive-download | critical | archive-download checks every destination, filters headers, drops headers across origins and replaces transport errors. |
| T-17-05 | archive-zip | critical | archive-download verifies the digest before archive-zip extracts. archive-writer checks the final link destinations. |
| T-17-06 | archive reader | high | archive-download shares a deadline across redirects and the response. archive-zip and archive-writer enforce the byte, count and ratio budgets. |
| T-17-07 | source-consent | critical | edge/register and source-consent require a named terminal target and live UI before looking up producer consent. A matching producer grant can skip the prompt. The catalog is rechecked on both paths. A helper requires strict false and a fresh answer. |
| T-17-08 | source-approvals | critical | source-approvals checks ownership, permissions and links. source-consent checks the canonical scope before and after the prompt. |
| T-17-09 | source-command | high | source-command filters helper variables and bounds both output streams. source-consent masks the query string. |
| T-17-10 | source-snapshot | critical | source-snapshot checks the staging and destination paths, promotes by rename and removes temporary files. The failed ZIP update scenario compares files. |
| T-17-11 | install-outcome | critical | install-outcome supplies the selected entry. source-snapshot reads the catalog again after confirmation. |
| T-17-12 | source parser | high | source parsing returns fixed errors. source-snapshot saves digests. archive-source.steps checks that the credential did not reach files or terminal output. |
| T-17-13 | snapshot identity | critical | The audit caught a mismatched revision. The clone-key regression reproduced it. Promotion now binds the revision to the key suffix, and snapshotKeyOf checks the revision, direct child path and absence of a Git SHA. own-manifest-read checks containment. |
| T-17-14 | recorded-servers | high | recorded-servers verifies the named record, scope and snapshot key, refuses symlinks and requires a directory. |
| T-17-15 | clone-gc | high | clone-gc derives live keys in the scope lock and restricts targeted collection to candidates. |
| T-17-16 | install preview | critical | source-snapshot compares the current catalog entry and keys reuse by source, owner, headers, helper and strictness. |
| T-17-17 | cascade context | critical | The install handler binds the named target. update-flow removes cascade authority. install-dependencies covers both kinds of shell dependency. |
| T-17-18 | install rollback | high | install-flow-ledger wraps the transaction. Deferred collection rechecks persisted references after the operation. |
| T-17-19 | update-preflight | critical | The update handler and update-flow reserve consent for one named target. update-preflight resolves the current entry. |
| T-17-20 | update-swap | critical | update-swap checks the key and timestamp under lock and saves the replacement before retiring the old key. update-preflight handles disabled records. |
| T-17-21 | update-flow | high | shared compares revision, identity and version. update-preflight skips unchanged payloads. clone-gc collects unused candidates. |
| T-17-22 | info and cached facts | high | info and candidate-facts expose only metadata. info tests check a signed query. source-metadata compares machine output. |
| T-17-23 | metadata reads | critical | plugin-resolver needs an acquisition callback. Only install-outcome and update-preflight supply one. Offline scenarios compare request and launch counters. |
| T-17-25 | fixture environment | high | pi-rpc and pi-tui isolate the process environment. npm-registry binds loopback. Archive tests use synthetic credentials. |
| T-17-26 | approval tests | high | command-source checks the displayed command and launch marker before approval and after refusal. register tests cover missing UI, bulk and browser calls. |
| T-17-28 | source and command ledger | medium | The ledger references the command, archive, package and dependency scenarios. Rendering and the parity hook passed on the staged tree. |
| T-17-29 | phase evidence | high | See 17-10-SUMMARY.md and 17-VERIFICATION.md for exact revision, runtime, checks and exits. |
| T-17-SC | npm | high | The five direct dependency versions match the OK verdicts in 17-RESEARCH.md and the lockfile. Plan 01 rechecked the packages. |

## Threat Flags

None outside the registered boundaries.

## Final verification

Verified `84fbadaa4575a47212cb1a6d12cf38cc34ec3a46` on Node 26.15.1 in the gaps5 worktree. The maintainer selected persistent authorization for matching producer commands and a fresh confirmation for each archive helper. The direct terminal regression failed before the change and passed afterward. All 17 focused scenarios passed.

| Command | Exit | Scope |
|---|---|---|
| `npm run check:parity` | 0 | Rendered pages, source and command rows, decision IDs and scenario references |
| `npm run check:merge` | 0 | Static checks, unpaired tests, integration and direct coverage for every pair. 37 min 33 s, 582 records. |
| `npm run test:cucumber` | 0 | Adapter 4535 scenarios and 61935 steps in 38m 15.880s. Builtin 359 scenarios and 5144 steps in 3m 55.683s. |

Both parts of the full check ran on tree `d478735b181220f70cdbcac4c47615759e42cd6b`. An earlier adapter run saw the no-models warning during two reloads. Both cases passed in isolation and in the full rerun without changes.
