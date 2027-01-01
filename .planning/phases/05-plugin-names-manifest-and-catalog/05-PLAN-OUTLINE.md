# Phase 5: Plugin Names, Manifest, and Catalog - Plan Outline

**Written:** 2026-12-27, against the code at `3d4079e`
**Plans:** 27, one in each wave
**Use:** one planner writes each `05-NN-PLAN.md` from its section here, with `05-CONTEXT.md` and the research

`E` stands for `extensions/pi-claude-marketplace`. "Part A", "Part B", and "Part C" are `05-RESEARCH-A.md`, `05-RESEARCH-B.md`, and `05-RESEARCH-C.md`. The bullets of a decision have letters in the order of `05-CONTEXT.md`, so "01 a" is the first bullet of D-CPL5-01. The coverage tables at the end list them all.

## What every author must know

1. **One plan runs at a time.** Nearly every plan changes `parity/*.json`, `docs/parity/*`, `CHANGELOG.md`, `.planning/PROJECT.md`, `docs/output-catalog.md`, `docs/json-output.md`, the fixtures in `test/architecture/catalog-uat/fixtures/`, `E/orchestrators/plugin/info.ts`, and `E/shared/notification-types.ts`. So each plan depends on the plan before it. A plan with only a new pure module is no way out, because `fallow dead-code` refuses an export that nothing in the extension uses.
2. **The ledger cites no decision of this phase.** The gate (`decisionProblem` in `scripts/parity-evidence.mjs`) refuses a decision that an agent settled. It refuses D-CPL5-01 to -12, and also APL-D1, APL-D2, AAP-D1, D-NBC-01, D-NBC-04, and D-RG15-01 (checked with the function of the gate). `05-CONTEXT.md` asks for limits "with a decision ID", and that is not possible before the maintainer confirms the decisions. A limit that rests on a choice of this phase names `"requirement": "PLDG-09"`. A limit that a later change can close names PLDG-07. The gate accepts D-CPL-07 and D-CPL-09. After 05-27, no row and no limit names a requirement of this phase.
3. **A new row in `.planning/PROJECT.md`** has the form of the row D-CPL4-01 (line 3254). It names other decisions only inside its first parenthesis, after its own ID. The gate fails on the whole file when a known ID stands in front of the first colon or parenthesis.
4. **Some commits run every source-test pair.** The hook does so when a commit stages `package.json`, `tsconfig.json`, or a file under `test/` that does not end in `.test.ts`: a shared helper, a JSON fixture, or a file in `test/architecture/catalog-uat/fixtures/`. That takes about 14 minutes, and one pair needs IPv6, which this container does not have. The way out stands in `.planning/phases/01-the-ledger-and-its-gate/01-01-PLAN.md`, section `commit_in_this_container`. So each plan puts all its catalog fixtures and shared helpers into one commit. `--no-verify` is forbidden.
5. **There is no `test/architecture/catalog-uat.test.ts`.** The tests are `test/architecture/catalog-uat/catalog-contract.test.ts`, `catalog-parser.test.ts`, and `catalog-wire.test.ts`, with one fixture file for each command.
6. **A sentence on a row travels in `cause`.** `resolveRow` in `E/shared/notification-resolve.ts` turns it into the `cause:` line. Two sentences are joined as `cause: A -> B`, as `withPackageNote` in `E/orchestrators/plugin/dependency-move.ts` does. The rows `updated`, `reinstalled`, `partially-installed`, `uninstalled`, `disabled`, and `failed` have the field. A `skipped` row has it for an update, a reinstall, and an uninstall, but not for an install. An update and a reinstall fill it only for the reason `dependents constrain` today (`constraintCauseFor` in `update-row.ts`, `skippedRowFromOutcome` in `reinstall.messaging.ts`), so a plan that puts another sentence on a `skipped` row changes these functions. The rows `installed`, `unavailable`, and `will uninstall` get the field in this phase.
7. **A new field on a row or in `info`** goes into `E/shared/notification-types.ts`, the grammar, the JSON presenter, and `PLUGIN_ROW`, `PLUGIN_INFO_ROW_FIELDS`, or `MARKETPLACE_INFO_FIELDS` of `E/shared/notification-wire.ts`. Then `npm run schema:generate` writes `schema/claude-plugin.schema.json`, and `docs/json-output.md` names the field. Tests: `test/architecture/wire-schema.test.ts`, `json-output-docs.test.ts`, `notify-stamp-coverage.test.ts`, `notify-producer-wire-coverage.test.ts`.
8. **The set of reasons is closed.** It has 87 members today. Only three are new: `engines mismatch` (05-18), `removed from marketplace` (05-25), and `renamed` (05-26). A new one goes to the end of the list, gets a group in `E/shared/notify-reasons.ts`, and changes `test/architecture/notify-closed-set-locks.test.ts`, `test/architecture/compat-01-no-expansion.test.ts`, and `test/shared/notify-reasons.test.ts`. Everything else uses a reason that exists.
9. **The format of the status cache rises once,** from 9 to 10, in 05-14.
10. **A scenario title that the ledger cites** changes in the ledger in the same commit. The titles that change: one of `features/plugin/install.feature` (05-07) and one of `features/plugin/git-source-update.feature` (05-12).
11. **Do not use `02-MAINTAINER-LIST.md`.** Its head says that its sections stay as they were written, and its own check (`list-fits.mjs` in `03-02-PLAN.md`) is red at `3d4079e`. Questions for the maintainer stand in `tmp/parity-ledger-questionable-decisions.md`, which is not in git (Q29 to Q36 are of this phase).
12. **Size.** Each executor starts with about 52,000 tokens of project documents. The estimates below are its own work on top of that. The calibration has no sample, so the factor is 1 and the confidence is `low`.
13. **Threat IDs.** Plan 05-07 uses T-05-0701, T-05-0702, and so on, so that no two plans share an ID. The threats stand at the end of each research part.
14. **Two assumptions change.** *Names* (05-07 to 05-11, 05-13): the noun "plugin name" splits into the entry name, which is the install key, and the prefix, which stands in front of components. *Dependencies* (05-22, 05-23): "dependency" goes on to mean a required one for every reader, and the word "optional" marks the new kind. Only `prune` and the memory of `uninstall` count both. These plans state it in `<assumption_delta_decision>`.
15. **Nothing may be released between 05-07 and 05-09, or between 05-18 and 05-19.** In the first span the names are mixed: skills have the new prefix, and agents or servers not yet. In the second one, an install refuses a release whose `engines` do not fit, and an update still takes it.

## Plans

| Plan ID | Objective | Wave | Depends On | Requirements | Decisions | Estimated tokens |
| --- | --- | --- | --- | --- | --- | --- |
| 05-01 | Every test catalog names an owner and every test plugin has a name, with no change of behavior | 1 | none | PMNF-02, PMNF-04 | 02 e; Proof c | 45,000 |
| 05-02 | One bad entry is unavailable with its fault, and the rest of the catalog works | 2 | 05-01 | PMNF-04 | 05 i; 08 c, f, m; Proof b | 110,000 |
| 05-03 | `plugin.json` is checked field by field, and its name by Claude Code's rules | 3 | 05-02 | PMNF-02, PMNF-04 | 02 a, b, c; 08 f, g, i | 95,000 |
| 05-04 | The text of a path counts, and so do the hook events of an entry | 4 | 05-03 | PMNF-04 | 08 c, d, e | 95,000 |
| 05-05 | The catalog's own fields: what refuses it, which entries are left out, and `metadata.pluginRoot` | 5 | 05-04 | PMNF-04 | 08 a, b, h, j, k, m | 105,000 |
| 05-06 | Author text is shown as plain text, and `marketplace info` shows the catalog's description, version, and owner | 6 | 05-05 | PMNF-01, PMNF-04 | 05 f; 08 h, l | 105,000 |
| 05-07 | Skills, commands, and workflows carry the manifest name | 7 | 05-06 | PMNF-02 | 01 a, b, c, d, e, g; 02 d | 115,000 |
| 05-08 | Agents carry the manifest name | 8 | 05-07 | PMNF-02 | 01 b, c, d, f | 80,000 |
| 05-09 | MCP servers carry the manifest name, and a choice of the user moves with its server | 9 | 05-08 | PMNF-02 | 01 b; 03 c | 100,000 |
| 05-10 | `update` moves an installed plugin to the new names | 10 | 05-09 | PMNF-02 | 03 a, b, d, e, f | 105,000 |
| 05-11 | `pending` and a load list the move, and `apply` makes it | 11 | 05-10 | PMNF-02 | 03 b | 85,000 |
| 05-12 | `update` waits for a new version when the plugin names one | 12 | 05-11 | PMNF-07 | 12 a, b, c, d, e | 110,000 |
| 05-13 | Of the plugins with one manifest name, one runs its hooks | 13 | 05-12 | PHRN-06 | 04 a, b, c, d, e | 120,000 |
| 05-14 | `list` and `search` take the display name and the description by one rule | 14 | 05-13 | PMNF-01 | 05 a, b, d, h, i, j | 105,000 |
| 05-15 | `info` shows every display value | 15 | 05-14 | PMNF-01 | 05 c, f, g, i | 100,000 |
| 05-16 | `browse` shows the display name and the details of a plugin | 16 | 05-15 | PMNF-01 | 05 e, f; Proof e | 80,000 |
| 05-17 | Only honored settings count, `info` names the fields with no effect, and `binaries` gets its answer | 17 | 05-16 | PMNF-05, PMNF-06 | 10 a, b, c, d; 11 a, b, c | 85,000 |
| 05-18 | `engines` refuses an install that does not fit | 18 | 05-17 | PMNF-03 | 06 a, b, c, h, i | 95,000 |
| 05-19 | An update leaves a release whose `engines` do not fit | 19 | 05-18 | PMNF-03 | 06 c, g, i | 90,000 |
| 05-20 | An install takes the newest release that fits, for the plugin and for each dependency | 20 | 05-19 | PMNF-03 | 06 d, e, f; Proof d | 120,000 |
| 05-21 | An update takes an earlier release that fits and is newer | 21 | 05-20 | PMNF-03 | 06 d, e, f | 80,000 |
| 05-22 | Optional dependencies come with an install, an import, `apply`, and `reset` | 22 | 05-21 | PMNF-03 | 06 e; 07 a, b, c, h | 115,000 |
| 05-23 | Optional dependencies come with an update and an enable, and one that the user removed stays away | 23 | 05-22 | PMNF-03 | 07 b, c, d, e, f, g; Proof d | 110,000 |
| 05-24 | The commands say what the catalog says about a renamed or dropped plugin | 24 | 05-23 | PMNF-04 | 09 a, c, e, g | 80,000 |
| 05-25 | `apply` removes a plugin that the catalog removed or dropped by force | 25 | 05-24 | PMNF-04 | 09 b, c, f, h, j | 105,000 |
| 05-26 | `apply` moves a renamed plugin to its new name | 26 | 05-25 | PMNF-04 | 09 b, c, d, e, f, i, j, k; Proof d | 120,000 |
| 05-27 | The other cases of a rename: a plugin that is off, one that is still needed, `reset`, and an automatic apply | 27 | 05-26 | PMNF-04 | 09 b, d, f, i | 95,000 |

Each plan has three tasks, except 05-01 and 05-21, which have two. "Depends On" names the plan before it, because the two share files. What a plan really builds on stands in its section under "Takes over".

## The plans one by one

### 05-01: Every test catalog names an owner, and every test plugin has a name

- **Task 1 (tracer), the script.** The plan carries the text of `/tmp/claude-0/s/516178347256/scratchpad/p5/keep-partsB/add-owner2.mjs` (139 lines), because that folder ends with the session. The executor writes it into the scratchpad with a link to `node_modules` and runs it with `<repository root> --write`. It adds `owner: { name: "fixtures" }` to each test catalog that has none, and `name` to each `plugin.json` that a test writes without one. The dry run at `3d4079e` prints "109 files, 328 owners, 16 names": 82 unit test files, 4 shared helpers in `test/orchestrators/`, 14 files in `test/integration/`, 3 feature files, and 6 JSON fixtures. Then Prettier and `tsc`, and one commit, which runs every pair (fact 4).
- **Task 2, the places that the script does not see.** `test/orchestrators/reconcile/convergence.test.ts:91`, `test/orchestrators/reconcile/pending.test.ts:1160`, `test/orchestrators/plugin/install-flow-cascade-context.test.ts:94`, `test/orchestrators/marketplace/add.test.ts:3528` (a state file serves as its catalog), five tests of `test/orchestrators/plugin/info.test.ts` (numbers 286, 287, 288, 290, 291), three of `test/domain/plugin-resolver.test.ts` (MANF-01, MANF-02, "falls through a non-directory wrapper"), one of `test/architecture/declared-component-path-overlap.test.ts`, and `features/plugin/prune.feature:564`.
- **Rule for the name:** it equals the name of the entry wherever the plugin has a component. Otherwise 05-07 renames the component in that test.
- **Proof that nothing changed:** no file under `extensions/`, `parity/`, or `docs/` changes, and each suite has the same number of tests before and after.
- **Proof that nothing is missing:** in a scratch copy that is never committed, the catalog reader asks for an `owner` and the resolver asks for a `name`. Then only the tests fail that 05-03 and 05-05 name below.
- **Files:** `test/**`, `features/marketplace/update.feature`, `features/plugin/apply.feature`, `features/plugin/import.feature`, `features/plugin/prune.feature`.
- **Scenarios, ledger, PROJECT.md, documents, CHANGELOG:** none.
- **Takes over:** nothing. **Research:** part A, Q7; part B, section 2.

### 05-02: One bad entry is unavailable, and the rest of the catalog works

- **Task 1 (tracer): `strict: "yes"` from the catalog to the user.** `entryFault` in `E/domain/components/plugin.ts` with this one rule. The walk over the entries in `E/domain/manifest.ts` replaces a bad entry with `{ name, source: { source: "unsupported" }, [ENTRY_FAULT]: fault }`, and `entryFaultOf` reads the fault back. In the resolver, `malformedDependenciesReason` becomes `entryDefect` and answers `unavailable(name, ["malformed marketplace entry: strict: must be boolean"], { refusal })`. `classifyResolverNote` and `classifyResolverReason` get an arm for `ENTRY_MALFORMED_NOTE` in front of every `includes(...)` arm. The block for `isUnsupportedEntrySource` in `info.ts` (about line 1633) answers `invalid manifest` with the note when the entry has a fault.
- The same task gives `PluginUnavailableMessage` a `cause`, `resolveRow` an arm for it, and `composeNotInstallableMessage` the refusal text. This amends D-15-01 (comment in `install.messaging.ts`, about line 262). The conflict of `strict: false` (D-RG2-03) has a refusal text too, so its install row gains the line.
- **Task 2: the whole table of part B, section 1a, types only.** `null` is a wrong type in every field. A field with several shapes says `<field>: Invalid input`. No text holds the author's value. `homepage` goes through `URL.canParse`, and `userConfig` through `E/domain/user-config.ts`. A wrong `experimental.<kind>`, `$schema`, `types`, `headers`, or `headersHelper` refuses. A wrong `engines`, `optionalDependencies`, `metadata`, or `experimental` and an unknown key do not. The row `(skipped) {no longer installable}` of an update gets the cause.
- **Task 3:** rows, fixtures, documents, ledger.
- **Watch:** `PLUGIN_ENTRY_SCHEMA` stays the loose static type, and the strict shapes stand in a second checker. A strict static type breaks 11 places of `test/domain/component-paths.test.ts`. The text `source: { source: "unsupported" }` stays written once, because `test/architecture/partial-vocabulary-guard.test.ts` counts it. `comparisonJson` stays the author's text.
- **Source:** `E/domain/components/plugin.ts`, `E/domain/manifest.ts`, `E/domain/plugin-resolver.ts`, `E/shared/probe-classifiers.ts`, `E/shared/notification-types.ts`, `E/shared/notification-resolve.ts`, `E/orchestrators/plugin/install.messaging.ts`, `info.ts`, `update-preflight.ts`, `update-row.ts`.
- **Tests:** the test file of each source. Changed cases: `info.test.ts` 56, 150, 257, 258, 260, 282, 283; `test/architecture/partial-vocabulary-guard.test.ts`; `test/architecture/cross-surface-reason-parity.test.ts`.
- **Scenarios:** new in `features/plugin/list.feature`, an outline over about eight faults: "An entry with a wrong field is unavailable as an invalid manifest, and the other plugins still install". New in `features/plugin/pending.feature`: "An installed plugin whose entry turns invalid keeps running and is no pending change". Changed: `features/plugin/search.feature:279` and `features/slash-command/manifest-forms.feature:147`. A catalog with a fault comes from the step `the marketplace {string} publishes this manifest:`.
- **Ledger:** `marketplace.behavior.strict-that-is-not-a-boolean` becomes shipped, with the text "Refuses to install an entry whose `strict` is neither `true` nor `false`, and goes on with the other entries of the catalog." and the source `binary:This plugin's marketplace entry is invalid`.
- **PROJECT.md:** the row D-CPL5-08, which amends D-15-01. **Documents:** `docs/output-catalog.md`, `docs/json-output.md`, and the first text of the one bullet in `CHANGELOG.md`.
- **Takes over:** the owners of 05-01. **Gives:** `entryFault`, `ENTRY_FAULT`, `ENTRY_MALFORMED_NOTE`, `PluginUnavailableMessage.cause`. **Research:** part B, 1a, 1b, and "The catalog reader".

### 05-03: `plugin.json` is checked field by field, and its name by Claude Code's rules

- **Task 1 (tracer): the name.** `manifestNameRefusal` and `refusedNameCharacter` in `E/domain/name.ts`. `readOpenedManifest` (`E/domain/plugin-resolver.ts:417`) asks after its schema check and answers `refused plugin.json name: <rule>`. The plugin is `(unavailable) {invalid manifest}`, and `info`, `install`, and `update` show the rule.
- Refused: no `name`, an empty one, a space (U+0020) anywhere, a control character, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069, the whole names `.` and `..`, and a name with `/` or `\`. The cause gives the rule and the code point, such as `U+202E`, and never the name. `\p{Bidi_Control}` and `\p{Cf}` are other sets, so the code names the characters.
- **Task 2: the other fields.** `manifestFault` refuses a wrong type in `version`, `dependencies`, `settings`, `defaultEnabled`, `userConfig`, `types`, and the component fields: `malformed plugin.json: <field>: <rule>`. A wrong display field and a wrong `optionalDependencies` count as absent. A syntax error is `{unparseable}` in `list`, `search`, `info`, `install`, and `update`, so `ResolverNoteReason` gains `unparseable`.
- **Task 3:** rows, fixtures, documents.
- **Watch:** an installed plugin whose `plugin.json` turns bad keeps running, and `update` skips it. A record of an earlier release needs no `name`.
- **Source:** `E/domain/name.ts`, `E/domain/components/plugin.ts`, `E/domain/plugin-resolver.ts`, `E/shared/probe-classifiers.ts`, `E/orchestrators/plugin/install.messaging.ts`, `info.ts`, `update-preflight.ts`.
- **Tests:** the test file of each source, `test/architecture/manifest-read-agreement.test.ts` ("all five readers stop at malformed JSON"), and `test/architecture/cross-surface-reason-parity.test.ts`.
- **Scenarios:** `features/plugin/install.feature`, an outline: "A plugin whose plugin.json name {rule} is refused"; `features/plugin/list.feature`: "A plugin with a refused plugin.json name is listed as unavailable"; `features/plugin/info.feature`: "Info names the rule that a plugin.json name breaks", and an outline over `list`, `info`, and `install`: "A plugin whose plugin.json has a syntax error reads as unparseable".
- **Ledger:** no row closes. **PROJECT.md:** the row D-CPL5-02. **Documents:** `docs/output-catalog.md`, `CHANGELOG.md`.
- **Takes over:** `PluginUnavailableMessage.cause` and the arm of 05-02. **Gives:** `manifestNameRefusal`, `refusedNameCharacter`, `manifestFault`, `MANIFEST_MALFORMED_NOTE`, `MANIFEST_UNPARSEABLE_NOTE`. **Research:** part A, Q3; part B, 1a and 1b.

### 05-04: The text of a path counts, and so do the hook events of an entry

- **Task 1 (tracer): `./` in an entry.** `entryFault` refuses `"skills": ["../b"]` with `skills: must start with "./"`, seen in `list`, `info`, and `install`. `./../b` passes and is dropped with today's warning. The unit tests that this rule changes belong to the same commit.
- **Task 2: the same rule in `plugin.json`, and the endings at both places.** A path of `agents` ends in `.md`. A file path of `hooks`, `mcpServers`, `lspServers`, and `monitors` ends in `.json`.
- **Task 3: `hooks` of an entry.** An unknown event name or the wrapper `{"hooks": ...}` refuses the entry. In `plugin.json` both pass. The event names come from `E/domain/components/hooks/claude-hook-events.ts`.
- **Source:** `E/domain/components/plugin.ts`, `E/domain/plugin-resolver.ts`, `E/domain/component-paths.ts`.
- **Tests that change:** about 70, because they write a path without `./`: about 60 in `test/orchestrators/plugin/info.test.ts`, 6 in `test/domain/plugin-resolver.test.ts` (COMP-01, MM-5, D-CF1-06), 3 in `update-swap.test.ts`, 2 in `enable-disable.test.ts` (T-55-02-02), 1 in `install-outcome.test.ts`, 1 in `list-flow.test.ts`. They get a path that is valid, or they say that the entry is refused, when that is their subject. No test is dropped.
- **Scenarios:** new rows in the outline of 05-02, and in `features/plugin/list.feature`: "A path in plugin.json that does not start with ./ makes the plugin unavailable". Changed: `features/skill/root-source-entries.feature` at 268 to 330, 348, and 374 (`../outside` becomes `./../outside`), `features/hook/sources.feature:405`, and `features/plugin/enable.feature:202`.
- **Ledger:** no row closes. The cited titles stay. **PROJECT.md:** the row D-CPL5-08 is extended and amends D-PG4-01, which was read from 2.1.323.
- **Documents:** `docs/skills-commands-compatibility.md` and `docs/hooks-compatibility.md` where they show a path without `./`, `CHANGELOG.md`.
- **Takes over:** `entryFault`, `ENTRY_MALFORMED_NOTE` (05-02), `manifestFault`, `MANIFEST_MALFORMED_NOTE` (05-03). **Research:** part B, 1a, 1d, and "What pins today's behavior".

### 05-05: The catalog's own fields

- **Task 1 (tracer): `metadata.pluginRoot` from the catalog to an install.** `declaredPluginRoot` and `entrySourceUnderRoot` in `E/domain/manifest.ts`. `plugins`, `./plugins`, and `./plugins/` mean the same, and `.` is the root of the marketplace. A value that is empty, absolute, or holds `..` or a backslash counts as absent. A bare word is one segment with no `/`, `\`, or `:`. A source that starts with `./` is not changed.
- **Task 2: what refuses the catalog, and what is left out.** The list of 08 a. `owner.name` must be a text that is not empty, and blanks pass (observed). `renames` of any type and an unknown key pass. A repeated name refuses the catalog also when one of the two entries is refused. An item that is no object, or whose `name` is missing, empty, no text, or holds a refused character, is left out. `leftOutEntries` counts them, and the debug log gets one line for each catalog.
- **Task 3: `E/domain/submodule-selection.ts` uses the same two functions.** Then ledger and documents. The header of that file says today that `pluginRoot` does not exist.
- **Source:** `E/domain/manifest.ts`, `E/domain/submodule-selection.ts`, `E/domain/components/plugin.ts`.
- **Tests:** the test file of each source; `test/orchestrators/plugin/update-flow.test.ts:5037` and the same title in `update-swap.test.ts` ("manifest-load-fail: manifest with invalid entry name type -> notifyError on direct path", an entry with `name: 42`); `test/orchestrators/marketplace/update.test.ts:2742` (case "an invalid schema"). These three get a fault that still refuses the catalog.
- **Scenarios:** `features/marketplace/add.feature`, outline: "Adding a marketplace whose catalog has a wrong field of its own fails as invalid manifest" (no owner, empty owner name, `metadata` a list) and "An installed plugin keeps running when its catalog has no owner"; `features/plugin/list.feature`: "An entry with no usable name is left out, and the other plugins stay" and "A pluginRoot that leaves the marketplace counts as absent"; `features/plugin/install.feature`, outline: "A source of one bare word installs from the folder that pluginRoot names"; `features/marketplace/submodules.feature`: "Adding a marketplace fetches the submodule of a plugin that pluginRoot places".
- **Ledger:** `marketplace.field.plugins` and `marketplace.field.metadata.pluginRoot` become shipped. `marketplace.entry.name` loses its limit (an entry whose name holds a space) and becomes shipped.
- **PROJECT.md:** the row D-CPL5-08 is extended. **Documents:** `CHANGELOG.md` says that a catalog with no `owner` is refused from now on and that its installed plugins keep running.
- **Takes over:** the owners of 05-01, `refusedNameCharacter` (05-03), the walk over the entries with `ENTRY_FAULT` (05-02). **Gives:** `leftOutEntries`. **Research:** part B, 1a, 1b, and "The catalog reader".

### 05-06: Author text is plain text, and `marketplace info` shows the catalog's own fields

- **Task 1 (tracer): `displayText` in one place.** New file `E/shared/display-text.ts`. `resolveRows` cleans `description`, `version`, `from`, and `to` of each row, `resolveBackgroundUpdate` the versions of its line, and `redactPluginInfo` and `redactMarketplaceInfo` every text of the info messages, the names of components and dependencies included. So the terminal and the JSON output get the same text. Escape sequences go. A control character, a line break, or a direction character becomes a space, runs of blanks become one, and the ends are trimmed. U+200C and U+200D stay, because Persian and emoji need them. `search` ranks the raw text.
- **Task 2: `marketplace info`.** After `description:` come `version: 1.2.0`, `owner: Acme Inc <mail@acme.example> (https://acme.example)`, and, when entries were left out, `left_out_entries: 2 (an entry needs a name with no spaces or control characters)`. `metadata.description` and `metadata.version` count when the top-level fields are absent. `displayLink` lets only `http` and `https` with no user name and no password pass.
- **Task 3:** schema, documents, fixtures, ledger.
- **Source:** `E/shared/display-text.ts` (new), `E/shared/notification-resolve.ts`, `notification-present.ts`, `notification-types.ts`, `notification-grammar.ts`, `notification-wire.ts`, `E/orchestrators/marketplace/info.ts`, `E/domain/component-paths.ts`, `E/domain/mcp-resolution.ts`.
- **Watch:** `E/edge/browser/plugin-browser.ts`, `E/edge/handlers/plugin/browse.ts`, and `E/edge/handlers/tools.ts` read rows without `resolveRows`, so each calls `displayText` itself. A cause can repeat a text of the author too. The refusals of hooks and of `skills` paths escape it already (`forMessage`), and the other notes of the resolver do not: `E/domain/component-paths.ts` (175, 181, 394) and `E/domain/mcp-resolution.ts` (140, 265, 271, 283). They get the same escape where they are built. A whole cause does not go through `displayText`, because messages of this extension hold line breaks on purpose, such as `Cross-plugin name conflict:` (`E/shared/errors.ts:796`).
- **Tests:** the test file of each source; `test/architecture/marketplace-info-fields.test.ts`; `features/lib/marketplace-info-fields.ts:27` gets the new fields.
- **Scenarios:** `features/plugin/list.feature`: "Pi's terminal shows author text with escape sequences and line breaks as one plain line"; `features/marketplace/info.feature`: "Info shows the description, version, and owner of the catalog", "Info takes the description and version from metadata when the top level has none", "Marketplace info says how many entries were left out". Every success row of that file gets the owner.
- **Ledger:** `marketplace.field.owner`, `marketplace.field.version`, `marketplace.field.metadata.description`, and `marketplace.field.metadata.version` become shipped.
- **PROJECT.md:** the row D-CPL5-05 with the cleaning; D-CPL5-08 is extended. **Documents:** `docs/output-catalog.md` (3368 to 3470), `docs/json-output.md`, `CHANGELOG.md`, `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/STRUCTURE.md`.
- **Takes over:** `leftOutEntries` (05-05). **Gives:** `displayText`, `displayLink`. **Research:** part B, sections 3 and 7.

### 05-07: Skills, commands, and workflows carry the manifest name

- **Task 1 (tracer): from `plugin.json` to `/tools:deploy`.** The resolver puts `manifestName` on its two installable arms, only when the name differs from the entry name. `componentPrefix` in `E/domain/name.ts` gives the prefix. The stages of skills and commands take it from `resolved`, which they get already. `discoverGeneratedNames` in `E/orchestrators/plugin/discover-names.ts` uses it for skills, commands, and workflows, and keeps the entry name for agents until 05-08. References in bodies to the plugin's own skills and commands follow. The install writes `manifestName` into the record.
- **Task 2: the readers.** `E/orchestrators/skill-alias-state.ts` (144 to 190, 285, 378, 465), `Skill(...)` in `E/orchestrators/run-settings/limit-rules.ts` (about 195 to 210), and `E/domain/skill-tokens.ts:61`. No reader splits a name at `:`. A reader knows the prefix and asks `startsWith(prefix + ":")`. It never uses `endsWith`. The previews of `info` use the prefix too.
- **Task 3: workflows and the names that cannot be built.** `E/domain/workflow-script.ts` and the workflows bridge. A name that is too long for a file fails at the install and is undone. A workflow of a plugin whose name holds a format character is left out with today's note.
- **Source:** also `E/domain/plugin-resolver.ts`, `resolver-types.ts`, `skill-discovery.ts`, `skill-hooks-resolution.ts`, `E/persistence/state-io.ts` (the record, line 95), `E/bridges/skills/stage.ts`, `skill-names.ts`, `E/bridges/commands/discover.ts`, `staged-command.ts`, `E/bridges/workflows/stage.ts`, `E/orchestrators/plugin/install-outcome.ts` (1800 to 1895), `update-swap.ts` (`applyAllSuccessRecordFields` sets or removes the field, `applyPerBridgeResources` never does), `info.ts`.
- **Tests:** the test file of each source. Changed meaning: PURL-04, D-77-06 in `install-flow-ledger.test.ts`, D-10-18 in `update-flow.test.ts`.
- **Scenarios:** `features/plugin/install.feature`: "The components of a plugin carry the name of its plugin.json". It replaces "A plugin whose plugin.json holds another name keeps the name of its entry" (line 225), which the row `marketplace.entry.name` cites, so the citation changes too. `features/workflow/listing.feature`: "A workflow command carries the name of the plugin.json". `features/workflow/refusals.feature`: "A workflow of a plugin whose plugin.json name holds a format character is left out". `features/slash-command/run-tool-limits.feature`: "A limit on a skill holds for a plugin whose plugin.json name has a colon". `features/plugin/install-rollback.feature`: "Installing a plugin whose plugin.json name is too long for a file name leaves nothing behind".
- **Ledger:** `manifest.plugin.name` stays open until 05-09. **PROJECT.md:** the row D-CPL5-01, rated one-way.
- **Documents:** `docs/skills-commands-compatibility.md` (11 to 15, 145 to 152, 206), `docs/workflows-compatibility.md` (172 to 198), `CHANGELOG.md`. It says too that two entries of one repository now share a prefix, so the second one can be refused (RN-3).
- **Takes over:** `manifestNameRefusal` (05-03). A record whose `manifestName` that function refuses counts as one with no name. **Gives:** `componentPrefix`, `manifestName` on the resolver's answer and in the record. **Research:** part A, Q1 to Q3.
- **Reversibility:** one-way, on task 1.

### 05-08: Agents carry the manifest name

- **Task 1 (tracer): from `plugin.json` to the agent `tools:helper`.** `StageAgentsInput` gets `prefix`. `E/bridges/agents/discover.ts`, `convert.ts` (declared name at 887), `stage.ts`, and `skill-preload.ts` use it, and so does the agent part of `discover-names.ts`. References in bodies to the plugin's own agents follow. The grants of an agent for MCP tools stay on the entry name until 05-09, because the servers do.
- **Task 2: who reads an agent's name.** The index row gets `declaredName`, always written. A row of an earlier release has none, and its name is computed from `row.plugin` and `row.sourceAgent`. `rowDeclares` in `E/orchestrators/agent-models/installed-agent.ts` (66 to 76) compares whole names. `Agent(...)` in `limit-rules.ts` (about 165 to 181) must hold for a name with a colon: a rule is tried at each point where the name can be split. `start-limits.ts` follows.
- **Task 3: the memory folder** of an agent follows its new name (`agentMemoryPath`, `convert.ts:1032`), starts empty, and the old folder stays. Then documents.
- **Tests:** the test file of each source, among them `test/persistence/agents-index-schema.test.ts` and `test/orchestrators/run-settings/limit-rules.test.ts`.
- **Scenarios:** `features/agent/listing.feature`: "An agent is listed under the name of its plugin's plugin.json"; `features/slash-command/run-tool-limits.feature`: "A limit on an agent holds for a plugin whose plugin.json name has a colon"; `features/agent/invocation.feature`: "An agent keeps its memory in the folder of its plugin.json name".
- **Ledger:** no row closes. **PROJECT.md:** the row D-CPL5-01 is extended. **Documents:** `docs/agents-compatibility.md`, `CHANGELOG.md` (the memory of a renamed agent starts empty).
- **Takes over:** `componentPrefix`, `manifestName` (05-07). **Gives:** `declaredName`, the field name `prefix` for a stage input. **Research:** part A, Q1 and Q2.

### 05-09: MCP servers carry the manifest name, and a choice of the user moves with its server

- **Task 1 (tracer): from `plugin.json` to `plugin:tools:srv` and its tools.** `StageMcpInput` gets `prefix`. `E/bridges/mcp/stage.ts` builds its keys with it (`keyedServers`, line 529). `E/orchestrators/mcp/builtin-registration-step.ts` (196 to 261) registers under it, and the grants of agents follow (`convert.ts` 136 to 140, 287 to 295). References in bodies to tools of the plugin's own servers follow.
- **Task 2: the readers.** `E/bridges/hooks/mcp-server-table.ts` (28 to 53, 115 to 133), `E/orchestrators/marketplace/shared.ts` (484, 504 to 515; it reads the prefix from the record before the removal), and `E/orchestrators/plugin/info-mcp-status.ts` (143, 165, 232).
- **Task 3: a choice of the user moves.** `StageMcpInput.previousPrefix` names the old prefix. `storedChoicesFor` (580) and `withPluginServersKeepingChoices` (598) look under the old key, so `disabled` and every other value that the user wrote into the entry of `mcp-adapter.json` stand under the new key. Pi's `mcp.json` and the project files of pi-mcp-adapter belong to the user and are not written.
- **Tests:** the test file of each source.
- **Scenarios:** `features/mcp-server/listing.feature`: "A tool of a plugin server carries the name of the plugin.json" (both profiles); `features/hook/mcp-tool-names.feature`: "A hook reads the server under the name of the plugin.json"; `features/mcp-server/lifecycle.feature`: "A user's disabled choice for a plugin server survives a new plugin.json name" (from line 318, with a new version, because 05-10 is not there yet).
- **Ledger:** `manifest.plugin.name` becomes shipped, and its note that the entry name stands in front of components goes.
- **PROJECT.md:** the row D-CPL5-03 (the choice), and D-CPL5-01 is extended. **Documents:** `docs/mcp-compatibility.md` (42 to 56, 386 to 391), `README.md` (116 to 126) and `README.es.md` with the `readme` skill, `CHANGELOG.md` (an entry in Pi's `mcp.json` or a project file needs the new name).
- **Takes over:** `componentPrefix`, `manifestName` of the resolver and of the record (05-07), the agents' `prefix` (05-08). **Gives:** `prefix` and `previousPrefix` of `StageMcpInput`. **Research:** part A, Q1 and Q4.

### 05-10: `update` moves an installed plugin to the new names

- **Task 1 (tracer): one plugin, the same version, a new name.** `carriesPrefix` in `E/orchestrators/plugin/shared.ts`. The preflight of an enabled plugin (`E/orchestrators/plugin/update-preflight.ts`, about 1307) goes on when it answers `false`, although the version and the commit are equal. The row shows one version with no arrow and one more line: `component names: acme-tools: → tools:`. Both names go through `printable` (`E/shared/notification-mcp.ts:61`).
- **Task 2: two special cases.** A plugin of `anthropic-plugin-directory` moves although its commit is the listed one: `unchangedDirectoryPin` (about 1105) reads the `plugin.json` of the installed copy. When the new names belong to another installed plugin, the move fails with the reason of today before anything is written.
- **Task 3: the other rows.** `reinstall`, `enable`, the background update, and `reset` write the files again and so make the move. The rows of a reinstall, an enable, and a partial install show the line. Then documents.
- **Watch:** a refresh of a disabled plugin does not touch `manifestName`, because it writes no files. The new read of `plugin.json` uses a reader that `test/architecture/manifest-read-seam.test.ts` knows.
- **Source:** also `update-swap.ts` (`assertNamesFree`, 1679), `update-row.ts`, `update-cascade.ts`, `reinstall.messaging.ts`, `enable-disable.messaging.ts`, `E/orchestrators/types.ts`, `E/shared/notification-types.ts`, `notification-grammar.ts`, `notification-wire.ts`.
- **Tests:** the test file of each source and the four schema tests of fact 7.
- **Scenarios:** `features/plugin/update.feature`: "An update moves the components to a new plugin.json name at the same version", "An update moves a plugin that an earlier release installed under its entry name", "A move onto the names of another plugin is refused and changes nothing", "An update moves a plugin of the official directory at its listed commit". `features/plugin/reinstall.feature`: "Reinstalling a plugin moves its components to a new plugin.json name".
- **Ledger:** no row changes. **PROJECT.md:** the row D-CPL5-03 is extended.
- **Documents:** `docs/output-catalog.md`, `docs/json-output.md`, `CHANGELOG.md`: `/acme-tools:deploy` becomes `/tools:deploy`, `/claude:plugin update` moves an installed plugin, there is no alias, and a setting that names an old agent or tool needs the new name.
- **Takes over:** `componentPrefix`, `manifestName` of the resolver and of the record (05-07), `declaredName` (05-08), `previousPrefix` (05-09). **Gives:** `ComponentNames`, `componentNames`, `carriesPrefix`. **Research:** part A, Q4.

### 05-11: `pending` and a load list the move, and `apply` makes it

- **Task 1 (tracer): `pending` lists it, and `apply` makes it.** `Offer`, `PlannedMove`, and `RevisionMove` get `componentNames`. `E/orchestrators/reconcile/convergence.ts` plans a move when `carriesPrefix` answers `false` (353 for a path source, 421 for a git source). The row `will update` shows the line of 05-10.
- **Task 2: a load** lists the move and makes none (APL-D1). A git source with a cached copy is judged offline, and one with no copy is not guessed.
- **Task 3:** the automatic apply and the background pass, documents.
- **Source:** `E/orchestrators/reconcile/convergence.ts`, `pending.ts`, `apply.ts` (`rematerialize`, about 1916), `notify.ts`, `E/orchestrators/types.ts`, `E/shared/notification-types.ts`.
- **Tests:** the test file of each source. `test/architecture/reconcile-planner-purity.test.ts` stays as it is.
- **Scenarios:** `features/plugin/pending.feature`: "Pending lists a plugin whose components change their names"; `features/plugin/apply.feature`: "Apply moves the components of a plugin to a new plugin.json name"; `features/plugin/reconcile.feature`: "A load lists the move to new component names and makes none". For a git plugin in `features/plugin/git-source-update.feature`, the table of `the git repository {string} holds these plugins:` gets the column `manifest name`.
- **Ledger:** no row changes. **PROJECT.md:** the row D-CPL5-03 is extended. **Documents:** `docs/output-catalog.md`, `docs/json-output.md`, `CHANGELOG.md`.
- **Takes over:** `componentPrefix`, `manifestName` of the resolver and of the record (05-07), `carriesPrefix`, `ComponentNames` (05-10). **Research:** part A, Q4.

### 05-12: `update` waits for a new version when the plugin names one

- **Task 1 (tracer): `isSameRevision` in `E/orchestrators/plugin/shared.ts` (1508 to 1571).** When one side has a commit and the other has none, the plugin changed. For a release that a tag picked, today's rule stays and the commits are compared. Else only the versions are compared. A copy that names no version has its commit in the version, so it moves with each commit. `isRecordedCandidate` compares the plugin root only when the commits are equal. `cleanupClones` removes a clone that was made only for the comparison.
- **Task 2: `pending`, a load, and `apply`.** `coldGitOffer` in `convergence.ts` (363 to 391) has three cases: the commit is the recorded one, it is the judged one, or it was never seen. Only the third is listed. When the version turns out to be the same, the record keeps the judged commit in the new field `heldSha`, and the next move removes it. A disabled plugin keeps its commit under the same rule (`refreshDisabledPluginUpdate`, 946 to 1010).
- **Task 3:** background update, ledger, documents.
- **Watch:** `reinstall` still takes the offered commit. A difference in the names (05-10) still moves the plugin at the same version. The comparison and the write of `heldSha` stand under the scope's lock.
- **Source:** `E/orchestrators/plugin/shared.ts`, `update-preflight.ts` (984, 1307), `update-swap.ts` (1873), `E/orchestrators/reconcile/convergence.ts`, `apply.ts`, `E/persistence/state-io.ts`.
- **Tests that turn around:** `shared.test.ts:3046`, `update-preflight.test.ts:3041`, 12 cases of `update-flow.test.ts` (from 9368 on), `convergence.test.ts:598`.
- **Scenarios** in `features/plugin/git-source-update.feature`: "Updating a git-source plugin to a new commit with the same declared version keeps the installed commit" (from line 80, whose old title `manifest.plugin.version` cites), "A git-source plugin with no declared version moves with each commit", "A lower declared version moves", "Apply that found the same version at a new pin lists it no more", "A disabled git-source plugin keeps its commit while its version stays the same". In `features/marketplace/background-update.feature`: "The background update leaves a git-source plugin alone while its version stays the same". The scenarios at 211 and 242 stay green through `heldSha`.
- **Ledger:** `manifest.plugin.version` and `marketplace.entry.version` lose the limit that names PMNF-07. The limit that names PLDG-07 stays, so both stay shipped-with-limit.
- **PROJECT.md:** the row D-CPL5-12, which amends D-16-09. **Documents:** `docs/output-catalog.md` (43, 2571 to 2584, 4314 to 4316), `CHANGELOG.md` (a git plugin that names a version now waits for a new one).
- **Takes over:** `carriesPrefix` (05-10). **Gives:** `heldSha`. **Research:** part A, Q6.

### 05-13: Of the plugins with one manifest name, one runs its hooks

- **Task 1 (tracer): the routing table.** New pure module `E/domain/components/hooks/name-holder.ts` with `hookNameHolders`: the user scope first, then the earlier `installedAt`, then the install key. `CacheEntry` in `E/bridges/hooks/routing-state.ts` gets `prefix` and `installedAt`, and `SkillHookShare` need not have them. The four places that fill the cache pass both: the hydration in `event-router.ts` (1275 to 1410), `install-flow-ledger.ts` (409), `update-swap.ts` (1093), and `enable-disable.ts` (2065, 2124). `rebuildRoutingTablesWith` in `E/bridges/hooks/event-router.ts` leaves out the entries that do not hold their name. The cache stays complete, so the next copy runs its hooks as soon as the first one is off, with no reload.
- **Task 2: `info`** builds the same claims from the records of the two scopes, with the project scope only when Pi trusts it and the roots are distinct (`projectScopeLoads`). The note: `note: the hooks do not run: "tools" is also the name of core@other [user], and one plugin per name runs its hooks. Disable or uninstall the copy that you do not need.`
- **Task 3: the rows** of an install, an update, and an enable say when the hooks of this plugin do not run, and when it takes the name from another plugin whose hooks then stop. `PluginInstalledMessage` gets `cause`, and `appendCause` in `update-row.ts` joins two sentences. Then ledger and documents.
- **Watch:** at least 56 tests of `test/bridges/hooks/event-router.test.ts` use one plugin name for several copies. The fixture `makeSessionStartFixture` (line 942) gives each its own. Names are compared letter by letter, and `installedAt` with `<`. Skill hooks run for every copy.
- **Source:** also `E/orchestrators/plugin/info.ts`, `install.messaging.ts`, `update-row.ts`, `enable-disable.messaging.ts`, `E/shared/notification-types.ts`, `notification-resolve.ts`.
- **Scenarios** in `features/hook/lifecycle.feature`, with real hooks: "Of two plugins with one plugin.json name, the hooks of the one installed first run", "Disabling that plugin starts the hooks of the other at once", "The user scope's copy wins over an earlier project copy", "A copy with no hooks holds no name", "The skill hooks of both run". In `features/plugin/info.feature`: "Info names the plugin whose hooks run instead". In `features/plugin/install.feature`: "Installing a second plugin with the same plugin.json name says that its hooks do not run". In `features/plugin/enable.feature`: "Enabling the plugin that was installed first names the plugin whose hooks stop".
- **Ledger:** `hook.behavior.two-plugins-with-one-manifest-name` becomes shipped. **PROJECT.md:** the row D-CPL5-04.
- **Documents:** `docs/hooks-compatibility.md`, `docs/output-catalog.md`, `docs/json-output.md`, `CHANGELOG.md`, `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/STRUCTURE.md`.
- **Takes over:** `componentPrefix` and the record's `manifestName` (05-07). **Gives:** `PluginInstalledMessage.cause`, `appendCause`. **Research:** part A, Q5.

### 05-14: `list` and `search` take the display name and the description by one rule

- **Task 1 (tracer): from `plugin.json` to a row of `list`.** New module `E/domain/plugin-display.ts` with `pluginDisplay`: the entry first, field by field, and a wrong type, an empty text, or an empty list at one place counts as absent. The resolver keeps `manifestDisplay` once it has read `plugin.json`, also for a plugin that is unavailable. `E/orchestrators/plugin/candidate-facts.ts` keeps what the entry lacks. Under the main row stands `    Alpha Tools -- Formats code on every save.` The main row keeps the name that the user types.
- **Task 2: the cache and `search`.** `E/shared/completion-cache.ts` gets format 10 (lines 107 and 231). A display name over 256 characters or a description over 1,024 is not kept, as for a long version today. `search` ranks its four fields (D-PS-11) with the values of the same rule. The first search after a catalog change reads the files of each entry that lacks one of the two texts.
- **Task 3: the text for the model and the timing script.** The text line of the LLM tool does not change. `test/live-uat/search-timing.mjs` is broken and is repaired. `truncateDescription` cuts by code point and not by UTF-16 unit. Then documents.
- **Watch:** no read uses the network. An entry with no cached copy shows what the entry says. The description that the model reads for an MCP server keeps its own order, `plugin.json` first (ANAME-06), and a comment says why.
- **Source:** also `E/domain/plugin-resolver.ts`, `resolver-types.ts`, `E/orchestrators/plugin/list-candidate-row.ts`, `list-installed-row.ts`, `list-flow.ts`, `search.ts`, `E/shared/notification-types.ts`, `notification-grammar.ts`, `notification-wire.ts`.
- **Tests:** the test file of each source. Changed: `test/shared/completion-cache.test.ts:163` and `:718`, `test/orchestrators/plugin/search.test.ts` (about 1484), and the schema tests of fact 7.
- **Scenarios:** `features/plugin/list.feature`: "List shows the display name and the description of plugin.json when the entry has none"; `features/plugin/search.feature`: "A term that stands only in the plugin.json description matches".
- **Ledger:** no row closes yet. **PROJECT.md:** the row D-CPL5-05 is extended.
- **Documents:** `docs/output-catalog.md` (630, 870), `docs/json-output.md`, `CHANGELOG.md`, `.planning/codebase/ARCHITECTURE.md` (status cache), `.planning/codebase/STRUCTURE.md`.
- **Takes over:** `displayText` (05-06). **Gives:** `PluginDisplay`, `pluginDisplay`, `displayName` on a row of `list`. **Research:** part B, section 3.

### 05-15: `info` shows every display value

- **Task 1 (tracer): one plugin with all values.** `info` prints the display name, the description, the author, the homepage, the repository, the license, the keywords, the category, and the tags, from the entry and `plugin.json` by `pluginDisplay`, before and after the install. A text has at most 4,096 characters. A link stands there only when `displayLink` lets it pass.
- **Task 2: which `plugin.json`.** `readManifestCandidate` in `info.ts` (about 712) goes through `locateManifestCandidate`, so a link out of the plugin gives nothing. For a plugin that the catalog dropped, `info` reads the installed copy. When the prefix differs from the plugin's name, one line above `skills:` names it.
- **Task 3:** schema, documents, ledger.
- **Source:** `E/orchestrators/plugin/info.ts`, `E/shared/notification-types.ts`, `notification-grammar.ts` (`renderPluginInfo`, 995), `notification-present.ts`, `notification-wire.ts`.
- **Tests:** the test file of each source and the schema tests of fact 7. This amends D-01-32.
- **Scenarios** in `features/plugin/info.feature`: "Info shows the display name, author, links, license, keywords, category, and tags of a plugin", "The entry's display fields win over plugin.json one by one, before and after the install", "A display field of a wrong type in plugin.json is not shown, and the plugin stays available", "Info shows nothing of a plugin.json that links outside the plugin", "Info of a plugin that the catalog dropped reads the installed copy".
- **Ledger:** shipped: `manifest.plugin.author`, `manifest.plugin.homepage` (note: only an `http` or `https` address is shown), `manifest.plugin.keywords`, `manifest.plugin.license`, `manifest.plugin.repository`, `manifest.plugin.description` (its limit goes), `marketplace.entry.category`, `marketplace.entry.tags`. Each cites a scenario whose text holds the last word of its ID.
- **PROJECT.md:** the row D-CPL5-05 is extended. **Documents:** `docs/output-catalog.md`, `docs/json-output.md`, `CHANGELOG.md`.
- **Takes over:** `PluginDisplay`, `pluginDisplay` (05-14), `displayText`, `displayLink` (05-06), `componentPrefix`, `manifestName` of the resolver and of the record (05-07), and `MANIFEST_UNPARSEABLE_NOTE` (05-03), which stays the note for a syntax error. **Research:** part B, section 3.

### 05-16: `browse` shows the display name and the details of a plugin

- **Task 1 (tracer): rows and action screen.** A row of the picker shows the display name, else the name. The action screen has the display name as its title, then the install key when the title hides it, the version, the author, the description, and the two links as text. Pi has no call that opens a web page.
- **Task 2: the loader.** The action screen reads the author and the links when it opens, through a second injected loader of `E/edge/browser/plugin-browser.ts`, bound in `E/edge/handlers/plugin/browse.ts`. An answer that arrives after the user moved on is dropped (`loadEpoch`). A filter goes on to match the name that the user types too.
- **Task 3: what Claude Code's screen shows.** `.agents/skills/claude-tui-alignment/references/upstream-observations.md` gets the section for 2.1.358. Its text stands in part B, section 4. Then ledger and documents.
- **Source:** `E/edge/browser/plugin-browser.ts`, `E/edge/handlers/plugin/browse.ts`, and an operation in `E/orchestrators/plugin/operations.ts` that gives the details of one plugin.
- **Tests:** the test file of each source. `features/lib/plugin-picker.ts` reads only the title and the rows, so a new step reads the text above the actions.
- **Scenario** in `features/plugin/browse.feature`: "The plugin picker shows the display name, and its action screen the install key, author, description, and links".
- **Ledger:** `manifest.plugin.displayName`, `marketplace.entry.displayName`, and `marketplace.behavior.entry-display-fields-win` become shipped.
- **PROJECT.md:** the row D-CPL5-05 is extended. **Documents:** the section above, `docs/interactive-tui-harness.md` when a step changes, `CHANGELOG.md`.
- **Takes over:** `displayName` on a row, `PluginDisplay`, `pluginDisplay` (05-14), `displayText`, `displayLink` (05-06). **Research:** part B, sections 3 and 4.

### 05-17: Honored settings, fields with no effect, and `binaries`

- **Task 1 (tracer): a plugin with an unrelated `settings.json` installs without `--partial`.** New module `E/domain/plugin-settings.ts` with `readPluginSettings`. `settings.json` counts first and wins as a whole when it holds `agent` or `subagentStatusLine` with a usable value, else `settings` of `plugin.json` counts. A file that is empty, no JSON, no object, or outside the plugin counts as no file. `settings` of an entry is never read. `E/domain/unsupported-components.ts` asks this reader.
- **Task 2: the fields with no effect.** New module `E/domain/manifest-fields.ts`. `info` prints `note: plugin.json has fields that have no effect here: a, b, and 2 more`: ten names at most, each cut to 40 characters, and a form for one field. A field that another line of `info` explains is not named, and neither is one that Claude Code knows only for the plugin directory, such as `icon` and `supportUrl`. The list stands in part B, section 6.
- **Task 3: `binaries` and the ledger.** The code for `binaries` stays: a plugin of one of Anthropic's marketplaces that has it is partial.
- **Source:** also `E/domain/plugin-resolver.ts`, `E/orchestrators/plugin/info.ts`.
- **Tests:** the test file of each source. Changed: `test/domain/plugin-resolver.test.ts:123`, `test/domain/unsupported-components.test.ts` (129, 150, 167, 183, 211).
- **Scenarios:** `features/plugin/partial-install.feature`: "A plugin with a settings.json that holds no honored key installs without --partial", "A plugin whose settings name an agent still needs --partial"; `features/plugin/info.feature`: "Info names the plugin.json fields that have no effect".
- **Ledger:** `plugin.behavior.unknown-component-kind` becomes shipped (note: Claude Code names the field in `claude plugin validate`, and here `info` does). `manifest.plugin.binaries` becomes not-applicable with D-CPL-07 and this `why`: "The files need an account that the user signs in to with Claude Code, and no document names a way for another program to fetch them." `manifest.plugin.settings` stays open, names PAGT-07 in place of PMNF-05, and gets the note "A `settings.json` with no honored key has no effect and needs no `--partial`."
- **Watch:** the gate refuses `manifest.plugin.settings` and `manifest.plugin.binaries` as shipped while the two kinds stand in `UNSUPPORTED_COMPONENT_KINDS`. A plugin that was installed with `--partial` only for such a file loses the mark at its next update or reinstall.
- **PROJECT.md:** the rows D-CPL5-10 and D-CPL5-11. **Documents:** `docs/prd/pi-claude-marketplace-prd.md` (92, 1076), `docs/output-catalog.md`, `CHANGELOG.md`, `.planning/codebase/STRUCTURE.md`.
- **Takes over:** `displayText` (05-06). **Gives:** `readPluginSettings` and `HonoredSettings` for Phase 16. **Research:** part B, sections 5, 6, and 8.

### 05-18: `engines` refuses an install that does not fit

- **Task 1 (tracer): an install is refused.** `CLAUDE_CODE_VERSION` in `E/domain/claude-code-version.ts`, `engineMisfit` in `E/domain/engine-range.ts`, `EngineRangeError` and `EngineMisfit` in `E/shared/errors.ts` (part C puts the type into `domain`, but `shared` may not import from there). `preflightInstallResolve` in `E/orchestrators/plugin/install-outcome.ts` (800) asks after its gate, so an import, `apply`, `reset`, `enable`, and each dependency ask too. Row: `(failed) {engines mismatch}` with the cause `"tool" 2.0.0 needs Claude Code >=2.1.400. This extension follows Claude Code 2.1.358. Update pi-claude-marketplace.` When the range lies below the version, the last sentence is `A newer version of the plugin may fit.` There is no flag that installs anyway.
- **Task 2: how a range is read, and the gate.** Only the own key `claude-code` of an object counts, with a text that is not blank, has at most 4,096 characters, and is a valid range. Everything else counts as absent. `plugin.json` counts before the entry, and when its range counts as absent, the range of the entry counts. The shown version and range are cleaned, and the range is cut to 200 characters. `check:parity` compares the constant with `claudeCode` in `scripts/claude-code-release.json`.
- **Task 3: a local folder and `info`.** A plugin of a marketplace in a local folder installs with a note on its row, at severity info, and so does a dependency from there. `info` shows the range when it does not fit, also for an installed plugin, which keeps running. `list` marks nothing. Then documents.
- **Watch:** an `enable` must still work after a downgrade of this extension, so the check leaves out the release that the record holds. For a git source that is the recorded commit. A path source has no commit in its record, and an `enable` writes the copy that the marketplace holds now, so it is asked when that copy has another version. Each preview (`previewInstall`, 1011) passes through the same function.
- **Source:** also `install.messaging.ts`, `info.ts`, `E/shared/notify-reasons.ts`, `E/shared/notification-types.ts`, `scripts/parity-evidence.mjs`, `scripts/check-parity-ledger.mjs`.
- **Tests:** the test file of each source, and the three tests of fact 8 for the new reason.
- **Scenarios** in the new file `features/plugin/engine-range.feature`: "Installing a plugin whose engines ask for a newer Claude Code release is refused and names the range and the way out", "Installing a plugin whose engines end below the followed release says that a newer version of the plugin may fit", "Installing a plugin takes the range of its plugin.json over the range of its entry", "A plugin from a local folder installs with a note about its engines", "`info` of an installed plugin whose engines no longer fit says so, and the plugin keeps working after a reload".
- **Ledger:** no row closes before 05-19. **PROJECT.md:** the row D-CPL5-06, without its network part.
- **Documents:** `docs/output-catalog.md`, `docs/json-output.md`, `docs/dependency-resolution.md`, `CHANGELOG.md`, `.agents/skills/claude-code-compat-research/SKILL.md` (127) and the header of `scripts/check-claude-code-release.mjs` (19), which say how a new release is read, `.planning/codebase/STACK.md`, `.planning/codebase/STRUCTURE.md`.
- **Takes over:** `PluginInstalledMessage.cause`, `appendCause` (05-13), `displayText` (05-06). **Gives:** `CLAUDE_CODE_VERSION`, `engineMisfit`, `EngineMisfit`, `EngineRangeError`, the reason `engines mismatch`. **Assumption to name (PMNF-03):** a range that cannot be read counts as absent, as observed. **Research:** part C, sections 1 and 3.

### 05-19: An update leaves a release whose `engines` do not fit

- **Task 1 (tracer): an update is skipped.** `preparePluginUpdate` in `E/orchestrators/plugin/update-preflight.ts` (1200) asks whenever the version or the commit differs from the record. The plugin stays as it is, and the row is `(skipped) {engines mismatch}` with the cause of 05-18. An update from a local folder is made, and its row has the note.
- **Task 2: the other commands.** A `reinstall` asks too when the marketplace offers another release by now (REI-04), or it would be a way around the refusal. A run that writes the recorded release again does not ask. `pending`, a load, `apply`, and the background update pass the version over and say nothing (`recordMove` in `E/orchestrators/reconcile/convergence.ts`, 472).
- **Task 3: a pinned commit that is not on disk.** Nobody can read its range offline when only its own `plugin.json` names one, so `pending` lists it once. The run that judges it writes the commit into `heldSha` (05-12) and `CLAUDE_CODE_VERSION` into a second new field, `heldFor`, and removes the copy as 05-12 does. `coldGitOffer` (367) looks there first and gives no offer while `heldFor` is absent or names the same release, so a later version of this extension asks again. Then ledger and documents.
- **Watch:** the sentence stands in the `notes` of the skipped answer. `constraintCauseFor` and `skippedRowFromOutcome` show `notes` only for the reason `dependents constrain` today (fact 6). `judgeDependencyMove` (`E/orchestrators/plugin/dependency-move.ts`, 225) takes `notes` as its refusal, so an install or an update that needs a newer dependency is refused with the same sentence. The write of `heldSha` that 05-12 added, for a commit with the same version, removes `heldFor` from this plan on.
- **Source:** also `update-row.ts`, `reinstall.messaging.ts`, `E/persistence/state-io.ts`, `E/orchestrators/types.ts`, `E/orchestrators/reconcile/apply.ts`.
- **Tests:** the test file of each source.
- **Scenarios** in `features/plugin/engine-range.feature`: "Updating a plugin whose newest release does not fit leaves it in place and says why", "Reinstalling a plugin whose marketplace now offers a release that does not fit leaves it in place and says why", "Loading and `pending` list no move to a version whose engines do not fit", "Apply that judged a pinned commit whose engines do not fit lists it no more". In `features/marketplace/background-update.feature`: "The background update passes over a version whose engines do not fit".
- **Ledger:** `manifest.plugin.engines` and `marketplace.entry.engines` become shipped-with-limit: "An installed plugin whose range no longer fits keeps running, and `info` says so. Claude Code does not load it." (PLDG-09).
- **PROJECT.md:** the row D-CPL5-06 is extended: a reinstall asks too, and the record keeps the judged commit. **Documents:** `docs/output-catalog.md`, `docs/dependency-resolution.md`, `CHANGELOG.md`.
- **Takes over:** `CLAUDE_CODE_VERSION`, `engineMisfit`, `EngineRangeError`, the reason `engines mismatch` (05-18), `appendCause` (05-13), `heldSha` (05-12). **Research:** part C, section 1. Its sentence on the reinstall ("It puts the same version back") holds only for `REMATERIALIZE_MATERIALIZATION`.

### 05-20: An install takes the newest release that fits

- **Task 1 (tracer): a plugin of a git marketplace.** It has two commits. The first one holds only text: the network part of the row D-CPL5-06, and the lists of NFR-5 in `AGENTS.md` and `.planning/PROJECT.md` (about 2409): "a tag read of the repository of a plugin or dependency whose newest release does not support the Claude Code release that this extension follows, and the download of the earlier releases it tries, at most five, in the commands that install, reinstall, or update only (D-CPL5-06)". The second one holds the search for the plugin that the user names: new module `E/orchestrators/plugin/engine-release-search.ts`, called in `resolveCascade` of `install-cascade.ts` (1628).
- **How it searches:** the tags `<entry name>--v<version>`, the five highest at most, no pre-release, and only below the version that does not fit. The range of the entry also holds for an earlier release that names none. No search for a source with a `ref` or a `sha`, a relative path in a marketplace that was added with a ref, a hosted catalog, or the plugin directory. An unreadable list of tags gives the refusal with the range, and no git error.
- **Task 2: dependencies.** Each member of the closure is searched inside the range that is asked for. After a member changed its release, the closure is walked again, because the earlier release has its own dependencies. A required dependency refuses the plugin only when none of its tried releases fits, and the row names it.
- **Task 3: the row** says that this is the newest release that works and which range the newer one has. Then documents.
- **Watch:** two previews of the root run before the cascade and must let `EngineRangeError` pass: `prepareRootDeclarationPreview` (`install-flow-ledger.ts`, about 346) and `previewInstallDependencyPlanRoot` (`install-flow-dependency-ledger.ts:516`). An error of the search that is no misfit leaves the member as it is, so that today's rows stay. The new module takes the tag read and the clone as arguments and stays outside `NETWORK_SEAMS`. Scenarios that count requests to the git host can change, because a member is downloaded earlier.
- **Source:** also `install-outcome.ts`, `install-cascade.messaging.ts`, `install.messaging.ts`, `E/domain/engine-range.ts`.
- **Tests:** the test file of each source.
- **Scenarios** in `features/plugin/engine-range.feature`: "Installing a plugin from a git marketplace takes the newest release whose engines fit", "Installing a plugin whose five highest releases do not fit is refused", "Installing a plugin whose source names a ref is refused without a tag read", "Installing a plugin whose required dependency has no release that fits is refused, and names the dependency", "Installing a plugin takes an earlier release of its dependency that fits", "Installing a plugin whose dependency falls back installs what the earlier release needs", "Installing a plugin while the git host fails the tag listing names the engines and no git error".
- **Ledger:** `plugin.behavior.release-whose-engines-do-not-fit` stays open until 05-21. **Documents:** `docs/dependency-resolution.md`, `docs/output-catalog.md`, `CHANGELOG.md`, `.planning/codebase/STRUCTURE.md`.
- **Takes over:** `CLAUDE_CODE_VERSION`, `engineMisfit`, `EngineMisfit`, `EngineRangeError`, the reason `engines mismatch` (05-18), `PluginInstalledMessage.cause`, `appendCause` (05-13). **Gives:** `PassedOverRelease`, `earlierReleaseNote`, `passedOver` on a cascade member. **Research:** part C, section 2 and "`engines`".

### 05-21: An update takes an earlier release that fits and is newer

- **Task 1 (tracer): one plugin.** `preparePluginUpdate` in `update-preflight.ts` (1200) goes on with an upper bound below the version that does not fit, beside `excludedVersions` of `E/orchestrators/plugin/constraint-fold.ts` (310). Five tries at most. The row of the update carries `earlierReleaseNote`.
- **Task 2: never down.** When no earlier release is newer than the installed one, the plugin stays, and the row is `(skipped) {engines mismatch}` with the range. A `reinstall` searches in the same way and may end at the recorded release, which it writes again. Without that, a plugin that was installed at an earlier release could never be reinstalled. The new dependencies of an update go through the cascade of 05-20. `pending`, a load, `apply`'s moves, and the background update search nothing. Then ledger and documents.
- **Watch:** the search runs only where the policy has `searchReleaseTags`, which the moves of `apply` do not have. The background pass runs the code of `marketplace update`, so it needs a switch of its own. The loop ends when the verdict has no pin, because a path source then falls back to the copy that does not fit. With no dependent the verdict has no holder, so its sentence must not become a cause line. The search stands in front of the check of `expectVersion`, so that a dependency that an update moves takes the release that its plan judged. A chosen tag that equals the record compares as `unchanged`, and that answer becomes `skipped` with the engine reason. `preparePluginUpdate` stands near the complexity limit, so the loop is a function of its own.
- **Source:** also `update-flow.ts`, `update-row.ts`, `reinstall.messaging.ts`, `E/orchestrators/types.ts`, `E/orchestrators/marketplace/background-pass.ts`.
- **Tests:** the test file of each source.
- **Scenarios** in `features/plugin/engine-range.feature`: "Updating a plugin takes an earlier release that fits and is newer", "Updating a plugin never moves it down to an earlier release that fits", "Reinstalling a plugin that was installed at an earlier release writes that release again".
- **Ledger:** `plugin.behavior.release-whose-engines-do-not-fit` becomes shipped, with scenarios of 05-20 and of this plan. **PROJECT.md:** the row D-CPL5-06 is extended. **Documents:** `docs/dependency-resolution.md`, `docs/output-catalog.md`, `CHANGELOG.md`.
- **Takes over:** `engineMisfit`, `EngineRangeError`, the reason `engines mismatch` (05-18), `PassedOverRelease`, `earlierReleaseNote` (05-20), `appendCause` (05-13), `carriesPrefix` (05-10), and the rules of 05-12 and 05-19 in the same function. **Research:** part C, section 2.

### 05-22: Optional dependencies come with an install, an import, `apply`, and `reset`

- **Task 1 (tracer): one optional dependency of one install.** A tolerant parser in `E/domain/dependencies.ts` drops a bad item alone, and a name in both lists is required. `parseOwnManifest` in `E/orchestrators/plugin/dependency-declaration-read.ts` (233) returns `optionalDependencies` too, from `plugin.json` only. New module `E/orchestrators/plugin/optional-dependencies.ts` with `installOptionalDependencies`. `install-flow-ledger.ts` calls it in the arms `"promoted"` (about 1303) and `"installed"` (about 1372), after the lock is released and before the one notification. Each one is installed on its own by the code that installs one missing dependency (MISS-01), and it is recorded as a dependency.
- **Task 2: the cases.** One that cannot be installed is left out: a `skipped` row with a reason that exists, `engines mismatch` included, and its cause, and the result is a warning. One that is installed already stays as it is, also when it is off, and gets no row. One whose key says `enabled: false` in the config is left out, and the row of the declaring plugin says: `left out: helper@tools, uninstalled or turned off earlier; install it by name to get it back`. That is the user's own choice and no warning. The optional dependencies of a dependency come too, and a set of visited keys ends a circle. One with `defaultEnabled: false` lands off (`applyDefaultEnabled`). Import, `apply`, and the rebuild of `reset` get all this from the same call. A dependency that MISS-01 installs is a parent too.
- **Task 3: `prune` and `pending`.** `prune` and `uninstall --prune` keep an optional dependency while an installed plugin lists it. They read a second index in `dependency-index.ts`. No other reader sees an optional one: not the load verdict, `pending`, the ranges that hold an update, the guard of `disable`, or the dependents of `uninstall`. A load installs nothing. Then documents.
- **Watch:** `optional-dependencies.ts` takes the install as an argument, because BLOCK C keeps the ledgers apart, and it stays outside `NETWORK_SEAMS`. An error in it never escapes. A held lock leaves out only that dependency. A `skipped` row is new among the rows of a dependency: `E/orchestrators/import/execute.ts:1309` and `apply.ts:601` count each row that is not `failed` as a change today. When the undo of a failed one could not finish, its row is `failed` and lists the undo steps, as today (REC-06). The notices and warnings of each installed one travel with the rows.
- **Source:** also `install-flow-dependency-ledger.ts` (323 to 344), `E/orchestrators/types.ts` (375), `install-cascade.messaging.ts`, `install-flow-results.ts`, `prune.ts`, `uninstall.ts`, `E/orchestrators/import/execute.ts`, `E/orchestrators/reconcile/apply.ts`.
- **Tests:** the test file of each source.
- **Scenarios** in the new file `features/plugin/optional-dependencies.feature`: "Installing a plugin installs its optional dependencies after it", "Installing a plugin whose optional dependency cannot be installed keeps the plugin and names the dependency", "Installing a plugin leaves out an optional dependency that the config turns off", "Applying a config, importing, and resetting install optional dependencies", "A missing optional dependency is no pending change", "Pruning keeps an optional dependency while a plugin lists it, and removes it afterwards", "A disabled optional dependency does not turn its plugin off", "Installing a plugin installs an optional dependency that is off by default turned off", "Installing a plugin installs the optional dependencies of its dependencies".
- **Ledger:** `manifest.plugin.optionalDependencies` stays open until 05-23. **PROJECT.md:** the row D-CPL5-07. **Documents:** `docs/dependency-resolution.md`, `docs/output-catalog.md`, `CHANGELOG.md`, `.planning/codebase/STRUCTURE.md`, `.planning/codebase/ARCHITECTURE.md`.
- **Takes over:** `PluginInstalledMessage.cause`, `appendCause` (05-13), `EngineRangeError`, the reason `engines mismatch` (05-18), and the search of 05-20, which a dependency gets through the cascade with its note. **Gives:** `installOptionalDependencies`, `OptionalDependencyArgs`, `OptionalDependencyRows`, `UpdateDependencyRow` with a `skipped` row, `buildOptionalHolderIndex`. **Research:** part C, section 4.

### 05-23: Update and enable, and the memory of a removed one

- **Task 1 (tracer): an update installs an optional dependency that the new version lists.** `materializeLatestVersion` in `materialize-latest.ts` calls the step after the swap, through an argument beside `settleDependencies` (`update-swap.ts:298`, bound in `update-flow.ts`, about 1774). The background update and the moves of `apply` get it too. `/claude:plugin enable` installs a missing one (`enable-disable.ts`, about 2796), so `createEnableOperation` in `operations.ts` also takes the completion cache, and `EnableCascadeMemberRow` takes every row of 05-22. An enable that `apply` makes installs none, and neither does a reinstall.
- **Task 2: the memory.** `uninstall` of a plugin that an installed plugin lists as optional, one that is off included, writes `"<plugin>@<marketplace>": { "enabled": false }` into the file that the command writes (`uninstall.ts`, about 1685, through `writeAdoptingConfigEntries` in `E/orchestrators/plugin/shared.ts:1125`). The write also declares the marketplace when the file lacks it. When the marketplace cannot be declared there, the plugin is uninstalled with today's delete, and the row says that it can come back. An uninstall that `apply` makes writes nothing. The next install or update of the declaring plugin reads the key and leaves the dependency out, with the sentence of 05-22.
- **Task 3: a typed install writes `true` over `false`** (`install-flow-ledger.ts`, 1042 to 1070), in each file that says `false`, through `overwriteDisabledEntry` (`shared.ts:1190`). This amends DFEN-05 for the typed command only. Import, `apply`, and `reset` cannot reach that branch. Then ledger and documents.
- **Containment (Proof d):** both writes go to `claude-plugins.json` and `claude-plugins.local.json` of the scope through the writers of `E/persistence/config-write-back.ts`.
- **Tests:** the test file of each source. Changed: `install-flow-ledger.test.ts` 2221 to 2389 (DFEN-08).
- **Scenarios** in `features/plugin/optional-dependencies.feature`: "Updating a plugin installs an optional dependency that its new version lists", "Uninstalling an optional dependency writes it as off, and the next update of its plugin leaves it out", "Installing a removed optional dependency by name brings it back enabled", "Installing a plugin by name that the config turns off writes `true` in each file that says `false`", "Enabling a plugin installs an optional dependency that is missing".
- **Ledger:** `manifest.plugin.optionalDependencies` becomes shipped-with-limit, two limits with PLDG-09: a plugin that the user uninstalled before any installed plugin listed it is not remembered, and `reset` installs a removed one again, turned off.
- **PROJECT.md:** the row D-CPL5-07 is extended and amends DFEN-05. **Documents:** `docs/dependency-resolution.md`, `docs/plugin-enablement.md` (an import keeps the `false`), `docs/output-catalog.md`, `CHANGELOG.md`.
- **Takes over:** `installOptionalDependencies`, `OptionalDependencyArgs`, `OptionalDependencyRows`, `UpdateDependencyRow`, `buildOptionalHolderIndex` (05-22), `PluginInstalledMessage.cause`, `appendCause` (05-13). **Research:** part C, section 5.

### 05-24: The commands say what the catalog says about a name

- **Task 1 (tracer): an install under the old name.** New module `E/domain/catalog-renames.ts` with `catalogFate`. The shape `not-in-manifest` of `PluginShapeError` gets `renamedTo?: string`. The install fails with `{not in manifest}` as today, and its cause names the new name.
- **Task 2: the other commands.** `update` stays `(skipped)` and gains the cause (`triageUpdateMembership`, `update-preflight.ts:787`). `list` shows `Renamed to "<new>" in the "<marketplace>" marketplace` or `Removed from the "<marketplace>" marketplace` in the `cause` of the row, which is `installed`, `partially-installed`, or `disabled` for such a plugin, and `info` shows the same sentence (`buildStateOnlyInstalledRow`, about 1596, and the failed row, about 1609). The warning of a load (`E/orchestrators/reconcile/delisted-plugins.ts:250`) says it too.
- **Task 3:** documents and fixtures. Nothing moves in this plan.
- **Rules of `catalogFate`:** a listed name is always `listed`, also when `renames` holds it. A chain is followed with own keys only and a set of visited names. It must end at `null` or at a listed name that `assertSafeName` takes, else the answer is `unknown`. A dropped plugin with no `forceRemoveDeletedPlugins` keeps running with today's warning (DLS-D1). A catalog that left out an entry never answers `force-removed`.
- **Source:** also `E/domain/manifest.ts` (both fields in the schema), `E/shared/errors.ts`, `install.messaging.ts`, `update-row.ts`, `list-installed-row.ts`, `info.ts`.
- **Tests:** the test file of each source.
- **Scenarios** in the new file `features/plugin/catalog-renames.feature`: "Installing or updating a plugin under its old name names the new one", "List and info say what the catalog says about a renamed and a dropped plugin".
- **Ledger:** no row closes. **PROJECT.md:** the row D-CPL5-09. **Documents:** `docs/output-catalog.md`, `CHANGELOG.md`, `.planning/codebase/STRUCTURE.md`.
- **Takes over:** `leftOutEntries` (05-05), `PluginInstalledMessage.cause` (05-13). **Gives:** `CatalogFate`, `catalogFate`. **Research:** part C, sections 6 and 7.

### 05-25: `apply` removes a plugin that the catalog removed or dropped by force

- **Task 1 (tracer): a name that maps to `null`.** New module `E/orchestrators/reconcile/catalog-changes.ts`: `planCatalogChanges` computes the changes offline from the merged config, the records, and the cached catalogs, and `applyCatalogChanges` gives the config that the plan reads. `readScopeLocked` in `read-pass.ts` (about 309) calls it. `apply` drops the key in each config file of the scope that holds it, then uninstalls with `keepData`, which `applyOnePluginUninstall` (`apply.ts:462`) learns. The row: `(uninstalled) {removed from marketplace}` at severity info.
- **Task 2: `pending` and a load** list the same change and write nothing. The load shares the read of task 1. `pending.ts` reads the config itself (397), so it calls both functions too. `PluginWillUninstallMessage` gets `cause`. The planner stays pure: the config is changed before it runs.
- **Task 3: `forceRemoveDeletedPlugins`.** Only a plugin that a config file names is removed. An entry that was refused is listed, so it never counts as dropped. A catalog that left out an entry removes nothing by force. A catalog that cannot be read changes nothing. Then ledger and documents.
- **Watch:** the stop of D-NBC-06 (no config file) is judged on the config as written, before the change. The flag counts only as `true`.
- **Source:** also `E/orchestrators/reconcile/types.ts`, `pending.ts` (about 397), `notify.ts`, `E/shared/notification-types.ts`, `notification-resolve.ts`, `notify-reasons.ts`.
- **Tests:** the test file of each source, the three tests of fact 8, `test/architecture/reconcile-planner-purity.test.ts` with no change.
- **Scenarios** in `features/plugin/catalog-renames.feature`: "Applying a rename to null uninstalls the plugin and drops its key", "Applying removes a plugin that a marketplace with forceRemoveDeletedPlugins dropped, and keeps its data folder", "A plugin whose catalog entry cannot be read is not removed", "Loading and `pending` list a removal and change nothing".
- **Ledger:** `marketplace.field.forceRemoveDeletedPlugins` becomes shipped-with-limit (PLDG-09): a session start lists the removal and `/claude:plugin apply` makes it, and a dependency that no config file names stays until `prune`.
- **PROJECT.md:** the row D-CPL5-09 is extended. **Documents:** `docs/output-catalog.md`, `docs/json-output.md`, `CHANGELOG.md`, `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/STRUCTURE.md`.
- **Takes over:** `CatalogFate`, `catalogFate` (05-24), `leftOutEntries` (05-05). **Gives:** `CatalogChange`, `planCatalogChanges`, `applyCatalogChanges`, `keepData` on a planned uninstall, `PluginWillUninstallMessage.cause`, the reason `removed from marketplace`. **Research:** part C, section 7 and "Renames and removals".

### 05-26: `apply` moves a renamed plugin to its new name

- **Task 1 (tracer): one plugin that is on.** The order: try the new plugin out with `previewInstall` and its option `replaces`, replace the key in each config file with its value, uninstall the old plugin with its data folder kept, install the new one. `replaces` makes the preview leave out the names of the old plugin, because the two often have the same components (`E/bridges/agents/target-check.ts:30`, `assertWorkflowNamesFree` in `install-outcome.ts:1065`). When the preview fails, there is one failed row, and the old plugin and its key stay. Rows: `(uninstalled) {renamed}` with the cause `renamed to "new" in the marketplace "m"`, then `(installed)`, at severity info.
- **Task 2: the cases.** A chain of renames goes to its last name. When the config holds the new key already, the old key goes, and the new plugin stays as it is. The base file and the local file are both written. A chain with no usable end changes nothing. A plugin that no config file names does not move.
- **Task 3: `pending` and a load** list the move and change nothing. Then documents.
- **Containment (Proof d):** the key is replaced under the scope's lock, after both files are read again, in `claude-plugins.json` and `claude-plugins.local.json` only.
- **Source:** `E/orchestrators/reconcile/catalog-changes.ts`, `apply.ts` (`applyPlan`, 1395), `pending.ts`, `notify.ts`, `E/persistence/config-write-back.ts` (`renamePluginConfigEntry`), `install-outcome.ts` (1011), `E/shared/notify-reasons.ts`, `notification-types.ts`.
- **Tests:** the test file of each source and the three tests of fact 8.
- **Scenarios** in `features/plugin/catalog-renames.feature`: "Applying moves a renamed plugin to its new name and keeps the old data folder", "Loading and `pending` list the move and change nothing", "Applying follows a chain of renames", "Applying a rename whose chain does not end at a listed plugin changes nothing", "Applying a rename that cannot install the new plugin keeps the old one", "Applying a rename replaces the key in both config files of a project".
- **Ledger:** `marketplace.field.renames` stays open until 05-27. **PROJECT.md:** the row D-CPL5-09 is extended, rated costly. **Documents:** `docs/output-catalog.md`, `docs/plugin-enablement.md`, `CHANGELOG.md`.
- **Takes over:** `CatalogFate`, `catalogFate` (05-24), `CatalogChange`, `planCatalogChanges`, `applyCatalogChanges`, `keepData`, `PluginWillUninstallMessage.cause` (05-25), `manifestName` of the resolver (05-07). **Gives:** `replaces`, `renamePluginConfigEntry`, the reason `renamed`. **Research:** part C, section 6.
- **Reversibility:** costly, on task 1. `apply` rewrites config files, a project's shared file among them.

### 05-27: The other cases of a rename

- **Task 1 (tracer): a plugin that is off.** The new plugin is installed and stays off, through the code for a plugin that the config turns off (`honorDeclaredDisabled`, `apply.ts`, about 666, and `applyDeclaredDisabledInstalls`, 800).
- **Task 2: one that is still needed, and an automatic apply.** When an enabled plugin of the scope needs the plugin under its old name, nothing moves, and the warning names that plugin (`neededBy`). An automatic apply makes the move at the start of a session.
- **Task 3: `reset`.** The rebuild (`createRebuildScopePass`, `apply.ts:2645`) computes the changes again after it added the marketplaces, because reset deleted the cached catalogs. An `apply` that adds a marketplace does the same. The rebuild writes the new key into the config, or drops the key of a name that maps to `null`, and the row says why. That amends D-NBC-04 and RST-07. Then ledger and documents.
- **Tests:** `catalog-changes.test.ts`, `apply.test.ts`, `test/orchestrators/reset/reset.test.ts`, `test/orchestrators/reconcile/load.test.ts`.
- **Scenarios:** `features/plugin/catalog-renames.feature`: "Applying keeps a renamed plugin that an enabled plugin needs, and names that plugin", "Applying a rename of a disabled plugin installs the new one disabled", "Resetting installs a renamed plugin under its new name"; `features/plugin/autoapply.feature`: "A load with autoapply moves a renamed plugin to its new name".
- **Ledger:** `marketplace.field.renames` becomes shipped-with-limit (PLDG-09): a session start lists the move and `/claude:plugin apply` makes it, and a plugin that an enabled plugin still needs under its old name stays. After this plan no row and no limit names PMNF-01 to PMNF-07 or PHRN-06.
- **PROJECT.md:** the row D-CPL5-09 is extended and amends D-NBC-04 and RST-07. **Documents:** `docs/output-catalog.md`, `docs/plugin-enablement.md`, `CHANGELOG.md`, `.planning/codebase/ARCHITECTURE.md` (apply and reset).
- **Takes over:** `CatalogChange` with `neededBy`, `planCatalogChanges`, `applyCatalogChanges`, `keepData`, `PluginWillUninstallMessage.cause`, the reason `removed from marketplace` (05-25), `replaces`, `renamePluginConfigEntry`, the reason `renamed` (05-26). **Research:** part C, section 6 and "Renames and removals".

## Shared symbols

Every new symbol that more than one plan uses. An author copies the form from here. When a form turns out to be wrong, the plan that creates the symbol changes this table too.

| Symbol | Exact form | Home | Created by | Used by |
| --- | --- | --- | --- | --- |
| `entryFault` | `export function entryFault(entry: Readonly<Record<string, unknown>>): string \| undefined`, answers `<field>: <rule>` and never a value of the author | `E/domain/components/plugin.ts` | 05-02 | 05-04 |
| `manifestFault` | `export function manifestFault(manifest: Readonly<Record<string, unknown>>): string \| undefined`, the same form | `E/domain/components/plugin.ts` | 05-03 | 05-04 |
| `ENTRY_FAULT` | `export const ENTRY_FAULT: unique symbol`, a key that no JSON text can hold | `E/domain/manifest.ts` | 05-02 | 05-05 |
| `leftOutEntries` | `readonly leftOutEntries: number` on `MarketplaceManifestDocument` | `E/domain/manifest.ts` | 05-05 | 05-06, 05-24, 05-25 |
| `ENTRY_MALFORMED_NOTE` | `= "malformed marketplace entry"`, read as `invalid manifest`; the note is `<constant>: <fault>` | `E/shared/probe-classifiers.ts` | 05-02 | 05-04 |
| `MANIFEST_MALFORMED_NOTE` | `= "malformed plugin.json"`, read as `invalid manifest`, same form | `E/shared/probe-classifiers.ts` | 05-03 | 05-04 |
| `MANIFEST_UNPARSEABLE_NOTE` | `= "plugin.json is not valid JSON"`, read as `unparseable`, which `ResolverNoteReason` gains | `E/shared/probe-classifiers.ts` | 05-03 | 05-15 |
| `PluginUnavailableMessage.cause` | `readonly cause?: Error` | `E/shared/notification-types.ts` | 05-02 | 05-03 |
| `PluginInstalledMessage.cause` | `readonly cause?: Error` | `E/shared/notification-types.ts` | 05-13 | 05-18, 05-20, 05-22, 05-23, 05-24 |
| `PluginWillUninstallMessage.cause` | `readonly cause?: Error` | `E/shared/notification-types.ts` | 05-25 | 05-26, 05-27 |
| `refusedNameCharacter` | `export function refusedNameCharacter(name: string): string \| undefined`, answers the code point of the first space, control character, or direction character, such as `U+202E` | `E/domain/name.ts` | 05-03 | 05-05 |
| `manifestNameRefusal` | `export function manifestNameRefusal(name: unknown): string \| undefined`, answers the broken rule and never the name | `E/domain/name.ts` | 05-03 | 05-07 |
| `componentPrefix` | `export function componentPrefix(entryName: string, holder: { readonly manifestName?: string \| undefined }): string` | `E/domain/name.ts` | 05-07 | 05-08, 05-09, 05-10, 05-11, 05-13, 05-15 |
| `manifestName`, the resolver's answer | `manifestName: Type.TOptional<Type.TString>` on the installable and the partially available arm, set only when it differs from the entry name | `E/domain/resolver-types.ts` | 05-07 | 05-08, 05-09, 05-10, 05-11, 05-15, 05-26 |
| `manifestName`, the record | `manifestName: Type.Optional(Type.String())` in `PLUGIN_INSTALL_RECORD_SCHEMA`; no field means the entry name | `E/persistence/state-io.ts` | 05-07 | 05-09, 05-10, 05-11, 05-13, 05-15 |
| `declaredName` | `declaredName: Type.Optional(Type.String())` in the row of the agents index, always written | `E/persistence/agents-index-schema.ts` | 05-08 | 05-10 |
| `prefix` | `readonly prefix: string` on `StageAgentsInput` (05-08) and on `StageMcpInput` (05-09); the other stages take it from `resolved` | `E/bridges/agents/types.ts`, `E/bridges/mcp/types.ts` | 05-08, 05-09 | 05-09 |
| `previousPrefix` | `readonly previousPrefix?: string \| undefined` on `StageMcpInput` | `E/bridges/mcp/types.ts` | 05-09 | 05-10 |
| `ComponentNames` | `export interface ComponentNames { readonly from: string; readonly to: string }`. The field is `readonly componentNames?: ComponentNames` on the rows `updated`, `reinstalled`, `partially-installed`, `installed`, and `will update`, and on `Offer`, `PlannedMove`, and `RevisionMove`. It is not called `renamed`, because that is a reason of 05-26 | `E/shared/notification-types.ts` | 05-10 | 05-11 |
| `carriesPrefix` | `export function carriesPrefix(record: PluginInstallRecord, entryName: string, candidate: { readonly manifestName?: string \| undefined }): boolean` | `E/orchestrators/plugin/shared.ts` | 05-10 | 05-11, 05-12, 05-21 |
| `heldSha` | `heldSha: Type.Optional(Type.String())` in `PLUGIN_INSTALL_RECORD_SCHEMA`: the commit that a run judged and did not take | `E/persistence/state-io.ts` | 05-12 | 05-19 |
| `appendCause` | `export function appendCause(cause: Error \| undefined, note: string): Error`, puts `note` at the end of the chain | `E/orchestrators/plugin/update-row.ts` | 05-13 | 05-18, 05-19, 05-20, 05-21, 05-22, 05-23 |
| `displayText` | `export function displayText(text: string, limit?: number): string`, the limit counts code points | `E/shared/display-text.ts` | 05-06 | 05-14, 05-15, 05-16, 05-17, 05-18 |
| `displayLink` | `export function displayLink(text: string): string \| undefined` | `E/shared/display-text.ts` | 05-06 | 05-15, 05-16 |
| `PluginDisplay` | `export interface PluginDisplay { readonly displayName?: string; readonly description?: string; readonly license?: string; readonly homepage?: string; readonly repository?: string; readonly category?: string; readonly author?: { readonly name: string; readonly email?: string; readonly url?: string }; readonly keywords?: readonly string[]; readonly tags?: readonly string[] }` | `E/domain/plugin-display.ts` | 05-14 | 05-15, 05-16 |
| `pluginDisplay` | `export function pluginDisplay(entry: Readonly<Record<string, unknown>> \| undefined, manifest: Readonly<Record<string, unknown>> \| undefined): PluginDisplay`, raw text that the caller cleans | `E/domain/plugin-display.ts` | 05-14 | 05-15, 05-16 |
| `displayName` on a row | `readonly displayName?: string` on the rows that `list`, `search`, and `browse` read | `E/shared/notification-types.ts` | 05-14 | 05-16 |
| `readPluginSettings` | `export async function readPluginSettings(boundary: ManifestBoundary, manifest: Readonly<Record<string, unknown>> \| null, readText: (path: string) => Promise<string>): Promise<HonoredSettings \| undefined>` | `E/domain/plugin-settings.ts` | 05-17 | Phase 16 (PAGT-07) |
| `HonoredSettings` | `export interface HonoredSettings { readonly agent?: string; readonly subagentStatusLine?: { readonly type: "command"; readonly command: string } }` | `E/domain/plugin-settings.ts` | 05-17 | Phase 16 (PAGT-07) |
| `CLAUDE_CODE_VERSION` | `export const CLAUDE_CODE_VERSION = "2.1.358"`, equal to `claudeCode` in `scripts/claude-code-release.json` | `E/domain/claude-code-version.ts` | 05-18 | 05-19, 05-20 |
| `EngineMisfit` | `export interface EngineMisfit { readonly range: string; readonly needsNewer: boolean }`; `range` is cleaned and cut for display | `E/shared/errors.ts` | 05-18 | 05-20 |
| `engineMisfit` | `export function engineMisfit(manifestEngines: unknown, entryEngines: unknown, version?: string): EngineMisfit \| undefined` | `E/domain/engine-range.ts` | 05-18 | 05-19, 05-20, 05-21 |
| `EngineRangeError` | `export class EngineRangeError extends Error` with `readonly plugin: string`, `readonly version: string \| undefined`, `readonly misfit: EngineMisfit` | `E/shared/errors.ts` | 05-18 | 05-19, 05-20, 05-21, 05-22 |
| `PassedOverRelease` | `export interface PassedOverRelease { readonly version: string; readonly misfit: EngineMisfit }`. The field is `readonly passedOver?: PassedOverRelease` on `CascadeMemberOutcome` and on the outcome of an update | `E/domain/engine-range.ts` | 05-20 | 05-21 |
| `earlierReleaseNote` | `export function earlierReleaseNote(installedVersion: string, passedOver: PassedOverRelease): string`, answers `1.1.0 is the newest release that works with Claude Code 2.1.358. Release 2.0.0 needs Claude Code >=2.1.400.` | `E/domain/engine-range.ts` | 05-20 | 05-21 |
| `installOptionalDependencies` | `export async function installOptionalDependencies(args: OptionalDependencyArgs): Promise<OptionalDependencyRows>`, never throws | `E/orchestrators/plugin/optional-dependencies.ts` | 05-22 | 05-23 |
| `OptionalDependencyArgs` | `{ readonly parents: readonly string[]; readonly install: (options: InstallMissingDependencyOptions) => Promise<InstallMissingDependencyOutcome>; readonly shared: Omit<InstallMissingDependencyOptions, "marketplace" \| "plugin" \| "ranges" \| "requiredBy" \| "declarers" \| "requirers" \| "applyDefaultEnabled"> }`; `parents` are the keys `<plugin>@<marketplace>` that this run installed, updated, or enabled | `E/orchestrators/plugin/optional-dependencies.ts` | 05-22 | 05-23 |
| `OptionalDependencyRows` | `{ readonly rows: readonly UpdateDependencyRow[]; readonly declined: readonly { readonly key: string; readonly declarer: string }[]; readonly postCommitWarnings?: readonly string[]; readonly mcpConfigNotices?: readonly McpConfigNotice[]; readonly stagingDiagnostics?: readonly DependencyStagingDiagnostic[] }`. `rows` are finished rows, first the installed ones and then the ones left out. `declined` are the keys that the config turns off. The last two fields have the form of `UpdateDependencySettlement` | `E/orchestrators/plugin/optional-dependencies.ts` | 05-22 | 05-23 |
| `UpdateDependencyRow` | the union that exists, and `PluginUpdateSkippedMessage` beside it, which is a `skipped` row with a `cause` | `E/orchestrators/types.ts` | 05-22 | 05-23 |
| `buildOptionalHolderIndex` | `export async function buildOptionalHolderIndex(options: ScopeDeclarationIndexOptions): Promise<ScopeDeclarationIndexResult>`, of the optional listings only, of plugins that are off too | `E/orchestrators/plugin/dependency-index.ts` | 05-22 | 05-23 |
| `CatalogFate` | `{ kind: "listed" } \| { kind: "renamed"; to: string } \| { kind: "removed" } \| { kind: "force-removed" } \| { kind: "unknown" }`, each member read-only | `E/domain/catalog-renames.ts` | 05-24 | 05-25, 05-26 |
| `catalogFate` | `export function catalogFate(document: MarketplaceManifestDocument, plugin: string): CatalogFate`; it takes the document, because a left-out entry blocks the forced removal | `E/domain/catalog-renames.ts` | 05-24 | 05-25, 05-26 |
| `CatalogChange` | `export interface CatalogChange { readonly marketplace: string; readonly from: string; readonly to?: string; readonly enabled: boolean; readonly neededBy?: string }`; no `to` means a removal | `E/orchestrators/reconcile/catalog-changes.ts` | 05-25 | 05-26, 05-27 |
| `planCatalogChanges` | `export async function planCatalogChanges(args: { readonly merged: MergedConfig; readonly state: ExtensionState; readonly locations: ScopedLocations }): Promise<readonly CatalogChange[]>`; it uses no network, and a catalog that cannot be read gives no change | `E/orchestrators/reconcile/catalog-changes.ts` | 05-25 | 05-26, 05-27 |
| `applyCatalogChanges` | `export function applyCatalogChanges(merged: MergedConfig, changes: readonly CatalogChange[]): MergedConfig` | `E/orchestrators/reconcile/catalog-changes.ts` | 05-25 | 05-26, 05-27 |
| `keepData` | `readonly keepData?: true` on `PlannedPluginUninstall` | `E/orchestrators/reconcile/types.ts` | 05-25 | 05-26, 05-27 |
| `replaces` | `readonly replaces?: { readonly plugin: string }` on `InstallLedgerOptions`, read by `previewInstall` | `E/orchestrators/plugin/install-outcome.ts` | 05-26 | 05-27 |
| `renamePluginConfigEntry` | `export async function renamePluginConfigEntry(current: ScopeConfig, targetConfigPath: string, scopeRoot: string, from: string, to: string): Promise<void>`; `from` and `to` are whole keys, and when `to` stands there already, only `from` goes | `E/persistence/config-write-back.ts` | 05-26 | 05-27 |
| reason `engines mismatch` | the group of failures | `E/shared/notify-reasons.ts` | 05-18 | 05-19, 05-20, 05-21, 05-22 |
| reason `removed from marketplace` | severity info on its row | `E/shared/notify-reasons.ts` | 05-25 | 05-27 |
| reason `renamed` | severity info on its row | `E/shared/notify-reasons.ts` | 05-26 | 05-27 |

## Coverage

### Decisions, bullet by bullet

| Bullet | What it says | Plan |
| --- | --- | --- |
| 01 a | Claude Code puts the manifest name in front of components | 05-07 (in its row of `.planning/PROJECT.md`) |
| 01 b | The prefix of skills, commands, workflows, agents, servers, their tools, and the references in bodies; where the entry name stays | 05-07 (skills, commands, workflows), 05-08 (agents), 05-09 (servers and tools) |
| 01 c | An optional field of the record, and `schemaVersion` stays | 05-07 (`manifestName`), 05-08 (`declaredName`) |
| 01 d | No reader splits a name at `:`, the guards of `limit-rules.ts` included | 05-07 (`Skill`, references), 05-08 (`Agent`, `installed-agent.ts`) |
| 01 e | Two plugins with one component name: the second one stays refused | 05-07 |
| 01 f | The memory folder follows the agent's name | 05-08 |
| 01 g | One-way | 05-07 |
| 02 a | What Claude Code refuses | 05-03 |
| 02 b | The same here, and `.`, `..`, `/`, and `\` too | 05-03 |
| 02 c | The exact direction characters; the cause gives rule and code point | 05-03 |
| 02 d | A name that is too long is undone; a format character leaves a workflow out | 05-07 |
| 02 e | The tests with a nameless `plugin.json` get a name | 05-01 |
| 03 a | `update` moves the plugin and the row says so | 05-10 |
| 03 b | `pending`, a load, `apply`; reinstall, enable, background update, `reset` | 05-11 (`pending`, load, `apply`), 05-10 (the others) |
| 03 c | A choice of the user moves with the server; files of the user are not written | 05-09 |
| 03 d | A plugin of `anthropic-plugin-directory` moves too | 05-10 |
| 03 e | No alias; the CHANGELOG says what changes | 05-10 |
| 03 f | New names that belong to another plugin: the move fails | 05-10 |
| 04 a | One plugin per name runs its hooks | 05-13 |
| 04 b | The order: user scope, `installedAt`, install key | 05-13 |
| 04 c | A copy with no hooks holds nothing; names letter by letter; the next copy at once | 05-13 |
| 04 d | The rows of install, update, and enable | 05-13 |
| 04 e | `info` names the holder and the way out | 05-13 |
| 05 a | The entry's values win, one by one | 05-14 |
| 05 b | One function, and no network | 05-14 |
| 05 c | `info` shows all of them and the prefix | 05-15 |
| 05 d | `list` and `search` | 05-14 |
| 05 e | `browse` | 05-16 |
| 05 f | Author text is cleaned; which links are shown | 05-06 (text, owner's link), 05-15 and 05-16 (the two links) |
| 05 g | The check against a link out of the plugin; the installed copy of a dropped plugin | 05-15 |
| 05 h | The first search, the status cache, the timing script, the LLM tool | 05-14 |
| 05 i | A wrong type in `plugin.json` counts as absent, in an entry it makes the entry bad | 05-14 and 05-15 (`plugin.json`), 05-02 (entry) |
| 05 j | The description for an MCP server keeps its order (ANAME-06) | 05-14 |
| 06 a | Claude Code compares the range | 05-18 |
| 06 b | The version is a constant that the gate compares | 05-18 |
| 06 c | The text of a refusal, and no flag | 05-18 (install), 05-19 (update, reinstall) |
| 06 d | An earlier release that fits is taken | 05-20 (install), 05-21 (update, reinstall) |
| 06 e | Dependencies are searched too, optional ones included | 05-20 (required), 05-21 (new ones of an update), 05-22 (optional) |
| 06 f | The new use of the network and its row | 05-20, 05-21 |
| 06 g | No pending change; the background update passes over | 05-19 |
| 06 h | `info` shows the range, `list` marks nothing | 05-18 |
| 06 i | An installed plugin keeps running; a limit of the row | 05-18 (`info`), 05-19 (the limit) |
| 07 a | Claude Code installs optional dependencies with the plugin | 05-22 |
| 07 b | The same here, one by one | 05-22 (install, import, `apply`, `reset`, `prune`), 05-23 (update, `enable`) |
| 07 c | One that the user removed stays away; the row says so | 05-23 (the key), 05-22 (the row) |
| 07 d | The write declares the marketplace too; a plugin that is off counts | 05-23 |
| 07 e | The limits of `reset` and `import` | 05-23 |
| 07 f | A typed install writes `true` | 05-23 |
| 07 g | A plugin uninstalled before it was listed is not remembered | 05-23 |
| 07 h | A load installs nothing, and a missing one is no pending change | 05-22 |
| 08 a | What refuses the whole catalog | 05-05 |
| 08 b | A catalog with no `owner`; its plugins keep running; the CHANGELOG | 05-05 |
| 08 c | A bad entry stays in the list and is unavailable | 05-02 (types), 05-04 (text) |
| 08 d | The text of a path | 05-04 |
| 08 e | `hooks` of an entry | 05-04 |
| 08 f | Who shows the reason and who the cause | 05-02 (entry), 05-03 (`plugin.json`) |
| 08 g | A syntax error is `{unparseable}` everywhere | 05-03 |
| 08 h | An entry with no usable name is left out and counted | 05-05 (left out), 05-06 (the number) |
| 08 i | Which fields of `plugin.json` refuse and which count as absent | 05-03 |
| 08 j | `submodule-selection.ts` uses the same function | 05-05 |
| 08 k | `metadata.pluginRoot` | 05-05 |
| 08 l | `marketplace info` | 05-06 |
| 08 m | One reader for all commands | 05-02, 05-05 |
| 09 a | What Claude Code says and does | 05-24 |
| 09 b | `apply` does it, with an automatic apply and `reset`; `null` | 05-25 (`null`), 05-26 (the move), 05-27 (automatic apply, `reset`) |
| 09 c | `pending`, a load, `list`, `info`, `install`, `update` | 05-24 (`list`, `info`, `install`, `update`), 05-25 and 05-26 (`pending`, load) |
| 09 d | Both keys in the config; a plugin that is off | 05-26 (both keys), 05-27 (off) |
| 09 e | No readable catalog or no usable end of a chain: nothing moves | 05-24 (the answer), 05-26 (`apply`) |
| 09 f | A plugin that no config file names; one that is still needed | 05-25 and 05-26 (not named), 05-27 (needed) |
| 09 g | A dropped plugin with no flag keeps running | 05-24 |
| 09 h | The rules of the forced removal | 05-25 |
| 09 i | The new plugin is tried first; `reset` writes the config | 05-26 (tried first), 05-27 (`reset`) |
| 09 j | The data folder stays | 05-25, 05-26 |
| 09 k | Costly | 05-26 |
| 10 a | Two keys are honored | 05-17 |
| 10 b | One reader, and which place wins | 05-17 |
| 10 c | The row waits for PAGT-07; the mark goes at the next update | 05-17 |
| 10 d | `info` names the fields with no effect | 05-17 |
| 11 a | The contract of `binaries` | 05-17 |
| 11 b | The row is not applicable | 05-17 |
| 11 c | The code stays | 05-17 |
| 12 a | Claude Code's order: `plugin.json`, entry, commit | 05-12 |
| 12 b | Only versions are compared when the copy names one | 05-12 |
| 12 c | A commit that was never seen; `heldSha`; a plugin that is off; the clone goes | 05-12 |
| 12 d | One function for all commands; `reinstall` takes the commit | 05-12 |
| 12 e | The scenario turns around; the CHANGELOG | 05-12 |
| Proof a | A scenario for each change, real hooks, the ledger in the same plan | every plan from 05-02 on |
| Proof b | The text of the row `strict-that-is-not-a-boolean` | 05-02 |
| Proof c | Owners and names in a commit of their own | 05-01 |
| Proof d | The network row before the code; both config writes stay inside the roots of NFR-10 | 05-20 (network), 05-23 and 05-26 (config) |
| Proof e | The section for 2.1.358 in `upstream-observations.md` | 05-16 |

### Success criteria and requirements

| Criterion of the roadmap | Plans |
| --- | --- |
| 1. The display values in `list`, `info`, and `browse`, the entry first | 05-06, 05-14, 05-15, 05-16 |
| 2. The manifest name as prefix, one command that moves a plugin, one plugin per name runs its hooks | 05-03, 05-07 to 05-11, 05-13 |
| 3. `engines`, an older release that fits, optional dependencies | 05-18 to 05-23 |
| 4. One bad entry, a renamed plugin, `marketplace info` | 05-02, 05-04, 05-05, 05-06, 05-24 to 05-27 |
| 5. An unrelated `settings.json`, unread fields, `binaries` | 05-17 |
| 6. `update` leaves a git plugin alone while its version stays | 05-12 |

| Requirement | Plans |
| --- | --- |
| PMNF-01 | 05-06, 05-14, 05-15, 05-16 |
| PMNF-02 | 05-01, 05-03, 05-07, 05-08, 05-09, 05-10, 05-11 |
| PMNF-03 | 05-18, 05-19, 05-20, 05-21, 05-22, 05-23 |
| PMNF-04 | 05-01, 05-02, 05-03, 05-04, 05-05, 05-06, 05-24, 05-25, 05-26, 05-27 |
| PMNF-05 | 05-17 |
| PMNF-06 | 05-17 |
| PMNF-07 | 05-12 |
| PHRN-06 | 05-13 |

Claude Code 2.1.358 shows the license, the keywords, the category, and the tags nowhere. Criterion 1 says "where Claude Code shows them", and D-CPL5-05 settles it: `info` shows them.

### Ledger rows

The phase has 31 rows: 28 are open, and 3 are shipped-with-limit. One more row changes, `marketplace.entry.name`, because its limit goes.

| Row | New state | Plan |
| --- | --- | --- |
| `hook.behavior.two-plugins-with-one-manifest-name` | shipped | 05-13 |
| `manifest.plugin.author` | shipped | 05-15 |
| `manifest.plugin.binaries` | not-applicable (D-CPL-07) | 05-17 |
| `manifest.plugin.description` | shipped | 05-15 |
| `manifest.plugin.displayName` | shipped | 05-16 |
| `manifest.plugin.engines` | shipped-with-limit (PLDG-09) | 05-19 |
| `manifest.plugin.homepage` | shipped | 05-15 |
| `manifest.plugin.keywords` | shipped | 05-15 |
| `manifest.plugin.license` | shipped | 05-15 |
| `manifest.plugin.name` | shipped | 05-09 |
| `manifest.plugin.optionalDependencies` | shipped-with-limit (PLDG-09, two limits) | 05-23 |
| `manifest.plugin.repository` | shipped | 05-15 |
| `manifest.plugin.settings` | open, waits for PAGT-07 | 05-17 |
| `manifest.plugin.version` | shipped-with-limit (PLDG-07 only) | 05-12 |
| `marketplace.behavior.entry-display-fields-win` | shipped | 05-16 |
| `marketplace.behavior.strict-that-is-not-a-boolean` | shipped, with a new text | 05-02 |
| `marketplace.entry.category` | shipped | 05-15 |
| `marketplace.entry.displayName` | shipped | 05-16 |
| `marketplace.entry.engines` | shipped-with-limit (PLDG-09) | 05-19 |
| `marketplace.entry.name` (not one of the 31) | shipped | 05-05 |
| `marketplace.entry.tags` | shipped | 05-15 |
| `marketplace.entry.version` | shipped-with-limit (PLDG-07 only) | 05-12 |
| `marketplace.field.forceRemoveDeletedPlugins` | shipped-with-limit (PLDG-09) | 05-25 |
| `marketplace.field.metadata.description` | shipped | 05-06 |
| `marketplace.field.metadata.pluginRoot` | shipped | 05-05 |
| `marketplace.field.metadata.version` | shipped | 05-06 |
| `marketplace.field.owner` | shipped | 05-06 |
| `marketplace.field.plugins` | shipped | 05-05 |
| `marketplace.field.renames` | shipped-with-limit (PLDG-09) | 05-27 |
| `marketplace.field.version` | shipped | 05-06 |
| `plugin.behavior.release-whose-engines-do-not-fit` | shipped | 05-21 |
| `plugin.behavior.unknown-component-kind` | shipped | 05-17 |

### Rows of `.planning/PROJECT.md`

| Decision | Row added by | Extended by |
| --- | --- | --- |
| D-CPL5-01 | 05-07 | 05-08, 05-09 |
| D-CPL5-02 | 05-03 | none |
| D-CPL5-03 | 05-09 | 05-10, 05-11 |
| D-CPL5-04 | 05-13 | none |
| D-CPL5-05 | 05-06 | 05-14, 05-15, 05-16 |
| D-CPL5-06 | 05-18 | 05-19, 05-20 (the network part, before its code), 05-21 |
| D-CPL5-07 | 05-22 | 05-23 |
| D-CPL5-08 | 05-02 | 05-04, 05-05, 05-06 |
| D-CPL5-09 | 05-24 | 05-25, 05-26, 05-27 |
| D-CPL5-10 | 05-17 | none |
| D-CPL5-11 | 05-17 | none |
| D-CPL5-12 | 05-12 | none |

One constraint is amended: NFR-5 in `AGENTS.md` and `.planning/PROJECT.md`, by 05-20.

### Edges of the requirements

Each row is a truth of the plan that it names.

| Requirement | Edge | The answer | Plan |
| --- | --- | --- | --- |
| PMNF-01 | empty | An empty text or list counts as absent, so `plugin.json` decides. With no value at both places, no line is shown | 05-14, 05-15 |
| PMNF-01 | encoding | A text is cut by code points. Escape sequences go, and control and direction characters become spaces | 05-06, 05-14 |
| PMNF-02 | empty | A `plugin.json` with a missing or empty `name` is refused. With no `plugin.json`, the entry name counts | 05-03, 05-07 |
| PMNF-02 | encoding | Names are compared letter by letter as written, with no change of case or form. A name that is too long is counted in the bytes of a file name | 05-03, 05-07 |
| PMNF-03 | unclassified | Assumption: a range that is blank, no text, over 4,096 characters, or no valid range counts as absent | 05-18 |
| PMNF-04 | empty | An empty `plugins` list is a valid catalog. An empty `owner.name` refuses it. An entry with an empty name is left out. `null` is a wrong type | 05-02, 05-05 |
| PMNF-04 | encoding | `owner.name` of blanks passes. Repeated names are compared letter by letter. A name with a control or direction character is left out | 05-05 |
| PMNF-05 | empty | A `settings.json` that is empty, no JSON, or no object counts as no file | 05-17 |
| PMNF-05 | encoding | A byte order mark is dropped. Keys are compared letter by letter. A shown field name has at most 40 characters | 05-17 |
| PMNF-06 | unclassified | Assumption: the contract of `binaries` was observed in 2.1.358, no document describes it, and it can change | 05-17 |
| PMNF-07 | adjacency | The same version at another commit is the same plugin. A version that differs in one character is another | 05-12 |
| PMNF-07 | empty | When neither place names a version, the commit decides | 05-12 |
| PMNF-07 | encoding | Versions are compared as texts, letter by letter | 05-12 |
| PMNF-07 | ordering | There is no order: a lower version moves the plugin as a higher one does | 05-12 |
| PMNF-07 | idempotency | A second `update` or `apply` changes nothing, and `pending` lists a judged commit no more | 05-12 |
| PMNF-07 | concurrency | The comparison and the write of the record stand under the scope's lock | 05-12 |
| PHRN-06 | empty | A plugin with no hooks holds no name. With one plugin, nothing changes | 05-13 |
| PHRN-06 | encoding | Names that differ in one capital are two names. `installedAt` is compared as text | 05-13 |

## OUTLINE COMPLETE
