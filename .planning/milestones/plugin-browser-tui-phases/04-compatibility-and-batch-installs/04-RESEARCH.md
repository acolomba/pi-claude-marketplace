# Phase 4: Compatibility and Batch Installs - Research

**Researched:** 2026-12-25
**Domain:** the install form, selection and batch install of the full-screen plugin browser (`edge/browser/`), the typed install behind it, the comparison tools
**Confidence:** HIGH for the typed install (run and read), HIGH for the prototype (run and read), MEDIUM for the proposed design

How to read the claims:

- `[VERIFIED: path:lines]` means that the named code was read.
- `[RUN]` means observed in a throwaway run: Node 26.15.1, git 2.56.1, a temporary `HOME` and `PI_CODING_AGENT_DIR`, local folders and `file://` repositories. `[RUN pin]` means that the prototype itself was driven and its screen read.
- `[ASSUMED]` means that it still needs proof. The Assumptions Log lists each one.
- `terminal.mjs` is `.planning/spikes/029-plugin-browser-terminal/terminal.mjs`. Paths without a root are under `extensions/pi-claude-marketplace/`. `PB` is `edge/browser/plugin-browser.ts`, `BR` is `edge/handlers/plugin/browse.ts`, `OP/` is `orchestrators/plugin/`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The IDs D-01 to D-24 are local to this file. Do not cite them in source, tests or commit messages: PROJECT.md uses similar IDs for other decisions.

#### The offer of one plugin
- **D-01:** The install form of one plugin, and of a selection of one, shows Info inline: name, status, offered version, support and description. What Partial omits comes first (TUI-S119). A second-scope install shows the version and the content that the marketplace offers now, not those of the installed record.
- **D-02:** Info scrolls inside the form with Page Up, Page Down and the wheel. The trust warning, the choices and the action stay visible, also at 60×20.
- **D-03:** The offer is read for the chosen scope, and again when the scope changes. The check that the confirmed offer is still the current one stays (`The offer changed. Check it again.`).
- **D-04:** A plugin that is found unavailable shows its Info with the reason at once, in place of the install choices (TUI-S111). It offers no `Install`.

#### Partial, Map model and remote plugins
- **D-05:** `Partial (omit unsupported components)` and `Map model (Claude to Pi)` are independent checkboxes, both off on a new form. They become `--partial` and `--map-model` of the typed install, and nothing else interprets them.
- **D-06:** The form opens on its action when no plugin of it needs Partial, else on its first choice (TUI-S55). An install without the needed consent changes nothing, says `<name> needs Partial.` and returns Info to its top. Its message has no Retry, because the same attempt would be refused again.
- **D-07:** `Install` on a remote plugin first gets its source, through the fetch that the typed command already uses, and then decides. Available: it installs. Partial without consent: it stops as in D-06, and the form now names what would be omitted. Unavailable: D-04. A failed download changes nothing and leaves a selection alone (TUI-S84). Opening the form never uses the network.
- **D-08:** Consent covers what the form showed. When the download finds omissions, a Partial that was checked before the content was known does not count as consent to them: the form shows them once and asks for the action again.
- **D-09:** Three outcomes stay distinct in text: components that Partial can omit, structural failures that nothing rescues, and runtime requirements that are not met now (a missing companion extension, a missing server program, unset options). The last kind never blocks an install and never asks for Partial.

#### The selection
- **D-10:** A checkbox means selected for install. Only an addable plugin has one: available, partial or remote. Other rows keep the columns free, so names stay aligned (TUI-S25).
- **D-11:** Space or a click on the box toggles it. A second click on a focused row opens its page (TUI-S35, S83).
- **D-12:** A selection is kept by plugin and marketplace name, and survives search, filters, paging, tabs, refresh and operations that do not install it (TUI-S45). It lives as long as the browser is open.
- **D-13:** `i` installs the selection. The footer reads `i install N` and counts hidden rows too. On a marketplace's page it covers only the plugins of that marketplace. A committed search without matches still shows it (TUI-S87).
- **D-14:** A plugin leaves the selection when it was installed, when an inspection finds it unavailable, or when its last marketplace is gone (TUI-S80, S84, S103).

#### The batch
- **D-15:** The form of several plugins offers scope, configuration, Partial, Map model, `Selected plugins (N)` and `Install N plugins`. Its starting scope follows TUI-S78. `Selected plugins` lists them, and each opens its own page. Coming back keeps the options of the batch (TUI-S99).
- **D-16:** A batch is the typed install, once for each plugin, in the order of the list, each with its own lock and rollback. One that fails does not stop the others, and nothing that succeeded is undone.
- **D-17:** A plugin that a member of the batch already brought in as its dependency counts as installed. It is not installed twice and does not fail.
- **D-18:** The result accounts for every row that was selected: installed, needs Partial, unavailable, failed, not started. It names at most a few and leaves the rest to Messages. It has the error mark only when nothing was installed or something failed; plugins that only need Partial keep the success mark beside installed ones (TUI-S60, S80).
- **D-19:** What needs Partial, failed or was not started stays selected. Retry repeats exactly those that can still change, in the original scope, configuration and options, and never one that is installed (TUI-S106).

#### While it runs
- **D-20:** The row above the hints names the plugin that is being installed and how many are done, as for a fetch of many.
- **D-21:** A batch offers Cancel, which acts between two plugins. The running one always finishes, with its lock and rollback untouched. The result has the mark `⊘` and lists what was not started. A single install has no Cancel, except while it downloads its source, which is a fetch.
- **D-22:** Closing the browser during a batch lets the running plugin finish and starts no other. Messages reports the rest as not started, with Retry.

#### Evidence
- **D-23:** The allowances for `Install` on a partial or remote plugin (`omitOffer`), the note `Install shows what Partial will omit.` and the companion rows end in this phase. The scenario of TUI-S87 ships here.
- **D-24:** The prototype ends each operation at once and installs nothing. Progress, Cancel between plugins, closing, partial failure, dependencies and locks are proved in Pi only, and `04-CASES.md` says so.

#### Decided autonomously
- [Cancel] Q: "Can a batch be stopped?" → Selected: "Yes, between two plugins." — Phase 3 said that only Fetch offers Cancel, because an install changes several files under a lock. This keeps that rule for each plugin and avoids an endless wait on a long batch.
- [Closing] Q: "Does a batch go on after the browser closed?" → Selected: "The running plugin finishes, the others do not start." — The user can no longer watch it.
- [Consent] Q: "Does Partial that was checked before a download cover what the download finds?" → Selected: "No, the form shows it once and asks again." — PBL-03 wants consent that names the omissions. The prototype installs directly here, so the comparison needs a reviewed difference.
- [Order] Q: "One combined transaction or one command for each plugin?" → Selected: "One for each plugin." — Retry of unfinished items (PBL-05) needs independent results.
- [Mark] Q: "Which mark has a batch in which some failed?" → Selected: "The error mark, with the installed ones named." — An error stays on screen until it is read.

### Claude's Discretion
Module layout, the exact words where the prototype has none, and how the browser learns the offer after a download. List what a maintainer may want to revisit in each SUMMARY under "Decisions to revisit".

### Deferred Ideas (OUT OF SCOPE)

- Partial and Map model for Update: Phase 5.
- A newly added marketplace name that starts checked in Browse (TUI-S104): Phase 6.
- Apply that installs declared plugins: Phase 7.
- A selection that survives closing the browser.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research support |
| --- | --- | --- |
| PBL-01 | Single installs, including one checked plugin, show the offered version and compatibility inline. Details scroll independently of the trust warning and controls. A blocked inspection immediately explains the failure. | Questions 2 and 7. Rows O1 to O9. |
| PBL-03 | Partial requires explicit consent and identifies omissions. Map model applies the selected mapping. Unsupported components, structural failures and runtime requirements produce their distinct outcomes. | Questions 1, 3 and 4. Rows P1 to P9. |
| PBL-04 | Browse selection survives filtering, paging and tab changes. The install shortcut includes eligible hidden selections and reports their count. Users can inspect a batch and return without losing options. | Questions 6 and 7. Rows C1 to C11, B1 to B6. |
| PBL-05 | Batch installation accounts for every selected item. Installed or unavailable items leave the selection. Recoverable failures remain eligible without reinstalling successes. | Questions 5, 8 and 9. Rows B7 to B11, X1 to X8, Y1 to Y5. |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Do not commit to `main`. Work stays on `features/tui`. Do not rebase. Do not skip hooks.
- A change that users can see ships with a cucumber scenario that fails without it.
- `npm run check` stays green. Each source-test pair has 100% direct coverage. ESLint and fallow each limit complexity (cognitive 15, cyclomatic 20). fallow also fails on an export that nothing uses, so a new module must be wired in the plan that adds it.
- NFR-1: disk changes are atomic. NFR-2: no recovery needs a restart of Pi. NFR-3: every operation can be repeated.
- NFR-5 and BLOCK F of `eslint.config.js`: opening a form uses no network. `edge/` may open the abort scope of git.
- NFR-7: nothing reads the plugin root of a plugin that cannot be installed.
- IL-2: no output except through the notification code. IL-1: English only. IL-4: no telemetry.
- Comments and test titles name durable IDs only. D-01 to D-24 of this phase must not appear in source, tests or commits.
- Every plan SUMMARY has `## Threat Flags`, and here also "Decisions to revisit".

## Summary

The phase needs no new package and no second install path. The typed install already does everything that the phase needs, once for each plugin. It took 70 to 130 ms for a local plugin and 170 to 430 ms for one from a local git repository. A batch is therefore a loop in the browser's own operation, with one call, one lock and one rollback for each plugin.

Three things are harder than they look. First, the browser understands only some rows of the typed install: `partially-installed`, `partially-available` and `unavailable` fall into a fallback that calls them failures. Second, the typed install refreshes an unpinned git source again, even right after a download. So the offer on screen and the installed content can differ, and an install can fail offline after a good download. Without `--partial` a difference is refused. With `--partial` it is not. Third, every failed operation today leaves its form, but an install that needs Partial must stay on it.

The comparison is red now. `current_phase` is 4, so every allowance that is due in this phase has expired, and case I1 fails on its first frame, because the pin draws `[ ]` in Browse and Pi does not.

**Primary recommendation:** first replace the phase number of the 24 due places in `scripts/tui-compare.mjs` by a list of controls that have not shipped yet, and shrink that list in each plan. Then teach `resultFor` the three missing rows, ship the form of one plugin, the remote install, the checkboxes, and last the batch as a loop over the typed install.

## Findings that touch a decision in CONTEXT.md

No decision is impossible. These points sharpen or correct one.

| Decision | Finding | Recommendation |
| --- | --- | --- |
| D-17 | The typed install must still run for a member that came in as a dependency. It changes the record from `dependency` to `explicit`, writes the config key and reports `{already installed, dependency promoted}`. Then Prune keeps it `[RUN]`. Without that run, Prune can remove a plugin that the user selected. Today `checkTarget` refuses it (`BR` 579-581). | Run the typed install for it. Count the row as installed. Skip the "already installed" check only when the record in the target scope has provenance `dependency`. |
| D-17 | A dependency that was installed partially is promoted only with `--partial`. Without it the row is `(failed) {already installed}` `[RUN]`, `[VERIFIED: OP/install-flow-results.ts:424-429]`. | In a batch without Partial, report such a member as needing Partial. It can only come from an earlier install, because without the flag its parent fails too. |
| D-08 | In a batch, "what the form showed" differs for each member. A remote member has no known content. | Give `--partial` only to members whose content was known when the user pressed Install. Run remote members without it. One that turns out partial is refused, stays selected, and is known the next time. This needs no separate download in a batch. |
| D-07 | "First gets its source, and then decides" is not enough. After a good fetch, the install of an unpinned source asks the remote again (`git ls-remote`) `[RUN]`. | Accept it, and say in the result what was omitted. See question 3. Do not add a pin to the typed path. |
| D-07 | A fetch fills the cache of the scope that holds the marketplace. An install of a User plugin into Project downloads again into Project `[RUN]`. That second download has no Cancel. | Accept it. Never run the install itself in the abort scope. |
| D-09 | Unset options are not in the third group. The typed install refuses them as `(partially-available) {options not set}` and needs `--partial` `[RUN]`. The prototype agrees: it sorts `{options not set}` to the top with the omissions (terminal.mjs:1352-1355). | Correct D-09: unset options belong to what Partial allows. A missing extension or program stays in the group that never blocks. |
| D-03, D-09 | The offer names the dependencies of a plugin, but not that one of them needs Partial. `--partial` covers the whole closure, so it omits parts of a dependency that the form never named `[RUN]`. | After success, name each dependency that was installed partially. Without the flag the result is a failure with its cause. Do not read the cause text to find out why. A better offer would change `info`, which is outside this phase. |
| D-06 | Today every failed operation leaves the form (`PB` 1674-1730). | "Needs Partial" is a third outcome: keep the form, give it the new offer, scroll Info to the top. |
| D-06 | An offer that says `available` can come back as `partially-available`, when the repository moved `[RUN]`. | Use the same path as a remote plugin that turns out partial. |
| D-14 | TUI-S84 removes an unavailable plugin also when Info or a plugin page finds it. | Drop it from the selection at one place, where every read of a plugin arrives. |
| D-15 | The scopes and configurations of a batch are those that every member permits. The pin shows `Scope: Project (this repository)` as text for a mixed selection `[RUN pin]`. | Compute the intersection. Project is always in it, because Project can read a marketplace of User. |
| D-18 | A batch with installed plugins and some that need Partial has the success mark. Then today's `mayRetry` is false, because it asks for an error (`PB` 1569-1591). | Keep that. What needs Partial stays selected, and the footer shows it. No Retry, as in D-06. |
| "A selection of one uses the form of one plugin" | The pin differs: header `Install · 1 plugin`, a row `Selected plugins (1)`, the action `Install 1 plugin`, and the text `Needs Partial: review-kit.` `[RUN pin]`. | Ask nothing more: keep the context, and add a reviewed difference to the comparison. The alternative is to copy the pin. See "Decisions to revisit". |

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
| --- | --- | --- | --- |
| What can be installed, and what is omitted | `domain/` and `OP/info.ts` | `OP/install-*.ts` checks again under the lock | One resolver decides both |
| One install with lock and rollback | `OP/install-flow*.ts` | `edge/handlers/plugin/install.ts` parses flags | Unchanged in this phase |
| Reading the rows of a result | `BR` | none | It alone sees typed notifications |
| Download, second read, install | `BR`, inside one `perform` | `runWithGitAbortSignal` for the download | The browser must not know handlers |
| Selection, footer, batch form | new modules in `edge/browser/` | `PB` calls them | Screen state |
| Loop, stop, progress and report of a batch | a new module in `edge/browser/` | `BR` runs one member | Only the loop knows what was not started |
| Work, messages, Retry intent | `BrowserSession` | `edge/browser/retry.ts` | Outlives one browser |

The browser, server, API and database tiers of the template do not exist here.

## Standard Stack

### Core

| Library | Version | Purpose | Why |
| --- | --- | --- | --- |
| `@earendil-works/pi-tui` | installed | keys, wrapping, width, mouse | already used |
| `@earendil-works/pi-coding-agent` | floor 1.9.1 | host, theme | already used |
| `node:test`, cucumber-js | installed | unit tests, scenarios in a real Pi | already used |

### Alternatives considered

| Instead of | Could use | Tradeoff |
| --- | --- | --- |
| N typed installs | one combined transaction | rejected by D-16. Retry of unfinished members needs independent results |
| pinning the shown commit | a new parameter of the typed install | closes the window of question 3, but changes the typed path |

**Installation:** none.

## Package Legitimacy Audit

This phase installs no package. There was nothing to check.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Outcomes of the typed install (question 1)

All rows are `[RUN]`. Each result is one `cascade` presentation with `isOutcome` true, unless the table says otherwise. The statuses of an install row are `"installed" | "partially-installed" | "failed" | "unavailable" | "partially-available" | "disabled"` `[VERIFIED: OP/install.messaging.ts:52-58]`, and `skipped` for a declaration in the other configuration.

| # | State | Row | Severity | On disk |
| --- | --- | --- | --- | --- |
| 1 | available | `● plain v1.0.0 (installed)`, reload | info | record `explicit`, config key |
| 2 | partial, no flag | `⊖ partial (partially-available) {lsp}` and the hint "Re-run with --partial…" | error | nothing |
| 3 | partial, `--partial` | `◉ partial v1.0.0 (partially-installed) {lsp}`, reload | info | record with `installable: false`, `unsupported: ["lspServers"]` |
| 4 | unavailable, with or without `--partial` | `⊘ broken (unavailable) {unsupported source}` | error | nothing |
| 5 | remote → available | as 1 | info | record with `resolvedSha`, clone in cache |
| 6 | remote → partial, no flag | as 2 | error | clone kept in cache, no record |
| 7 | remote → unavailable | as 4 | error | no record |
| 8 | download fails | `⊘ r-gone (failed) {source missing}` and git's cause | error | nothing |
| 9 | installed here, same configuration | `⊘ plain (failed) {already installed}` | error | unchanged |
| 10 | installed here, other configuration | `⊘ plain v1.0.0 (skipped) {already installed in base layer}` | info | adds the declaration, no reload |
| 11 | installed in the other scope | as 1, in the new scope | info | second record |
| 12 | installed as a dependency | `● helper v1.0.0 (installed) {already installed, dependency promoted}`, no reload | info | record becomes `explicit`, config key. Prune keeps it |
| 13 | partial dependency record, no flag | `(failed) {already installed}` | error | stays `dependency` |
| 14 | partial dependency record, `--partial` | `(installed) {already installed, dependency promoted}` | info | promoted. The row does not say partial |
| 15 | a dependency needs Partial, no flag | root `(failed) {dependency failed}`, member `(failed)` with no reason and a cause | error | nothing |
| 16 | the same, `--partial` | root `(installed)`, member `◉ (partially-installed) {lsp}` | info | both |
| 17 | a dependency is unavailable | as 15 with another cause | error | nothing |
| 18 | a dependency cannot be downloaded | root `{dependency failed}`, member `(failed) {source missing}` | error | nothing |
| 19 | dependency installed too | root row and one row for the dependency | info | dependency has provenance `dependency` |
| 20 | `defaultEnabled: false` | `◍ off v1.0.0 (disabled) {installs disabled}` and a hint | info | record and config say `enabled: false` |
| 21 | options not set, no flag | `⊖ opts (partially-available) {options not set}` | error | nothing |
| 22 | options not set, `--partial` | `◉ opts (partially-installed) {options not set, requires mcp}`, and a second presentation `mcp-config-notices` that is no outcome | warning | installed |
| 23 | companion extension missing | `● agenty v1.0.0 (installed) {requires pi-subagents}` | warning | installed |
| 24 | not in the catalog | `(failed) {not in manifest}` | error | nothing |
| 25 | marketplace missing | kind `marketplace-not-added`, no plugin row | error | nothing |
| 26 | lock held | `(failed) {lock held}`, after 7 ms (`retries: 0`, `transaction/with-state-guard.ts:208-213`) | error | nothing |
| 27 | declared, not installed | as 1 | info | installed |
| 28 | declared with `enabled: false`, not installed | row says `(installed)`, the config keeps `enabled: false` | info | the next `apply` would disable it. This is what the command does today |

**What the notification can tell apart.** Everything except: rows 15 and 17 (only the cause text differs), and rows 9 and 13 (only the record differs). A row with `partially-installed` and `{lsp}` names kinds, not files.

**What `resultFor` does today** (`BR` 494-559): rows 1, 5, 10, 11, 12, 14, 19, 20, 23, 27 and 28 are successes. Rows 8, 9, 13, 18, 24 and 26 are failures with a reason. Rows 15 and 17 give `{dependency failed}`. **Rows 2, 3, 4, 6, 7, 16 (as a note), 21 and 22 are not understood.** `appliedStatus.install` is `installed` only (`BR` 385-393), so row 3, a success, is shown as a failure with raw text. The phase must map:

- `partially-installed` → success, with the omissions as a note;
- `partially-available` → a new outcome "needs Partial", with no change on disk;
- `unavailable` → a new outcome "unavailable".

## The offer (question 2)

`offerOnly` runs the typed `info` with the installed records taken out: `mpRecord: opts.offerOnly ? { ...scoped.record, plugins: {} } : scoped.record` `[VERIFIED: OP/info.ts:3761]`. So the offer describes the marketplace also for a plugin that is installed somewhere, as D-01 asks.

| State | What the read returns `[RUN]` |
| --- | --- |
| partial | status `partially-available`, the version, reasons `{lsp}`, the supported components, the unsupported kinds |
| remote | status `remote`, `componentsResolved` false, no components |
| unavailable | status `unavailable {unsupported source}`, with components that were found |
| options not set | status `partially-available {options not set}`, a note that names the option |
| with dependencies | status `available`, a list of the dependencies, nothing about their support |

**The same facts as the install.** Both resolve through the same resolver and take the active MCP implementation from the same probe (`mcpImplementation: opts.run.softDeps.mcpImplementation`, and `consentView` at `OP/install-flow-cascade-context.ts:172`). The install decides again under the lock: `requirePartialInstallable` with the flag, `requireInstallable` without `[VERIFIED: OP/install-outcome.ts:906-910]`.

**The confirmed offer.** `perform` reads the offer again and compares it with `isDeepStrictEqual` (`BR` 687-725). It differs when the version, description, components, reasons, dependencies or notes change. That works for a partial plugin without a change. For another scope, `inspectOffer` makes a new offer (`PB` 1077-1121), so it works too. After a download the comparison must fail on purpose for a remote plugin: `remote` was confirmed and something else is there now. The new offer decides (question 3).

`inspectOffer` treats every status but `available` as a dead end and shows a document (`PB` 1028-1040). It must let `partially-available` and `remote` through to the form.

## Remote install (question 3)

One `perform` for one plugin, in three steps:

1. **Download**, only when the entry is `fetchable` and either it is remote or Partial is checked. Call the typed fetch in `runWithGitAbortSignal`, as `runFetch` does (`BR` 596-618). `work.cancel` exists only in this step. The row says `Fetching X…   Cancel ^X`, and then `Installing X…`.
2. **Read the offer again.** Unavailable → D-04, and leave the selection. Partial without consent, or with a consent from before the content was known → needs Partial, with the new offer. Available, or the omissions are the ones that were confirmed → step 3.
3. **Install** with the typed handler, outside the abort scope.

A cancel in step 1 ends as a canceled fetch: nothing changed, nothing is installed. A fetch that ends well just before the cancel must not continue to step 3: check `signal.aborted` between the steps.

**Can the install still use the network after the fetch?** Yes. `materializeUnpinnedSource` always refreshes the mirror (`OP/clone-cache.ts:691`, called from `OP/install-clone-probe.ts:92`). With the remote gone after a good fetch, the install failed with `{source missing}` and "git ls-remote failed" `[RUN]`. The other uses are clones of dependencies, tag reads for dependencies with a version constraint, submodules, and the plugin's own package manager. A source that is pinned to a commit uses the cache only.

**The window.** Between the second read and the install, the remote can move. Without `--partial` the install refuses new omissions `[RUN]`. With `--partial` it omits them and names them in its row. The window is the time of one local read, so it is small. Compare the reasons of the installed row with the confirmed ones, and name them in the result in every case. That keeps PBL-03 honest without a change of the typed path.

## Map model and Partial (question 4)

| Flag | Changes on disk | In the record | Later commands |
| --- | --- | --- | --- |
| `--partial` | supported parts only | `compatibility.installable: false`, `notes`, `supported`, `unsupported` | enable and disable read the stored verdict. A promotion of a dependency needs the flag again |
| `--map-model` | the generated agent file gets a line `model: …`, for example `claude-sonnet-5-5` for `sonnet` | nothing | **Disable and then Enable drops the line**, because enable materializes without the flag (`OP/enable-disable.ts:494`) `[RUN]` |

Both flags cover the whole dependency closure `[VERIFIED: OP/install-flow-ledger.ts:131-285]`. On a plugin with nothing to omit and no agent, they change nothing `[RUN]`.

**Proof in a real Pi.** Partial: the skill of the plugin exists on disk and Pi loads it after Reload, and `state.json` has `unsupported`. Map model: the file under `<scope>/agents/` has the `model:` line, and a second plugin without the checkbox has none. The harness has the pi-subagents peer, so an agent installs without a warning there `[ASSUMED]`.

The lost model after Enable is a property of the typed command, not of the browser. Record it as a known limit. Do not fix it here.

## The batch (question 5)

**Can the browser call the typed install N times in one operation?** Yes. Three calls in a row, each with its own capture, gave three separate results in 90, 72 and 72 ms `[RUN]`. Each call takes and releases the lock.

| Topic | Rule |
| --- | --- |
| Order | The order of the list. The outcome does not depend on it: a member that came in as a dependency is promoted (row 12), and a dependency that is already installed is simply used |
| Capture | One `captureTuiPresentations` for each call. Never one capture for all, because `resultFor` looks for one row |
| Reload | Due when any call asks for it. Row 12 alone asks for none |
| Severity | Not used for the batch. The batch counts outcomes |
| Lock held | Only that member fails, with `{lock held}`. The others go on |
| Lists | Read again once, at the end. During the run the lists are old, so eligibility comes from a snapshot of the members |
| Offer | No deep comparison for each member, because the form did not show them all. Keep the check that the marketplace is still the same source (`BR` 583-589) |
| Flags | `--partial` only for members whose content was known (see D-08 above). `--map-model` for all |
| Exception in one call | Counts as failed with "Command failed unexpectedly." and the loop goes on |
| Stop | Look at a stop flag before each member. Never abort a running install |

Forty plugins take about 3 to 5 seconds from local folders `[ASSUMED, from 70 to 130 ms each]`. So progress and Cancel are visible in practice only with git sources or many plugins. A scenario needs a held git response to see them.

## Selection and rows (question 6)

Prototype rules, `[VERIFIED: terminal.mjs:1072-1118]` and `[RUN pin]`:

- A row is `[ ] ⊖ name (word)  @market  [scope]`. The box takes four columns before the icon. Rows without a box keep four blanks. The description is indented by 6 columns after the marker column, on Browse and on a marketplace's catalog. On Installed it stays at 2.
- The room for a row is `width - 9`. At 80 columns and more the status word shows if it fits. The marketplace's name is cut first when it keeps at least 8 columns, then the plugin's name.
- `selectable = checkbox && !installed && !blocked`.
- The selection holds `name@market`, without a scope.
- Space toggles. A click on the box toggles. A click elsewhere focuses, and a second click opens the page.
- `i` works only on the root of Browse and on a catalog, only with a selection, and not while a search field is open. Without a selection, `i` starts a search as today. In Pi, `act` must take `i` before `startSearch` (`PB` 1925, 1978).

**Footer** (terminal.mjs:3344-3405): `↑ ↓ navigate · Space select · i install 4 · Enter details · type to search`. At 60 columns: `↑↓ move · Space select · i install 4 · Enter open`. If it is too wide, the search hint goes first, then the movement hint. With `H` hidden rows it says `i install N (H hidden)`. Without any row: `i install 1 (1 hidden) · type to search`. `Space deselect` shows on a checked row.

**Hidden** counts plugins that no row of the present list shows. A plugin further down the same list is not hidden: the pin showed `i install 2` without a suffix after a search that kept both in the list `[RUN pin]`.

**A marketplace's page** counts and installs only the plugins of that marketplace. The others stay selected.

**Start of the batch form** (TUI-S78, terminal.mjs:877-965): on a marketplace's page the scope of that marketplace. Else User, or Project when User already has every member. Then the first permitted scope if that one is not permitted. Configuration starts at Base where Base is permitted.

**What empties it:** a member was installed, was found unavailable, or its last marketplace is gone. Nothing else.

**Both scopes hold the marketplace.** Browse shows the plugin twice, `[project]` and `[user]` (`edge/browser/browser-list.ts:134-150`). An installation in either scope hides both offers. The check mark belongs to the name, so both rows show it, and the footer counts one plugin. The scope of the form decides which source is used. This follows from D-12.

## The forms (question 7)

`[RUN pin]`, one plugin that needs Partial, at 60×20. At 80×24 the same rows show Info 1–7 of 15 and the wide hints `↑ ↓ navigate · ← → choose · Space/Enter next`:

```text
  ‹ Install · review-kit
    ⊖ review-kit@community-tools
    Status: partially available · Version: unknown
    ⊖ lspServers · unsupported — Pi has no
    language-server bridge.
    ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
    Scope: Project (this repository)
  ❯ Configuration: (x) Base  ( ) Local
    [ ] Partial (omit unsupported components)
    [ ] Map model (Claude to Pi)
    Install
  Info 1–4 of 19
  ↑↓ move · ← → choose · Space/Enter next
  PgUp/PgDn info · Esc back · ? help
```

The form of several plugins has no Info. Its rows are the trust warning (two rows), Scope, Configuration, Partial, Map model, `Selected plugins (4)`, `Install 4 plugins`. They are the same at 60×20, 80×24 and 100×32.

- Scope or Configuration with one permitted value is text and takes no focus.
- Omissions and `{options not set}` come first, then the supported parts, then the description. Text wraps at `width - 7`.
- Info has no scroll bar. The range `Info 1–4 of 19` shows only when the text does not fit. Page keys move by a full window and the wheel by one row. The arrows stay with the choices.
- When the content is unknown the form says `Status: remote · Version: unknown` and `Compatibility unknown until the source is fetched.`
- An unavailable plugin shows Info with the reason, and `Partial cannot override this unavailable result.`

**What Pi's form does today.** The scroller, the page keys, the wheel and the range row exist (`PB` 1857-1899, 2286-2320, 2831). Assumptions that break:

| Assumption | Place | Change |
| --- | --- | --- |
| an item has no options or exactly two | `PB` 241-248 | a third kind, a checkbox with the marks `[ ]` and `[x]` |
| a form always opens on its last row | `PB` 1009 | first choice when a member needs Partial |
| a form holds one `detail` | `PB` 195-201, `edge/browser/open-pages.ts:47-65` | a batch form holds names and options, and a rule in `renewPages` |
| a change of the scope makes a new form | `PB` 1077-1121 | keep the marker, Partial and Map model. If the new offer is unknown or has other omissions, the consent rule of P7 applies |
| an offer is `available` or a document | `PB` 1028-1040 | three states reach the form |
| `infoRows` in install mode has no omissions first | `edge/browser/info-rows.ts:175-203` | sort, and add `problemRows` |
| every failure leaves the form | `PB` 1674-1730 | "needs Partial" stays |

## Results, Messages and Retry (question 8)

`[RUN pin]` for the first seven rows:

| Case | Text | Mark | Afterwards |
| --- | --- | --- | --- |
| all installed | `Installed 3 plugins.` | ✓ | list, selection empty |
| all installed, a row shows the other scope | `Installed 2 plugins in Project scope.` | ✓ | list |
| some need Partial | `Installed 2 plugins in Project scope. Needs Partial: tool-07.` | ✓ | list, `tool-07` stays checked, footer `i install 1` |
| installed, partial, unavailable | `Installed tool-06 in Project scope. Needs Partial: review-kit, tool-18. Unavailable: tool-19.` | ✓ | the unavailable one lost its check |
| all need Partial | `Needs Partial: review-kit, tool-05. See Selected plugins.` | ⊘ | the form stays |
| one, unavailable after its download | `Nothing installed. Unavailable: tool-19.` | ⊘ | Info with the reason |
| a failure | `Install failed: source unreachable.` | ⊘ | the form stays, all stay checked |
| one plugin needs Partial | `review-kit needs Partial.` | ⊘ | the form stays, no Retry |

The pin fails as a whole or not at all, so these texts are ours. Proposed, in this order, each part only when it is not empty: `Installed …. Failed: a, b and 2 more. Needs Partial: …. Unavailable: …. Not started: ….` A stopped batch begins with `Canceled.` when nothing was installed. Name three and then `and N more`, as terminal.mjs does for `Needs Partial`.

- **Mark:** ⊘ when nothing was installed, something failed, or something was not started. Else ✓. The notes of dependencies and requirements follow the parts.
- **Where it leads:** something installed → the list. Nothing installed and all members still exist → the form, as in the pin. For one plugin a failure still returns to its page (PBO-05, reviewed in Phase 3).
- **Messages:** `commands` already is a list, and `message-rows.ts` already draws several. A batch adds one command for each member that ran or was not started. The page shows the causes under the name of each failed member.
- **Retry** repeats failed and not started members. It leaves out those that need Partial, are unavailable, are installed now, or lost their marketplace.

| Rule of today | Reuse | Missing |
| --- | --- | --- |
| `retrySelection` (`edge/browser/retry.ts:113-149`) | the shape: one operation, many targets, a list `only` | its branch for many covers only `fetch` |
| `installScopes` (39-48) | yes | it wants `available`. Add `partially-available` and `remote` |
| `canInstall` (55-65) | yes | `isDeclared` refuses a plugin that is declared but **not installed**, so Retry never shows for it. Require `installed`. Also a dependency record hides Retry |
| `unfinishedAfter`, `workRow`, `stillRow` (`edge/browser/operation.ts`) | the row `Installing X: n of N done` | reports and end texts are made for a fetch |
| `mayRetry` (`PB` 1569-1591) | yes | must also be false when only "needs Partial" is left |
| `Selection` (`edge/browser/browser-session.ts:10`) | yes | a kind for an install of many: names, scope, configuration, Partial for each member, Map model |

When a Retry succeeds, its members leave the selection by the same rule as after the first run. A consent for Partial stays valid in Retry only for a member whose offer did not change. Otherwise it counts as needing Partial again.

## Races (question 9)

| Situation | Rule |
| --- | --- |
| the user toggles boxes while a batch runs | the batch uses its snapshot. At the end only installed and unavailable members leave the selection. A box that the user cleared stays clear |
| the user checks a new plugin during the run | it stays checked and is not part of the batch |
| a batch form is open when another operation ends | renew: drop members that are installed, unavailable or gone. Keep the options. Leave the form when no member is left |
| the chosen scope is no longer permitted | take the first permitted one, and remember the user's choice (TUI-S66) |
| the user moved away before the end | the result shows as a notice and a message. The page does not move (`isThere`, `PB` 1522-1554) |
| "needs Partial" arrives after the user moved | no form change. The message says it |
| a second browser opens during the run | it has an empty selection. The result reaches `session.view`. Only the browser that owns the selection removes checks |
| the browser closes | the running member ends, no other starts, and the message lists the rest with Retry |
| another Pi installs a member | row 9: `{already installed}`. In a batch count it as installed and drop the check |
| another Pi holds the lock | that member fails, and Retry offers it |
| the marketplace was removed or replaced | "The marketplace changed" fails that member. A name that is gone leaves the selection |
| Cancel and the last member | if nothing was left to start, the result is a normal one, not a canceled one |
| Cancel during the download of one plugin | nothing is installed, also when the download ended at the same moment |
| an install starts from a plugin's page while it is also checked | after success its check goes |
| Ctrl+R or a second action during the run | refused with the one line of today (`Still installing…`) |

## Inventory of prototype behavior

"New" marks what the prototype does not have.

| ID | Behavior | Decision |
| --- | --- | --- |
| O1 | The form of one plugin shows name, status, version, support and description inline | D-01 |
| O2 | Omissions and `{options not set}` come first | D-01 |
| O3 | A second scope shows the offered version and content | D-01 |
| O4 | Page keys and wheel scroll Info. Arrows stay with the choices. The range shows only when needed | D-02 |
| O5 | Warning, choices and action stay on screen at 60×20 | D-02 |
| O6 | A change of the scope reads the offer again and keeps marker and options | D-03 |
| O7 | An unavailable plugin shows its reason in place of the form | D-04 |
| O8 | `Install` and "Install shows what Partial will omit." on the page of a partial plugin. `Install` on the page of a remote one | D-23 |
| O9 | The form opens on Install, or on its first choice when Partial is needed | D-06 |
| P1 | Partial and Map model are checkboxes, off at first, and become flags | D-05 |
| P2 | Without consent nothing changes, and Info is at its top | D-06 |
| P3 | A partial install names what was omitted | D-09, new |
| P4 | Map model sets the model of the installed agent | D-05 |
| P5 | A remote plugin is downloaded, read and then installed | D-07 |
| P6 | Cancel during the download, not during the install | D-21, new |
| P7 | Consent from before the content was known does not count | D-08, new |
| P8 | A failed download changes nothing | D-07 |
| P9 | Requirements that are not met give a warning, not a refusal | D-09 |
| C1 | Box and columns on Browse and in a catalog. Description indented by 6 | D-10 |
| C2 | Only available, partial and remote rows have a box | D-10 |
| C3 | Space and a click on the box toggle | D-11 |
| C4 | The selection survives search, filters, paging, tabs and refresh | D-12 |
| C5 | `i` installs the selection, and starts a search without one | D-13 |
| C6 | The footer shows the count, and `(H hidden)` | D-13 |
| C7 | A narrow footer drops the search hint, then the movement hint | D-13 |
| C8 | A search or filter without rows still shows the key | D-13 |
| C9 | A marketplace's page installs only its own plugins | D-13 |
| C10 | An unavailable plugin or a lost marketplace ends a check | D-14 |
| C11 | Two rows of one name share a check and count once | D-12 |
| B1 | A selection of one opens the form of one plugin | reviewed difference |
| B2 | The rows and the header `Install · N plugins` | D-15 |
| B3 | The starting scope, and only scopes and configurations that all members permit | D-15 |
| B4 | `Selected plugins` lists members, and each opens its page | D-15 |
| B5 | Coming back keeps options and marker | D-15 |
| B6 | The form follows its members when the lists change | new |
| B7 | One typed install for each member, in the order of the list | D-16 |
| B8 | A failure does not stop the others | D-16 |
| B9 | A member that came in as a dependency becomes explicit | D-17, new |
| B10 | The work row counts members | D-20, new |
| B11 | Cancel and closing stop before the next member | D-21, D-22, new |
| X1 | `Installed N plugins`, with the scope when it differs | D-18 |
| X2 | Needs Partial beside installed ones keeps ✓ | D-18 |
| X3 | All need Partial: ⊘, the form stays | D-18 |
| X4 | Unavailable members are named and lose their check | D-18 |
| X5 | Failed and not started members are named and stay checked | D-19, new |
| X6 | Three names, then `and N more` | D-18 |
| X7 | The message has one command and the causes for each member | D-18 |
| X8 | One reload notice when any member needs it | new |
| Y1 | Retry repeats only failed and not started members | D-19 |
| Y2 | It keeps scope, configuration, Map model and consent for each member | D-19 |
| Y3 | It never repeats one that is installed now, also by another Pi | D-19 |
| Y4 | It goes away when nothing is left | D-19 |
| Y5 | Its success ends the checks | D-19 |

## Architecture Patterns

### Data flow

```text
Space / click ──> selection (names) ──> footer: i install N (H hidden)
                        │ i
              one name  │  several names
          ┌─────────────┴──────────────┐
          v                            v
   read offer (typed info)       batch form ── Selected plugins ── plugin page
   unavailable ─> Info                 │ Install N plugins
   else ─> form with Info              v
          │ Install              snapshot of members and flags
          v                            │
   remote, or Partial of a       for each member: stop asked? ─yes─> not started
   movable source? ─yes─> typed        │ no
   fetch (Cancel) ─> read offer        v
          │ no        │          source check ─> typed install ─> classify row
          v           v                │
   compare offer ─> consent? ─no─> stay on the form
          │ yes                        │ all done or stopped
          v                            v
   typed install ─> classify ─> message, reload flag ─> read lists
                                       │
                         drop checks ─> show result ─> Retry for the rest
```

### Recommended module split

| Module | Owns | Test |
| --- | --- | --- |
| `edge/browser/selection.ts` (new) | names, toggle, hidden count, members of a market, what ends a check | `test/edge/browser/selection.test.ts` |
| `edge/browser/install-form.ts` (new) | items of both forms, permitted scopes and configurations, starting values, renew | paired |
| `edge/browser/batch.ts` (new) | the loop, the stop, outcomes, texts, unfinished members | paired |
| `edge/browser/footer-hints.ts` (new, only if `PB` grows too complex) | hint priority | paired |
| `BR` | rows of the typed install, the three steps of a remote install, one member of a batch | `test/edge/handlers/plugin/browse.test.ts` |
| `info-rows.ts`, `retry.ts`, `operation.ts`, `shown-command.ts`, `open-pages.ts`, `browser-session.ts` | small extensions | exist |

`BR` has 758 lines. If the classification of rows does not fit the limits, move it to a module beside it. The names are a proposal `[ASSUMED]`.

### Pattern 1: one typed result, one closed outcome

Give each install one of `installed | partial | needs-partial | unavailable | failed | not-started`. The form, the batch, the marks and Retry switch over that union, so the compiler finds a missing case.

### Pattern 2: stop is not abort

`work.cancel` is an `AbortController` today, and `cancelWork` aborts at once (`PB` 1445-1455). A batch needs a second kind that only sets a flag. Keep both behind the same key and the same `Canceling…` row.

### Anti-patterns to avoid

- **Reading causes to classify.** They are prose. Use the status and the reasons.
- **Wrapping an install in the abort scope.** It would stop git inside a transaction.
- **Keeping records in the selection.** They get old. Keep names and look them up.
- **A second list of eligibility rules.** The box, `i`, the form and Retry use `installScopes`.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
| --- | --- | --- | --- |
| install of many | a new orchestrator | the typed install handler, N times | locks, rollback and config are solved there |
| support text | a new text for omissions | `limitRows` and `problemRows` of `info-rows.ts` | the same words as Info |
| scrolling | a new scroller | `viewport.ts` | bounds and wheel are tested |
| the shown command | string joining in the browser | `commandArgs` (`edge/browser/shown-command.ts:27-34`), with `--partial` and `--map-model` last | the handler parses the same text |
| cancel of a download | a new process kill | `runWithGitAbortSignal` | process groups and staging are solved |
| cut and wrapped text | slicing strings | the width functions of pi-tui and `clean` | wide characters |

## Common Pitfalls

| Pitfall | Why it happens | How to avoid it |
| --- | --- | --- |
| A partial install looks like a failure | `appliedStatus.install` is one status (`BR` 385-393) | classify all statuses in the first plan that sends `--partial` |
| Every install with a flag is refused | `runSelection` accepts only `--local` or nothing (`BR` 241-285) | change `commandArgs` and this check together |
| Prune removes a selected plugin | the member was skipped, because it was there as a dependency | run the typed install. A scenario runs `prune` afterwards |
| `i` in a search for "issue" opens a form | `i` is also a letter | act only while no field is open and something is checked |
| Steps do not wait during a batch | `isWorkRow` wants `…` at the end of `Installing …` (`features/lib/plugin-picker.ts:423-427`) | teach it `Installing X: 1 of 3 done   Cancel ^X` in the same plan |
| Names are cut four columns earlier in many scenarios | the box takes columns on every row | ship the columns in a plan of their own |
| Enter after an install hits Disable | it is the first action of the new page | the marker goes to Info, also after a partial install |

## What must change in the evidence tools

**State now, `[RUN]`:** `node scripts/tui-compare.mjs --case I1` fails at its first frame, row 7: expected `[`, actual `○`. `--self-test` has 43 passes and one failure, "a wrong reason of a failure changes the comparison", which reads the current phase. `scripts/tui-scenarios.mjs:1726-1730` stops because it wants `current_phase: 3`. None of these is part of `npm run check`.

**First change.** 24 places in `tui-compare.mjs` compare with phase 4. Replace them by a set of names of controls that Pi does not have yet, for example `gutter`, `space`, `partial`, `map-model`, `offer`. Each plan deletes the names and rules of what it ships. The last plan asserts that the set is empty and is gone. Then the comparison can be green after each plan.

| Rule | Lines | Ends with |
| --- | --- | --- |
| `Space select` | 294-295 | checkboxes |
| `dropGutter`, `extendCut`, `shiftDescription`, `stageCatalog`, `clippedOffers`, `Selection checkbox` | 307-319, 510-554, 833-950, 1190 | checkboxes |
| Partial and Map model in `hiddenRows`, the long offer, `revealCompanion`, `Info range`, `Info spacing` | 465-466, 578-623, 644-694, 715-790 | the form of one plugin |
| `omitOffer` and `Partial note (gap)` | 1043-1056, 1175 | the form (partial), remote install (remote) |
| the self-tests of these rules | 2475-2502, 2817-2905, 3155-3472 | with their rules |

**Rules to add:** the form for a selection of one (B1), the consent after a download (P7), `Fetching` before a remote install if a frame shows it, and the failure texts of a batch. Rules for D-PBT-06, D-PBT-07, PBC-04, PBC-05 and PBO-05 stay. Rules due in phases 5 to 8 stay.

**`tui-scenarios.mjs`:** set the guard to 4 after a review of `onlyInPi`. New scenarios of B9 to B11, X5, Y1 to Y5, P6 and P7 belong there.

**What the change of the columns touches.** 384 lines in 21 feature files have a plugin row with an icon and a scope. The most are in `install-results` (49), `search` (44), `navigation` (43), `filters` (39) and `pointer` (31). Rows of Installed and of pages do not change, so the real number is smaller `[ASSUMED]`. The unit test of the browser has 50 such lines. Prefer a change of the shared reader of rows, if it can ignore the box where a scenario is about something else.

**Fixtures of the pin:** partial, remote to each of three states, options, dependencies, installations, `defaultEnabled` and one failure exist (`scripts/tui-reference.mjs:133-318`, and cases with partial and remote plugins in `tui-browser-cases.mjs`). Missing: a failure of one member, the text of a batch in `seedResult`, and an omission inside a dependency.

**Cases to add:** selection hidden by a search, by a filter and on another tab; the narrow footer (TUI-S87) at 60 and 61 columns; the batch form at the three sizes; `Selected plugins` and back; a mixed batch; all need Partial; one checked plugin; long compatibility text at 60×20; the same name in two scopes; monochrome and light.

**In Pi only (D-24):** what is on disk, progress, Cancel, closing, a failed member, dependencies, locks, a repository that moved, Retry after another Pi installed a member.

## Order of work

Eight plans, one after the other. All but the first change `plugin-browser.ts`, so none can run side by side.

| Plan | Content | Rows |
| --- | --- | --- |
| 1 | Evidence tools: the list of controls that have not shipped, the guard, the self-test. Typed rows: `resultFor` knows `partially-installed`, `partially-available` and `unavailable` | none visible, ground for P2 and P3 |
| 2 | The form of one plugin: partial offers, omissions first, Partial and Map model with their flags, staying on the form | O1 to O9 (partial), P1 to P4, P9 |
| 3 | Remote install: download, second read, consent, Cancel, `Install` on a remote page | O8 (remote), P5 to P8 |
| 4 | Checkbox columns and the selection: rows, Space, click, what ends a check, `Space select`. All scenarios with Browse rows | C1 to C4, C10, C11 |
| 5 | `i install N`, the footer, the batch form, `Selected plugins`, and a plain run of all members with counts | C5 to C9, B1 to B8, X1 |
| 6 | Full results: every mix, dependencies, remote members, flags for each member, messages with several commands, what stays checked | B9, X2 to X8 |
| 7 | Progress, Cancel between members, closing, and Retry of a batch with the two fixes in `canInstall` | B10, B11, Y1 to Y5 |
| 8 | Whole journeys, full comparison, both profiles, `04-CASES.md`, README and changelog | all |

**Signs that a plan is too large:** it changes the columns and also behavior. It adds more than one new module and also changes comparison rules. It needs new steps, new fixtures of the pin and new code of the loop at the same time. Plans 5 and 7 are at the limit. If plan 5 grows, move `Selected plugins` and coming back (B4, B5) into plan 6. If plan 7 grows, make Retry a plan of its own, which gives nine. Plans of Phase 3 took 75 to 125 minutes.

## Code Examples

These are sketches. The names are proposals `[ASSUMED]`, the statuses are quoted in question 1.

### Classify an install row

```typescript
type InstallOutcome = "installed" | "partial" | "needs-partial" | "unavailable" | "failed";

function installOutcome(row: ActionRow["row"]): InstallOutcome {
  switch (row.status) {
    case "installed":
      return "installed";
    case "partially-installed":
      return "partial";
    case "partially-available":
      return "needs-partial";
    case "unavailable":
      return "unavailable";
    default:
      return row.reasons.includes("installs disabled") ? "installed" : "failed";
  }
}
```

`skipped` keeps its own branch above it (`BR` 494-559).

## Assumptions Log

| # | Claim | Section | Risk if wrong |
| --- | --- | --- | --- |
| A1 | A set of unshipped controls can replace the phase number in all 24 places without other changes | Evidence tools | plan 1 grows, or the comparison stays red until plan 4 |
| A2 | The number of scenarios that change with the columns is well below 384 lines | Evidence tools | plan 4 must be split |
| A3 | Forty installs from local folders take 3 to 5 seconds | The batch | progress matters more or less than expected |
| A4 | The module names and the split keep both complexity gates green | Module split | another split |
| A5 | The harness loads pi-subagents in both profiles, so Map model can be proved there | Map model | the scenario needs a fixture |
| A6 | The time between the second read and the install is short enough to accept the window | Remote install | a plugin that moves often can omit more than shown. The result still names it |

## Open Questions (RESOLVED)

`04-CONTEXT.md` settles all five: 1 in D-09; 2 against the recommendation, with the labels of the prototype; 3 and 5 as deferred ideas; 4 as recommended.

1. **Unset options (D-09).** The code and the pin agree against the context. Recommendation: correct D-09 before planning.
2. **The form for one checked plugin.** The context and the pin differ. Recommendation: keep the context, because TUI-S119 speaks of "the single-plugin install form, including a single checked plugin".
3. **A dependency that needs Partial.** Should the form warn before the install? The offer has no such fact. Recommendation: not in this phase. Name it in the result, and record a follow-up for `info`.
4. **A failed batch and the form.** When nothing was installed, the pin stays on the form. PBO-05 sends a failed single operation back to its page. Recommendation: stay on the form for a batch, because the members stay selected and the form still has the options.
5. **Row 28.** Installing a plugin that the config declares as disabled leaves a record that the next `apply` undoes. It is a defect or a choice of the typed command. Recommendation: record it in the backlog. Do not touch it here.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| In a batch, `--partial` goes only to members with known content | give it to all, as the pin does | low: one condition and one scenario |
| A small window between offer and install is accepted | pin the shown commit in the typed install | medium: a new parameter through the install code |
| An omission in a dependency is named only after the install | resolve the dependencies in the offer | medium: `info` changes |
| One checked plugin uses the form of one plugin | copy the pin's `Install 1 plugin` form | low: texts and one comparison rule |
| ⊘ also when something was not started | ✓ with the names | low |
| A set of unshipped controls in the comparison | the phase number, and a red comparison inside the phase | low |
| Map model is lost after Disable and Enable | store the choice in the record | high: the state schema |

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
| --- | --- | --- | --- | --- |
| Node | everything | yes | 26.15.1 | none needed |
| git | remote installs from `file://` or loopback | yes | 2.56.1 | none |
| The pinned commit `a0b0e3cb…` | comparison | yes, the runs read it | | none |
| Space on disk for captures | comparison | `/var/tmp/pbt` | | set `TMPDIR` |

**Missing dependencies:** none. No network is needed.

## Validation Architecture

### Test framework

| Property | Value |
| --- | --- |
| Framework | `node:test`, cucumber-js in a real Pi terminal, pinned comparison |
| Config file | `cucumber.json`, `package.json`, `scripts/tui-*.mjs` |
| Quick run command | `npm run test:coverage:direct -- test/edge/browser/<module>.test.ts` |
| Full suite command | `npm run check` |

Scenarios: `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '<title>'` in Pi, `node scripts/tui-scenarios.mjs '^<title>'` on the pin. Comparison: `node scripts/tui-compare.mjs --case <ID>`, or `--all` (about two hours).

### Phase requirements to test map

| Req | Behavior | Test type | Automated command or file | File exists? |
| --- | --- | --- | --- | --- |
| PBL-01 | offer inline, omissions first, scroll, fixed controls | unit, scenario, comparison at 60×20, 80×24, 100×32 | `info-rows.test.ts`, `plugin-browser.test.ts`, `install.feature` | extend |
| PBL-01 | second scope shows the offered version | scenario | `install-scope.feature` | extend |
| PBL-01 | unavailable shows the reason at once, also after a download | scenario | new `install-partial.feature` | no |
| PBL-03 | no consent: nothing on disk. Consent: skill on disk, `unsupported` in the record, loaded after Reload | scenario | `install-partial.feature` | no |
| PBL-03 | the three outcomes have their own text | unit table over the rows of question 1 | `browse.test.ts` | extend |
| PBL-03 | consent before a download does not count. A repository that moved | scenario with a local git host | `install-partial.feature` | no |
| PBL-03 | Map model: the `model:` line in the agent file | scenario | `install-partial.feature` | no |
| PBL-04 | the selection survives search, filter, paging, tab, refresh. Hidden count | unit, scenario, comparison | new `selection.test.ts`, new `selection.feature` | no |
| PBL-04 | TUI-S87: the narrow footer | unit, comparison | `plugin-browser.test.ts` | extend |
| PBL-04 | `Selected plugins` and back keep the options | unit, scenario | new `install-form.test.ts`, new `install-many.feature` | no |
| PBL-05 | one member of each outcome is accounted for | unit table, scenario | new `batch.test.ts`, `install-many.feature` | no |
| PBL-05 | a member that is also a dependency becomes explicit, and Prune keeps it | scenario | `install-many.feature` | no |
| PBL-05 | Cancel and closing: the request log of the git host shows nothing for the third member | scenario with a held response | `install-many.feature` | no |
| PBL-05 | Retry repeats the rest only, also after another Pi installed one | unit table, scenario | `retry.test.ts`, `retry.feature` | extend |

### Sampling rate

- **Per task commit:** direct coverage of the changed pairs and the scenarios of the area. The hook runs `npm run check:commit`.
- **Per wave merge:** `npm run check`, and the comparison cases of the area at the three sizes.
- **Phase gate:** `npm run check`, both Cucumber profiles over `features/plugin/tui`, `tui-scenarios.mjs`, `tui-compare.mjs --all`, `--self-test`, `tui-browser-cases.mjs --test-audit` and `--audit-cases`, and `npm run test:tui`, all on one tree.

### Wave 0 gaps

- [ ] `scripts/tui-compare.mjs`: the set of unshipped controls, and the failing self-test
- [ ] `scripts/tui-scenarios.mjs`: the guard
- [ ] `features/lib/plugin-picker.ts`: the work row of an install of many
- [ ] fixtures in Pi: a partial plugin with a skill, one with an agent and a model, git plugins that turn out available, partial and unavailable, a repository that moves between two steps, a host that holds a response
- [ ] new feature files `install-partial`, `selection` and `install-many`, with the pairs of the new modules
- [ ] `04-CASES.md`

No framework install is needed.

## Security Domain

`security_enforcement` is not in `.planning/config.json`, so it counts as enabled, at ASVS level 1.

### Applicable ASVS categories

| Category | Applies | Control |
| --- | --- | --- |
| V2, V3, V6 | no | git uses the user's own setup, unchanged. The selection is program memory |
| V4 Access control | yes | every member passes both gates and the trust warning. Consent is explicit |
| V5 Input validation | yes | the token check of names, `clean`, `safeProse`, no command string as input |
| V7 Errors and logging | yes | `redactShownText` before storage, also for causes of a batch |

### Known threat patterns

| Pattern | STRIDE | Mitigation |
| --- | --- | --- |
| a repository changes after the user read the offer | Tampering | the second read, and a refusal without consent. With consent the result names what was omitted |
| consent for one plugin is used for another | Elevation | consent is stored for each member, with its content known |
| a dependency brings in code that the form did not show | Elevation | the form names the dependencies, the result names each one that was installed |
| a hidden checked plugin is installed by surprise | Repudiation | `(H hidden)`, `Selected plugins (N)`, the count in the action |
| a plugin name draws a false box or result | Spoofing | `clean` on every row, and callbacks hold records |
| a stored batch is replayed against another source | Tampering | Retry checks the source of the marketplace for each member |
| many installs start many processes | Denial of service | one member at a time, one operation at a time |

## Sources

### Primary (HIGH confidence)

- The source files, scripts and features named with lines above, read on 2026-12-24 and 2026-12-25
- Three runs of the typed `install`, `info`, `fetch`, `enable`, `disable` and `prune` in a temporary home, and two runs of the prototype
- `terminal.mjs` at the pin `a0b0e3cb`, `.planning/sketches/MANIFEST.md` (TUI-S58 to S66, S78 to S87, S99, S103, S119)
- `04-CONTEXT.md`, `01-CASES.md`, `02-CASES.md`, `03-CASES.md`

### Secondary and tertiary

- None. No web search was used.

## Metadata

**Confidence breakdown:**

- Typed install, offer and flags: HIGH. Every state was run.
- Prototype: HIGH. Its forms and texts were read from its screen.
- Module split and size of the plans: MEDIUM. They come from the sizes of Phase 3.
- Races: MEDIUM. They come from reading, not from a run.
- Evidence tools: HIGH for what fails today, MEDIUM for the effort.

**Not verified:** two Pi processes at once, a cancel in the middle of a download that leads to an install, any run in a real Pi, submodules and package installs in a batch.

**Research date:** 2026-12-25
**Valid until:** 2027-01-24 for our code
