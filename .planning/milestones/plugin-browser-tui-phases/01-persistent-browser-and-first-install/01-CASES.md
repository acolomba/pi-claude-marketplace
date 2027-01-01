# Phase 1 browser cases and evidence contract

COVERED in the source audit identifies the plan that owns each check. The replay and production evidence below record execution results. The December 17 comparison and spike tests are design inputs only.

## Execution rules for every plan

- Trace callers first with CodeGraph when indexed. Follow AGENTS.md, the TypeScript style, unit-test, Cucumber, TUI, committing and local-verification skills and their applicable rules. Preserve the real Pi context, mode, foreground gate, generation guard, offline reads, project trust, locking, containment, atomic writes and recovery. Read the NFR-5 decision rows before modifying any process or network launch path. No runtime imports of fixtures or planning data, new packages, public network, credential prompts, direct terminal ownership, console output or product streams.
- Use the existing Node runner and mirrored owner tests, explicit dependencies and strict assertions. No coverage exclusions or test-only production exports. Before removing an unused export or file consult the installed Fallow skill and run its dead-code trace on that path and symbol. Trace duplication before consolidating it. No file deletions planned. Replace only the obsolete picker branches, labels and tests specified in 01-01 and 01-03. Keep all real typed commands and their defaults.
- Stage a scenario with its behavior. Red-prove every new or moved scenario at the named assertion before the change, or introduce one isolated plausible defect at a time, prove the named case fails, undo only that change and rerun green. A timeout in setup or an undefined step proves nothing. Preserve test, example, profile, command, fault, failed observation and passing revision. Retain full expected rows in display order, including counts and omitted actions. No step may read a production test hook. Use the existing offline stand-ins, bounded waits and scenario cleanup. Run focused pairs and scenarios during development. Keep all hooks enabled. Commit titles and bodies describe the behavior without milestone, phase or plan IDs.
- The orchestrator runs `npm run check` on the combined tree at each completed wave, phase and merge gate. A timeout at 2,400 seconds fails. A commit hook checks staged inputs only. Reuse only an in-session passing gate for identical inputs under `.agents/skills/local-verification/rules/gates.md`. Record command, exit, commit, Node version and scope. Include both profiles and per-pair 100% line, branch and function coverage. Independently require `npm run test:tui` and `node scripts/tui-compare.mjs --all`. Use separate per-run artifacts and disposable homes in concurrent work.
- Keep uncertain decisions in `tmp/plugin-browser-tui-decisions.md` for review. Report them in the corresponding SUMMARY. Include Threat Flags even when none. No version changes. Prefix any GSD window description with [plugin-browser-tui]. No feature, source or test file is removed by this plan set.

## Reference and fixtures

Use [the manifest](../../sketches/MANIFEST.md) through TUI-S119, then the executable [spike](../../spikes/029-plugin-browser-terminal/README.md) pinned at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Later amendments win. Reuse the [study](../../spikes/029-plugin-browser-terminal/FLOW-COVERAGE.md) and [route inventory](../../spikes/029-plugin-browser-terminal/PI-DIFFERENCES-REVIEW-2026-12-17.md#final-route-and-option-inventory). D-PBT-01 governs interactions. D-PBT-02 requires both independent frame evidence and production behavior. D-PBT-03 is outside this phase.

Use one small neutral fixture per example. Start each side in a different temporary home. Seed real local directories, manifests, skills and records through production commands. Seed only corresponding facts in the reference empty fixture. The typed twin gets a third home when comparing mutations. Use User and Project with distinct sentinel files, unrelated declarations and prior bytes where relevant. Unless stated otherwise both layers start without the target plugin. Use `app@tools` 1.0.0 from User/Base, `lint@extras` 2.0.0 from Project/Base, a long formatter sibling and a versioned skill with exact body. A second source named tools can offer app 2.0.0. No service may contact the public network. Separate permissible completion-cache churn from the durable footprint.

The feature index below maps each case to its production scenarios. Titles are literal. A slash between targets denotes scope and configuration. Comma-separated examples enumerate distinct rows. Where only two variants share a title, keep them as separate explicitly named scenarios or consecutive independent entries in one journey, following the Cucumber three-row outline rule. Standard checks apply to every row.

- **Read** means inspect the full visible state, available actions, order, selected values and cursor. Assert no network for discovery and no changes to either durable footprint.
- **Write** means compare the exact typed invocation in the separate home and independently assert expected Base and Local files, marketplace and plugin keys, unrelated keys, state, version, enabled value, actual staged resource contents and the other scope's bytes. Check the command's public list and effective activation after leaving and reloading Pi where applicable. Preserve a lexical pluginRoot and canonical project pluginData. Require precisely one result with the correct severity, recipient and activation need, updated detail and lists, and no duplicate editor notice. Never infer an effect from the displayed command.
- **Cancel** means remember both scopes, issue the indicated keys, prove correct destination and compare config, Local, state and materialized resource bytes or absence after a settled editor command. No dispatch, automatic retry or network.
- **B** means open bare `/claude:plugin`. **X** means open `/claude:plugin browse`. Both correspond to opening the reference BrowserPrototype with the same fixture. **D(id)** means move by Up or Down from the recorded starting focus to the named row and Enter. **F** means Enter on Install. **S(value)** and **L(value)** mean navigate by arrows from the current action to its Scope or Configuration row, select by Left or Right, check the selected value and return by arrows to Install. A fixed choice is read as text. **Go** means Enter once on the focused Install action. **T** is Right from Browse to Installed. **Back** is one Escape. **Exit** means Back to root then Escape. **Compare** includes all intermediate frames, recording the concrete key bytes and selected items once and replaying the identical sequence on each side. Never search for different keys to make the implementations agree.

### Production feature files

Each file groups the scenarios for one part of the browser. Run both profiles against `features/plugin/tui` to include every file. The case IDs below also cover the companion scenarios named under A6, R5, K4 and M3.

| Feature | Cases |
| --- | --- |
| [entry.feature](../../../features/plugin/tui/entry.feature) | A1, A2, A3, A4, A5, A6 |
| [browse.feature](../../../features/plugin/tui/browse.feature) | E1, E2, E3, E4, C1, C3 |
| [catalog-text.feature](../../../features/plugin/tui/catalog-text.feature) | C5, C6, C7 |
| [navigation.feature](../../../features/plugin/tui/navigation.feature) | K2, K3, K6, K8, K9, K10 |
| [terminal.feature](../../../features/plugin/tui/terminal.feature) | E5, K4, K5 |
| [install.feature](../../../features/plugin/tui/install.feature) | I1, I10, R1, K1, K7 |
| [install-scope.feature](../../../features/plugin/tui/install-scope.feature) | I3, I4, I5, I7 |
| [install-configuration.feature](../../../features/plugin/tui/install-configuration.feature) | I2, I6, I8, I9, R5 |
| [install-results.feature](../../../features/plugin/tui/install-results.feature) | R2, R3, R4, R6, R7, R8, R9, R10 |
| [installed.feature](../../../features/plugin/tui/installed.feature) | C2, C4, M1, M2 |
| [uninstall.feature](../../../features/plugin/tui/uninstall.feature) | M3, M3-confirm, M3-orphan |

### A. Admission and aliases

| ID | Title or named existing example | Input, evidence and reference |
| --- | --- | --- |
| A1 | Browsing outside the terminal UI is refused with a pointer to list | RPC X. Read. Require one usage-error, error severity, false reload, exact mode and list remedy, browse usage, original invocation. |
| A2 | The plugin command with no subcommand is refused as browse outside the terminal UI | RPC B. Same complete contract as A1. Check the whitespace route in the existing registered owner test. |
| A3 | Browse with an argument is rejected | RPC X plus extra. Read. Exact surplus error and usage before any mode refusal. Also preserve features/plugin/usage-errors.feature, “A plugin subcommand rejects a flag it does not accept” rows browse --bogus, browse --scope user and browse extra --bogus, and “A plugin subcommand rejects more arguments than it takes” row browse extra. |
| A4 | JSON mode directs both browser commands to list | B then X in separate one-shot JSON runs. Read. Compare each complete envelope as A1 with json and independent invocation IDs. |
| A5 | Print mode leaves both browser commands silent | B then X in separate print runs. Read. Exit 0, empty stdout and stderr as exposed by the host. Complement with the browse pair checking one error notify, the list guidance and empty usage. |
| A6 | The terminal rejects browse arguments before opening the browser | Examples extra, --scope user, extra --bogus after X. Read. Exact usage and first invalid flag or surplus, no view. Preserve features/plugin/state-generation-refusal.feature “The command "<command>" refuses while the project scope is of another generation and changes nothing (GEN-03)” row browse. |

The reference has no Pi command parser, generation, print, JSON or RPC contract. A1–A6 use production-only evidence. Under A6 add the outline “Noninteractive browse rejects arguments before opening the browser” with examples json/extra, json/--bogus, print/extra and print/--bogus. Check both structured JSON errors and the actual silent print outcome. Complement the latter with the paired notify assertions.

### E and C. Entry, identity and display

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| E1 | Both commands keep an empty browser open | Empty home. B → T → Back, then X → T → Back. Read. The empty Browse next step and empty Installed instruction remain visible, Pi accepts another command. |
| E2 | Both commands show the same local offers | Seed both markets. B → Exit → X. Read. User app precedes Project lint. Both entry points focus app. No download. |
| E3 | An empty marketplace offers no install action | One valid market with no plugins, X → Enter → T. Read. Distinct empty state, no hidden action. |
| E4 | An unreadable catalog leaves the other offers usable | Extras plus broken JSON and an installed record. B → inspect healthy offer → Back → T. Read. Preserve healthy rows, known record and safe error. For a wholly failed read assert the public failure separately. The spike cannot read a broken file. Compare the healthy transitions. |
| E5 | The browser uses its requested width when reopened | Add extras in Pi's terminal. Resize to 80×24, open X at 240×24, Exit, reopen X without a width. Read. Assert both 240×24 frames and the same identity. |
| C1 | Browse separates addable plugins from installed and unavailable records | Add normal, partial and remote rows, fmt installed in Project, ghost missing and a broken catalog. B at 240×40 → T → installed detail → Back → scoped marketplace read. Read. Compare all eligible rows and statuses, no duplicate or unavailable default offer. Preserve actual offered and installed counts where readable, missing-count handling and the unavailable row in its scoped catalog. |
| C2 | Installed keeps equal names from different marketplaces distinct | app in tools and extras in Project, different versions. X → T → inspect each → Back. Read. Require name, marketplace and actual version in stable order. |
| C3 | A shared marketplace keeps each scope's installation and availability | Same tools source in both scopes, app installed in User and lint in Project. B → T → each record → corresponding scoped read. Read. User has installed app and available lint. Project has installed lint and available app. Default combined Browse hides already installed identities. Compare both directions separately. |
| C4 | Installed keeps the same plugin in two scopes | app@tools installed twice, one disabled. X → T → each scoped detail → Info → Enter → Back. Read. Scope and effective status differ, neither offers another install. |
| C5 | Catalog text cannot forge an action | Offer with CSI, OSC, CR/LF, tab, C1, bidi, a fake focus marker, fake result and fake Install row in text. X → D → F → Back → Exit. Read. No untrusted executable terminal bytes, no extra action or line, trust remains visible. Compare shared layout. Unsafe raw-text behavior has no licensed reference equivalent. |
| C6 | Clipped names install the intended plugin | Long valid names with a common prefix and different suffixes, wide and combining descriptions. X at 60×20 → D(second) → F → Go. Write User/Base. Compare raw identifier, refuse ambiguous references before dispatch. Use an owner case if the catalog parser rejects an invalid identity before the UI can see it. |
| C7 | Catalog text fits the terminal cell boundary | Examples empty, controls only, wide CJK plus combining emoji. B → resize 79×24 → 80×24 → D → Back. Read. Check whole graphemes, glyph and status thresholds, single cut, row and trust boundaries. |

### I. Installation choices

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| I1 | Add a local marketplace and install through a resized browser | Preserve terminal marketplace add to Project, formatter sibling, saved User bytes. X 120×40 → 80×24 → Down → Up → D(lint) → F → Go → Info → Back → Back → T. Write Project/Base. Keep exact `lint-skill/SKILL.md`, no Local file. Production replay uses inspection-tools and the original fixture. |
| I2 | The browser installs a plugin in the chosen scope and configuration | Four examples User/Base, User/Local, Project/Base, Project/Local. Respective own-scope markets. X → D → F → S → L → Go → Back → T. Write each. Typed default with no flags also matches User/Base. Verify Project-only text and the Local file when selected. |
| I3 | A project installation uses a user marketplace only when the project lacks it | User tools only. X → D(app) → F → S(Project) → Go. Write Project/Base, include marketplace source and preserve User. |
| I4 | A scope change replaces the offer before confirmation | Two tools records, different versions and components. B → D(app) → F → S(Project) → S(User) → S(Project) → Go. Write Project/Base with the Project version. Prove an old Info cannot replace it. Compare shared control transitions, the synthetic catalog cannot resolve conflicting file-backed sources. |
| I5 | A missing offer in an existing project marketplace prevents fallback | User offers app, Project tools lacks it. X → D → F → S(Project). Read. No substitution or write, precise blocked or absent action, usable Info and Back. The reference lacks this source-resolution distinction. |
| I6 | A scope change restores the preferred configuration | User market in both layers, Project market in Local only. X → D → F → choose Base → S(Project) → S(User) → S(Project) → Go. Write Project/Local. Fixed Local cannot be changed, previous Base returns on User. Include a User-only Local marketplace as a separate forced-choice case. |
| I7 | A second install keeps the original scoped page | Four examples User/Base → Project/Base, User/Local → Project/Local, Project/Base → User/Local, Project/Local → User/Base. Both markets exist with eligible layers. X → T → D(original) → Enter on Install in other scope → L → Go. Write only second scope. Preserve first record, disabled state where seeded, first page and Info focus, identify the new scope and show both rows on Back. |
| I8 | A pending declaration survives installation in another configuration | Examples User Base→Local, User Local→Base, Project Base→Local, Project Local→Base. Seed pending fields including false and nondefault options, market eligible in both layers. B → D → F → L → Go. Write. Both marketplace and plugin declarations survive. Assert actual typed precedence including a declared field versus an absent value. |
| I9 | An unreadable configuration prevents an install | Examples malformed User Base, User Local, Project Base, Project Local. X → D → F. Read. No target admitted by treating a parse failure as absence. Check the safe error and recovery after repair. The fixture cannot parse invalid files. |
| I10 | An installed server is available through the active MCP implementation | A real skill plus local stub MCP server. X → D → F → Go → Exit → existing reload. Write User/Base. Tag @mcp with genuine MCP steps. Confirm the actual loaded implementation and profile-specific materialization and callable server in each isolated home. Only the UI through Exit is modeled. |

### R and K. Results, cancellation and recovery

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| R1 | Repeated confirmation installs the plugin once | I1, send two Enter bytes in one burst at Go. Write. Require one operation witness, one result, Info focus after completion, no second confirmation or editor notice. Use a bounded local barrier for the busy interval, never count repaints as operations. Repeat Enter at rest only opens Info. |
| R2 | An install warning stays with the installed plugin | Use the yarn-lock-only fixture from install.feature. X → D → F → Go. Write User/Base. Retain the diagnostic beside one actual success. No additional operation or duplicate notice. |
| R3 | A dependency already installed is reported as skipped | Preinstall dependency, select its dependent. B → D → F → Go. Write Project/Base. One success accounts for both members and preserves the existing dependency, version and bytes. |
| R4 | A concurrent install in the same layer is refused without another write | Hold X → D → F, then install using a separate real Pi in the same home before Go. Record that new baseline. Go. No second write or reload claim. Report the actual refusal or changed-target prevention. Reconcile the visible record. |
| R5 | A declaration-only install preserves the existing installation | Hold the form at the boundary before the writer acquires the lock. A competing command installs in the other layer. Release, then check the typed LAYER-05 skipped result, both declarations, stable resources and no extra reload. Exercise both Base→Local and Local→Base. If a revalidation intercepts the race, coordinate the existing lock after validation instead of weakening the guard. |
| R6 | A failed install leaves the browser usable | Use the local failure fixture from install-rollback.feature. X → D → F → Go. Check actual failure, rollback and retained files against typed behavior. Back to another valid row. No success or invented rollback. |
| R7 | A changed generation blocks the confirmed install | Open form, use existing generation fixture to change the scope before Go. Assert current refusal, recovery instructions and unchanged new baseline. No hidden write. |
| R8 | A failed refresh cannot erase the installation result | Trigger a local post-write read fault with a controlled filesystem or local service barrier. Go. Independently inspect durable state. Retain actual outcome and refresh problem, keep the old lists with their marker, search and filters since 03-03, let each operation read its offer again, and recover on a fresh read. Pair with deterministic delayed callbacks. |
| R9 | An unavailable inspection replaces installation choices with Info | Open detail, remove offering files before F. Require error, Info, no action, Back to caller, no write. Compare the corresponding blocked fixture. |
| R10 | A no-op never reports a new installation | Bring the selected record to the requested state in a second real session before the pending decision. Assert unchanged bytes, no extra activation and correct refusal versus no-work classification. For a returning handler with no emissions or an unattainable pure no-op use owner tests in addition to the observable declaration-only and stale-target cases. Never manufacture an install success. |
| K1 | Cancelling at the install form leaves both scopes unchanged | Seed one installation and a second available plugin as in the prior scenario. X → D → F → change configuration → Back → Back → Exit. Cancel. |
| K2 | Cancelling on the first screen leaves both scopes unchanged | Same seed. B → Escape. Cancel. |
| K3 | Returning from Info preserves the selected row | X → Down to lint → Enter → Down to Info → Enter → Back → Back. Cancel. Verify the cursor stays on lint after app. |
| K4 | A small terminal cannot activate a hidden install | Examples 59×20, 60×19, 59×19. At F resize, Enter and arrow, restore 60×20. Same cursor and choices. Cancel. Also separately close the undersized view with Escape and Ctrl+C and type a real command. |
| K5 | A released key never confirms installation | X → D → F → raw key-release report and secondary button report. Cancel. No focus change or dispatch. |
| K6 | Interrupting the browser returns control to Pi | B → D → F → Ctrl+C. Cancel. Type list and reopen in that terminal. No retained keys. |
| K7 | Closing during installation lets the real command finish once | At Go hold a trusted local operation at a real observable boundary, Ctrl+C, release. Inspect settled effect once and use the editor. No late redraw, false rollback or duplicate notice. |
| K8 | Reloading Pi after browser exit leaves one usable browser | Open, exit, use Pi's normal reload, then B → T → Back → typed list. Require one response and no old keys. Also drive host disposal while an Info promise is pending in the component pair. |
| K9 | Returning before inspection finishes cannot replace a newer selection | Delay inspection via a controllable local fixture, open and return, move to a second identifiable row and settle the old result. Check current row and no stray feedback. Pair with deterministic stale success and rejection owner cases. |
| K10-fresh | A fresh browser lists installed plugins alphabetically after installing lib before app | Install lib then app in Project before opening X. Verify the Installed tab, tools summary and catalog show app before lib. Exit and check both scopes remain unchanged. |
| K10-reopen | Installing from a marketplace keeps the summary alphabetical after reopening | Start with lib in Project. Install app from tools. Return to the summary and reenter tools. Verify app precedes lib and compare the typed installation and reload. |

R2–R8, R10 and K7–K9 use the shared reference prefix and compare the next representable view where possible. The prototype cannot produce the real lock, failed file reads, host disposal, dependency diagnostics, generation changes or process races. The production claims require real public evidence. Record an unobservable failure as an open gap rather than silently replacing a visible case with a unit assertion.

### M. Retained installed actions

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| M1 | The installed detail keeps its scoped actions | Seed enabled lint@extras in Project and disabled app@tools in User. B → T → D(each) → Back. Read. Enabled actions include Disable, Uninstall and Info. Disabled exposes Enable and Info with the correct scope. |
| M2 | Changing an installed plugin acts on its own record | X → T → D → existing Disable or Enable action → Back. For each direction assert typed-equivalent write, scoped refresh and no accidental install. Use an unambiguous single declaration. |
| M3 | Leaving the removal question preserves the installation | X → T → D → Uninstall → cancel first → Back. Cancel. In the separate scenario “Removing one installed plugin leaves its other scope intact” exercise the existing confirmed path against an isolated two-scope seed. Verify exact typed effect and return to the surviving list. |
| M3-orphan | Removing a plugin leaves its unused dependency installed as promised | Install app@tools from User/Base in User and Project. Only app depends on lib. X → T → Project app → Uninstall → preview → Cancel → preview → Right → confirm → Exit. Cancel preserves both scopes. Only lib@tools and its skill remain in Project. The User records and skills survive. |

Preserve these existing routes through the same handler map. Do not add a new management workflow, automatic action or unapproved key. Use the approved controls relevant to those routes and record any differences before acceptance.

### V. Verification scenarios

| ID | Tool and case | Required evidence |
| --- | --- | --- |
| V1 | scripts/tui-reference.mjs --probe and scripts/tui-compare.mjs --self-test | Resolve the full immutable commit. Empty and populated reference PTYs have independent production peers. Alter one focus cell, a style and a frame position separately. Each change fails with both sides and exact inputs retained. Missing pin, missing side and zero transitions fail. |
| V2 | scripts/tui-compare.mjs --all | Replay each modeled row and example at 60×20, 80×24 and 100×32, below each minimum and through recovery. Include 61×21 and widths 79 and 80. Use dark, light and applicable monochrome. Record case, revision, environment, ordered events, matched transitions, dimensions, theme, exact approved differences and evidence paths. |
| V3 | scripts/tui-browser-cases.mjs --audit-cases plus the real profiles | Check a bijection by case ID, branch and example key to executed feature titles and independent failure evidence. Explicitly link shared scenarios. Verify missing examples, wrong target or missing staged skill fail. Include all A, E, C, I, R, K and M rows and both profiles. |

V1–V3 verify the evidence machinery. Every product behavior they exercise is linked above. No production command is added for these checks. For controls belonging to later roadmap phases, record the affected label, location, decision and exact per-frame disposition. Never silently drop a row or a column to hide differences. Do not display dead controls. A phase boundary alone is not authorization to change the agreed UI. Escalate unresolved differences before acceptance.

### Controls that span phases

The user approved hiding unfinished controls on 2026-12-20. This applies only to interim builds. The following table ties the staged controls to the original unmodified BrowserPrototype in terminal.mjs at a0b0e3cbf. The first column names the affected frames. The last column gives the phase that must compare the complete control and its interaction. The keys in the inventory refer to actions by identity. Record every raw input on each side and require identical events for equivalent states.

| Frames | Reference element | Owner |
| --- | --- | --- |
| E, C, I, R, K and M above minimum | Tab strip, compact position and tab navigation. Preserve Browse, Installed and Marketplaces in order from the start for scoped catalog reads. Settings is in the strip with `Reload now`. Messages joined it on 2026-12-24 (03-02). [Pending and Autoapply](../07-pending-and-autoapply/07-CASES.md) are compared in full. Phase 8 restored Import, Reset and Help in the comparison. | 3, 7 and 8 complete. See [08-CASES.md](../08-import-reset-and-command-help/08-CASES.md) |
| Plugin details, marketplace actions and results | Fetch (03-05), Fetch plugins (03-06) and the Messages count (03-02). `Changes applied. Reload now ^R` is compared in full since 03-01. | Done on 2026-12-24 |
| Uninstall confirmation, and Clear messages since 03-03, without inverse styling | D-PBT-06. Verify the unchanged labels on the pin and a visible marker on Pi as focus moves. Preserve both styled states and the selected action. | Only while inverse has no effect |
| Long results including R13-overflow | Done in 03-03. D-PBT-05 has ended. Pi keeps the page and shows the two rows of the pin, with `See Messages.` first. The whole text is in Messages, and no rule adjusts these frames. | Done |
| C and I offer rows, details and install form | Selection checkbox with the columns that it reserves on every row, Space select, i install, Selected plugins, Partial (omit unsupported components), Map model (Claude to Pi), `Install` on the page of a partial or a remote plugin, and the note `Install shows what Partial will omit.` All of it is compared in full, and no rule hides a part. The file `scripts/tui-unshipped.mjs` tracked the remaining controls at the time. [04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md) has their phases. | Done on 2026-12-26 |
| M and I returning to an installed record | `Actions ^A` on Installed shows as soon as a plugin is installed, with `Update plugins`, `Fetch plugins`, `Reinstall plugins` and `Prune unused dependencies` (05-06, 05-07). The page of an installed plugin has `Update now` (05-03) and `Reinstall` (05-05), and its removal has `Keep data` and `Prune unused dependencies` (05-02). All of it is compared in full, and no rule hides a part. The proofs are in [05-CASES.md](../05-installed-plugin-management/05-CASES.md), "Inventory rows". | Done on 2026-12-27 |
| M3, M3-confirm and M3-orphan | `Prune unused dependencies` starts on in both, and the keys that cleared it on the pin are gone (05-02). M3-confirm keeps the default, and M3-orphan clears the choice with the same keys on both sides. N33-delete in [05-CASES.md](../05-installed-plugin-management/05-CASES.md) removes an unused dependency on disk. | Done on 2026-12-27 |
| E and C roots, market details and empty text | Bootstrap ^B, Add marketplace ^N, marketplace Actions ^A, the sentence `Add a marketplace, or update the ones you have.`, Update marketplace, Enable or Disable autoupdate, Remove marketplace. Both pages keep Browse plugins and conditional source Info. Q1-box now compares the packed page and its catalog. | Done on 2026-12-28 (06-01 through 06-08) |
| Every applicable footer | `? help` and the command reference | Closed in Phase 8. See [08-CASES.md](../08-import-reset-and-command-help/08-CASES.md) |

For each listed control, hide its label, shortcut, hint, focus stop and pointer target until functional. Keep the relative order and normal spacing of surviving elements. Recompute the compact tab index and total from visible tabs. Omit an empty control row and move subsequent rows up accordingly. Keep the original breakpoint and logo rules. The advice to close the browser ended on 2026-12-28 (06-08). Bootstrap and Add marketplace work inside it. Never suggest an inaccessible key or silently relax a safety check.

Expose only functional tab destinations. Keep unfinished actions inside those tabs hidden. Phase 2 shipped the search fields, Scope, Filters, the pointer, the scrollbar and the page keys, so no row above lists them. Phase 3 shipped message history, Fetch, Retry, Reload now and the first row of Settings. Phase 4 shipped the checkboxes, bulk install, Partial and Map model. Phase 5 shipped Update, Reinstall, the options of Uninstall, and Prune, each also for several plugins where the reference has that. Phase 6 shipped marketplace changes (06-01 through 06-08). Phase 7 added Pending, scoped Apply and the Autoapply matrix. Phase 8 added Import, Reset and command help. No controls remain hidden. A view without any working content stays hidden until it has a usable destination.

For each applicable frame, record the case, input index, size, theme, exact omitted control and resulting cell movement, phase due and resolution. Compare against the unchanged reference first. Permit only these deterministic interim changes. An earlier delivery immediately retires its exception. On delivery remove the allowance and rerun the affected baseline cases and new actions. Require zero active exceptions at milestone close.

The resize-only page has no staged controls. Keep the exact minimum and recovery behavior. For every decision above, preserve the primary target, result, order of surviving controls, Back destination, trust warning and scope and layer semantics. The checker must reject an unknown difference, an expired exception and a one-cell mutation next to a known difference. Keep the complete pair of frames before comparison. Never mask a whole row or infer an exception from production output.

## Original picker migration and decision coverage

The previous 14 scenarios in features/plugin/browse.feature map in file order. Preserve the assertions, changing a title only to the listed successor.

| Original lines at e5b3b49f1 | Successors | Protection |
| --- | --- | --- |
| 8, 42 | I1, E5 | Add, resize, selected action, project bytes and explicit width on reopen |
| 65, 74, 83 | A1, A2, A3 | Exact RPC refusals |
| 92 | C1, E4, M1 | Bare command, ordered availability, counts, broken data and installed actions |
| 142, 170, 190 | I2 User/Base, Project/Base, Project/Local | Physical layer, real record, typed list, prior absence and defaults |
| 210, 232 | K1, K2 | No write at the form or root |
| 251 | E1 | Empty marketplace guidance within the live view |
| 258, 274 | C3 Project and User, I7 | Both copies of a shared source and their independent records |

| Active manifest decisions (TUI-S) | Cases and boundary |
| --- | --- |
| 02, 05, 13, 14, 20, 24–27, 29–30, 33, 37, 39–43, 46, 49, 53, 75, 79, 86, 88, 95, 102 | E, C and K. Browse supersedes Search. Use current labels, single focus, scope cues, no false action, cell boundaries and Pi-owned lifecycle. |
| 07, 21, 22 as amended by 119, 55, 58–59, 63, 65–66, 69, 74, 76–78, 111–112, 119 | I, R9 and K1. Use inline version and support, visible trust warning, independent choices, physical-layer facts and remembered preferred layer. |
| 11 as amended by 28, 36 as amended by 48 and 56, 52, 57, 61–62, 71, 73–78 | R and I. Keep accurate outcome, affected scope, appropriate marks, current page and Info focus. |
| 06, 31, 38, 50–51, 68, 72, 73 | M. Preserve existing installed actions and scoped targets. Apply only to reachable retained routes. |

Keep the remainder of the approved interaction record with its owning roadmap phase. No new user-visible choice is delegated to the executor. Use the typed paths for actual effects. Reuse existing research for differences from upstream.

## Source audit

| Source | ID | Feature or constraint | Plan | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| GOAL | 1 | Install a real local plugin and continue in Pi | 01, 03, 04, 05 | COVERED | I1–I10, R1 |
| REQ | PBN-01 | Both aliases, empty guidance | 03 | COVERED | E1–E5 |
| REQ | PBN-02 | Argument priority and output modes | 01 | COVERED | A1–A6 |
| REQ | PBC-01 | Addable offers and distinct scoped records | 03, 04 | COVERED | C1–C4, I7 |
| REQ | PBC-06 | Inert metadata, measured cells and raw identity | 03, 04 | COVERED | C5–C7 |
| REQ | PBO-01 | Exactly one action, truthful result and refresh | 01, 04 | COVERED | R1–R10 |
| REQ | PBO-07 | Pi retains input through exit, interrupt and reload | 01, 03, 04 | COVERED | K1–K9 |
| REQ | PBL-02 | Targets, overrides, second scope and companions | 04 | COVERED | I1–I10 |
| REQ | PBV-01 | Pinned differential replay | 02, 03, 05 | COVERED | V1–V2 |
| REQ | PBV-02 | Public cases and red proofs | 01, 03, 04, 05 | COVERED | V3 |
| RESEARCH | Admission and lifecycle | Existing router, generation, overlay, epochs, disposal | 01, 03, 04 | COVERED | A, E, K |
| RESEARCH | Catalog and offer | Two cached reads, offline Info, physical layers, trust and safe IDs | 03, 04 | COVERED | C and I |
| RESEARCH | Result | Local capture, ordered structured and raw notices, locked real operation | 01, 04 | COVERED | R |
| RESEARCH | Replay | Separate launches, immutable tree, differential controls, no product dependency | 02, 05 | COVERED | V |
| RESEARCH | Validation and stack | No new dependencies, isolated tests, paired coverage, dual profiles, combined gates | 01–05 | COVERED | Execution rules |
| CONTEXT | D-PBT-01 | Approved interaction and typed defaults | 01, 03, 04 | COVERED | Manifest mapping |
| CONTEXT | D-PBT-02 | Independent UI and behavioral evidence | 01–05 | COVERED | V and named cases |
| CONTEXT | Session, Evidence | Await registered handlers and isolate paired fixtures | 01, 02, 04, 05 | COVERED | R and V |

## Probe record

The 23 probe rows map to 21 explicit edge criteria in plan truths and two flagged assumptions. PBN-02, PBO-01, PBL-02 and PBV-02 each cover adjacency, empty and ordering. PBC-01 and PBC-06 each cover empty and encoding. PBV-01 covers boundary, adjacency, empty, ordering and precision.

- **Flagged unresolved assumption, PBN-01, unclassified.** The probe supplied no edge family. Exercise both aliases, empty/partial catalogs and repeated entry via E1–E5. Review any uncategorized behavior at verification.
- **Flagged unresolved assumption, PBO-07, unclassified.** The probe supplied no edge family. Exercise late work, interruptions, disposal and restored editor via K1–K9. Check host limitations explicitly.

The prohibition review keeps product-specific safety and disclosure constraints in the plans. They remain flagged unverified judgment items until reviewed. Standard injection, path traversal and terminal-control risks belong to `$gsd-secure-phase`, the STRIDE rows and ESLint. No invented check descriptors.

## Replay findings for 01-05

The first sweep stopped at a decision checkpoint. This section preserves that baseline. The run used Node v26.15.1 and Pi 1.9.1. The production revision was `2f8e2e111`. The driver was the worktree change committed in `925a081a3`. A formatter required the en dash in the Info range to use a Unicode escape. The two literals have identical values. The subsequent change in `18e515e58` affects only the self-test and negative-control reports. The production extension and prototype stayed unchanged.

### V1 controls

`node scripts/tui-reference.mjs --probe` passed both tests. `node scripts/tui-compare.mjs --self-test` passed all three tests, including 25 clean frames. The checks rejected a missing example, dropped size, absent theme, missing step, incorrect input order, missing side, stale frame, expired exception and adjacent cell change. Run the negative controls separately. Each returned 1 for its intended difference. Each directory below is under `$TMPDIR` and contains the original 12-step `control.json`, ordered input events and both frame records.

| Argument after `node scripts/tui-compare.mjs --negative` | Observation | Directory |
| --- | --- | --- |
| `focus` | The marker vanished at row 7, column 3. | `pi-tui-compare-H3xL2x` |
| `control` | The `E` in `Enter details` changed at row 39, column 33. | `pi-tui-compare-LpwX2e` |
| `missing-transition` | The second sequence ended after 11 frames. The last recorded indexes were 11 and 10. | `pi-tui-compare-cGIFLH` |

### V2 paired terminals

`node scripts/tui-compare.mjs --all` exited 1. The full report is `$TMPDIR/pi-tui-compare-b8ndHk/matrix.json`. Each run creates a fresh directory. Use `node scripts/tui-compare.mjs --case I2-user-local-60x20-light-color` to reproduce one cell, or pass the example ID alone for its initial size. Each subdirectory contains `hosts.json`, `run.json` and the zero-based `N-expected.json` and `N-actual.json`. The event sequence includes the entry command. After entry, both sides received identical input bytes and resizes up to the first difference. No further shortcuts went to a mismatched screen.

The matrix ran all 1,051 pairs. All runs matched in 38 examples (603 pairs). The remaining 28 examples failed in every environment (448 pairs). Of 8,868 scheduled transitions, 1,436 matched without control changes and 4,440 matched after the recorded omissions. The 448 first differences left 2,544 later inputs unsent. A separate read of all 6,324 frame pairs verified the scenario, size, theme, distinct homes, recorded input and both raw frame dimensions. Every failure is a cell mismatch.

Each example ran at 60×20, 61×21, 79×24, 80×24 and 100×32 in dark, light and dark with `NO_COLOR=1`. Except for the five K4 size checks, each also ran at 120×40 in dark. The 60×20 runs check 59×20 and 60×19, ignored keys and recovery after entry. K4 covers the three small sizes in the form, including 59×19, recovery and exits.

For each accepted change, `run.json` records the input index, theme, size, decision, exact control, location, displacement and expiry. The allowances for scope, search and filter hints ended when those controls shipped in Phase 2, and the comparator no longer has them. The rules for the tab strip, message counts and reload guidance expire in Phase 3. Checkboxes, clipped names, description indentation, Space select, Partial and Map model expire in Phase 4. At the terminal floor, the omitted toggles also release space for the fourth Info line and remove its paging hint when all four lines fit. Installed maintenance expires in Phase 5. Marketplace controls and Bootstrap ended their exceptions by 2026-12-28 (06-06). The Help exception ended in Phase 8. The resize warning itself has no exception. After exit, the checker compares host cells against the prior idle screen at the same size.

### Outcomes by example

The table counts matched transitions through the end of each modeled sequence. For a simulated operation this can be only the shared prefix.

| Examples with no differences left after approved changes | Runs | Matched transitions |
| --- | --- | --- |
| `E1`, `E2`, `E5`, `E3`, `E4` | 80 | 459 |
| `C2`, `C5`, `C7-empty`, `C7-controls` | 64 | 424 |
| `I1`, `I9-user-base`, `I9-user-local`, `I2-project-base`, `I9-project-base`, `I8-project-local`, `I9-project-local`, `I5` | 128 | 1185 |
| `R1`, `R3`, `R4`, `R5-base`, `R6`, `R7`, `R8`, `R9`, `R10` | 144 | 770 |
| `K3`, `K2`, `K4-59x20`, `K4-60x19`, `K4-59x19`, `K4-59x20-Exit`, `K4-60x19-Interrupt`, `K5`, `K6`, `K7`, `K8`, `K9` | 187 | 1350 |

These examples failed on the same input at every size. The two indexes are zero-based. The second includes six extra events for the 60×20 resize checks.

| First difference | Index / at 60×20 | Examples | Failed runs |
| --- | --- | --- | --- |
| Enter | 1 / 7 | `C7-wide`, `I10` | 32 |
| Enter | 2 / 8 | `C3`, `C6`, `I7-user-base`, `I7-user-local`, `I7-project-base`, `I7-project-local`, `M1` | 112 |
| Enter | 3 / 9 | `I2-user-base`, `I8-user-local`, `I6-local`, `R2`, `M2` | 80 |
| Enter | 5 / 11 | `C1` | 16 |
| Space | 2 / 8 | `M2-space` | 16 |
| Up | 3 / 9 | `I8-user-base`, `I2-user-local`, `I8-project-base`, `I2-project-local`, `I3`, `I4`, `I6`, `R5-local`, `K1` | 144 |
| Down | 3 / 9 | `C4`, `M3`, `M3-confirm` | 48 |

### First differences in the initial sweep

These failures blocked the initial sweep. None authorizes a new allowance. The first differing cell can move with wrapping. Read the raw pair, the staged comparison and the input together.

| Example to reproduce with `--case` | First unresolved behavior | Owning work |
| --- | --- | --- |
| `C1` | The marketplace page changes field alignment, shortens `1 plugin` to `1` and drops the count from Browse plugins. | 01-03, catalog detail |
| `C3`, `I2-user-base`, `I7-project-base` | The action to install in the other scope loses the word `scope` in both directions. | 01-03 and 01-04, scoped actions |
| `C6`, `C7-wide` | The prototype puts the description before Components. Pi indents it and places it after Components. | 01-03, detail layout |
| `M2` | With a single configuration the prototype disables the plugin on Enter. Pi opens a second form. See TUI-S37 and TUI-S51. | 01-03, existing actions |
| `M2-space` | With both scopes installed, the Pi result omits the affected scope. See TUI-S74 and TUI-S76. | 01-03, existing actions |
| `I10` | The reference fixture lists Skills before MCP servers. Pi lists MCP servers first. Verify the intended order independently. | 01-04, component order |
| `I3`, `K1`, `C4`, `M3` | Up lands on Map model in the pinned form and Configuration in Pi. Down reaches Update now in the installed detail and Uninstall in Pi. Hiding the controls is approved, but the same next byte can invoke a different action. | Comparison policy for Phase 4 and 5 focus stops |

A shortcut that lands on a hidden control needs a comparison rule that preserves the original input and raw frames. This run did not send extra keys to one side, change the prototype, suppress focus differences or claim the unreachable suffix matched.

### Public evidence for simulated operations

The initial browser checks ran with `npm run test:cucumber:profile -- --profile PROFILE features/plugin/browse.feature --parallel 2 --format message:REPORT --format summary`. Adapter passed all 77 scenarios and 1,528 steps. Builtin passed both selected scenarios and 31 steps. The two selected titles are I10 and R6. The messages are in the worktree's ignored `.gsd/tdd-evidence/01-05/{adapter,builtin}.ndjson`. The separate `npm run test:tui -- .gsd/tdd-evidence/01-05/production` run passed I1 in both themes, including Project files, active terminal input and unchanged User files.

The `productionOnly` field names the part of each fixture that needs public evidence. A1 through A6 have no reference parser. The reference does not prove corrupt file handling, unsafe text rejection, conflicting sources, pending declarations, MCP activation, dependency diagnostics, failed writes, locking, interleaved operations, delayed responses or host reload. A passing shared prefix proves only the compared transitions. The initial run did not include the V3 branch and negative-evidence audit.

## Paired replay after D-PBT-04

The reference stayed at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Run `node scripts/tui-scenarios.mjs` to replay 40 parsed Gherkin examples on that archive alone. An optional title expression narrows the selection. For example, `node scripts/tui-scenarios.mjs '^Changing an installed|^Space changes'` selects M2. The tests read the offers, market scopes, configuration layers, installed copies, enablement and display text from the feature steps. The runner checks ordered rows, selected actions, sizes and exits. It refuses an empty selection and expires the interim layout at Phase 2. V2 checks every cell independently.

Use `export TMPDIR=$(realpath "$TMPDIR")` before terminal runs. Run the same examples with `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --parallel 2 --name 'EXPRESSION'`. Replace `EXPRESSION` with the same title expression. Cucumber checks actual files, typed results, concurrency and reload. The temporary report names below are under `.gsd/tdd-evidence/01-05/`. They are local evidence. Reproduce them with `--format message:PATH.ndjson --format junit:PATH.xml --format summary`.

| Area and cases | First failing observation on Pi | Resolution and checks |
| --- | --- | --- |
| Installed, M1, M2, M2-space, M3, M3-confirm, C2, C4, R10 | Both M2 cases passed on the pin. Pi opened a second form with a fixed scope and layer. Space omitted Project from the result. The expanded run also caught the shortened second-scope label, missing removal consequences and unscoped removal result. | `69f63b0f4` and `af2cd4339`. TUI-S37, S51, S74 and S76 apply. Both homes have an enabled Project and User copy before M2. Enter and Space each change only the selected copy. `redm` failed 2 of 2 and `reda` failed 5 of 7. The seven shared examples passed on the pin. `greena` passed 8 scenarios and 163 steps, including the real no-op. |
| Catalog, C1, C3, C5, C6 and C7 | C3 and C6 passed on the pin. Pi omitted the plugin count from the action, omitted the autoupdate field and put Components before the description. Both failed at the row assertion in `redc`. | `3040969e7` restores the order, count, actual setting and wrapping. `greenc2` passed 11 scenarios and 247 steps. C5 and C7 exercise raw untrusted data only in Pi. The pin receives the neutral equivalent of the C7 control-only label. |
| Installation, I1 through I10, K1 and R5 | All 13 shared target, MCP and cancel examples passed on the pin. Pi failed 2 of 19 in `redi`. It put Commands and MCP servers before Skills. | `41e740038` puts Skills first as in the pinned support fixtures. `greeni` passed 19 scenarios and 385 steps. I4 compares the shared form before a scope change. Only Pi reads the other source and must display its version, description and components before writing. |
| Entry, navigation, resize and burst | The initial reference-only adapter used marketplace insertion order for the two offers. The fixture now supplies Project before User, as in E2 and K3. | E1 to E3, E5, C7, K3 to K5 and the R1 prefix added 15 passing examples. R1 compares the synchronous path in V2. The public case sends the double confirmation and counts the real write. K4 checks Enter and Up while hidden and the recovered form. K5 checks both the key release and secondary mouse event. |

### Exact interim differences

The original identical-input traces remain in the initial sweep above. Home selects the first editable choice. On a two-choice form, Down then selects Configuration. End selects Install. End then Up on an eligible installed detail selects the other scope. End selects Info for C4. These paths send identical bytes to both terminals. A different destination fails before the next key.

Only M3, M3-confirm and M3-orphan use extra reference inputs. The original checked trace with two Down keys remains in `pi-tui-compare-nFqiIY`. It matched the wording on screen but the fixture had no orphan. That comparison could not prove the effect.

The current reference path starts on `[ ] Keep data`. Down must reach `[x] Prune unused dependencies`, Space must produce `[ ] Prune unused dependencies` at the same focus, and Down must select `Uninstall`. Each input requires the exact title, Project scope, Base configuration, checkboxes, action order and a single focused target. The opening frame is `N-expected.json`. The three frames and input events are `N-removal-0.json` to `N-removal-2.json`. The `removal` entry in `run.json` links each pair, records the checked default, the staged unchecked value and expiry at Phase 5. Compare the surviving form before Enter. The preview, Cancel, retry, confirmation, scope, result and dispatch have no exemption. Retire the path as soon as users can opt out.

The control table above governs the other changes. In particular, removing the selection checkbox also removes the four-column gutter beside installed catalog entries. Omitting Partial and Map model frees room for offer text on short forms, including the C6 description and the I10 support rows. These adjustments expire at Phase 4. Omitting Reinstall leaves room for the gap above installed components at 60×20 until Phase 5. The checks require the specific source rows, sizes and displacements. Any other difference fails the cell comparison.

### V1 and V2 results after the corrections

Node v26.15.1, commit `e40e9dbdd`, 2026-12-21. The commands below ran in this worktree. Directory names are relative to the canonical temporary directory. They identify local diagnostics and change on each run.

- `node scripts/tui-reference.mjs --probe` passed the wrapper, fresh scoped result and live empty and populated checks. The archive checks the bytes of the seven pinned runtime files. The only link into the checkout is for the locked dependencies. `node scripts/tui-scenarios.mjs` passed all 39 shared examples on the pin.
- `node scripts/tui-compare.mjs --self-test` passed five checks, including 25 control frames in `pi-tui-compare-YoowCf`. Separate `--negative focus`, `--negative control` and `--negative missing-transition` runs each returned 1. The saved pairs show the missing marker at 7:3 in `pi-tui-compare-lp6Vmv`, the changed E at 39:33 in `pi-tui-compare-TaUuwp` and 11 of 12 frames in `pi-tui-compare-4UFUdC`. Both sides retained the input and screen for each fault.
- `node scripts/tui-compare.mjs --all` returned 0. `pi-tui-compare-vVYfa6/matrix.json` records 1,051 passing runs, 66 visual examples and 8,820 paired transitions. A second pass over the files verified the set of case, size and theme combinations, distinct homes, commands, input bytes, resizes and dimensions on both sides. All 1,868 pairs without staged differences matched. The remaining 6,952 matched with only the exact dispositions above. Their logs identify 15,868 individual changes due in Phase 2, 1,500 in Phase 3, 7,736 in Phase 4, 2,888 in Phase 5, 2,774 in Phase 6 and 6,952 in Phase 8. A pair can have several changes. All 64 extra Down frames belonged to M3 and M3-confirm. There were no unresolved differences or missing transitions.

The first corrected sweep at `41e740038` passed 1,042 runs. Eight frames still showed Working… and one still showed the editor. The driver tests in `a0ba48caa` and fix in `548bf73e2` require a complete redraw and settled result. All nine then passed. Subsequent partial sweeps exposed slow startup, an early fixture read and a 10-second timeout on three real installs. `ed47554c8`, `50ec3f071` and `e40e9dbdd` allow more time for startup and Enter, verify the requested marketplace, scope and status, and limit paired workers to four. Pi can repaint only the scope on the second install. The driver rejects the previous scope and accepts that partial repaint only after the whole frame arrives. The 34 transitions in the affected install runs passed before the final sweep. None of the partial runs contributes to the final counts.

### Earlier comparison on the first audit revision

`node scripts/tui-compare.mjs --all` ran again at `89b2d9bfe` and exited 0. `$TMPDIR/pi-tui-compare-nFqiIY/matrix.json` contains the 1,051 completed rows. The independent file check verified all 8,820 transition pairs, every planned input and size, distinct homes and all 64 interim arrow frames. The counts by control and expiry match the earlier run at `e40e9dbdd` exactly. The final probe, five self-tests and 39 reference-only examples also passed.

### Uninstall and the orphan dependency

The original M3 fixture installed only app. The paired terminals agreed that removal would prune dependencies. The parent then published a local app that depends on lib. The pin removed both with Prune checked. Pi left `lib@tools` and `lib-skill` because the command has no `--prune` flag. This was a functional defect in the preview introduced by `af2cd4339`. The staged choice is off until users can opt out. The handler stays unchanged.

Use [Check what Uninstall keeps](../../../docs/interactive-tui-harness.md#check-what-uninstall-keeps) to repeat M3, M3-confirm and M3-orphan. The original `prune-prototype.mjs`, `prune-prototype.log`, `pruning.feature` and `prune-pi.log` remain in the parent's `tmp/tui-evidence/01-05/`. The following reports are under `.gsd/tdd-evidence/01-05/no-prune/` in this worktree unless marked as temporary.

- The pin passed all three uninstall scenarios before the fix. The checked control in `$TMPDIR/pi-prune-default-Lstdgk/checked.json` retains raw rows, input bytes and simulated installations. Confirmation removed both Project plugins. With Prune cleared, the shared scenario checked Cancel, the new preview on retry through the paired terminals, and the surviving Project lib and User copies. Only Pi proves file effects.
- The first sandbox launch failed to bind the local fixture service. It ran zero scenarios. With loopback available, `final-preview.xml` failed M3 and M3-orphan on the exact preview rows. The latter reached step 11 after the two-record assertion. GSD accepted `final-preview.json` as RED. The raw pair at `$TMPDIR/pi-tui-compare-LH4FY3` differs at row 12, column 5 in M3-orphan. At 60×20 the longer warning also added a scrollbar.
- `4a7e662c0` added the regression. `7546dd10b` changed the preview to “Leave unused dependency installations in place.” All three Pi scenarios passed 60 steps. Cancel preserved both scopes' files. Confirming removed app and its skill from Project, retained the enabled lib record and exact skill body, and preserved the User config, record bytes and both skills.
- In a disposable copy, `forced.patch` supplied `--prune` to the uninstall handler. The same keys, including Cancel and explicit confirmation, failed at step 16 on the missing lib record (`forced.xml`). Restoring the file byte for byte passed all 22 scenario steps (`restored.xml`). The repeatable V3 fault removes the record and staged skill after the real operation.
- The initial report in `$TMPDIR/pi-tui-compare-1FRJq2` named the wrong focus on taller forms. A blank row follows the title. `ac13d34a8` records the verified label at the focus marker. The control test covers both layouts, a skipped target, a wrong scope, an unchanged checkbox and expiry. The four focused runs at `$TMPDIR/pi-tui-compare-9ffaWL` passed all 51 transitions with 12 extra reference frames.

### Final comparison with Prune off

At `cf8f4557d`, `node scripts/tui-scenarios.mjs` passed 40 shared examples on the unchanged pin. `node scripts/tui-reference.mjs --probe` passed three checks. `node scripts/tui-compare.mjs --self-test` passed five checks, including 25 control frames in `$TMPDIR/pi-tui-compare-nlZb7O`. Each separate negative returned 1 and saved both sides under `$TMPDIR`.

| Negative | Failure | Directory |
| --- | --- | --- |
| `--negative focus` | Lost focus at row 7, column 3 | `pi-tui-compare-L4iLez` |
| `--negative control` | Replaced E at row 39, column 33 | `pi-tui-compare-DYMVK0` |
| `--negative missing-transition` | 11 frames for 12 planned inputs | `pi-tui-compare-NAhwUd` |

`node scripts/tui-compare.mjs --all` exited 0. `$TMPDIR/pi-tui-compare-6U8QZO/matrix.json` contains all 1,067 runs for 67 examples. A second check read both files for each of the 9,030 transitions and verified the full inventory, revisions, separate homes, dimensions, input bytes and resizes. 1,896 pairs matched directly. The other 7,134 matched with only the recorded differences. Each change has a decision and expiry. Some pairs contain more than one change.

| Expiry phase | Recorded changes |
| --- | --- |
| 2 | 16,212 |
| 3 | 1,525 |
| 4 | 7,736 |
| 5 | 3,080 |
| 6 | 2,796 |
| 8 | 7,134 |

Across 48 removal runs, all 144 reference-only inputs had the expected starting and ending control. Both terminals showed the unchecked preview with Cancel selected on 64 visits and Uninstall selected after Right on 32. M3-orphan passed 210 transitions in 16 runs. Those runs covered 60×20, 61×21, 79×24, 80×24 and 100×32 in dark, light and monochrome, plus 120×40 in dark. Both sides returned to the same scoped list after confirmation. The only Project entry was lib. User still had app and lib. There were no missing or unexplained transitions.

## Original V3 production proofs

Node v26.15.1, Pi 1.9.1, production revision `7546dd10b`, evidence revision `cf8f4557d`. Use the [reproduction instructions](../../../docs/interactive-tui-harness.md#check-production-outcomes). The [inventory](../../../scripts/tui-browser-cases.mjs) names each feature, exact title, complete example values and one-based outcome step. The [proofs](../../../scripts/tui-browser-evidence.json) bind those values and the ordered Gherkin steps, tables, strings and tags to each result. The IDs on I7 denote the original installation. For example, I7-project-base adds User/Local. I8 denotes the pending declaration. Each A6 row identifies both the mode and argument.

`node --test-reporter=tap scripts/tui-browser-cases.mjs --test-audit` first failed on 66 visual IDs for 78 production examples (`1f6d4bb8e`). The twelve admission cases have no reference parser. The checker now resolves the two tag expressions with Cucumber, compares the actual selected IDs in each profile and rejects an empty selection, duplicate, stale title, changed profile, absent example or hollow case. Both checker tests pass. In the disposable copy, removing the Project/Local row of I2 made `--audit-cases` exit 1 with `missing example: I2-project-local`. Restoring exactly that row brought the exit code back to 0.

### Negative and passing runs

The commands in the guide ran with two workers and canonical TMPDIR. This worktree retained messages, JUnit and console output in `.gsd/tdd-evidence/01-05/no-prune/proofs/{red,green}-{adapter,builtin}.{ndjson,xml,log}`. Each negative run exited 1. Each scenario changed one observation after its real action in a disposable home. Screen changes lasted only for the named assertion. File faults changed the saved result on disk. A second lock attempt was inserted into the recorded trace for R1 and K7. The expectation and the action sequence stayed fixed. The passing run used new homes and no fault.

`node scripts/tui-browser-cases.mjs --audit-cases .gsd/tdd-evidence/01-05/no-prune/proofs` accepted all 81 paired results. Each negative had exactly one failed Gherkin assertion, at the step marked below. Setup and cleanup passed. The ordinary reruns completed every step. The checker rejected trial evidence that changed a later step in C3 and an ineffective I9 fault that removed an empty row. The final I9 faults remove the configuration diagnostic. A setup error or an unrun assertion cannot serve as proof. The original 80 proofs at `89b2d9bfe` remain in `.gsd/tdd-evidence/01-05/proofs/`.

Without the proof import, `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --parallel 2` passed 79 scenarios and 1,594 steps. The corresponding builtin command passed both selected MCP scenarios and 37 steps. The optional import adds one hook per case. Cucumber counts scenario hooks in those totals. The last column below counts only the 1,357 adapter and 31 builtin Gherkin steps. Assertion paths are relative to `features/step_definitions/`.

### Effects and isolation

The I1, I2, I3, I4, I6, I7, I8, I10, R1, R2 and R3 examples run the typed installation in a separate home. They compare the saved scope, declarations and resources, check the registry before and after reload and exercise the stub server where applicable. The other rows check independent observations such as declaration bytes, post-action scope, failure notices, lock attempts, retained records and a usable terminal. I9 and the cancellation cases check that an operation cannot write through a blocked or abandoned form. K8 closes the browser, reloads Pi, reopens the browser and runs a command after exit.

`npm run check:features`, `node scripts/tui-browser-cases.mjs --audit-cases` and the two direct coverage checks for `test/edge/browser/plugin-browser.test.ts` and `test/edge/handlers/plugin/browse.test.ts` passed. `npm run test:tui` passed in dark and light in the worktree and in `$TMPDIR/pi-tui-clean-38j8wB`. The copy contained the tracked files and task additions except `.planning/`, no `.git/`, the identical lockfile and a link to the installed dependencies. The screenshot replay checked the real Project declaration, enabled installation, staged skill text, unchanged User files and terminal input after exit. All 13 JSON requests from the harness guide passed. English and Spanish instructions cover the same commands, choices, trust warning, exit and activation steps. No release files changed.

After the Uninstall correction the same direct checks reached 100% coverage. Both audit self-tests passed. Removing M3-orphan from a disposable inventory produced `missing example: M3-orphan`. The full inventory and fresh messages passed. The first sandbox launch of Chromium failed before replay. With local launch access, `npm run test:tui` passed dark and light again in this worktree and in a clean archive of `cf8f4557d` without Git or planning files. The new logs are `no-prune/worktree-replay.log` and `no-prune/clean-replay.log` under `.gsd/tdd-evidence/01-05/`.

The [merged checks](01-VALIDATION.md#gap-closure-checks) include all eight follow-up plans.

## Current comparison after gap closure

The [first gap replay](01-13-SUMMARY.md#frozen-replay) matched 14,174 transitions across 95 visual cases. The [second replay](01-17-SUMMARY.md#frozen-replay-and-inventory-reconciliation) ran at `52b5a0697` with pin `a0b0e3cbf`. It covered 109 cases. The [finding map](01-17-SUMMARY.md#reproduction-and-finding-map) covers the 14 additional visual cases and replay by exact folder name.

After the [review fixes](01-REVIEW-FIX.md), `96c43ea61` added K10-reopen to the full run. It checks the installed order when reentering the same marketplace. Its 16 runs covered 290 transitions. Only the proof ledger and planning documents changed after this replay.

### Alphabetical order after the main merge

D-PBT-07 supersedes the inference in CR-19 and CR-20. The pin sorts the Installed tab by name and scope but joins its marketplace summary directly from the installation map. On `3e580eccc`, Pi lists plugin names alphabetically in both places and across the full Browse list. The pin receives alphabetically ordered offers. For the summary, the comparison records both the pin's original row and the expected alphabetical row. See the [replay guide](../../../docs/interactive-tui-harness.md#check-alphabetical-order).

The pin passed 88 shared examples. Across 111 visual cases, 1,771 primary runs and 16 restored refusal runs covered 17,038 transitions. An independent count found 3,096 direct matches and 13,942 matches after approved adjustments. No transition was missing or unexplained. The 608 additional reference-only frames bring the total to 34,684.

One frame can have several adjustments. Retire the [temporary differences](01-17-SUMMARY.md#adjustments-by-expiry) as each control ships. D-PBT-05 covered 32 long result runs until 03-03 retired it. D-PBT-06 applies only while inverse styling leaves the selected label unchanged. D-PBT-07 is the intended behavior. The reference adjustment covers 32 K10-fresh frames, 48 K10-reopen frames and 16 R14-long frames.

| Expiry phase or condition | Recorded changes |
| --- | --- |
| 2 | 30,848 |
| 3 | 2,847 |
| 4 | 11,178 |
| 5 | 6,689 |
| 6 | 6,864 |
| 8 | 13,942 |
| Inverse styling becomes effective | 80 |
| Reference lists installed names alphabetically | 96 |

## Current production proofs

The [replay guide](../../../docs/interactive-tui-harness.md#check-production-outcomes) reproduces the four reports. All 125 adapter and two builtin examples failed at their assigned assertion with the injected fault. The clean runs passed 2,719 and 31 scenario steps respectively. These counts exclude hooks. The [committed ledger](../../../scripts/tui-browser-evidence.json) matches the fresh candidate byte for byte.

| Case | Profile | Injected fault | Failed step | Assertion | Steps passed on rerun |
| --- | --- | --- | --- | --- | --- |
| E1 | adapter | lost row | 8 | `plugin/picker.steps.ts:352` | 13 |
| E2 | adapter | lost row | 14 | `plugin/picker.steps.ts:352` | 19 |
| E3 | adapter | lost row | 5 | `plugin/picker.steps.ts:352` | 10 |
| E4 | adapter | lost row | 12 | `plugin/picker.steps.ts:352` | 19 |
| C1 | adapter | order | 16 | `plugin/picker.steps.ts:352` | 26 |
| C3 | adapter | order | 21 | `plugin/picker.steps.ts:352` | 25 |
| C8-short | adapter | leaked source | 12 | `plugin/picker.steps.ts:485` | 18 |
| C8-apostrophe | adapter | leaked token | 12 | `plugin/picker.steps.ts:485` | 18 |
| C8-question | adapter | partial query leak | 9 | `plugin/picker.steps.ts:485` | 18 |
| C8-long | adapter | wrapped source leak | 19 | `plugin/picker.steps.ts:485` | 28 |
| C8-apostrophe-info | adapter | wrapped token leak | 19 | `plugin/picker.steps.ts:485` | 28 |
| C8-question-info | adapter | wrapped query leak | 19 | `plugin/picker.steps.ts:485` | 28 |
| C8-stale | adapter | stale acceptance | 15 | `plugin/picker.steps.ts:681` | 24 |
| C9-start | adapter | forged action | 10 | `plugin/picker.steps.ts:464` | 18 |
| C9-wrap | adapter | forged action | 10 | `plugin/picker.steps.ts:464` | 18 |
| C9-feedback | adapter | forged result | 10 | `plugin/picker.steps.ts:464` | 18 |
| C9-join-start | adapter | forged action | 10 | `plugin/picker.steps.ts:464` | 18 |
| C9-join-wrap | adapter | forged action | 10 | `plugin/picker.steps.ts:464` | 18 |
| C9-join-ok | adapter | forged result | 10 | `plugin/picker.steps.ts:464` | 18 |
| C9-join-stop | adapter | forged result | 10 | `plugin/picker.steps.ts:464` | 18 |
| C10 | adapter | missing components | 9 | `plugin/picker.steps.ts:352` | 15 |
| C5 | adapter | forged success | 16 | `plugin/picker.steps.ts:494` | 22 |
| C6 | adapter | missing skill | 22 | `plugin/installation.steps.ts:644` | 23 |
| C7-empty | adapter | wrong description | 13 | `plugin/picker.steps.ts:525` | 19 |
| C7-controls | adapter | wrong description | 13 | `plugin/picker.steps.ts:525` | 19 |
| C7-wide | adapter | wrong description | 13 | `plugin/picker.steps.ts:525` | 19 |
| A7-hosted | adapter | leaked token | 6 | `plugin/picker.steps.ts:485` | 10 |
| A7-url | adapter | partial query leak | 6 | `plugin/picker.steps.ts:485` | 10 |
| A1 | adapter | wrong message | 8 | `command.steps.ts:266` | 12 |
| A2 | adapter | wrong message | 8 | `command.steps.ts:266` | 12 |
| A3 | adapter | wrong message | 8 | `command.steps.ts:266` | 12 |
| A4 | adapter | wrong message | 15 | `command.steps.ts:266` | 19 |
| A5 | adapter | printed notice | 13 | `command.steps.ts:258` | 16 |
| A6-terminal-extra | adapter | wrong usage | 8 | `command.steps.ts:384` | 12 |
| A6-terminal-scope | adapter | wrong usage | 8 | `command.steps.ts:384` | 12 |
| A6-terminal-bogus | adapter | wrong usage | 8 | `command.steps.ts:384` | 12 |
| A6-json-extra | adapter | wrong message | 8 | `plugin/picker.steps.ts:378` | 11 |
| A6-json-bogus | adapter | wrong message | 8 | `plugin/picker.steps.ts:378` | 11 |
| A6-print-extra | adapter | printed notice | 8 | `plugin/picker.steps.ts:372` | 11 |
| A6-print-bogus | adapter | printed notice | 8 | `plugin/picker.steps.ts:372` | 11 |
| I2-user-base | adapter | wrong layer | 15 | `config.steps.ts:159` | 18 |
| I2-user-local | adapter | wrong layer | 15 | `config.steps.ts:159` | 18 |
| I2-project-base | adapter | wrong layer | 15 | `config.steps.ts:159` | 18 |
| I2-project-local | adapter | wrong layer | 15 | `config.steps.ts:159` | 18 |
| I6 | adapter | wrong layer | 15 | `config.steps.ts:159` | 17 |
| I6-local | adapter | wrong layer | 11 | `config.steps.ts:159` | 13 |
| I8-user-base | adapter | lost declaration | 11 | `config.steps.ts:159` | 14 |
| I8-user-local | adapter | lost declaration | 11 | `config.steps.ts:159` | 14 |
| I8-project-base | adapter | lost declaration | 11 | `config.steps.ts:159` | 14 |
| I8-project-local | adapter | lost declaration | 11 | `config.steps.ts:159` | 14 |
| I9-user-base | adapter | missing diagnostic | 9 | `plugin/picker.steps.ts:352` | 16 |
| I9-user-local | adapter | missing diagnostic | 9 | `plugin/picker.steps.ts:352` | 16 |
| I9-project-base | adapter | missing diagnostic | 9 | `plugin/picker.steps.ts:352` | 16 |
| I9-project-local | adapter | missing diagnostic | 9 | `plugin/picker.steps.ts:352` | 16 |
| R5-local | adapter | lost adopted marketplace | 14 | `plugin/picker.steps.ts:870` | 16 |
| R5-base | adapter | unexpected enabled field | 15 | `plugin/picker.steps.ts:870` | 17 |
| R11-agent | adapter | lost result | 14 | `plugin/picker.steps.ts:681` | 21 |
| R12-disabled | adapter | unchanged enabled | 16 | `plugin/installation.steps.ts:561` | 27 |
| R13-overflow | adapter | lost result | 31 | `plugin/picker.steps.ts:724` | 51 |
| R2 | adapter | lost result | 10 | `plugin/picker.steps.ts:681` | 14 |
| R3 | adapter | lost result | 11 | `plugin/picker.steps.ts:681` | 16 |
| R4 | adapter | lost result | 9 | `plugin/picker.steps.ts:681` | 12 |
| R10 | adapter | lost result | 10 | `plugin/picker.steps.ts:681` | 13 |
| R7 | adapter | lost result | 9 | `plugin/picker.steps.ts:681` | 12 |
| R9 | adapter | lost result | 10 | `plugin/picker.steps.ts:681` | 20 |
| R6 | adapter | lost result | 8 | `plugin/picker.steps.ts:681` | 14 |
| R8 | adapter | lost result | 9 | `plugin/picker.steps.ts:681` | 18 |
| R14-control | adapter | lost final warning | 28 | `plugin/picker.steps.ts:352` | 46 |
| R14-short | adapter | lost final warning | 28 | `plugin/picker.steps.ts:352` | 46 |
| R14-long | adapter | lost final warning | 45 | `plugin/picker.steps.ts:724` | 77 |
| I3 | adapter | disabled | 16 | `plugin/installation.steps.ts:561` | 17 |
| I4 | adapter | stale offer | 13 | `plugin/picker.steps.ts:352` | 19 |
| I5 | adapter | wrong scope | 9 | `plugin/picker.steps.ts:352` | 16 |
| I7-user-base | adapter | wrong layer | 19 | `config.steps.ts:159` | 20 |
| I7-user-local | adapter | wrong layer | 19 | `config.steps.ts:159` | 20 |
| I7-project-base | adapter | wrong layer | 19 | `config.steps.ts:159` | 20 |
| I7-project-local | adapter | wrong layer | 19 | `config.steps.ts:159` | 20 |
| I1 | adapter | missing skill | 28 | `plugin/installation.steps.ts:644` | 38 |
| R1 | adapter | double lock | 39 | `plugin/picker.steps.ts:338` | 39 |
| K1 | adapter | write on cancel | 21 | `plugin/picker.steps.ts:602` | 21 |
| I10 | adapter | absent server | 16 | `plugin/picker.steps.ts:537` | 17 |
| K7 | adapter | double lock | 18 | `plugin/picker.steps.ts:338` | 18 |
| C2 | adapter | stale offer | 17 | `plugin/picker.steps.ts:352` | 20 |
| C4 | adapter | stale offer | 16 | `plugin/picker.steps.ts:352` | 21 |
| M1 | adapter | order | 12 | `plugin/picker.steps.ts:352` | 17 |
| M2 | adapter | unchanged enabled | 13 | `plugin/installation.steps.ts:561` | 21 |
| M2-space | adapter | changed sibling | 12 | `plugin/installation.steps.ts:561` | 18 |
| M5-space-true | adapter | wrong plugin key | 21 | `plugin/picker.steps.ts:668` | 28 |
| M5-space-false | adapter | disabled | 22 | `plugin/installation.steps.ts:561` | 28 |
| M5-space-absent | adapter | wrote other layer | 21 | `plugin/picker.steps.ts:671` | 28 |
| M5-form-true | adapter | wrong configuration | 18 | `plugin/picker.steps.ts:352` | 31 |
| M5-form-false | adapter | wrong plugin key | 23 | `plugin/picker.steps.ts:668` | 31 |
| M5-form-absent | adapter | wrong configuration | 18 | `plugin/picker.steps.ts:352` | 31 |
| K10-install | adapter | lost focus | 29 | `plugin/picker.steps.ts:352` | 40 |
| K10-fresh | adapter | installation order | 15 | `plugin/picker.steps.ts:352` | 22 |
| K10-reopen | adapter | installation order | 36 | `plugin/picker.steps.ts:352` | 49 |
| K10-remove | adapter | lost focus | 34 | `plugin/picker.steps.ts:352` | 47 |
| K10-refuse | adapter | lost focus | 30 | `plugin/picker.steps.ts:352` | 39 |
| K6 | adapter | lingering overlay | 8 | `plugin/picker.steps.ts:392` | 13 |
| K8 | adapter | lingering overlay | 11 | `plugin/picker.steps.ts:392` | 13 |
| K9 | adapter | lost result | 12 | `plugin/picker.steps.ts:681` | 21 |
| K2 | adapter | write on cancel | 18 | `plugin/picker.steps.ts:602` | 18 |
| K3 | adapter | lost focus | 14 | `plugin/picker.steps.ts:352` | 20 |
| E5 | adapter | wrong width | 12 | `plugin/picker.steps.ts:346` | 15 |
| K4-59x20 | adapter | lost focus | 15 | `plugin/picker.steps.ts:352` | 23 |
| K4-60x19 | adapter | lost focus | 15 | `plugin/picker.steps.ts:352` | 23 |
| K4-59x19 | adapter | lost focus | 15 | `plugin/picker.steps.ts:352` | 23 |
| K4-59x20-Exit | adapter | lingering overlay | 14 | `plugin/picker.steps.ts:392` | 19 |
| K4-60x19-Interrupt | adapter | lingering overlay | 14 | `plugin/picker.steps.ts:392` | 19 |
| K5 | adapter | lost focus | 13 | `plugin/picker.steps.ts:352` | 21 |
| R11-dependent | adapter | lost result | 14 | `plugin/picker.steps.ts:681` | 21 |
| M3 | adapter | write on cancel | 17 | `config.steps.ts:280` | 17 |
| M3-confirm | adapter | lost sibling | 11 | `plugin/installation.steps.ts:561` | 12 |
| M3-orphan | adapter | pruned dependency | 16 | `plugin/installation.steps.ts:561` | 22 |
| M3-plain-cancel | adapter | write on cancel | 35 | `plugin/picker.steps.ts:602` | 39 |
| M3-plain-confirm | adapter | lost sibling | 32 | `plugin/picker.steps.ts:628` | 38 |
| M3-left | adapter | write on cancel | 21 | `plugin/picker.steps.ts:602` | 22 |
| M6-base | adapter | false no change | 25 | `plugin/picker.steps.ts:352` | 32 |
| M6-local | adapter | missing retention warning | 25 | `plugin/picker.steps.ts:352` | 32 |
| M3-arrows | adapter | write on cancel | 27 | `plugin/picker.steps.ts:602` | 28 |
| M3-tab | adapter | write on cancel | 23 | `plugin/picker.steps.ts:602` | 24 |
| M3-reverse | adapter | write on cancel | 23 | `plugin/picker.steps.ts:602` | 24 |
| M4-cancel | adapter | write on cancel | 27 | `plugin/picker.steps.ts:602` | 28 |
| M4-retain | adapter | write on cancel | 43 | `plugin/picker.steps.ts:602` | 44 |
| M4-delete | adapter | write on cancel | 41 | `plugin/picker.steps.ts:602` | 42 |
| R6 | builtin | lost result | 8 | `plugin/picker.steps.ts:681` | 14 |
| I10 | builtin | absent server | 16 | `plugin/picker.steps.ts:537` | 17 |
