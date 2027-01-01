# Requirements Archive: plugin-browser-tui Plugin Browser TUI

**Archived:** 2026-12-31
**Status:** Completed on `features/tui`. See the [milestone audit](plugin-browser-tui-MILESTONE-AUDIT.md).

---

# Requirements: pi-claude-marketplace, milestone plugin-browser-tui (Plugin Browser TUI)

**Defined:** 2026-12-20

**Goal:** Replace the picker with the approved persistent browser. A Pi user can
find a plugin, understand its compatibility, change the right configuration
and activate the result without restarting Pi.

## Acceptance contract

Use [spike 029](../spikes/029-plugin-browser-terminal/README.md) at
`a0b0e3cbfb846f1d7d836abd227ca34d931dd849` as the executable UI reference.
Use the [decision record](../sketches/MANIFEST.md) through TUI-S119, with later
amendments taking precedence. The [command inventory](../spikes/029-plugin-browser-terminal/PI-DIFFERENCES-REVIEW-2026-12-17.md#final-route-and-option-inventory)
and [flow review](../spikes/029-plugin-browser-terminal/FLOW-COVERAGE.md)
identify routes and unverified cases. Earlier screen names and experiments
in those reviews are historical. Reuse this evidence throughout the milestone.

Each phase must supply both kinds of evidence for the behavior it delivers.

Write the behavior scenarios first. For each shared interaction, specify the
marketplaces, offers, scoped installations, Base and Local declarations and
settings that make the action possible. Prove the expected result on the
pinned prototype before using that scenario to drive Pi. Check the initial
state on both sides. When they disagree, check the fixture before diagnosing
the implementation. Keep the scenario's expected behavior independent of
what Pi currently does. Prove a missing behavior fails at the intended step
before implementing it. For existing behavior, exercise the corresponding
negative control. Keep production-only assertions for effects and failures
that a simulated interaction cannot establish.

1. **Compare the real Pi browser with the prototype.** Reproduce the same
   data in isolated homes, replay the same keys, mouse events and resizes,
   and compare corresponding frames after each meaningful transition.
   Check labels, ordering, wrapping, controls, selected values, focus,
   scroll position, feedback, help and the destination of Back. Use
   60×20, 80×24, 100×32 and below-minimum recovery. Exercise both Pi themes
   and monochrome where applicable. Normalize only identified incidental
   differences such as fixture paths, timestamps and host chrome. Retain
   expected and actual frames and the input sequence for a failure.
   Pin the reference independently of the production renderer. Never
   regenerate expectations from the implementation under test.
2. **Prove every functional branch through public behavior.** Drive
   the production command and Pi UI from Cucumber under `features/`.
   Check outcomes independently of the prototype, including persisted
   declarations, actual installation and activation, unchanged scopes,
   cancellation, refusal, partial success and recovery where applicable.
   Use isolated fixtures and local service stand-ins. Include both MCP
   profiles. A screenshot, unit test, command string or passing prototype
   test alone cannot close a functional requirement.

During planning, expand each requirement into cases by route, input, initial
state, scope, layer, option and outcome where these change behavior. Record
the feature path, scenario title and any example row, plus the corresponding
prototype sequence or a reason the prototype cannot model the case. Check
all active TUI decisions, command routes and options against this inventory.
Every functional case needs a regression-sensitive scenario. Keep this
inventory current as each phase lands. No unmapped cases at milestone close.

Report the first divergence and its evidence for each example. A setup
or driver failure leaves the behavior unverified. A hidden control has
an owner and expiry in the phase inventory. A different label, order or
layout is a UI mismatch. A wrong action, decision, outcome or safety
check is a functional defect. Test the action and its result separately
when both differ. Never infer what an unexecuted step would have done.
Both unapproved UI mismatches and functional defects require resolution.

Production handlers and planners determine real effects. For behavior that
the prototype simulates or omits, such as slow I/O, cancellation, imports,
rollback and reload, verify the production outcome directly. Document and
resolve differences before acceptance. Preserve the existing offline,
containment, output, locking, trust and recovery rules in [PROJECT.md](../PROJECT.md).
The production extension must work independently of files in `.planning/`.

## v1 Requirements

### Browser session and navigation (PBN)

- [x] **PBN-01**: In Pi, bare `/claude:plugin` and `/claude:plugin browse` open the same persistent browser, even with no marketplaces. Empty views explain the next available action.
- [x] **PBN-02**: Browse still rejects arguments and directs noninteractive callers to `list`. Existing print, JSON and RPC contracts remain intact.
- [x] **PBN-03**: Users can reach Browse, Installed, Marketplaces, Pending, Messages and Settings by keyboard and pointer. Each tab appears in the phase that gives it content: Messages and Settings in Phase 3, Pending in Phase 7. Nested pages retain their own controls. Escape clears a search, returns one level or closes at the root as applicable.
- [x] **PBN-04**: Returning, refreshing or resizing keeps each view’s search, filters, selection and focus on the same surviving item or a predictable neighbor. An empty list has no hidden action.
- [x] **PBN-05**: All, Project and User appear in that order wherever both scopes are valid. New menus start on All. Each tab remembers its own filter. A single record retains its scope. Base and Local stay separate from scope.
- [x] **PBN-06**: Long lists and text support keyboard paging, bounds, visible ranges and the prototype’s mouse controls. A canceled click, drag, key release or resize cannot trigger an unintended action.
- [x] **PBN-07**: Search and source fields accept the prototype’s caret, paste, cut and restore commands, including Unicode text. Pasted text cannot submit an action. The Source field arrives with its form in Phase 6.
- [x] **PBN-08**: At 60×20 and above, focus, controls, text and contextual hints fit the viewport. Compact navigation, wrapped choices, the logo, status glyphs and monochrome cues match the reference. Smaller terminals block hidden actions and recover on resize.
- [x] **PBN-09**: Help and the command reference are reachable from the appropriate contexts. They describe the available keys, actual flags and ways back. Each actionable command has a working route.

### Discovery and inspection (PBC)

- [x] **PBC-01**: Browse defaults to addable plugins. Installed shows scoped records. List plugins alphabetically across marketplaces in Browse and Installed, in each catalog and in the marketplace’s Installed summary. Keep this order after refresh and reentry (D-PBT-07). Users can distinguish identical names across marketplaces and scopes, including a plugin already installed elsewhere.
- [x] **PBC-02**: Type-to-search uses the existing tokenizer, match fields and ranking, including quoted phrases. Users can reach every match without a result cap.
- [x] **PBC-03**: Users can combine status filters and search the marketplace checklist across scopes. Duplicate marketplace names share one filter. Clearing filters and returning from zero matches preserve eligible selections.
- [x] **PBC-04**: Rows and Info show current status, version, source, description, components, compatibility reasons, unmet runtime requirements and unset options when known. Remote unknowns stay explicit. Cached reads obey the current freshness and offline rules.
- [x] **PBC-05**: Only eligible sources offer Fetch. Plugin, marketplace and bulk fetches inspect the requested targets and refresh details, filters and selections. A failed fetch preserves the previous usable state.
- [x] **PBC-06**: Untrusted catalog text displays as inert text without executing terminal controls, spoofing action rows or breaking cell layout. Preserve original identifiers for command dispatch.
- [x] **PBC-07**: Large catalogs and histories remain navigable. For a fixed viewport, moving focus formats only visible rows and bounded nearby rows. Check first and last results, filtering, sorting and resize against the complete result set.

### Operations, results and recovery (PBO)

- [x] **PBO-01**: An action runs the production operation once with the chosen arguments. The browser stays open, refreshes affected data and presents one outcome, including no-ops, skipped items, warnings and failures.
- [x] **PBO-02**: During slow work users can see progress and navigate safely. Repeated input cannot start a conflicting operation. Late completions cannot overwrite a newer selection or update a closed browser.
- [x] **PBO-03**: Cancelable work exposes cancellation. Users can distinguish completed, canceled and unfinished work. Respect atomic writes, locks and rollback. Never claim a cancellation or rollback that did not occur.
- [x] **PBO-04**: Temporary feedback and persistent session Messages match the prototype, including timeout, error retention, counts, scope filters, details, history clearing with Cancel selected and a safe representation of the command.
- [x] **PBO-05**: Open plugin reads current data. Retry rechecks eligibility and original scope, layer and options, skips completed work and asks again before destructive changes. Stale or resolved actions disappear.
- [x] **PBO-06**: Users see when activation needs Reload independently of Pending. Reload now works from Settings and the activation prompt, returns control to Pi and loads the actual changes. Failure offers a supported recovery path.
- [x] **PBO-07**: Closing, interrupting or reloading the browser leaves Pi usable. Cleanup releases owned listeners, timers and input handlers without taking over Pi’s terminal or writing directly to its output streams.

### Install and installed plugins (PBL)

- [x] **PBL-01**: Single installs, including one checked plugin, show the offered version and compatibility inline. Details scroll independently of the trust warning and controls. A blocked inspection immediately explains the failure.
- [x] **PBL-02**: Users can install in each permitted scope and layer, including a second scope. The resulting declarations, installation, companion artifacts and retained overrides match the typed command.
- [x] **PBL-03**: Partial requires explicit consent and identifies omissions. Agents use their declared model automatically (D-CPL-08). Unsupported components, structural failures and runtime requirements produce their distinct outcomes.
- [x] **PBL-04**: Browse selection survives filtering, paging and tab changes. The install shortcut includes eligible hidden selections and reports their count. Users can inspect a batch and return without losing options.
- [x] **PBL-05**: Batch installation accounts for every selected item. Installed or unavailable items leave the selection. Recoverable failures remain eligible without reinstalling successes.
- [x] **PBL-06**: Space and the detail action enable or disable the intended installed record. Users see the effective state, including any overriding layer and dependency consequences.
- [x] **PBL-07**: Update and Reinstall target one plugin, a marketplace or the selected scopes and configurations. Honor supported options, disabled records, partial upgrades, skipped work and version changes. Reinstall offers Keep data, as `reinstall --keep-data` does (D-RG17-17).
- [x] **PBL-08**: Uninstall previews the actual consequences, offers Keep data when relevant and starts with Prune checked. Cancel has focus. Confirming preserves records, data and dependencies that remain required.
- [x] **PBL-09**: Prune supports a scoped dry run and execution. Only eligible orphan dependencies disappear, including when disabled dependents or explicit roots must be retained.

### Marketplace management (PBM)

- [x] **PBM-01**: Users can search marketplaces, inspect source, configuration, counts and effective autoupdate, and browse the selected marketplace’s scoped catalog.
- [x] **PBM-02**: Users can add supported sources to a valid scope and layer. Validation failures retain editable input. Success reveals the resulting record without resetting unrelated filters.
- [x] **PBM-03**: Bootstrap adds the official marketplace in User only when absent. A stale retry cannot add it twice.
- [x] **PBM-04**: Marketplace Update refreshes a named catalog or the chosen scopes and shows actual changes and failures. Plugin updates and source fetches remain distinct.
- [x] **PBM-05**: Named and bulk Autoupdate controls reflect current effective values and counts. Changing scope or configuration updates the eligible actions and writes only the intended declarations.
- [x] **PBM-06**: Removing a marketplace previews actual affected plugins, retained declarations and dependencies with Cancel selected. The browser preserves other scopes and retires stale catalog rows and retries.

### Plugin options in the terminal (OPTFORM-01)

- [x] **OPTDLG-01**: In the terminal, `/claude:plugin configure <plugin>@<marketplace>` opens a form that shows the title, description, and current value of each option.
- [x] **OPTDLG-02**: The form masks the input of a sensitive option and never shows a saved secret.
- [x] **OPTDLG-03**: The form checks each value against its declared type, limits, and fixed choices, and it accepts no empty value for a required option.
- [x] **OPTDLG-04**: A single interactive install, typed or from details, opens the same form as Configure when a required option has no default and no value. An explicit Enable opens it for any unset option. Show only unset options on these paths. Batch selection, a Space toggle and noninteractive installs do not prompt.
- [x] **OPTDLG-05**: A user can cancel the form. Cancel saves nothing, and the install or enable that opened it stays done.
- [x] **OPTDLG-06**: The plugin browser has a Configure action for an installed plugin that declares options.
- [x] **OPTDLG-07**: In interactive mode, bare Configure lists installed plugins with options by marketplace, including disabled ones. Select one to edit. Distinguish required and optional, set and unset, and explain invalid values without exposing secrets.
- [x] **OPTDLG-08**: Save only edited values through the command's option validation and storage. Preserve untouched values and stored secrets. Keep typed assignments, print, RPC and JSON behavior intact.

### Pending and settings (PBS)

- [x] **PBS-01**: Pending compares merged configuration with actual state through the production planner. It shows the read-only differences directly, independently of Browse selections, with a clear empty state.
- [x] **PBS-02**: Only a nonempty plan offers Apply, immediately before the list and focused on entry. It applies the complete plan for the selected scopes. Refresh shows remaining differences, failures and activation needs.
- [x] **PBS-03**: Autoapply shows User and Project rows, Base and Local columns, each cell’s On, Off or Inherit value and the effective value and source under existing precedence, default and trust rules.
- [x] **PBS-04**: The matrix and `/claude:plugin autoapply [on|off|inherit] [--scope user|project] [--local]` share the same write behavior. Inherit removes only the selected key. An absent key is a no-op. No value still reads settings. Update completion, help and all result modes.
- [x] **PBS-05**: Import offers direct All, Project and User actions. All preserves source scopes. Report real discoveries, additions, skips and failures. Escape before choosing makes no changes.
- [x] **PBS-06**: Reset has one menu with All first, Keep data and a Cancel-first preview. All targets incompatible scopes if any, otherwise both. Show actual targets, data loss and rebuild results. Cancellation or failure cannot silently trigger another reset.

### Production acceptance (PBV)

- [x] **PBV-01**: Each implemented interaction has a reproducible comparison between the pinned prototype and a running Pi browser. Record the matched states and any approved differences. An unexplained mismatch fails verification.
- [x] **PBV-02**: Every functional branch has a production Cucumber scenario that fails if the behavior breaks. Trace each branch to its feature and scenario or example row. Verify effects and absence of unintended changes through the public surface.
- [x] **PBV-03**: Users can follow the shipped browser instructions and help to complete the supported workflows. Keep the command, flag, scope and recovery documentation synchronized with the implementation.

## Verification and delivery

- Adapt [the existing browse scenarios](../../features/plugin/tui/)
  and [terminal replay](../../scripts/tui-verify.mjs) as the picker changes.
  Preserve non-TUI refusal, scope isolation and no-write-on-cancel checks.
  Every phase plan identifies scenario titles, paths and what each proves.
- Run focused checks during development and the repository's required
  `npm run check` gates, including both Cucumber profiles and 100% direct
  coverage. Run `npm run test:tui` for the production terminal journeys.
  Record the reference comparison separately from those results.
- Verify list performance with a fixed viewport and increasing data sizes.
  Measure row formatting and navigation separately from full-set filtering
  and ranking. The spike timings are observations, not a performance budget.

## Future Requirements

- [RECONUI-01](../BACKLOG.md#reconui-01-fine-grained-reconciliation-of-installed-plugins-and-configuration)
  covers individual adoption, deferral and keeping a removed plugin in Local.
- Reconsider an ASCII fallback if users need it. Preserve non-color cues now.

## Out of Scope

- A third install scope or a new reconciliation policy would change command semantics.
- Replacing the typed search command or adding a browser result cap would undo
  the shared search behavior and hide matches.
- The prototype's simulated effects, standalone terminal ownership and
  synthetic catalog must not ship. Pi owns the production terminal.

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| PBN-01 | Phase 1 | Complete |
| PBN-02 | Phase 1 | Complete |
| PBN-03 | Phase 7 | Complete |
| PBN-04 | Phase 2 | Complete |
| PBN-05 | Phase 2 | Complete |
| PBN-06 | Phase 2 | Complete |
| PBN-07 | Phase 6 | Complete |
| PBN-08 | Phase 2 | Complete |
| PBN-09 | Phase 8 | Complete |
| PBC-01 | Phase 1 | Complete |
| PBC-02 | Phase 2 | Complete |
| PBC-03 | Phase 2 | Complete |
| PBC-04 | Phase 2 | Complete |
| PBC-05 | Phase 3 | Complete |
| PBC-06 | Phase 1 | Complete |
| PBC-07 | Phase 2 | Complete |
| PBO-01 | Phase 1 | Complete |
| PBO-02 | Phase 3 | Complete |
| PBO-03 | Phase 3 | Complete |
| PBO-04 | Phase 3 | Complete |
| PBO-05 | Phase 3 | Complete |
| PBO-06 | Phase 3 | Complete |
| PBO-07 | Phase 1 | Complete |
| PBL-01 | Phase 4 | Complete |
| PBL-02 | Phase 1 | Complete |
| PBL-03 | Phase 4 | Complete |
| PBL-04 | Phase 4 | Complete |
| PBL-05 | Phase 4 | Complete |
| PBL-06 | Phase 5 | Complete |
| PBL-07 | Phase 5 | Complete |
| PBL-08 | Phase 5 | Complete |
| PBL-09 | Phase 5 | Complete |
| PBM-01 | Phase 6 | Complete |
| PBM-02 | Phase 6 | Complete |
| PBM-03 | Phase 6 | Complete |
| PBM-04 | Phase 6 | Complete |
| PBM-05 | Phase 6 | Complete |
| PBM-06 | Phase 6 | Complete |
| OPTDLG-01 | Phase 6.1 | Complete |
| OPTDLG-02 | Phase 6.1 | Complete |
| OPTDLG-03 | Phase 6.1 | Complete |
| OPTDLG-04 | Phase 6.1 | Complete |
| OPTDLG-05 | Phase 6.1 | Complete |
| OPTDLG-06 | Phase 6.1 | Complete |
| OPTDLG-07 | Phase 6.1 | Complete |
| OPTDLG-08 | Phase 6.1 | Complete |
| PBS-01 | Phase 7 | Complete |
| PBS-02 | Phase 7 | Complete |
| PBS-03 | Phase 7 | Complete |
| PBS-04 | Phase 7 | Complete |
| PBS-05 | Phase 8 | Complete |
| PBS-06 | Phase 8 | Complete |
| PBV-01 | Phase 1 | Complete |
| PBV-02 | Phase 1 | Complete |
| PBV-03 | Phase 8 | Complete |

All 55 requirements map to exactly one phase. Phase 1 establishes the
comparison and Cucumber evidence. Each phase extends both for every
interaction and functional branch it delivers.
