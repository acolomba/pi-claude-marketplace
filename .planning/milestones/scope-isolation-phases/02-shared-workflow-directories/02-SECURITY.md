---
phase: "02"
slug: "shared-workflow-directories"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-19"
---

# Phase 02 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data crossing |
|---|---|---|
| File system → extension | Links, mounts and missing folders under a project's `.pi` can make its workflow folder the user's, also between a check and a write | folder identity; workflow scripts that every project can run |
| Project config → apply and autoapply | A project config can install plugins without a typed command | plugin declarations |
| Other claimant's `state.json` → this scope's placement, update, removal and reset | The other scope's record, and the home project's, is read without its lock. It may be corrupt, of another release, or from an untrusted project | workflow names, plugin ids |
| Process → process in one saved folder | Two Pi processes with different `PI_CODING_AGENT_DIR` values write one folder, and no lock covers both | workflow files |
| User's own files → extension | Hand-saved workflows sit in the same folder as the placed ones | user workflow files |
| Untrusted project → load | The load must not read or report such a project's records | plugin ids |
| Extension → user output | Refusal rows, the load warning, the `info` note, the JSON wire | plugin ids, workflow names, scope words; no path |
| Docs and planning records → users and contributors | Published fixes, and the decision that steers later changes | text |
| Test harness → real home | Pi children and race children run with the variable unset | temp folders only |

---

## Threat Register

Paths are under `extensions/pi-claude-marketplace/` unless they start with `features/`, `test/`, `docs/` or `.planning/`. "Changed" marks a mitigation that the review fixes changed after the plan.

| Threat ID | Category | Component | Severity | Disposition | Mitigation as it works now (file names) | Status |
|---|---|---|---|---|---|---|
| T-02-01 | Repudiation | D-SI-02 row and the AGENTS.md mirror | low | mitigate | The row landed (`7e3a1086`) before the first code that cites it (`2df6b02d`). The Containment and Scope model lines of `.planning/PROJECT.md` and `AGENTS.md` are identical (I ran `diff`) | closed |
| T-02-02 | Tampering | wire schema drift, reasons | low | mitigate | The three reasons are in the closed wire map (`shared/notification-wire.ts:165-167`). `test/architecture/wire-schema.test.ts` and `json-output-docs.test.ts` pass | closed |
| T-02-03 | Information disclosure | `workflowFolderSharedText`, the new surface | low | mitigate | The surface holds only `relation` and plugin ids (`shared/notification-types.ts`). The payload allows no other field (`shared/notification-wire.ts`). Tests find no path in the text (`test/shared/notification-grammar.test.ts`) and reject a `path` field (`notification-wire.test.ts`) | closed |
| T-02-04 | Denial of service (user harm) | way-out wording | medium | mitigate | `WORKFLOW_FOLDER_WAY_OUT` names only uninstall at project scope, then install at user scope (`shared/notification-grammar.ts:1540`). `WorkflowFolderSharedError` gives separate advice for a new and an installed plugin (`shared/errors.ts`). Tests assert that neither text names `PI_CODING_AGENT_DIR` | closed |
| T-02-05 | Tampering | wire schema drift, the new kind | low | mitigate | The `workflow-folder-shared` payload is closed. `wire-schema`, `json-output-docs` and `catalog-contract` tests pass | closed |
| T-02-06 | Elevation of privilege | `workflowDirsRelation`, `assertWorkflowFolderFree` | high | mitigate | A project placement passes only on `distinct`; `uncertain` refuses (`orchestrators/workflow-claims.ts`). Folders are compared by real path, device and inode. For missing folders, the nearest parent's numbers and the missing part are compared (`platform/directory-identity.ts`, `persistence/workflow-dirs.ts`) | closed |
| T-02-07 | Tampering | `runInstallLedgerBody` gate placement | medium | mitigate | The gate runs under the caller's lock, after name discovery and before the first bridge write (`orchestrators/plugin/install-outcome.ts:1318`). `previewInstall` runs it earlier too (`:1023`) and now also refuses a taken workflow name before any dependency moves (`assertWorkflowNamesFree`) | closed |
| T-02-08 | Information disclosure | `WorkflowFolderSharedError` message | low | mitigate | The message holds the plugin id and folders in words (`shared/errors.ts`). `test/shared/errors.test.ts` finds no path | closed |
| T-02-09 | Information disclosure / Tampering | `rpcChildEnvironment` with the variable unset | medium | mitigate | `HOME` stays the resolved sandbox home, and the realpath checks keep it inside the temp folder and outside the repository (`features/lib/pi-rpc.ts`). `test/architecture/pi-rpc-sandbox.test.ts:147` pins it | closed |
| T-02-10 | Tampering (TOCTOU) | `swapPluginUpdate`, then `markUpdateInProgress` | medium | mitigate | The folder check and the sole-claimant check run again inside the state lock, before the record changes (`orchestrators/plugin/update-swap.ts:793`, `:821`). The window after this check is T-02-41 | closed |
| T-02-11 | Repudiation | update and reinstall failure classification | low | mitigate | `instanceof WorkflowPlacementRefusedError` with its typed `reason` (`update-flow.ts`, `reinstall-record.ts`, `materialize-latest.ts`) | closed |
| T-02-12 | Elevation of privilege | apply and autoapply of a project config | high | mitigate | Both reach the same ledger, preview and update gates. Scenarios for apply, autoapply and re-enable by config are in `features/workflow/shared-folder.feature` | closed |
| T-02-13 | Repudiation | enable and apply failure classification | low | mitigate | `instanceof` only (`enable-disable.messaging.ts`, `install.messaging.ts`, `install-cascade.messaging.ts`, `reconcile/apply-outcomes.ts`, `import/execute.ts`) | closed |
| T-02-14 | Elevation of privilege | linked or dangling `.pi/workflows` | high | mitigate | Links resolve, and a dangling link is `uncertain` and refuses (`platform/directory-identity.ts`). Both have a scenario, and their link targets are in the sandbox home (`features/step_definitions/workflow/storage.steps.ts`). The commit also refuses a link at `workflows` or `saved` (`bridges/workflows/stage.ts`) | closed |
| T-02-15 | Tampering | `assertTargetsUnoccupied` under `--partial` | high | mitigate | Every target is checked before the first placement, and the whole install refuses (`bridges/workflows/stage.ts`). `--partial` does not lift it (scenario "The same refusal holds with --partial") | closed |
| T-02-16 | Information disclosure | the occupancy message and its wire form | low | mitigate | `WorkflowTargetOccupiedError` holds the workflow name and the holder in words (`shared/errors-bridges.ts`). A unit test finds no path | closed |
| T-02-17 | Denial of service | the cross-scope claims read | medium | mitigate | `otherScopeWorkflowClaims` takes no lock, writes nothing and never throws; any failure is `unreadable`. `workflowHolderOf` then answers `unknown`. What an unreadable record now blocks is in T-02-18 and T-02-26 | closed |
| T-02-18 | Denial of service | an unreadable claimant record at a user placement | low | accept | Fails closed: the placement refuses with `{unreadable}` and changes nothing (`readableClaimants`). Wider than planned: see AR-02-02 | closed (accepted) |
| T-02-19 | Tampering (race) | the publish in `commitPreparedWorkflows` | high | mitigate | link(2) never replaces, and EEXIST becomes the typed refusal (`bridges/workflows/publish.ts`, `publishPairs` in `stage.ts`). Every other link failure now falls back to a name check, then rename. The restore of a previous file uses the same function. What is left: AR-02-06 | closed |
| T-02-20 | Tampering | the rollback of a linked target | high | mitigate | `unpublishLinked` removes the target only when device and inode match the staged file. A file that took the name is left and named only in the error text, never reported as placed. What is left: AR-02-07 | closed |
| T-02-21 | Information disclosure | the `WorkflowClaimsUnreadableError` message | low | mitigate | Names the claimant in words and the `reset ... --keep-data` to run; tests find no path (`shared/errors.ts`) | closed |
| T-02-22 | Tampering | the previous names of a re-enable | high | mitigate | `previousWorkflowNamesOf` drops each name that another claimant holds (`workflowKeepFor`), so that file is never moved aside and the commit refuses. The preview and the ledger share this function (`install-outcome.ts:1230`) | closed |
| T-02-23 | Denial of service | an unreadable other scope at re-enable | low | accept | Changed: a user re-enable is now refused with `{unreadable}` before the first write, by the ledger gate. A project re-enable in a shared folder is refused with `{workflow folder shared}`. Keeping every name out of the previous set is the second layer | closed (accepted) |
| T-02-24 | Tampering | update and reinstall displacement in a shared folder | high | mitigate | `assertSoleWorkflowClaimant` refuses before staging and again under the lock. A taken new name refuses before any dependency moves (`assertUpdateNamesFree`) and again before the record changes (`update-swap.ts:1653`, `:1729`) | closed |
| T-02-25 | Repudiation | the update's occupancy row | low | mitigate | The early refusal and the commit both name the holder (`newWorkflowHolderOf`) and read `{workflow name taken}`. The row reads `{rollback partial}` only when the commit could not restore everything | closed |
| T-02-26 | Tampering | `unstagePluginWorkflows` in a shared folder | high | mitigate | Changed: `cascadeUnstagePlugin` asks `planWorkflowRemoval` before its first removal (`orchestrators/marketplace/shared.ts:561`). Claimed names go to `keep` and are never unlinked. With unreadable claims, an enabled plugin with workflows is refused with `{unreadable}` and nothing changes, the record included. Undo uses `planWorkflowUndo`, which never refuses and then keeps every name | closed |
| T-02-27 | Tampering | the removal of a disabled record | high | mitigate | Changed: `leftoverWorkflowsOf` lets a removal delete a file at a disabled record's name only when the folders are distinct, the project's folder is not the default user folder, and no enabled record of either scope or the home project claims the name. Anything unreadable deletes nothing. The third race case covers it | closed |
| T-02-28 | Repudiation | the stale-command reason | low | mitigate | `dropped.workflows` comes from `removedNames`, and kept names go in `keptNames` (`bridges/workflows/unstage.ts`, `marketplace/shared.ts`) | closed |
| T-02-29 | Repudiation | uninstall, prune, disable and marketplace remove rows | medium | mitigate | All four add `workflow kept` (`uninstall.messaging.ts` including `composePrunedRow`, `enable-disable.ts:3426`, `marketplace/remove.ts:364`) | closed |
| T-02-30 | Information disclosure | the `{workflow kept}` token | low | accept | A fixed token with no path and no data of the other scope | closed (accepted) |
| T-02-31 | Tampering | the reset sweep of recorded workflows | high | mitigate | Changed: `requireWorkflowKeep` with the tolerant reader `readOtherScopeClaims` runs under the lock, before the config write and every removal (`orchestrators/reset/sweep.ts:210`). Claimed names stay. If even that reader fails, a scope with an enabled workflow plugin is refused, unchanged and not rebuilt. The rebuild uses the same reader (`reset.ts:247`) | closed |
| T-02-32 | Repudiation | apply's rows | low | mitigate | `workflowKept` is carried to the row (`reconcile/apply.ts`, `reconcile/notify.ts`) | closed |
| T-02-33 | Tampering (race) | cross-process placement | high | mitigate | `test/integration/workflow-shared-folder-race.test.ts`: 40 rounds of the real operations leave one owner per name. I ran it: pass | closed |
| T-02-34 | Tampering (race) | placement against removal | high | mitigate | Two more 40-round cases in the same file show that a user claim always has the user's bytes, for an enabled and a disabled project record. I ran them: pass. What is left: AR-02-08 | closed |
| T-02-35 | Information disclosure / Tampering | forked children | medium | mitigate | Each child gets an allowlisted environment and a temporary `HOME`. It refuses to start unless the home and agent folders are in the temp folder (`workflow-shared-folder-race-child.ts`) | closed |
| T-02-36 | Information disclosure | the load warning | low | mitigate | Returns before any record is read when the project is untrusted (`reconcile/load.ts:355`). Shared scope roots return earlier. Names plugin ids only | closed |
| T-02-37 | Denial of service | `resources_discover` | medium | mitigate | `loadWorkflowDirs` turns a throw into `uncertain` (`index.ts`). A refused warning is debug-logged and the load goes on (`load.ts`) | closed |
| T-02-38 | Tampering | earlier placements | medium | mitigate | The warning and the `info` note only read (`warnWorkflowFolderShared`, `workflowFolderNotes` in `plugin/info.ts`). The warning and the docs say that the user moves the workflows | closed |
| T-02-39 | Denial of service (user harm) | README and docs advice | medium | mitigate | The READMEs and `docs/workflows-compatibility.md` name only a user-scope install, starting Pi from the project's folder, or uninstall and reinstall for earlier placements. In this context the variable appears only as a fact, never as a fix | closed |
| T-02-40 | Information disclosure | docs examples | low | mitigate | No absolute path or personal detail in the added lines of the READMEs, `docs/` and `schema/` (I searched the branch diff) | closed |
| T-02-41 (added, from 02-05-SUMMARY) | Tampering (TOCTOU) | a folder link made after the check under the lock and before the workflow commit | medium | accept | Narrower than the summary says. `commitPreparedWorkflows` runs `assertPathInside` from the project's `.pi` right before it writes, so a link at `.pi/workflows` or `.pi/workflows/saved` is refused. My probe confirmed both cases: `SymlinkRefusedError`, nothing written. `test/bridges/workflows/stage.test.ts:1499` covers the saved folder. What is left: AR-02-05 | closed (accepted) |
| T-02-SC | Tampering | npm/pip/cargo installs | high | accept | `package.json`, `package-lock.json`, the peer-version file, `scripts/` and `.github/` are unchanged against `main`. The only new imports in the extension are `node:` modules | closed (accepted) |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

T-02-41 comes from the text under the Threat Flags of 02-05-SUMMARY.md. That text says a later link "is not caught"; the register's wording replaces it.

---

## Accepted Risks Log

AR-02-01 to AR-02-05 are accepted threats. AR-02-06 to AR-02-14 are what is left of mitigated ones.

| Risk ID | Threat | Rationale | What is left | Accepted By | Date |
|---|---|---|---|---|---|
| AR-02-01 | T-02-SC | No package was installed, upgraded or changed | Nothing | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-02 | T-02-18 | Guessing could replace or delete another installation's file, so the command refuses and names the record to repair | Wider than planned. While `PI_CODING_AGENT_DIR` is unset, a broken home-project `state.json` blocks user-scope install, enable, update, reinstall, removal and reset of plugins with workflows from every folder. Plugins without workflows are not affected | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-03 | T-02-23 | Same rule at a re-enable | The plugin stays disabled until the other record is repaired | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-04 | T-02-30 | The token explains a file that the user still sees | It shows that another installation claims the workflow | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-05 | T-02-41 | The change would come from the user's own machine during one command, and the commit refuses links below `.pi` | Not caught: `.pi` or a folder above it replaced by a link; a mount; the user's folder turned into a link to the project's; a change between the commit's path check and the write | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-06 | T-02-19 | Some systems refuse a hard link but allow a rename (Android with EACCES, AFS with EXDEV). Without a fallback, every workflow install there fails | A file that appears between the check and the rename is replaced without a message. The plan allowed this for five error codes and rethrew EXDEV. Now every link failure except EEXIST takes this path, including a passing error on a system that has hard links. It was tested only with injected failures, not on a real system of that kind | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-07 | T-02-20 | The commit's own reversal checks identity. Without a hard link there is no second name to compare | (a) A file that takes the name between the compare and the unlink is removed. (b) After a rename fallback, the reversal goes by name, and the cleanup then deletes whatever was there. (c) When a later install phase fails, the undo unlinks by name (review IN-04, open) | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-08 | T-02-26, T-02-34 | A placement cannot succeed while the project's own file exists | If that file was deleted by hand, a project removal running beside a user install can delete the user's new file (IN-06, open) | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-09 | T-02-27 | Without this removal, a file left by a stopped enable stays for good | Ownership is by name only. A file the user saved by hand at `<plugin>:<name>.json` while the plugin was disabled is deleted with it, when the folders are distinct | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-10 | T-02-06, T-02-22, T-02-24, T-02-26 | No record holds the missing fact (both cases are stated in D-SI-02) | Names that another project with a linked `.pi/workflows` placed earlier are not seen. With the variable set, a command in the home project sees two folders, so it can place a workflow that a Pi process without the variable shows in every project | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-11 | T-02-06 | The missing part of both paths normally has the same fixed spelling | Where the file system ignores letter case, two missing folders that differ only in case read as distinct until they exist. Not measured on macOS or Windows | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-12 | T-02-24, T-02-25 | The check runs as late as it can before the record changes | A name taken after it still fails at the commit. The other components are then already new, the record keeps the old version, and the row names the `reinstall`. A disabled dependency that the plan would enable is not checked before the moves | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-13 | T-02-31 | It errs toward keeping a file | A record from before 0.22.0 still counts as a claim, so a user reset can keep the file and fail to reinstall the plugin until the home project is reset (IN-09, open) | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |
| AR-02-14 | T-02-17, T-02-26 | The claims read errs toward keeping a file, and only names are read (review IN-08, open) | The claims check does not ask if Pi trusts the project. In a cloned repository with its own `state.json` and a linked `.pi/workflows`, a user command run there can be refused or keep a file. It never replaces or deletes one. The same command works from another folder | gsd-autonomous run; confirmed by the maintainer 2026-12-19 | 2026-12-19 |

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-19 | 42 | 42 | 0 | gsd-security-auditor, over the code of 68495726 |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-19 (the accepted risks are pending operator review)
