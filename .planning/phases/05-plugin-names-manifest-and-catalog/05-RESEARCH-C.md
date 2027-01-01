# Part C: `engines`, optional dependencies, renamed and dropped plugins

Read at HEAD 3211f53. `E/` stands for `extensions/pi-claude-marketplace/`. "Observed" means that I ran Claude Code 2.1.358 in the sandbox, with exit 0 of the script. "Read" means that I read the code or the page. "Inferred" means that I conclude it and ran nothing. I ran no test of the repository and changed no file of it.

## What to know first

1. **Reset brings a removed optional dependency back, disabled.** The key `{ "enabled": false }` survives a reset, as D-CPL5-07 says. But the rebuild installs every plugin that the config declares `enabled: false` and that has no record (`E/orchestrators/reconcile/apply.ts:800`, `applyDeclaredDisabledInstalls`, D-NBC-04). So the plugin is recorded again, off. Decided: this stays, as a limit.
2. **The memory key can stop the whole scope.** A config file that names a plugin and not its marketplace is a dangling reference, or a layer gap that stops the read pass (`E/persistence/config-merge.ts:146`, `plan.ts:487`). The write must also declare the marketplace. `writeAdoptingConfigEntries` (`E/orchestrators/plugin/shared.ts:1125`) does that today.
3. **D-CPL5-07 is silent on three things that Claude Code does (observed):** `enable` installs a missing optional dependency; the optional dependencies of a dependency are installed too; one with `defaultEnabled: false` lands off. Decided: we do all three. See Open questions 2, 4, and 5.
4. **Each dependency gets the search for an earlier release too (observed).** Required or optional, with or without a range, Claude Code installs the newest release that fits. "A required dependency that does not fit refuses the plugin that needs it" (D-CPL5-06) holds only when no release fits. The decision must say so. The search therefore belongs in the cascade, for every member, and not only for the plugin that the user named.
5. **D-CPL5-09 differs from Claude Code in four points (observed):** it does not uninstall a `null` plugin, but only drops the settings key; it does not name the new name on `install` or `update`; a forced removal takes one plugin for each headless session; and it also takes a dependency that an enabled plugin needs. Our decisions stand. The ledger rows must name what users can notice.
6. **D-CPL5-09 amends D-NBC-04 and RST-07** ("the rebuild writes no config"), and it does not say so. The decision row must.
7. **The tag selection exists, the walk does not fit.** "Five highest tags below the version" is the existing selection with the range `<version>`, asked at most five times. But the cascade reads the dependencies of a plugin **before** it picks a tag, from the current copy or from the entry (`install-flow-cascade-context.ts:408`). Claude Code installs what the chosen release lists (observed). So the walk must run again after a release was chosen.
8. **A disabled renamed plugin needs its own path.** `apply` never installs an unrecorded key with `enabled: false` (`plan.ts:512`).
9. The unit test "an explicit `enabled: false` is not rewritten …" pins the opposite of the new DFEN-05 rule, with a long comment that forbids another change (`test/orchestrators/plugin/install-flow-ledger.test.ts:2284-2327`).

## Findings

### 1. `engines`

**How Claude Code reads the range (observed, git sources).**

| Range | Result |
| --- | --- |
| absent, empty, blank, `null`, `*`, an array, a number, only `engines.node` | fits (no claim) |
| a text that is no range | counts as absent |
| about 5,000 characters | installs, so it counts as absent. The reason was not checked, a length cap is likely |
| `2.1.358`, `^2.1.0`, `2.x`, `>=2.1.358-beta.1` | fits |
| `>=2.1.400`, `>= 2.1.400`, `>=v2.1.400`, `~2.1.400`, `>=3`, `>=2.1.359-0`, `^1.0.0 \|\| >=2.1.400` | refused |
| `<2.1.358`, `2.1.0 - 2.1.300` | refused, with another ending |

`plugin.json` wins over the entry in both directions. When `plugin.json` has no usable range, the range of the entry counts, also after an empty or unreadable range in `plugin.json`.

**Texts of Claude Code (observed).**

- Refused: `"tool" was not installed: it needs Claude Code >=2.1.400, this is 2.1.358. Run \`claude update\`.`
- Range below the version: `… it needs Claude Code <2.1.358, this is 2.1.358. A newer version of the plugin may fit.` Our text needs both endings too: "update this extension" would be wrong here.
- Earlier release: `Installed 1.1.0, the newest that works on your version. 2.0.0 needs Claude Code >=2.1.400.`
- Next update, exit 0: `Skipped — tool stays at 1.1.0-eaa41864caf7. Version 2.0.0 needs Claude Code >=2.1.400, this is 2.1.358.`
- Local folder: `Note: "new" needs Claude Code >=2.1.400, this is 2.1.358, but loads anyway because it's read from a local folder`. This holds for a required dependency too.
- Required dependency: the parent fails with the text of the dependency. Optional: `(does not support this Claude Code version)`.

**Today** nothing in the extension reads `engines` (read, by search).

**Where the check belongs (read).**

- **Installs:** `preflightInstallResolve` in `E/orchestrators/plugin/install-outcome.ts` (declared after line 767, beside `assertDirectoryPinSatisfied`). Install, import, `apply`, reset, each cascade member, MISS-01, `enable`, and the plan previews all pass through it. It has the entry, the resolved plugin, and the source of the target marketplace.
- **It must not run** with `allowExistingRecord: true`, which `enable` sets for a kept record. Otherwise a downgrade of the extension blocks `enable` of an installed plugin. D-CPL5-06 says that such a plugin keeps running. Inferred: `enable` should count as that case.
- **Updates:** `preparePluginUpdate` (`E/orchestrators/plugin/update-preflight.ts:1200`), after `deriveUpdateToVersion` and before the `skipSameRevision` answer. `update`, `update <marketplace>`, the background update, and `apply`'s moves share it. A comment in it says that it is close to the complexity cap, so the check needs a helper.
- **Reinstall** uses the same runner with `REMATERIALIZE_MATERIALIZATION` (`update-flow.ts:1706`). It puts the same version back, so the check must be off there. Make it a field of `MaterializationPolicy`.
- **No read path refuses:** `list`, `info`, `search`, and completion call the resolver and not these two points.

**Convergence, offline (read).** `recordMove` in `E/orchestrators/reconcile/convergence.ts` finds a move from the catalog on disk. A resolved candidate carries its own range. A cold git candidate gives only the range of the entry. When the range does not fit and the source is no local folder, return no move, no hold, and no row. `pending`, the load, and `apply` share `planConvergenceCascade`, so all three agree. One case stays: a cold git version whose range is only in its own `plugin.json`. `pending` lists the move, and `apply` then answers `(skipped)`. This happens once, because the clone is warm afterwards.

**Combination with dependents (read).** The gate first folds the ranges of the dependents (`evaluateUpdateConstraint`, `update-constraint-gate.ts:240`). The search must ask for a version inside that range and below the version that does not fit.

### 2. Search for an earlier release

**What exists (read).**

- `selectHighestSatisfyingTag(candidates, prefix, range)` in `E/domain/release-tag.ts:98` returns the highest tag of `<name>--v` inside a range. `satisfies` without `includePrerelease` leaves pre-releases out of `<2.0.0`.
- `probeDependencyTags` (`dependency-tag-probe.ts:180`) and `probeMarketplaceTags` (`marketplace-tag-probe.ts:173`) list and select in one call. Both take a memo of the listing (`tagMemo`).
- So "the five highest below 2.0.0" needs no new listing and no new selection. Ask with `<2.0.0`; when that release does not fit, ask with `<` its version. Stop after five. The memo keeps it at one network read.
- **Install:** a member with a range gets its pin in `resolveOneMember` (`install-cascade.ts:1016`): tag, commit, and `resolvedVersion` in the record. A root gets one through `rootRanges` (MISS-01). **Correction of my first version:** the pin does not bring the dependencies of that release. `resolveCascade` (1628) walks the closure first and picks the pins after it, and `lookupCascadeDependencies` reads the own manifest of the current copy, or the entry when a git source has no local copy. This holds today for each constrained member.
- **Update:** `foldDeclaredConstraint` (`constraint-fold.ts:310`) already narrows the fold with `excludedVersions`. An upper bound `<version` in the same list gives the pin, stage two, and the record with no other change.

**What is missing.**

- The loop, and the refusals to search: a source with `ref` or `sha`; a relative path in a marketplace that was added with a ref; a hosted catalog (no repository); the marketplace of the plugin directory, which never picks a tag (`isPluginDirectoryMarketplace`).
- "Without a matching tag" a path source falls back to the current copy (TAGS-02). That copy is the version that does not fit. The loop must stop when the verdict has no pin, and the check in the preflight must stay on.
- An unreadable tag listing: refuse with the engine text. Claude Code does this too (observed, five cases): when the git host fails every request from the second or a later one on (the first is the clone that shows the misfit), the text is the plain refusal `"lib" was not installed: it needs Claude Code >=2.1.400, …`, with no git error. An optional dependency is left out with `(does not support this Claude Code version)`.

**Dependencies (observed, `m.py`, `d.py`, `s.py` in `ccC/`; all runs exit 0).** `lib` has the tags 1.0.0 and 1.1.0, which fit, and 1.2.0, which needs `>=2.1.400`. In the cases with a range `^1.0`, 2.0.0 exists too, fits, and is outside the range.

| Case | Result |
| --- | --- |
| (a) required, `^1.0` | parent installs, `lib` 1.1.0. Text: `(+ 1 dependency: lib). Installed "lib" 1.1.0, the newest that works on your version. 1.2.0 needs Claude Code >=2.1.400.` |
| (b) required, no range | the same |
| (a), (b) with `lib` inside the git marketplace, tags there | the same |
| (a) no release in the range fits, 2.0.0 outside fits | parent refused with the text of `lib`; the range is never left |
| (c) optional, with and without a range | `lib` 1.1.0, but the text says only `(+ 1 optional dependency: lib)` and nothing about 1.2.0 |
| (c) optional, none fits | left out: `(does not support this Claude Code version)` |
| (d) `update lib`, installed at 1.0.0 | `updated from 1.0.0-539d9e766762 to 1.1.0-1e173b2c9db9 … It's the newest that works on your version: 1.2.0-8fa6532aebd5 needs Claude Code >=2.1.400, this is 2.1.358.` The range of the parent counts |
| (d) `update lib` again, or installed at 1.1.0 | `Skipped — lib stays at 1.1.0-…`, exit 0 |
| (d) `update main` | `already at the latest version`; `lib` is not touched |
| `update lib` when only an **optional** range `^1.0` holds it | moves to 2.0.0: an optional range holds no update |
| (e) the git host fails after the misfit | refusal with the engine text, see above |
| five releases do not fit below the newest misfit | the sixth is not tried: refused. With four, the fifth try finds the fit |
| 1.1.0 lists the dependency `old`, 1.2.0 lists `new` | `old` is installed and `new` is not, also for a plugin that the user named |

**The record.** Version `1.1.0-<sha12>`, the commit, and `resolvedVersion: "1.1.0"`. Claude Code writes the same for a member, also without a range (observed). A member without a range that was at `1.0.0` and moved to a tag changes its version text to that form.

**The next `update`.** Newest does not fit: search again, find 1.1.0, compare with the record. Nothing is newer, so the answer is `(skipped)` with the engine reason. `update` never moves down: when the tag found is below the recorded version, it is also `(skipped)`. After the extension was updated, 2.0.0 fits, and the update moves up as usual.

**`skipSameRevision` works with a chosen tag (read, not run).** `isRecordedCandidate` (`shared.ts:1555`) gets `pin?.version`. When the search hands its tag over as `pin`, a record at 1.1.0 compares as the same revision. The answer is then `unchanged`, without a reason. The check has to turn that `unchanged` into `skipped` with the engine reason.

**Convergence with the record at 1.1.0:** the catalog says 2.0.0, `recordMove` passes over it, and nothing is pending. When 2.0.0 later fits, `pending` lists 1.1.0 → 2.0.0. That is right.

**`NETWORK_SEAMS`.** `eslint.config.js:60-104` lists `dependency-tag-probe.ts`, `marketplace-tag-probe.ts`, `update-preflight.ts`, `update-constraint-gate.ts`, and `install-cascade.ts`. A new leaf that calls the two probes names no git surface, so by the rule of the file it stays **outside** the list. The type of the memo is the one risk: `Map<string, readonly RemoteTag[]>` names a type of `platform/git`. Use `ReleaseTagCandidate` of the domain, which has the same shape.

**Texts for NFR-5.** `AGENTS.md` ("Network policy") and `.planning/PROJECT.md:2409` hold the same sentence list. Insert after the clause that ends `(D-03-03, D-SG-09, D-SG-20);`:

> a tag read of the repository of a plugin or dependency whose newest release does not support the Claude Code release that this extension follows, and the download of the earlier releases it tries, at most five, in the commands that install or update only (D-CPL5-06);

The decision row under Key Decisions must land before the code.

### 3. The version as a constant

- **Module:** `E/domain/claude-code-version.ts` with `export const CLAUDE_CODE_VERSION = "2.1.358";`. Domain, because the check is pure.
- **The gate:** `readCodeTable` in `scripts/parity-evidence.mjs:364` reads only lists of texts. Add `readCodeText(projectRoot, file, name)` beside it, over the same `bareValue`. In `scripts/check-parity-ledger.mjs`, compare it with `claudeCode` of `scripts/claude-code-release.json`. That gate does not read the JSON file today. Problem text: `CLAUDE_CODE_VERSION is 2.1.358, but scripts/claude-code-release.json was read against 2.1.360. Raise both`.
- **What else names 2.1.358 (read, by search):** `scripts/claude-code-release.json`; an example text in `scripts/parity-ledger.mjs:114`; `claudeCode` in each row of `parity/*.json` and the pages under `docs/parity/`; `docs/workflows-compatibility.md`; planning files. Only the constant must move together with the JSON file. A row moves only when it was checked again.
- **Texts to change:** the skill `.agents/skills/claude-code-compat-research/SKILL.md:127` (step 2 of "When each finding has its answer") must add: "Set `CLAUDE_CODE_VERSION` in `extensions/pi-claude-marketplace/domain/claude-code-version.ts` to the same release. `npm run check:parity` fails until both agree." The header of `scripts/check-claude-code-release.mjs:19` says the same thing as step 2 and needs the same words. `.planning/codebase/STACK.md` describes `check:parity`.
- **Consequence to write into the decision row:** raising the constant can make plugins fit, or no longer fit, so it is a user-visible change and needs a changelog line.

### 4. Optional dependencies

**Observed.** One notice for the plugin and its dependencies: `(+ 1 dependency: req) (+ 1 optional dependency: opt)`.

| Case | Claude Code |
| --- | --- |
| optional dependencies of a required or an optional dependency | installed too |
| another marketplace, not allowed | left out: `(from a marketplace that this plugin's marketplace does not allow, install it by name)` |
| another marketplace, allowed | installed |
| not listed | left out: `not found in your marketplaces` |
| no release in range | left out: `no version matches the required range` |
| its own required dependency is off or missing | left out: `needs nowhere@acme, which is off, blocked, or not available` |
| the user removed it | left out: `uninstalled or turned off earlier, install it by name to get it back` |
| installed already, also outside the range, also off | stays, no message |
| `defaultEnabled: false` | installed and turned off: `(off by default)` |
| two plugins that list each other | both installed |
| `enable` of the declaring plugin | installs a missing one, with `(off by default)` for `defaultEnabled: false` and the "uninstalled or turned off earlier" text for a removed one. A plugin that is on already: error, nothing is installed |
| session start, `marketplace update` alone | installs none |
| `prune` | an optional listing holds the dependency |
| listed in the entry, or not a list | ignored |

**The code to reuse (read).** `createInstallMissingDependency` (`install-flow.ts:99`), its body in `install-flow-dependency-ledger.ts`:

- It takes its own state lock, runs the whole cascade, and undoes only what it did. A key that is recorded answers `skipped`, also when it is off. That is the rule of D-CPL5-07.
- `authorizeMissingDependency` refuses a marketplace that is not allowed, with `reason: "cross-marketplace"`.
- `treatDisabledAsWall: true` refuses when a required dependency of it is off. That matches Claude Code.
- It writes no config and never notifies.
- It does **not** read the config. The caller must check for `enabled: false`.

**Where to call it (read).**

- **Install side:** in `installPluginWithTransaction` (`install-flow-ledger.ts`), in the arm `case "installed"` (1372) and `"promoted"` (1303). The lock is released there, and the one notification is not sent yet. The rows join `composeCascadeMemberRows`. For an orchestrated caller they join `dependencyInstalls` (`install-flow-results.ts:907`), which import (`import/execute.ts:1301`) and `apply` read already. So the command, import, `apply`, and reset's rebuild are covered by one call.
- **Update side:** in `materializeLatestVersion` (`materialize-latest.ts:100`), after `swapPluginUpdate` answered `updated`. The rows join `dependencyRows`, which `update-flow.ts:945` and `update-cascade.ts:207` print. `update`, `update <marketplace>`, the background update, and `apply`'s moves are covered. Inject it through the args, as `settleDependencies` is (`update-swap.ts:298`, bound at `update-flow.ts:1774`). Reinstall passes no `settleDependencies`, and it passes no optional step either.
- **MISS-01 steps of `apply` and of a marketplace add or update:** a dependency installed there can list optional ones. Decided: they are installed. The shared helper takes the installed members as parents.
- **`enable`:** in `setPluginEnabledWithTransaction` (`enable-disable.ts`), between line 2796 (`rethrowInvalidGitHubBaseUrlUnlessLeftBehind`) and line 2798 (`dispatchOutcome`). The lock is released there and the notification is not sent. Run it only for `enable`, only standalone, and only when the outcome is `fresh`. The rows join `cascadeRows`; `EnableCascadeMemberRow` already allows an installed and a skipped row (`enable-disable.messaging.ts:70`). `createEnableOperation` (`operations.ts:122`) must also take the completion cache, to bind the MISS-01 operation, and pass it in: `enable-disable.ts` is a ledger and may not import `install-flow.ts`. An enable that `apply` makes from a config edit runs no optional step: Claude Code's session start installs none.

**What must stay as it is (read).** `buildScopeDeclarationDetail` feeds the load verdict (`dependency-verdict.ts:348`), convergence (`convergence.ts:821`), and the range fold (`constraint-fold.ts:414`). An optional listing must not reach it. Then a load never disables a plugin for it, MISS-01 never plans it, and its range holds no update.

| Reader | Function | Counts optional? |
| --- | --- | --- |
| load verdict, `pending`, `apply` | `buildScopeDeclarationDetail` | no |
| dependents' ranges on update | `buildInstalledScopeDeclarationDetail` | no |
| `disable` guard | `buildScopeDeclarationIndex` (`enable-disable.ts:1748`) | no |
| `uninstall` dependents and LAYER-08 | same (`uninstall.ts:334`) | no |
| `marketplace remove` dependents | same (`marketplace/remove.ts:968`) | no |
| orphan sweep of `prune` and `uninstall --prune` | same (`prune.ts:241`, `:289`; the snapshot in `uninstall.ts`) | **yes** |
| the memory question of `uninstall` | new | **yes** |

**When the second step fails:** the plugin stays installed, the row of the dependency says why, and the result is a warning. A held lock (`StateLockHeldError`) also leaves only that dependency out.

**The own manifest is read in one place.** `parseOwnManifest` (`dependency-declaration-read.ts:233`) returns only `dependencies`. It can return `optionalDependencies` too. `parseDeclaredDependencies` (`E/domain/dependencies.ts:226`) refuses the whole list for one bad item, so the optional list needs a tolerant sibling over the private `parseElement` (206).

### 5. The memory of a removed one

**What `uninstall` writes today (read, `E/orchestrators/plugin/uninstall.ts`).**

| Case | Today | With an installed plugin that lists it as optional |
| --- | --- | --- |
| target layer declares it | deletes the key (`deleteTargetDeclaration`, 448, called at 1685) | writes `{ "enabled": false }` |
| only the other layer declares it (LAYER-04, 416) | refuses | the same |
| both layers declare it (LAYER-05, 557) | drops the target key, plugin stays | the same, no memory: nothing was removed |
| no layer declares it, a declared plugin needs it (LAYER-08, 489) | refuses, or `(skipped)` for the other layer | the same. The need must be a required one |
| no layer declares it, nothing needs it | goes ahead, deletes nothing | writes `{ "enabled": false }` in the target layer |
| `--prune` members | `dropPrunedDisabledDeclarations` (1080) deletes their `false` keys | the same: they are orphans, no plugin lists them |
| driven by `apply` (WR-09) | writes no layer | the same |

The write replaces the call at line 1685. It must use `writeAdoptingConfigEntries` with `pluginPatch: { enabled: false }`, because no layer has to declare the marketplace of a dependency in the target file. That function can throw `MarketplaceSourceUndeclarableError`. Then uninstall and write no memory, or refuse before the removal. I recommend the refusal check before the cascade that install uses (`undeclarableMarketplaceRefusal`), and on a refusal: remove the plugin, keep today's delete, and say in the row that it can come back.

**"Lists it as optional"** should count disabled declaring plugins too, because enabling one can bring the dependency back. Inferred. Claude Code remembers every uninstall, so this is the closer choice.

**Readers of a `false` key with no record (read).**

| Reader | What it does |
| --- | --- |
| `plan.ts` (`classifyDeclaredPlugin`, 505-532) | nothing. So `pending`, a load, and `apply` are silent |
| `apply`'s MISS-01 (`plan.ts:785`) | if a plugin later **requires** it, checks `enabled: false` of the dependent only. So a required dependency installs on although the key says `false`, and the next `apply` turns it off |
| `reset` | installs it, disabled (`apply.ts:800`, `:822`). See the top |
| `list`, `search`, `browse` | show the catalog row as `(available)`. `scopeConfig` is passed for the `{installs disabled}` claim (`list-flow.ts:833`). The text for this key: not run |
| `info` | the same claim |
| `import` | patches `{}` over the key (`import/execute.ts:2160`), so `false` stays, and the next `apply` turns the imported plugin off. This happens today too, but the memory makes it common |
| `marketplace remove` | deletes every key of the marketplace (`config-write-back.ts:83`), so the memory goes too. That is right |
| tab completion | reads records and catalog, not keys (inferred from `edge-deps.ts`) |
| `enable <plugin>` | no record, so `not installed` |

**The standalone `install` writes `true`.** The place is `install-flow-ledger.ts:1042-1070`: `pluginPatch: { ...(stampDisabled && { enabled: false }) }`. It stands in the branch `opts.notifications?.mode !== "orchestrated"`, so import, `apply`, reset, and MISS-01 cannot reach it. New patch: `enabled: true` when `declaredEnabled === false` and nothing was stamped. `declaredEnabled` comes from `resolveInstallDeclaredEnabled` (951), which merges both layers.

- **The other layer:** the merged view reads the local file first. An install into the base file under a local `false` needs `true` in the local file too. `overwriteDisabledEntry` for both layers exists (`shared.ts:1190`), and `writeReEnabledCascadeMemberConfigEntries` calls it for cascade members. Call it with the root key also.
- **The arms `promoted` and "already installed":** the promotion writes through `install-flow-results.ts:458`. Check there whether a `false` stays.

### 6. Renames

**Observed.** `list` prints `Renamed to "code-formatter" in the "acme" marketplace`. Chains are followed. One session replaces the key, installs the new plugin, and drops the old record. The data folder stays. When both are installed, the old one goes. A cycle, a target that is not listed, or a bad value changes nothing. A dependency under the old name does not follow.

**Order of steps in `apply`.**

| Order | Failure leaves the user with | Verdict |
| --- | --- | --- |
| uninstall, then install | nothing, when the network, the catalog, or a range fails | rejected alone |
| install, then uninstall | the old plugin. But after D-CPL5-01 both have the same generated names whenever the author renames only the entry and `plugin.json` keeps its `name`. Then `assertNoCrossPluginConflicts` (`shared.ts:1686`) refuses the install. It works only when the names differ | rejected |
| move the record, then update | a half-moved record: agents index rows, MCP entry markers, the hooks folder, and staged names all hold the plugin's name | rejected |
| **preview, write the keys, uninstall, install** | the old plugin for each failure that the preview can see; else the new key, which the next `apply` installs | **proposed** |

`previewInstall` (`install-outcome.ts:1000`) works on a copy of the state and writes nothing but the clone cache. It checks the fetch, the resolver, the `--partial` gate, `engines`, name conflicts, agent files, and workflow names.

**A state copy without the old record is not enough (read).** Two checks look at the disk. `assertAgentTargetsFree` (`bridges/agents/target-check.ts:30`) reads the agents index, where the old plugin still owns its agents. `assertWorkflowNamesFree` (`install-outcome.ts:1065`) looks for the workflow files. With the same generated names, both refuse a good rename. So the preview needs an option that names the plugin to be replaced (`replaces?: { plugin }`): it drops that record for the conflict check, counts that owner's agent files as free, and adds its recorded workflow names to the previous ones. This is new code in the preview, and it needs its own tests.

**The undo.** Up to the write of the keys there is nothing to undo. After it, the config is right and the state is behind, which is what `apply` repairs (NFR-3). If the uninstall fails, the old record stays and no layer names it, so the next `apply` tries again. If the install fails, the row is the usual failed row, and `pending` lists the install.

**The keys.** No rename helper exists in `config-write-back.ts`. One write for each file:

- Run under the scope's lock. Read both files with `loadConfig`. An invalid file stops the scope before this (CFG-03), and `readScopeLocked` reports it.
- For each file: when it holds the old key and not the new one, put the value under the new key. When it holds both, drop the old one. Keep the order of the other keys and every unknown field.
- `saveConfig` returns the bytes that it wrote. The read and the write stand under one lock, but another program does not take our lock. Read just before the write, as every config write does today. A change between the two is the known gap of each writer.
- When the second file fails after the first was written: the merged view then has both keys. The next `apply` finds the old key again and drops it. So the step is safe to repeat.
- Compare on own keys (`ownValue`), because a plugin can have the name `constructor`.

**Where the plan is corrected (read).** `readScopeLocked` (`read-pass.ts:309`) and `composePendingReport` (`pending.ts:397`) load the config separately and plan from `outcome.merged`. A pure function between the two steps, in both files, gives the plan with the new keys. `planReconcile` then yields the uninstall of the old name and the install of the new one by itself. So `pending`, a load, and `apply` list the same. `planReconcile` itself stays pure and unchanged, which `test/architecture/reconcile-planner-purity.test.ts` checks.

**Cases.**

- **Missing base file (D-NBC-06):** with no `claude-plugins.json`, a plan that removes a plugin stops on one failed row. A rename of a key that only the local file holds would then never run. Judge that rule with the plan **before** the renames.
- **Off plugin:** the new key has `enabled: false` and no record, so the planner does nothing (`plan.ts:512`). The change list must add the install itself, with `honorDeclaredDisabled: true`, which only reset passes today (`apply.ts:666`).
- **Needed under the old name:** nothing moves: key and record stay. The warning of the delisted plugin names the new name and the plugin that needs it. Use `findDependents` over `withoutDisabledHolders`, without optional listings.
- **Both scopes:** each scope has its own record of the marketplace and its own files. Each runs alone. Under `scopeRootsRelation` not `distinct`, `apply` is refused before this.
- **Reset:** the marketplaces are added inside `applyPlan`, so no catalog exists at the first read. Compute the changes again after `applyMarketplaceAdds`, and plan the installs from that. The same serves a plain `apply` that adds a marketplace. There is no old record then, so no preview is needed.
- **Automatic apply:** it is `applyReconcile`, so nothing more is needed. In a `pi-subagents` child, autoapply does not run.
- **Both names recorded:** the old key goes, the uninstall bucket takes the old record, the new record stays.
- **The record is a dependency (`provenance: "dependency"`) but a file names it:** the uninstall bucket skips it (`plan.ts:602`). The change list must name the uninstall itself.

**Today (read).** `delisted-plugins.ts:244` pushes one warning `{not in manifest}` with `Plugin "x" not found in marketplace "m"` for each enabled record that the catalog lacks. It is left out when the pass uninstalled or disabled the plugin. `pending` prints no such row.

**Notes in other commands.**

- `list`: a row of a dropped plugin has `{not in manifest}` and, since the catalog has no entry, no description (`list-installed-row.ts`). Reasons cannot hold a name. Put Claude Code's sentence in `description`. That needs no new field.
- `info`: `PluginInfoRow.notes` holds free sentences, printed last (`notification-grammar.ts:1040`). `wrapBlock` of the state-only row (`info.ts:1596`) and the `(failed)` row (1609) can both carry it.
- `install`: `PluginShapeError{ kind: "not-in-manifest" }` gets an optional `renamedTo`, and the cause line ends with `It is now "new@m".`
- `update`: `triageUpdateMembership` (`update-preflight.ts:787`) answers `(skipped) {not in manifest}`. D-CPL5-09 says "fails as today". Today it is `skipped` and not `failed`. Keep `skipped` and add the cause.

### 7. Forced removal

**Observed.** With `forceRemoveDeletedPlugins: true`, each headless session uninstalls one dropped plugin, a disabled one too. It also took a dependency that an enabled plugin needs; that plugin then failed to load. The data folders stay. Without the flag, nothing is removed.

**The design is that of a `null` rename:** drop the key in each file, uninstall with `keepData: true`. Differences:

- **No readable catalog:** no change. `loadMarketplaceManifest` throws, and the function answers no changes for that marketplace. A catalog that parses to an empty list with the flag on removes every plugin of the marketplace. That is what the field says, but see Threats.
- **Not isolated entries:** `normalizeDependencyEntries` (`E/domain/manifest.ts:65`) drops an unnamed bad entry and turns a named one into a stub that stays listed. Part B changes how a bad entry is read. **A name whose entry could not be read must not count as dropped.** Otherwise one typing error in a catalog uninstalls a plugin. Part B's reader has to give the names of the bad entries.
- **A dependency:** no file names it. D-CPL5-09 says that a plugin that no file names is not moved. So a dropped dependency stays while an enabled plugin needs it. When none does, `prune` takes it. Leave it out of the forced removal, and the change list stays "keys of the config" for both features.
- **`keepData`:** `applyOnePluginUninstall` (`apply.ts:462`) passes none, so the data goes today. The planned uninstall needs a field `keepData?: true`.

### 8. Rows of the ledger

All six are `open` today.

| Row | New state | Limits that stay |
| --- | --- | --- |
| `plugin.behavior.release-whose-engines-do-not-fit` (`parity/plugin-components.json:578`) | shipped | none, when the cascade searches for its members |
| `manifest.plugin.engines` (`parity/manifest.json:239`) | shipped-with-limit | an installed plugin whose range does not fit any more keeps running |
| `marketplace.entry.engines` (`parity/marketplaces.json:235`) | shipped-with-limit | the same |
| `manifest.plugin.optionalDependencies` (`parity/manifest.json:411`) | shipped-with-limit | a plugin uninstalled before any installed plugin listed it is not remembered; `reset` records a removed one again, turned off |
| `marketplace.field.renames` (`parity/marketplaces.json:522`) | shipped-with-limit | a session start does not move it, `apply` does; a plugin that is needed under its old name stays |
| `marketplace.field.forceRemoveDeletedPlugins` (`parity/marketplaces.json:453`) | shipped-with-limit | the same two |

`check-parity-ledger.mjs` asks that one cited scenario hold the last part of the id as a word: `engines`, `optionalDependencies` or "optional dependencies", `renames`, `forceRemoveDeletedPlugins` or "force remove deleted plugins". `scenarioTexts` joins the title, the background, and the steps, so the text of a manifest in a step counts (read, `parity-evidence.mjs:36-67`). A limit needs a decision or a requirement. After the phase, `npm run parity:render`.

## Proposed design

Nothing here was built or run. New names are suggestions.

### New modules

| Module | Zone, and lint | Holds |
| --- | --- | --- |
| `E/domain/claude-code-version.ts` | domain | `CLAUDE_CODE_VERSION` |
| `E/domain/engine-range.ts` | domain | the pure check |
| `E/domain/catalog-renames.ts` | domain | what a catalog says about a name |
| `E/orchestrators/plugin/engine-release-search.ts` | orchestrators, outside `NETWORK_SEAMS` | the loop over tags for an install |
| `E/orchestrators/plugin/optional-dependencies.ts` | orchestrators, outside `NETWORK_SEAMS` | the second step |
| `E/orchestrators/reconcile/catalog-changes.ts` | orchestrators, outside `NETWORK_SEAMS` | the offline list of renames and removals, and the config transform |

`.fallowrc.json` needs no change: `domain` may import `shared` and `platform`, and `orchestrators` may import what these modules use. `eslint.config.js` needs no change if none of them names `platform/git`, `gitOps`, or `refreshCloneBySwap`. `optional-dependencies.ts` must take the MISS-01 operation as an argument and not import `install-flow.ts`, because BLOCK C keeps the ledgers apart.

### `engines`

```ts
// domain/engine-range.ts
export interface EngineMisfit {
  readonly range: string;       // bounded for display
  readonly needsNewer: boolean; // false: the range lies below our version
}
export function engineMisfit(
  manifestEngines: unknown,
  entryEngines: unknown,
  version?: string,             // default CLAUDE_CODE_VERSION
): EngineMisfit | undefined;

// shared/errors.ts
export class EngineRangeError extends Error {
  readonly plugin: string;
  readonly version: string | undefined;
  readonly misfit: EngineMisfit;
}
```

- `readRange(value)`: an object, own key `claude-code`, a text that is not blank, at most 4,096 characters, a valid semver range. Else no range. The key was used in my probes. Two sources in order, first range wins.
- `>=v2.1.400` and `>= 2.1.400` are ranges for Claude Code. semver parses both (inferred, needs a unit test).
- **Refusal:** row `(failed) {needs newer Claude Code}` or a similar token. Cause: `"tool" 2.0.0 needs Claude Code >=2.1.400. This extension follows Claude Code 2.1.358. Update pi-claude-marketplace.` With `needsNewer: false`: `… A newer version of the plugin may fit.`
- **Earlier release installed:** the installed row is a warning with a reason, and its text needs a version and a range. `PluginInstalledMessage` has no `cause`. Use its `description`, or add the field.
- **Update:** `(skipped)` with the same reason and cause. For an earlier release that is newer than the record: the updated row plus the same sentence.
- **Local folder:** installed row, with the note. Severity: Claude Code prints a note, not a failure. `info` severity is my choice.
- **Required dependency:** an earlier release that fits gives a sentence on the member's row. When none fits, the cause names the dependency.

**The cascade needs a search for its members.** One step in `resolveCascade` (`install-cascade.ts:1628`) serves the root, each member, MISS-01, the dependency plan, and the new closure of an update, because all of them go through it:

1. Walk the closure and pick the pins, as today.
2. For each member that this run installs fresh, resolve its candidate: pin, source, own manifest. This downloads the plugin, which the member's own ledger does today a moment later. Keep the commit as `previewedCommit`, so the ledger installs the same one and does not ask again.
3. When `engineMisfit` answers, ask `resolveOneMember` again with the extra range `<version` for this member. Its declared ranges stay, so the search never leaves them. At most five tries for each member.
4. When a member changed its release, walk again from step 1. For this key, the `lookup` answers from the tree of the chosen release through `readCandidateDeclaration`. `prepareInstallDependencyPlan` does the same for moved plugins (`install-flow-dependency-ledger.ts:498-501`). Stop when no choice changes. Each choice only goes down, so the loop ends.
5. When nothing fits, or the listing fails, the cascade fails with the `EngineRangeError` of the newest release, before anything is written.

```ts
// orchestrators/plugin/engine-release-search.ts
export interface ChosenRelease {
  readonly member: ResolvedCascadeMember;      // with its pin, or unchanged
  readonly passedOver?: { readonly version: string; readonly misfit: EngineMisfit };
  readonly pluginRoot: string;
}
export type ReleaseChoice =
  | { readonly kind: "fits"; readonly release: ChosenRelease }
  | { readonly kind: "none-fits"; readonly error: EngineRangeError };
```

`InstallCascadeOptions` gets one port that resolves a candidate, bound by `sharedCascadeOptions`. `CascadeMemberOutcome` gets `passedOver`, so the row can name the newer release. For an optional dependency Claude Code does not name it. I would name it anyway, because the row function is shared.

Points to watch:

- **Two previews of the root come before the cascade** and would throw first: `prepareRootDeclarationPreview` (`install-flow-ledger.ts:347`, a cold git root) and `previewInstallDependencyPlanRoot` (`install-flow-dependency-ledger.ts:516`). Both must let `EngineRangeError` pass, or take the chosen pin.
- An error of step 2 that is no misfit keeps the member as it is. Its own ledger then reports the error, so today's rows stay.
- No search for a member with `directoryPin`, `fellBackToCurrentCopy`, a `ref`, or a `sha`: a misfit is final there. A path source in a local folder gets the note instead.
- Step 4 changes only a member whose release the engine check changed. A constrained member keeps today's reading of the current copy. That is an older difference to Claude Code, and it needs its own decision.
- Scenarios that count requests to the git host may change by the earlier download. Read them first.

`rootRanges` stays what it is for MISS-01. The check in `preflightInstallResolve` stays too, as the last guard.

**Rejected:** a step before the cascade for the root alone (dependencies need the same); catching the error of a member's ledger and running the cascade again with a narrower range (it installs and removes the other members at each try).

**Update with a search.** A loop in `preparePluginUpdate`: gate, candidate, check. On a misfit, add `<version` to what the fold holds, beside `excludedVersions`, and go again. Stop when the verdict has no pin, when the pinned version is not newer than the record, or after five. Then answer `skipped`.

**Rejected:** a check in `resolveStrict` (then `list` and `info` refuse too); a new reader of tags (the probes do it); a resolver state "engine" (every consumer of the union would change).

### Optional dependencies

```ts
// orchestrators/plugin/optional-dependencies.ts
export interface OptionalDependencyRows {
  readonly installed: readonly CascadeMember[];
  readonly leftOut: readonly { readonly key: string; readonly why: LeftOutReason }[];
}
export function installOptionalDependencies(args: {
  readonly parents: readonly PluginKey[];  // what this run installed or updated
  readonly installMissing: InstallMissingDependency;
  /* scope, cwd, run, seams */
}): Promise<OptionalDependencyRows>;
```

Flow: read the parents' own manifests → for each key, in order: recorded? stop, silent → merged config says `enabled: false`? `leftOut`, "you removed it or turned it off" → `installMissing` with the range → `failed`? `leftOut` with its reason → `installed`? add its rows, and its own optional list to the queue. A visited set ends cycles.

- Errors never escape: a thrown error becomes a `leftOut` row.
- `dependency-declaration-read.ts`: the readable arm gets `optionalDependencies: readonly AddressedDependency[]`. A key in both lists is only required.
- `dependency-index.ts`: a second, separate index for optional holders. The orphan callers take the union. No other caller changes. This is safer than a flag on the existing index, where a forgotten filter makes an optional listing block an uninstall.
- Provenance is `dependency`, as MISS-01 writes it.
- **Lands off (`defaultEnabled: false`):** a flag `applyDefaultEnabled?: true` on `InstallMissingDependencyOptions`, set only by the optional step. The smallest place is `installMissingDependencyWithTransaction`, between `unwrapCascade` (323) and `tx.save()` (344): when the flag is set and `installed.root.resolved.defaultEnabled` is false, call `disableFreshInstall` (`install-disable-cascade.ts:158`), fold its notices as `install-flow-ledger.ts:972-1000` does, leave the root out of `hydrateInstalledHooks`, and answer `landedDisabled`. The other members land on. After the save, call `dropRoutesAfterSave`.
- It writes no config key (Claude Code writes `false`). A dependency has none (D-04-02), and a disabled record without a key is steady: the planner lifts only a record with the marker of the dependency check (`plan.ts:912`), which `toDisabledRecord` does not set.

**Rejected:** members of the cascade marked "may fail" (one lock and one undo for all, and the ledger is all or nothing); a plan bucket in reconcile (a missing one would be a pending change).

### Memory

- `uninstall.ts:1685`: if an installed plugin lists the key as optional and the command is standalone, call `writeAdoptingConfigEntries` with `{ enabled: false }`; else today's delete.
- `install-flow-ledger.ts:1042`: `enabled: true` for a declared `false`, in both layers.

### Renames and removals

```ts
// domain/catalog-renames.ts
export type CatalogFate =
  | { readonly kind: "listed" }
  | { readonly kind: "renamed"; readonly to: string }
  | { readonly kind: "removed" }        // null at the end of the chain
  | { readonly kind: "force-removed" }  // no rename, and the flag is on
  | { readonly kind: "unknown" };       // today's warning
export function catalogFate(manifest: MarketplaceManifest, plugin: string): CatalogFate;

// orchestrators/reconcile/catalog-changes.ts
export interface CatalogChange {
  readonly marketplace: string;
  readonly from: string;
  readonly to?: string;          // absent: removal
  readonly enabled: boolean;
  readonly neededBy?: string;    // set: nothing moves, only the warning
}
export function applyCatalogChanges(merged: MergedConfig, changes: readonly CatalogChange[]): MergedConfig;
```

`catalogFate`: a listed name is always `listed`, also when `renames` holds it. Follow with own-property reads and a visited set. A target must be a listed name and pass `assertSafeName`. `MARKETPLACE_SCHEMA` gets both fields as `Type.Optional(Type.Unknown())`, so a bad value never refuses a catalog. Whether the flag counts only as `true` was not checked; read it as `=== true`.

**Order in `apply`, for each scope:**

1. Read pass, with the D-NBC-06 stop judged on the config as written.
2. Compute the changes offline, transform the merged config, plan.
3. For each change: preview the new plugin (`replaces` the old). A failure gives one failed row, the change is dropped, and the plan is taken without it.
4. Under the scope's lock: read both files again, replace the keys, save.
5. Run the plan as today: uninstalls (with `keepData`), marketplace steps, installs, toggles.
6. After marketplace adds: compute the changes again, for reset and for a new marketplace.

`pending` and the load do steps 1 and 2 only.

**Rows:** `○ old (uninstalled) {renamed}` with the cause `renamed to "new" in the marketplace "m"`, then `● new (installed)`. For a removal: `(uninstalled) {removed from marketplace}`. `pending`: `(will uninstall)` with the same reason, for which the message type needs a `cause`, and `(will install)`. Both reasons need a severity decision in `notify-reasons.ts`. I would use `info` for `apply`: the author did it on purpose and nothing is broken.

**New reasons** extend the closed union of 87. Part A and part B add reasons too, so count once, in the merged plan.

## What pins today's behavior

**Architecture tests:**

- `test/architecture/notify-closed-set-locks.test.ts:239` "OUT-08: Reason is the closed 87-entry reason set", `test/architecture/compat-01-no-expansion.test.ts:412`, and `test/shared/notify-reasons.test.ts`. Each new reason changes all three.
- `test/architecture/reconcile-planner-purity.test.ts`: `plan.ts` gets no I/O. The design keeps that.
- `test/architecture/marketplace-tag-probe-remote.test.ts`: which git functions the probe imports. No change.

**Unit tests that change:**

- `test/orchestrators/plugin/install-flow-ledger.test.ts:2221-2389` (`DFEN_PRECEDENCE_CASES`). The row "an explicit `enabled: false` is not rewritten by a defaultEnabled-true manifest (DFEN-08) …" expects `{ enabled: false }` and that a reconcile turns the plugin off. Both flip. The comment above it must go or be rewritten.
- `test/orchestrators/plugin/uninstall.test.ts`: 2533 (WR-09), 2768 (LAYER-04), 2849 and 2964 (LAYER-05), 3016 (WR-02), 3631. They hold. The new case stands beside them.
- `test/orchestrators/reconcile/plan.test.ts`: 740, 1078, 1101, 1254-1555 hold.
- `test/orchestrators/reconcile/delisted-plugins.test.ts:219-319`: the cause text of the warning.
- `test/orchestrators/reset/sweep.test.ts` 471, 497, 720 and `test/orchestrators/reset/reset.test.ts` 612, 863: change only with Open question 1.
- `test/orchestrators/reconcile/apply.test.ts:3490` (stamp into the local config) holds.

**Cases today in the test files of modules that change** (count of `test(`): install-flow-ledger 301, update-flow 265, apply 209, info 316, list-flow 134, uninstall 130, reconcile/notify 112, update-preflight 92, convergence 88, plan 72, dependency-declaration-read 66, dependency-index 45, pending 44, load 42, read-pass 39, prune 39, delisted-plugins 21, dependencies 18, install-flow-dependency-ledger 17, config-write-back 17, domain/manifest 11.

**Scenarios to read before the change:**

- `features/plugin/reconcile.feature:62` "Every reload warns about an installed plugin that its catalog no longer offers and keeps it working": stays true without the flag. Its text also proves "dropped without the flag".
- `features/marketplace/update.feature` about 1054-1129: `(skipped) {not in manifest}`.
- `features/plugin/reset.feature:191`: a declared `enabled: false` comes back disabled.
- `features/plugin/install-dependencies.feature:2198`: a dependency lands enabled.
- `features/plugin/install.feature:150, 195, 563, 582`, `enable.feature:482, 512`, `disable.feature:262`: config writes and `defaultEnabled`.
- `features/plugin/uninstall.feature` (24 scenarios) and `prune.feature`.

**Documents:** `docs/output-catalog.md` (rows `{not in manifest}`, uninstall rows at 1599-1660, dependents at 1729-1740, LAYER rows at 1759-1825, prune at 1837-1841), `docs/json-output.md`, `docs/messaging-style-guide.md`, `docs/dependency-resolution.md` (declaring, constrained dependencies, installing by name, update, removing, pruning, why it can fail), `docs/plugin-enablement.md` (the precedence table and line 42), `docs/parity/*` (rendered), `README.md`, `CHANGELOG.md`, `AGENTS.md`, `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`.

## Scenarios

All steps named here exist under `features/`. None of the scenarios was written or run. The main steps: `the marketplace {string} publishes this manifest:`, `the published plugin … has the file … with this text:`, `the marketplace … has a revision only the tag … reaches, offering these plugins:`, `the git host receives these requests:`, `the {string} file of the {word} scope holds this text:`, `the installation record of the {word} scope holds these plugins:`, `the data directory of … holds these files:`.

**`engines`** (new file `features/plugin/engine-range.feature`)

| Title | Proves |
| --- | --- |
| Installing a plugin whose engines ask for a newer Claude Code release is refused and names the range and the way out | refusal, no record, no config key |
| Installing a plugin whose engines end below the followed release says that a newer version of the plugin may fit | second ending |
| Installing a plugin takes the range of its plugin.json over the range of its entry | precedence |
| Installing a plugin from a git marketplace takes the newest release whose engines fit | search, record at 1.1.0 |
| Installing a plugin whose five highest releases do not fit is refused | cap; one tag listing |
| Installing a plugin whose source names a ref is refused without a tag read | no search; host requests |
| Updating a plugin whose newest release does not fit leaves it in place and says why | `skipped`, bytes unchanged |
| Updating a plugin takes an earlier release that fits and is newer | update search |
| Loading and `pending` list no move to a version whose engines do not fit | offline pass-over |
| A plugin from a local folder installs with a note about its engines | local folder |
| Installing a plugin whose required dependency has no release that fits is refused, and names the dependency | dependency |
| Installing a plugin takes an earlier release of its dependency that fits | outline: with a range, without one, inside the marketplace |
| Installing a plugin whose dependency falls back installs what the earlier release needs | the second walk: `old`, not `new` |
| Installing a plugin while the git host fails the tag listing names the engines and no git error | failed listing |
| `info` of an installed plugin whose engines no longer fit says so, and the plugin keeps working after a reload | limit |

For the background update, extend `features/marketplace/background-update.feature`: a version that does not fit brings no notice.

**Optional dependencies** (new file `features/plugin/optional-dependencies.feature`)

| Title | Proves |
| --- | --- |
| Installing a plugin installs its optional dependencies after it | order, provenance, skills after a reload |
| Installing a plugin whose optional dependency cannot be installed keeps the plugin and names the dependency | outline: not listed, no version, other marketplace, engines |
| Updating a plugin installs an optional dependency that its new version lists | update |
| Applying a config, importing, and resetting install optional dependencies | outline by command |
| A missing optional dependency is no pending change | `pending`, load |
| Pruning keeps an optional dependency while a plugin lists it, and removes it afterwards | orphans |
| Uninstalling an optional dependency writes it as off, and the next update of its plugin leaves it out | memory, row |
| Installing a removed optional dependency by name brings it back enabled | `true` over `false` |
| Installing a plugin by name that the config turns off writes `true` in each file that says `false` | DFEN-05, both layers |
| A disabled optional dependency does not turn its plugin off | verdict |
| Enabling a plugin installs an optional dependency that is missing | `enable` |
| Installing a plugin installs an optional dependency that is off by default turned off | `defaultEnabled: false` |
| Installing a plugin installs the optional dependencies of its dependencies | nesting |

**Renames and removal** (new file `features/plugin/catalog-renames.feature`)

| Title | Proves |
| --- | --- |
| Applying moves a renamed plugin to its new name and keeps the old data folder | key with its value, record, skills, rows |
| Loading and `pending` list the move and change nothing | bytes unchanged |
| Applying follows a chain of renames | chain |
| Applying a rename whose chain does not end at a listed plugin changes nothing | outline: cycle, unlisted, bad value |
| Applying a rename to null uninstalls the plugin and drops its key | removal |
| Applying a rename that cannot install the new plugin keeps the old one | the preview |
| Applying keeps a renamed plugin that an enabled plugin needs, and names that plugin | dependents |
| Applying a rename of a disabled plugin installs the new one disabled | off plugin |
| Applying a rename replaces the key in both config files of a project | layers |
| Installing or updating a plugin under its old name names the new one | texts |
| Resetting installs a renamed plugin under its new name | rebuild |
| Applying removes a plugin that a marketplace with forceRemoveDeletedPlugins dropped, and keeps its data folder | flag |
| A plugin whose catalog entry cannot be read is not removed | the danger of part B |

`autoapply.feature` needs one scenario for a rename at load.

## Pitfalls

1. **A check only in the member's ledger comes too late.** The members before it are installed by then and must be removed again. Decide in `resolveCascade`, before the first phase.
2. **`enable` runs `preflightInstallResolve`** with `allowExistingRecord: true` (`enable-disable.ts:497`, `:1115`, `install-cascade.ts:1475`). Skip the engine check there.
3. **TAGS-02 fallback.** With no matching tag a path source gives the current copy, the very version that does not fit. An endless loop, or a wrong install, if only the version text is compared.
4. **`unchanged` hides the reason.** See section 2.
5. **`expectVersion` and `cloneCandidates`** in `preparePluginUpdate` come from a planned move. A search there would answer with another version than `pending` showed. Convergence must pass over and never search.
6. **Two locks.** The optional step takes the lock after the install released it. Another process can win it. That gives a row and never a failed install.
7. **One notification.** The optional step must run before the command prints, or the user sees two notices, and `json` mode writes two entries.
8. **`dangling-reference` comes before `enabled`** in `classifyDeclaredPlugin` (`plan.ts:487`). A memory key without its marketplace gives a failed row at each load.
9. **`import` over a memory key.** It writes `{}`, so the plugin is installed and the next `apply` turns it off. Decided: import stays as it is today, and `docs/plugin-enablement.md` says so.
10. **A later required listing** installs a plugin whose key says `false`, and the next `apply` turns it off, which turns its dependents off. MISS-01 has this today; the memory makes it common.
11. **`uninstall --prune`** deletes `false` keys of its members. The order matters: the memory question must be asked against the records that stay.
12. **D-NBC-06 with a transformed plan.** Judge the missing base file before the transform.
13. **`provenance: "dependency"` with a key.** The uninstall bucket skips it, so a transform alone leaves the old record.
14. **`previewInstall` refuses equal names** until it knows what is replaced. See section 6.
15. **MCP server names of the other extension.** With equal generated names, the uninstall of the old plugin and the install of the new one write the same keys in `mcp-adapter.json`. The order uninstall, then install is safe. I read no more of this.
16. **Complexity.** `preparePluginUpdate` and the arm `"installed"` stand near the caps of 15 and 20. New branches go into helpers.
17. **A part B change can uninstall plugins.** An entry that is left out as unreadable must not look dropped.
18. **The hosted catalog** has no repository. The search must refuse before it asks a probe, or the user reads a git error.
19. **`marketplace remove` and the background update** share `dependency-index.ts`. A merged index would block removals.
20. **`.planning/PROJECT.md`:** the NFR-5 row must be committed before the code, as D-CPL5-06 says.

## Threats

| Input of an author | Reaches | Guard |
| --- | --- | --- |
| target of `renames` | config key, folders, commands of the user | **missing.** Needs own-property reads, `assertSafeName`, and "is a listed name of this catalog" |
| `renames` as a whole | removes a plugin and installs another one of the same marketplace | only `apply`, listed by `pending` first. **With automatic apply it runs unattended**, network included. Say so in the docs of `autoapply` |
| `forceRemoveDeletedPlugins` with an emptied or stolen catalog | uninstalls every plugin of the marketplace | data folders stay, and the config key can be written again. No guard beyond D-CPL5-09 |
| `renames` with a long chain or a cycle | time | visited set, so the walk is bounded by the number of keys |
| `engines` text | terminal, JSON output | **missing.** Escape control characters and cut to 200 characters, as `quoteRange` and `truncateForRefusal` in `domain/dependency-range.ts` do |
| `engines` text | the semver parser | cap of 4,096 characters, as for dependency ranges |
| tag names | version choice, never a path or an argument | `selectHighestSatisfyingTag` parses them; the commit id is pinned |
| old release of a plugin | installs code that the author has replaced, maybe because of a defect | bounded to five, never on `update` below the record; the row says which version was taken and why |
| `optionalDependencies` | more plugins, and their hooks, with one command | allowlist of the marketplace, only `plugin.json`, a row for each |
| names in `optionalDependencies` | keys and rows | the parser of `dependencies` checks them |
| project config | `apply` rewrites `.pi/claude-plugins.json`, which a team shares | atomic write inside the scope root. New: a catalog now causes the write |

The network: one tag listing and at most six downloads (the misfit and five tries) for each plugin and each dependency of a command, from hosts that their sources already name. No new host. The cap is for each member, so a large closure can ask for more.

## Open questions

All six are answered. The answers to 1, 2, 4, 5, and 6 come from the coordinator.

1. **Reset and a removed optional dependency: a limit, no code.** The rebuild records it again, turned off. The ledger row and the docs say so.
2. **`enable` runs the optional step, as Claude Code does.** The place is in section 4 of the findings. An `enable` of a plugin that is on already installs nothing (observed).
3. **Answered by the probe: dependencies get the search too**, required and optional, with and without a range, also on `update`. See the table in section 2. The words of D-CPL5-06 about a required dependency need the addition "when none of the releases tried fits".
4. **Optional dependencies of dependencies are installed.** Yes, through the queue with a visited set.
5. **`defaultEnabled: false`: the optional dependency lands off.** One flag on the MISS-01 operation, see "Optional dependencies" in the design.
6. **A disabled plugin's optional listing counts for the memory.** Yes.

Also decided: an `import` counts as today and the docs name it; a dropped dependency that no config file names is left out of the forced removal.

**Not checked:** the cause of the unread long range; `browse`, `background-pass.ts`, and `edge-deps.ts` in detail; how `forceRemoveDeletedPlugins` reads a value other than `true`; a member whose release declares no semver version.
