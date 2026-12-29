---
phase: "5"
slug: "plugin-names-manifest-and-catalog"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-29"
---

# Phase 5 validation

## Test Infrastructure

| Property | Value |
| --- | --- |
| Framework | Node 26.15.1 with node:test, direct coverage and Cucumber |
| Config file | `cucumber.json` selects the adapter and built-in profiles |
| Quick run command | `npm run test:coverage:direct -- <source.ts>` |
| Full suite command | `npm run check` combines the merge checks with both Cucumber profiles |
| Estimated runtime | Allow up to 2,400 seconds for the combined code checks. Run the behavioral suite separately. |

## Sampling Rate

The executor ran focused checks for each task. Each plan below links to the evidence for its wave. The verification map gives a repeatable check for each task. Its plan holds the full command, including any additional tests, environment setup and acceptance counts. Each register includes the supply chain check for that plan. See `05-SECURITY.md` for individual mitigations.

## Maintainer review on 2026-12-29

The maintainer confirmed automatic catalog renames and explicit removals, manifest-based names, strict validation, and Git updates tied to declared releases. Ordinary delistings leave orphaned plugins installed. The following decisions amend the original plans. The original summaries record the implementation before review.

| Decision | Current acceptance check | Evidence |
| --- | --- | --- |
| D-CPL5-01 | An update changing a component prefix warns with both names and a reminder about references, agent memory and disabled MCP servers. | `features/plugin/update.feature`, `apply.feature`, `autoapply.feature`, `git-source-update.feature` and `test/orchestrators/plugin/update-row.test.ts` |
| D-CPL5-04 | Warn at startup on the first conflict, a changed holder or blocked plugin and a recurrence after resolution. Keep a stable pair quiet across reloads and simultaneous starts. | `features/hook/lifecycle.feature` and `test/orchestrators/reconcile/hook-conflicts.test.ts` |
| D-CPL5-06 | Ignore Claude Code version ranges, including for dependencies. Keep explicit dependency constraints and same-version Git holds. Never fetch another tag or release for the ignored field. | `features/plugin/engine-range.feature`, `rename-preflight.feature`, `optional-dependencies.feature`, `git-source-update.feature` and `npm run check:parity` |
| D-CPL5-07 | Keep uninstalled optional plugins out on updates and resets. Restore disabled entries turned off. An explicit install reverses the decline. | `features/plugin/optional-dependencies.feature`, `test/orchestrators/reset/sweep.test.ts` and `test/persistence/state-io.test.ts` |

The original implementation failed the new tests for warning severity, first startup, installing the latest release and preserving a removal during reset. The focused checks passed after the changes. The comparison against `e3bb548b7` with Fallow reported no new dead code, complexity or duplication. Its test count warning concerns the deleted test for synthetic release bounds in `constraint-fold.test.ts`. D-CPL5-06 removed that search.

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 05-01-01 | [01](05-01-SUMMARY.md) | 1 | PMNF-02, PMNF-04 | [Register 01](05-01-PLAN.md) | The script names the owner of every test catalog | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/marketplace/update.feature` | yes | green |
| 05-01-02 | [01](05-01-SUMMARY.md) | 1 | PMNF-02, PMNF-04 | [Register 01](05-01-PLAN.md) | The plugins that the script does not see get a name, and a stricter reader proves that none is missing | Node | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reconcile/convergence.test.ts` | yes | green |
| 05-02-01 | [02](05-02-SUMMARY.md) | 2 | PMNF-04 | [Register 02](05-02-PLAN.md) | An entry with a wrong strict, from the catalog to list, info, and install | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/list.feature` | yes | green |
| 05-02-02 | [02](05-02-SUMMARY.md) | 2 | PMNF-04 | [Register 02](05-02-PLAN.md) | Every field of the table, and a plugin that is installed already | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/list.feature` | yes | green |
| 05-02-03 | [02](05-02-SUMMARY.md) | 2 | PMNF-04 | [Register 02](05-02-PLAN.md) | The output catalog, the ledger, and the documents | Node | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-contract.test.ts` | yes | green |
| 05-03-01 | [03](05-03-SUMMARY.md) | 3 | PMNF-02, PMNF-04 | [Register 03](05-03-PLAN.md) | A refused name, from plugin.json to list, info, and install | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/install.feature` | yes | green |
| 05-03-02 | [03](05-03-SUMMARY.md) | 3 | PMNF-02, PMNF-04 | [Register 03](05-03-PLAN.md) | Every field of plugin.json, a syntax error, and an installed plugin | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/install.feature` | yes | green |
| 05-03-03 | [03](05-03-SUMMARY.md) | 3 | PMNF-02, PMNF-04 | [Register 03](05-03-PLAN.md) | The output catalog, the decision, and the documents | Node | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-contract.test.ts` | yes | green |
| 05-04-01 | [04](05-04-SUMMARY.md) | 4 | PMNF-04 | [Register 04](05-04-PLAN.md) | A path of an entry that does not start with ./, from the catalog to list, info, and install | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/list.feature` | yes | green |
| 05-04-02 | [04](05-04-SUMMARY.md) | 4 | PMNF-04 | [Register 04](05-04-PLAN.md) | The same rule in plugin.json, and the endings at both places | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/list.feature` | yes | green |
| 05-04-03 | [04](05-04-SUMMARY.md) | 4 | PMNF-04 | [Register 04](05-04-PLAN.md) | The hook events of an entry, the ledger, and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/list.feature` | yes | green |
| 05-05-01 | [05](05-05-SUMMARY.md) | 5 | PMNF-04 | [Register 05](05-05-PLAN.md) | metadata.pluginRoot, from the catalog to a running skill | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/install.feature` | yes | green |
| 05-05-02 | [05](05-05-SUMMARY.md) | 5 | PMNF-04 | [Register 05](05-05-PLAN.md) | What refuses a catalog, and which entries are left out | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/marketplace/add.feature` | yes | green |
| 05-05-03 | [05](05-05-SUMMARY.md) | 5 | PMNF-04 | [Register 05](05-05-PLAN.md) | The submodule of a plugin under pluginRoot, the ledger, and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/marketplace/submodules.feature` | yes | green |
| 05-06-01 | [06](05-06-SUMMARY.md) | 6 | PMNF-01, PMNF-04 | [Register 06](05-06-PLAN.md) | A text of an author is one plain line in rows, in info, and in causes | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/list.feature` | yes | green |
| 05-06-02 | [06](05-06-SUMMARY.md) | 6 | PMNF-01, PMNF-04 | [Register 06](05-06-PLAN.md) | marketplace info shows the version, the owner, and the entries that were left out | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/marketplace/info.feature` | yes | green |
| 05-06-03 | [06](05-06-SUMMARY.md) | 6 | PMNF-01, PMNF-04 | [Register 06](05-06-PLAN.md) | The ledger, the decision, and the records | Parity | `npm run check:parity` | yes | green |
| 05-07-01 | [07](05-07-SUMMARY.md) | 7 | PMNF-02 | [Register 07](05-07-PLAN.md) | From the name in plugin.json to `/tools:deploy` | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/install.feature` | yes | green |
| 05-07-02 | [07](05-07-SUMMARY.md) | 7 | PMNF-02 | [Register 07](05-07-PLAN.md) | Aliases, tool limits, and references know the prefix | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/skill/aliases.feature` | yes | green |
| 05-07-03 | [07](05-07-SUMMARY.md) | 7 | PMNF-02 | [Register 07](05-07-PLAN.md) | Workflows, the names that cannot be built, and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/workflow/listing.feature` | yes | green |
| 05-08-01 | [08](05-08-SUMMARY.md) | 8 | PMNF-02 | [Register 08](05-08-PLAN.md) | From the name in plugin.json to the agent `tools:helper` | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/agent/listing.feature` | yes | green |
| 05-08-02 | [08](05-08-SUMMARY.md) | 8 | PMNF-02 | [Register 08](05-08-PLAN.md) | The model of an agent and the limits on it know the whole name | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/agent/invocation.feature` | yes | green |
| 05-08-03 | [08](05-08-SUMMARY.md) | 8 | PMNF-02 | [Register 08](05-08-PLAN.md) | The memory of an agent, and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/agent/invocation.feature` | yes | green |
| 05-09-01 | [09](05-09-SUMMARY.md) | 9 | PMNF-02 | [Register 09](05-09-PLAN.md) | From the name in plugin.json to the tools of `plugin:tools:srv` | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/mcp-server/listing.feature` | yes | green |
| 05-09-02 | [09](05-09-SUMMARY.md) | 9 | PMNF-02 | [Register 09](05-09-PLAN.md) | Hooks, removals, and info know the server by its new name | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/hook/mcp-tool-names.feature` | yes | green |
| 05-09-03 | [09](05-09-SUMMARY.md) | 9 | PMNF-02 | [Register 09](05-09-PLAN.md) | A choice of the user moves with its server | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/mcp-server/lifecycle.feature` | yes | green |
| 05-10-01 | [10](05-10-SUMMARY.md) | 10 | PMNF-02 | [Register 10](05-10-PLAN.md) | An update at the same version moves the names, and the row says so | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/update.feature` | yes | green |
| 05-10-02 | [10](05-10-SUMMARY.md) | 10 | PMNF-02 | [Register 10](05-10-PLAN.md) | A plugin of the official directory moves although its commit is the listed one | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/git-source-update.feature` | yes | green |
| 05-10-03 | [10](05-10-SUMMARY.md) | 10 | PMNF-02 | [Register 10](05-10-PLAN.md) | `reinstall` and `enable` say it too, and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/reinstall.feature` | yes | green |
| 05-11-01 | [11](05-11-SUMMARY.md) | 11 | PMNF-02 | [Register 11](05-11-PLAN.md) | `pending` lists the move of a local plugin, and `apply` makes it | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/pending.feature` | yes | green |
| 05-11-02 | [11](05-11-SUMMARY.md) | 11 | PMNF-02 | [Register 11](05-11-PLAN.md) | A load lists the move and makes none, and a git plugin is judged from its copy on disk | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/reconcile.feature` | yes | green |
| 05-11-03 | [11](05-11-SUMMARY.md) | 11 | PMNF-02 | [Register 11](05-11-PLAN.md) | The other rows of `apply` and `import`, the automatic ways, and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/autoapply.feature` | yes | green |
| 05-12-01 | [12](05-12-SUMMARY.md) | 12 | PMNF-07 | [Register 12](05-12-PLAN.md) | `update` compares versions, and a held commit leaves the plugin as it is | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/git-source-update.feature` | yes | green |
| 05-12-02 | [12](05-12-SUMMARY.md) | 12 | PMNF-07 | [Register 12](05-12-PLAN.md) | `pending`, a load, and `apply` follow the same rule, and a judged commit is listed once | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/git-source-update.feature` | yes | green |
| 05-12-03 | [12](05-12-SUMMARY.md) | 12 | PMNF-07 | [Register 12](05-12-PLAN.md) | The background update, the catalog of rows, and the decision | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/marketplace/background-update.feature` | yes | green |
| 05-13-01 | [13](05-13-SUMMARY.md) | 13 | PHRN-06 | [Register 13](05-13-PLAN.md) | Of the plugins with one name, one runs its hooks | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/hook/lifecycle.feature` | yes | green |
| 05-13-02 | [13](05-13-SUMMARY.md) | 13 | PHRN-06 | [Register 13](05-13-PLAN.md) | `info` names the plugin whose hooks run instead | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/info.feature` | yes | green |
| 05-13-03 | [13](05-13-SUMMARY.md) | 13 | PHRN-06 | [Register 13](05-13-PLAN.md) | The row of a command says when hooks do not run or stop | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/install.feature` | yes | green |
| 05-14-01 | [14](05-14-SUMMARY.md) | 14 | PMNF-01 | [Register 14](05-14-PLAN.md) | From plugin.json to the row of a plugin that is not installed | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/list.feature` | yes | green |
| 05-14-02 | [14](05-14-SUMMARY.md) | 14 | PMNF-01 | [Register 14](05-14-PLAN.md) | Installed plugins, and search by the same two texts | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/list.feature` | yes | green |
| 05-14-03 | [14](05-14-SUMMARY.md) | 14 | PMNF-01 | [Register 14](05-14-PLAN.md) | The cut, the timing script, the ledger, and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/list.feature` | yes | green |
| 05-15-01 | [15](05-15-SUMMARY.md) | 15 | PMNF-01 | [Register 15](05-15-PLAN.md) | From the entry and plugin.json to the lines of info | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/info.feature` | yes | green |
| 05-15-02 | [15](05-15-SUMMARY.md) | 15 | PMNF-01 | [Register 15](05-15-PLAN.md) | Which plugin.json, and the prefix of the components | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/info.feature` | yes | green |
| 05-15-03 | [15](05-15-SUMMARY.md) | 15 | PMNF-01 | [Register 15](05-15-PLAN.md) | The output catalog, the ledger, and the documents | Catalog | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-contract.test.ts` | yes | green |
| 05-16-01 | [16](05-16-SUMMARY.md) | 16 | PMNF-01 | [Register 16](05-16-PLAN.md) | From plugin.json to the action screen of the picker | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature` | yes | green |
| 05-16-02 | [16](05-16-SUMMARY.md) | 16 | PMNF-01 | [Register 16](05-16-PLAN.md) | Dropped plugins, long texts, and two plugins with one display name | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature` | yes | green |
| 05-16-03 | [16](05-16-SUMMARY.md) | 16 | PMNF-01 | [Register 16](05-16-PLAN.md) | What Claude Code shows, the ledger, and the documents | Parity | `npm run check:parity` | yes | green |
| 05-17-01 | [17](05-17-SUMMARY.md) | 17 | PMNF-05, PMNF-06 | [Register 17](05-17-PLAN.md) | From settings.json to the row of an install | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/partial-install.feature` | yes | green |
| 05-17-02 | [17](05-17-SUMMARY.md) | 17 | PMNF-05, PMNF-06 | [Register 17](05-17-PLAN.md) | The fields of plugin.json that have no effect | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/info.feature` | yes | green |
| 05-17-03 | [17](05-17-SUMMARY.md) | 17 | PMNF-05, PMNF-06 | [Register 17](05-17-PLAN.md) | binaries, the output catalog, the ledger, and the documents | Catalog | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-contract.test.ts` | yes | green |
| 05-18-01 | [18](05-18-SUMMARY.md) | 18 | PMNF-03 | [Register 18](05-18-PLAN.md) | From the engines of a plugin.json to a refused install | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/engine-range.feature` | yes | superseded by D-CPL5-06 |
| 05-18-02 | [18](05-18-SUMMARY.md) | 18 | PMNF-03 | [Register 18](05-18-PLAN.md) | The other commands, and a local folder | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/engine-range.feature` | yes | superseded by D-CPL5-06 |
| 05-18-03 | [18](05-18-SUMMARY.md) | 18 | PMNF-03 | [Register 18](05-18-PLAN.md) | info, the gate over the release, and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/engine-range.feature` | yes | superseded by D-CPL5-06 |
| 05-19-01 | [19](05-19-SUMMARY.md) | 19 | PMNF-03 | [Register 19](05-19-PLAN.md) | From the engines of a new release to a skipped update | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/engine-range.feature` | yes | superseded by D-CPL5-06 |
| 05-19-02 | [19](05-19-SUMMARY.md) | 19 | PMNF-03 | [Register 19](05-19-PLAN.md) | Reinstall, dependencies, pending, and the background update | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/engine-range.feature` | yes | superseded by D-CPL5-06 |
| 05-19-03 | [19](05-19-SUMMARY.md) | 19 | PMNF-03 | [Register 19](05-19-PLAN.md) | A pinned commit is judged once, then ledger and documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/engine-range.feature` | yes | superseded by D-CPL5-06 |
| 05-20-01 | [20](05-20-SUMMARY.md) | 20 | PMNF-03 | [Register 20](05-20-PLAN.md) | Install a tagged release of the named plugin from a git marketplace | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/submodules.feature` | yes | superseded by D-CPL5-06 |
| 05-20-02 | [20](05-20-SUMMARY.md) | 20 | PMNF-03 | [Register 20](05-20-PLAN.md) | Install what the selected releases require and keep disabled dependencies at their recorded commit | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/marketplace/background-update.feature` | yes | superseded by D-CPL5-06 |
| 05-20-03 | [20](05-20-SUMMARY.md) | 20 | PMNF-03 | [Register 20](05-20-PLAN.md) | Tell the user which release was installed and why | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/engine-range.feature` | yes | superseded by D-CPL5-06 |
| 05-21-01 | [21](05-21-SUMMARY.md) | 21 | PMNF-03 | [Register 21](05-21-PLAN.md) | Update a plugin to the newest compatible release above its installed version | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/engine-range.feature` | yes | superseded by D-CPL5-06 |
| 05-21-02 | [21](05-21-SUMMARY.md) | 21 | PMNF-03 | [Register 21](05-21-PLAN.md) | Restore a recorded release, honor dependency plans and publish the evidence | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/marketplace/background-update.feature` | yes | superseded by D-CPL5-06 |
| 05-22-01 | [22](05-22-SUMMARY.md) | 22 | PMNF-03 | [Register 22](05-22-PLAN.md) | From one item in a plugin.json to one more installed plugin | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/optional-dependencies.feature` | yes | green |
| 05-22-02 | [22](05-22-SUMMARY.md) | 22 | PMNF-03 | [Register 22](05-22-PLAN.md) | The cases, and the other commands that install | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/optional-dependencies.feature` | yes | green |
| 05-22-03 | [22](05-22-SUMMARY.md) | 22 | PMNF-03 | [Register 22](05-22-PLAN.md) | prune knows the optional ones, no other reader does, and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/optional-dependencies.feature` | yes | green |
| 05-23-01 | [23](05-23-SUMMARY.md) | 23 | PMNF-03 | [Register 23](05-23-PLAN.md) | An update, a move of apply, and a typed enable install a missing optional dependency | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/optional-dependencies.feature` | yes | green |
| 05-23-02 | [23](05-23-SUMMARY.md) | 23 | PMNF-03 | [Register 23](05-23-PLAN.md) | An uninstalled optional dependency stays away | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/optional-dependencies.feature` | yes | green |
| 05-23-03 | [23](05-23-SUMMARY.md) | 23 | PMNF-03 | [Register 23](05-23-PLAN.md) | A typed install writes true over false, then the ledger and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/optional-dependencies.feature` | yes | green |
| 05-24-01 | [24](05-24-SUMMARY.md) | 24 | PMNF-04 | [Register 24](05-24-PLAN.md) | From `renames` in a catalog to the message of a failed install | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/catalog-renames.feature` | yes | green |
| 05-24-02 | [24](05-24-SUMMARY.md) | 24 | PMNF-04 | [Register 24](05-24-PLAN.md) | The same answer in update, reinstall, list, info, and a load | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/marketplace/update.feature` | yes | green |
| 05-24-03 | [24](05-24-SUMMARY.md) | 24 | PMNF-04 | [Register 24](05-24-PLAN.md) | The output catalog, the decision row, and the changelog | Catalog | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-contract.test.ts` | yes | green |
| 05-25-01 | [25](05-25-SUMMARY.md) | 25 | PMNF-04 | [Register 25](05-25-PLAN.md) | From `null` in a catalog to the removed key and the uninstalled plugin | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/catalog-renames.feature` | yes | green |
| 05-25-02 | [25](05-25-SUMMARY.md) | 25 | PMNF-04 | [Register 25](05-25-PLAN.md) | `pending` and a load list the removal | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/catalog-renames.feature` | yes | green |
| 05-25-03 | [25](05-25-SUMMARY.md) | 25 | PMNF-04 | [Register 25](05-25-PLAN.md) | `forceRemoveDeletedPlugins`, the ledger, and the documents | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/catalog-renames.feature` | yes | green |
| 05-26-01 | [26](05-26-SUMMARY.md) | 26 | PMNF-04 | [Register 26](05-26-PLAN.md) | From a new name in the catalog to the moved plugin | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/catalog-renames.feature` | yes | green |
| 05-26-02 | [26](05-26-SUMMARY.md) | 26 | PMNF-04 | [Register 26](05-26-PLAN.md) | The cases of a rename, and one clone for each move | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/catalog-renames.feature` | yes | green |
| 05-26-03 | [26](05-26-SUMMARY.md) | 26 | PMNF-04 | [Register 26](05-26-PLAN.md) | The output catalog, the decision row, and the changelog | Catalog | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-contract.test.ts` | yes | green |
| 05-27-01 | [27](05-27-SUMMARY.md) | 27 | PMNF-04 | [Register 27](05-27-PLAN.md) | A renamed plugin that is off, and one that another plugin needs | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/catalog-renames.feature` | yes | green |
| 05-27-02 | [27](05-27-SUMMARY.md) | 27 | PMNF-04 | [Register 27](05-27-PLAN.md) | The marketplaces that a run adds, `reset`, and an automatic apply | Cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/catalog-renames.feature` | yes | green |
| 05-27-03 | [27](05-27-SUMMARY.md) | 27 | PMNF-04 | [Register 27](05-27-PLAN.md) | The ledger, the output catalog, and the documents | Catalog | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-contract.test.ts` | yes | green |

## Wave 0 Requirements

Existing infrastructure covers all eight requirements. The first wave supplied catalog owners for the stricter parser. Its summary records the before and after counts and the separate negative control in a scratch checkout.

## Manual-Only Verifications

The phase has automated checks for each requirement. The product decisions are recorded above. See `05-UAT.md` for human review of the evidence and terminal appearance.

## Validation Sign-Off

- [x] All 79 tasks have automated verification in their plans.
- [x] The 27 waves provide continuous test coverage.
- [x] No missing test infrastructure or watch-mode commands.
- [x] Each plan records its test evidence and any deviations.

## Validation Audit 2026-12-29

Reconstructed from all 27 plans and execution summaries. The final combined check also exercises fixes to the built-in prefix expectation, cold profile startup and the standalone prune fixture. The phase verification report records the final gate results.

## Verification follow-up

At `85c108b84`, the retry test in `test/orchestrators/reconcile/apply.test.ts` and the blocked-skill case in `features/plugin/rename-preflight.feature` verify that the new plugin stays enabled after a failed rename even when its default is off. Both failed before the fix. The failed local write scenario in `features/plugin/catalog-renames.feature` now restores the local file and checks a second reset, both config layers and the rebuilt records.

Node 26.15.1 ran `TEST_CONCURRENCY=4 timeout 2400 npm run check:merge` and `npm run test:cucumber` on the same clean commit. Both exited 0. Direct coverage produced 528 records. The adapter profile passed 3,998 scenarios with seed 594051. The built-in profile passed 290 with seed 16917. Together they exercised 57,779 steps.

## Final checks after maintainer review

The implementation landed in `a343747c7`. The first full adapter run exposed a setup step that assumed a silent rename. Commit `860a829d5` checks the warning separately and verifies that the renamed MCP server remains disabled and receives no messages. Both focused scenarios passed.

On clean `0c4ff44ea857241047e538a6262851dcd5f2c32a` with Node v26.15.1, `TEST_CONCURRENCY=4 timeout 2400 npm run check:merge` exited 0, including integration tests and 525 direct coverage records. Then `npm run test:cucumber` exited 0 with an isolated temporary directory. The adapter profile passed 3,970 scenarios and 53,436 steps with seed 63308. The built-in profile passed 290 scenarios and 3,931 steps with seed 68967. All 4,260 scenarios and 57,367 steps passed.
