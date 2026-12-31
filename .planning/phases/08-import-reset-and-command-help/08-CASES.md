# Import, Reset and Help case index

Baseline `1ce7704b12c4da0716106ada4da645578c4c53cf`. Use [the decisions](../../sketches/MANIFEST.md), [amendments](../../PROJECT.md), [the pin inventory](../../spikes/029-plugin-browser-terminal/FLOW-COVERAGE.md), [Pi differences](../../spikes/029-plugin-browser-terminal/PI-DIFFERENCES-REVIEW-2026-12-17.md) and [previous proofs](../07-pending-and-autoapply/07-CASES.md). Later decisions win. The [harness](../../../docs/interactive-tui-harness.md) compares spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` before Pi.

## Decision crosswalk

Each filename below selects **all** its rows under [features/plugin/tui](../../../features/plugin/tui), including outline variants. The live [case registry](../../../scripts/tui-browser-cases.mjs) gives each row's ID, path, exact title, ordered tuple, profiles, assertion step and fault in `productionCases`. Join by ID and profile to the [ledger](../../../scripts/tui-browser-evidence.json) for the fingerprint and exact failing assertion. Read the linked feature with that tuple substituted in header order. Background and Given supply initial facts, When gives keys, pointer or resize in order, and Then states the complete screen, file and activation expectations. No mutation is expected on navigation. The example table below links directly to those steps. They remain authoritative if a line number moves.

Replay that same sequence in [tui-scenarios](../../../scripts/tui-scenarios.mjs) through the last shared step. Stop before the named step for `firstOnlyInPi`, skip simulation entirely for `onlyInPi`. Files, real settings, credentials, locks, network stand-ins, Pi activation and extension output always need independent production assertions. [Harness inputs](../../../scripts/tui-browser-cases.mjs) also give the literal paired terminal journeys and dimensions. Start in a trusted isolated project unless the fixture says otherwise.

| TUI-S decisions | D-PBT amendments | Feature stems | Required interaction and effect |
| --- | --- | --- | --- |
| 01, 02, 05, 20, 24, 33, 47, 88, 95, 115 | 01, 02, 04 | entry, browse, navigation, terminal, pending | Interactive entry, Browse first, six tabs with Pending fourth, root arrows, nested Back, editor close and Pi-owned exit keys |
| 03, 11, 28, 36, 48, 52, 56, 57, 61, 62, 71 | 05, 11 | operations, reload-now, messages, install-results, pending | Busy and settled feedback, reserved row, no-op versus changed resources, full results through Messages, reload and registry |
| 04, 19, 54, 85, 90, 91, 104, 106 | 12 | add-marketplace, bootstrap, retry | Empty catalog, add, failed Source, Escape, retry original input, reveal and retire Bootstrap |
| 06, 07, 37, 38, 50, 51, 73, 107 | 06, 09, 10, 13, 14 | uninstall, prune, remove-marketplace, reinstall, retry, reset | Eligible layers, default prune, visible Cancel, preserved data, losses and retained dependents, fresh destructive review |
| 08, 109, 114 → 115, 116 | 03, 11, 13 | autoapply, pending | Review and apply scoped declarations, no standalone Changes tab, four layer cells, On, Off and Inherit |
| 09, 10, 14, 23, 32, 34, 42, 53, 87, 101, 113 | 07, 15 | filters, search, view-state, selection | Scoped memory, marketplace names, field focus, clear committed query, empty results and last removal |
| 12, 13, 16, 17, 18, 29, 30, 39, 41, 79, 81, 83, 86, 102, 110 | 01, 02 | pointer, terminal, catalog-text, navigation, installed | Scroll bounds, release target, drag, range, wrapping, header and logo, 60×20 minimum, shrink and restore |
| 15, 44, 60, 105, 108 | 05, 12 | messages, retry, help, bulk | Count, clear confirmation, immutable results, rewrap by identity and unfinished work |
| 21, 22, 55, 58, 59, 63, 65, 66, 69, 80, 84, 112, 119 | 08, 16, 17, 18 | install, install-configuration, install-partial, install-scope, plugin-info, configure | User/Base defaults, allowed layers and pending declarations, inline Info, inspection, explicit Configure and required-only automatic prompts with protected values |
| 25, 26, 27, 31, 40, 46, 68, 72 | 07, 11, 16, 17 | browse, installed, view-state, configure | Available rows, ordered status and reasons, focus after mutation, Enable and Disable in the deciding layer |
| 35, 45, 64, 78, 82, 89, 99, 118 | 10, 15 | selection, install-many, bulk, fetch-many, update, reinstall | Persistent marks, toggle, independent batch scope and options, partial targets and explicit losses |
| 43, 49, 75, 92, 93, 94, 96, 97, 98, 111 | 15, 18 | text-editing, search, add-marketplace, help, configure | Contextual hints, read-only detail, edit keys, kill ring, paste, protected fields and question mark |
| 67, 70, 74, 76, 77, 100, 103 | 07, 08, 10, 14 | marketplace, marketplace-autoupdate, update-marketplace, remove-marketplace, update, fetch, reinstall | Owning record and action survive resize, current catalog version, explicit scope, refresh, retention and last removal |
| 57, 95, 105, 107, 117, 118 | 04, 09, 12, 13 | import, reset, help | Settings entries, choice, review, execution, recovery and return paths below |

## Routes and effects

All five Settings actions and the contextual Help hints are active. No controls are omitted. Back restores the selected action. PN7-wide cancels a Help press on shrink and a Reload press on growth. PN7-compact checks the previous arrow. AA1 checks the effective file. Z3-settings reaches Reload now with three Down presses. Pi checks activation because the pin closes at reload. See [the navigation changes](08-12-SUMMARY.md#evidence-handoff) and [other affected routes](08-13-SUMMARY.md#case-handoff).

| Cases | Inputs and shared checks | Independent Pi checks |
| --- | --- | --- |
| IM1–IM4 | From Browse use Left, Down and Enter. Start on All. Escape returns to Import. Use Down or End and Up to select a scope. Cancel a drag, then click Project. | The chosen command imports actual Claude Code settings. Check separate records and staged skills for both versions of app@tools, untouched sibling bytes and reload. |
| IM5–IM12 | Use the same menu with a disabled record, absent settings, a marketplace alone or an existing User dependency. The raw replay checks the command at dispatch. | Count skipped and failed items, redact credentials, retry only failed work, retire settled Retry, retain one result across close and activate the skill and server. |
| IM13 | With app already installed in Project, open Import on All. The raw replay checks the command and the return to Import. | Damage the Project Base file, then repair it. Retry saves only Project declarations, leaves User bytes intact and requests no reload. |
| IM14 | With app disabled, import Project. The raw replay checks the scoped command and the return to Import. | Make Project read-only, then writable. Retry must persist enabled in Base after the installation record has already changed. |
| IM15, IM16 | Start as in IM14 and repair the Project declaration by hand. | Before Messages opens, the repair leaves only Dismiss. If Retry is already visible, pressing Enter reports nothing left to retry. Both cases preserve configuration and installation record bytes. |
| RS1–RS4 | Left, Down twice, Enter. Review All or one scope with Keep data on or off. Cancel starts selected. The raw replay checks the common question and the resulting command. | Check the real preview, both scope snapshots, data-only removal, rebuilt files, saved options and other owners. |
| RS5–RS8, RS10, RS14 | Stop at Reset before another session changes generations, damages a file or changes a target. | Check each target set and exclusion. Preserve the untouched scope. Refuse stale consent and drop a resolved Retry. |
| RS9, RS11, RS12, RS17, RS18 | Enter the scope menu and set Keep data when requested. The raw replay can reach the question before a held lock, a delayed read or a changed skill. | Review unfinished work afresh, preserve completed effects, reject a changed retry target and keep the result across close. Check activation or a scoped Apply repair after a failed rebuild. |
| RS13, RS15, RS16 | Stop at Autoapply, All or Project before replacing a record, aliasing roots or planting an old MCP file. | Recover missing Base, block a shared store, and remove only marked registrations even when the project installation folder is absent. |
| RS19 | Review All with a marketplace declared in Base and its plugin in Local. The raw replay checks Cancel. | Exclude Project and point to claude-plugins.local.json. |
| RS20 | Review All, check Cancel and confirm Reset. The raw replay checks the command. | Preview one data entry per scope. Remove both links to the same file. |
| HP1, HP2, HP6, HP7, N18 | Open Help with Settings then End and Enter, or with `?` outside an editor. Return from Browse command help to the same action or tab. N18 first types `a? i1` and leaves the field. | Check the selected action or empty state, preserved checkmark and caret, and return to the editor. The comparator also rejects a lost Help transition. |
| HP3, HP4, HP5 | Replay the original 26 command headings, flags and Back on the raw pin. For paired terminals, page through shortcuts to the command list. Rewrap during a pointer press, shrink below minimum, restore and return twice. | Check all 29 current usage strings and complete flag sets, unchanged scope files and the full Update document. See the [command and alias inventory](08-11-SUMMARY.md#evidence). |
| HP8, A8-configure, OC1–OC12 | Search, cut, paste and edit Source, then close. The pin has no Configure form. Shared install routes end before Pi decides whether to open it. | Check the next typed command, masked sensitive fields, validation, retained values, saved files and activation. A required value supplied by defaults or saved options skips the automatic install prompt. |

The pin uses `[name]` for optional marketplace operands and lacks Inherit, install `--config`, the search limit operand and reinstall `--keep-data`. Its list ends at marketplace noautoupdate. The paired fixture adds Configure, Help and Marketplace Help so the range and scrollbar must match. It supplies independent plain documents for Browse, Marketplace List and Marketplace Update on the return paths. HP3 compares each selected label and the exit. Pi and the raw replay open their own versions of each common document. The three later documents are Pi-only.

Typed admission, storage, network stand-ins and live registry checks outside the browser have no matching spike parser. Follow [typed Import](08-01-SUMMARY.md), [Reset selection](08-05-SUMMARY.md), [startup recovery and shared roots](08-06-SUMMARY.md), [completion](08-11-SUMMARY.md#case-handoff) and [Configure and install callers](08-13-SUMMARY.md#case-handoff). Each linked record names the specific cases and independent effects.

## Evidence and replay

From the repository root, use the [three replay commands](../../../docs/interactive-tui-harness.md#check-import-reset-and-help) for IM2, RS1 and HP2. The first run matched the three pinned examples, 19 paired transitions and 94 clean adapter steps. The paired directory is `/var/tmp/pbt/pi-tui-compare-yUgZAT`.

The first N18 mismatch was Help's scrollbar at input 8, row 23, column 117 in `/var/tmp/pbt/pi-tui-compare-XdPOt6`. The original 26 entries filled 52 rows. The three later entries made 55. At 60×20 the first HP2 mismatch was an unchanged Enter at input 10 in `/var/tmp/pbt/pi-tui-compare-1kiUq1`. The commands started below the shortcuts. After supplying the three labels and paging on both sides, check `/var/tmp/pbt/pi-tui-compare-1JZEWz` for the short routes and `/var/tmp/pbt/pi-tui-compare-qB4mcD` for 80×24 and 100×32. The IM4 resize and RS13 scope replays are in `/var/tmp/pbt/pi-tui-compare-XflAJh`.

The first selected reports are in `/var/tmp/pbt/browser-selected.j4qqkt`. Use `ids`, `names`, `revision` and `working.patch` there. These are local run artifacts. The first recorded adapter assertion failed in OC2 on the missing option. The first recorded builtin assertion failed in U7-mixed on the lost names. The 160 adapter and 9 builtin rows each failed at their assigned assertion, then passed without the fault. Clean replay covered 3,355 adapter and 182 builtin Gherkin steps. A second recording from the reports reproduced the candidate byte for byte. It retains 549 unselected records. The fingerprint covers the feature, title, ordered steps and tags, example tuple, ID, fault and target step. A step definition can move without changing those inputs. Refresh its recorded line number in the unfiltered run.

The [review fixes](08-REVIEW-FIX.md) changed nine examples. Their selected reports are in `/var/tmp/pbt/browser-selected.IMTOJP`. The first adapter failure dropped a generated-file removal from RS2-user-discard. The builtin failure removed the surviving server owner in RS16-marked. All nine adapter examples and the one shared builtin example failed at the targeted assertion and passed on the clean run. The 18 paired replays matched 229 transitions in `/var/tmp/pbt/pi-tui-compare-g8tDhl`. HP5-rewrap checks both scopes without a marketplace name and Project first with one. The original reference describes only the unnamed case.

The [second review](08-REVIEW-FIX-2.md) added IM14-enable and RS20-links. Replay with `node scripts/tui-scenarios.mjs '^(Import retries a failed enable declaration|Reset All removes reviewed hard links across scopes)$'`, then `node scripts/tui-compare.mjs --case IM14-enable,RS20-links`. The 120×40 replays and the 60×20, 80×24 and 100×32 variants matched 52 transitions in `/var/tmp/pbt/pi-tui-compare-MaDnN6`. In `/var/tmp/pbt/browser-selected.8aGoWo` the first fault left the User data entry `two`. The second changed the saved Project enablement back to false. Both adapter scenarios passed without the faults.

The [third review](08-REVIEW-3.md) added IM15-before and IM16-visible. Replay with `node scripts/tui-scenarios.mjs '^Import retires Retry after a manual repair (before opening Messages|while Retry is visible)$'`, then `node scripts/tui-compare.mjs --case IM14-enable,IM15-before,IM16-visible`. The two manual repairs use IM14's disabled installation, Project import command and return to Import. The three wide routes and six smaller variants matched 57 transitions in `/var/tmp/pbt/pi-tui-compare-eQQehW`. Selected adapter reports in `/var/tmp/pbt/browser-selected.DlDVez` first caught a stale Retry in IM16 at step 20, then in IM15 at step 18. Both clean runs preserved the manually repaired files.

The verified matrix has 681 journeys, 10,888 primary folders and 16 restored siblings. Give each primary folder to exactly one shard. Each K10-refuse run creates its own restored sibling. The [guide](../../../docs/interactive-tui-harness.md#repeat-the-full-comparison) separates the 14 admission cases and direct A8-configure from paired journeys. Of 696 production examples, 694 use adapter and 30 use builtin. The overlap is 28 examples. All 10,904 distinct folders passed on 6f5a395f3. The eight shards matched all 128,076 planned transitions. See `/var/tmp/pbt/pbt-08-matrix-IIoPGW` for the expected set and logs. The first line of each log names the directory holding matrix.json. The verified archive beside that directory has the same name with a .tar.zst extension.

The four unfiltered reports at `/var/tmp/pbt/pbt-08-evidence-YsZFG6` recorded 724 expected failures and 724 clean reruns. Only 123 step definition line numbers needed updating. The saved ledger matches the regenerated evidence byte for byte. Both replay and standalone audit passed with 13,679 adapter and 583 builtin steps. See [validation](08-VALIDATION.md) for the combined gates.

## Current examples

Each title links to its feature. Follow the steps with the tuple in column order. A means adapter and B means builtin. The control starts with the one-based outcome step. The ledger records the first failed assertion per profile and the clean step count.

### add-marketplace.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| AD1 | [A marketplace is added from its folder](../../../features/plugin/tui/add-marketplace.feature#L6) | `[]` | A | 15 lost focus |
| AD2-cut | [Source and the search share what was cut](../../../features/plugin/tui/add-marketplace.feature#L73) | `[]` | A | 19 lost cut |
| AD2-long | [A long source keeps its caret in sight](../../../features/plugin/tui/add-marketplace.feature#L96) | `[]` | A | 10 wrong caret |
| AD3 | [Delete, Home and End keep their rules in Source](../../../features/plugin/tui/add-marketplace.feature#L124) | `[]` | A | 12 wrong caret |
| AD4-paste | [A paste into Source never submits](../../../features/plugin/tui/add-marketplace.feature#L148) | `[]` | A | 5 submitted paste |
| AD4-text | [Keys of the browser are text in Source](../../../features/plugin/tui/add-marketplace.feature#L168) | `[]` | A | 6 unwanted text |
| AD5 | [An empty source is asked for](../../../features/plugin/tui/add-marketplace.feature#L199) | `[]` | A | 3 lost result |
| AD6 | [A refused source stays and can be corrected](../../../features/plugin/tui/add-marketplace.feature#L244) | `[]` | A | 7 wrong caret |
| AD6-retry | [Retry of a refused add keeps its source, scope and configuration](../../../features/plugin/tui/add-marketplace.feature#L276) | `[]` | A | 9 lost retry |
| AD7-scope | [Adding a marketplace shows it although the scope hides it](../../../features/plugin/tui/add-marketplace.feature#L327) | `[]` | A | 11 lost row |
| AD7-search | [Adding a marketplace clears only a search that hides it](../../../features/plugin/tui/add-marketplace.feature#L355) | `[]` | A | 17 lost row |
| AD8-same | [Adding the same source again says that it is there](../../../features/plugin/tui/add-marketplace.feature#L392) | `[]` | A | 12 lost result |
| AD8-local | [Adding the same source to Local declares it there](../../../features/plugin/tui/add-marketplace.feature#L423) | `[]` | A | 12 lost result |
| AD9 | [Another source under a recorded name is refused with the recorded one](../../../features/plugin/tui/add-marketplace.feature#L470) | `[]` | A | 12 lost result |
| AD10 | [Adding a name that the other scope has keeps the choices about it](../../../features/plugin/tui/add-marketplace.feature#L518) | `[]` | A | 8 lost focus |
| AD11 | [A credential in a source stays in its field](../../../features/plugin/tui/add-marketplace.feature#L545) | `[]` | A | 24 leaked source |
| AD11-slash | [A malformed address keeps the password inside the source field](../../../features/plugin/tui/add-marketplace.feature#L618) | `[]` | A | 11 leaked source |
| AD12-blank | [A source reaches the command as it was typed](../../../features/plugin/tui/add-marketplace.feature#L645) | `["\\u0020\\u0020../home/marketplaces/my tools\\u0020","../home/marketplaces/my tools","\"../home/marketplaces/my tools\""]` | A | 8 lost row |
| AD12-quote | [A source reaches the command as it was typed](../../../features/plugin/tui/add-marketplace.feature#L645) | `["../home/marketplaces/it's \\u0022tools\\u0022","../home/marketplaces/it's \"tools\"","\"../home/marketplaces/it's \"'\"'\"tools\"'\"'"]` | A | 8 lost row |
| AD12-home | [A source reaches the command as it was typed](../../../features/plugin/tui/add-marketplace.feature#L645) | `["~/marketplaces/tools","~/marketplaces/tools","~/marketplaces/tools"]` | A | 8 lost row |
| AD12-dash | [A source that looks like an option is a source](../../../features/plugin/tui/add-marketplace.feature#L680) | `[]` | A | 7 parsed option |
| AD12-message | [Messages identifies an Add source that needs the form](../../../features/plugin/tui/add-marketplace.feature#L701) | `[]` | A | 10 option as source |
| AD12-needed | [Adding a marketplace installs the dependency that waited for it](../../../features/plugin/tui/add-marketplace.feature#L747) | `[]` | A | 13 lost result |
| AD12-closed | [An add ends by itself after the browser closes](../../../features/plugin/tui/add-marketplace.feature#L774) | `[]` | A | 24 lost notice |
| AD12-left | [An add that ends late leaves the form that the user opened meanwhile](../../../features/plugin/tui/add-marketplace.feature#L817) | `[]` | A | 18 lost focus |
| AD8-alias | [Retry recognizes a GitHub repository added under its short name](../../../features/plugin/tui/add-marketplace.feature#L908) | `[]` | A | 13 stale acceptance |
| AD8-folder | [Retry adds a different folder with the same relative path](../../../features/plugin/tui/add-marketplace.feature#L887) | `[]` | A | 15 stale acceptance |
| AD8-repair | [Retry repairs the missing checkout of a declared marketplace](../../../features/plugin/tui/add-marketplace.feature#L862) | `[]` | A | 15 stale acceptance |

### autoapply.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| AA1 | [Autoapply shows the winning file after each change](../../../features/plugin/tui/autoapply.feature#L6) | `[]` | A | 17 lost row |
| AA3-ub | [Autoapply changes only the clicked cell](../../../features/plugin/tui/autoapply.feature#L175) | `["User","Base","Down Right","User      ❯ On           Inherit","Project     Inherit      Inherit","user","claude-plugins.json","claude-plugins.local.json","project","Right"]` | A | 11 wrong Autoapply layer |
| AA3-ul | [Autoapply changes only the clicked cell](../../../features/plugin/tui/autoapply.feature#L175) | `["User","Local","Down","User        Inherit    ❯ On","Project     Inherit      Inherit","user","claude-plugins.local.json","claude-plugins.json","project","Left"]` | A | 11 wrong Autoapply layer |
| AA3-pb | [Autoapply changes only the clicked cell](../../../features/plugin/tui/autoapply.feature#L175) | `["Project","Base","Right","User        Inherit      Inherit","Project   ❯ On           Inherit","project","claude-plugins.json","claude-plugins.local.json","user","Right"]` | A | 11 wrong Autoapply layer |
| AA3-pl | [Autoapply changes only the clicked cell](../../../features/plugin/tui/autoapply.feature#L175) | `["Project","Local","Right Left","User        Inherit      Inherit","Project     Inherit    ❯ On","project","claude-plugins.local.json","claude-plugins.json","user","Left"]` | A | 11 wrong Autoapply layer |
| AA4 | [Autoapply ignores a canceled or misplaced click](../../../features/plugin/tui/autoapply.feature#L226) | `[]` | A | 12 lost row |
| AA5 | [Autoapply ignores Project until Pi trusts it](../../../features/plugin/tui/autoapply.feature#L253) | `[]` | A | 4 lost row |
| AA6 | [Autoapply reports a shadowed save in Messages](../../../features/plugin/tui/autoapply.feature#L274) | `[]` | A | 7 lost row |
| AA7 | [An Autoapply edit waits until the next load](../../../features/plugin/tui/autoapply.feature#L318) | `[]` | A | 8 lost result |
| AA8-invalid | [Autoapply preserves the files after a refusal for a malformed sibling](../../../features/plugin/tui/autoapply.feature#L343) | `[]` | A | 7 lost result |
| AA8-lock | [Autoapply preserves the files after a refusal for a locked target](../../../features/plugin/tui/autoapply.feature#L361) | `[]` | A | 14 lost row |
| AA8-generation | [Autoapply preserves the files after a refusal for a changed generation](../../../features/plugin/tui/autoapply.feature#L418) | `[]` | A | 10 lost result |
| AA8-roots | [Autoapply preserves the files after a refusal for shared roots](../../../features/plugin/tui/autoapply.feature#L434) | `[]` | A | 7 lost result |
| AA8-done | [A failed Autoapply message drops Retry when the file already matches](../../../features/plugin/tui/autoapply.feature#L392) | `[]` | A | 12 stale retry |
| AA9-base | [Inherit preserves a Base edit made during the save](../../../features/plugin/tui/autoapply.feature#L483) | `[]` | A | 7 lost Base edit |
| AA9 | [Autoapply keeps a late save out of another page](../../../features/plugin/tui/autoapply.feature#L445) | `[]` | A | 11 lost row |
| AA10 | [Autoapply recovers after a failed refresh](../../../features/plugin/tui/autoapply.feature#L504) | `[]` | A | 11 lost row |
| AA2 | [Autoapply keeps the winning file under an override](../../../features/plugin/tui/autoapply.feature#L125) | `[]` | A | 9 lost row |

### bootstrap.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| BS4-action | [Bootstrap adds nothing when the marketplace has arrived](../../../features/plugin/tui/bootstrap.feature#L304) | `[]` | A | 10 lost result |
| BS4-retry | [Retry of Bootstrap adds nothing when the marketplace has arrived](../../../features/plugin/tui/bootstrap.feature#L461) | `[]` | A | 13 lost result |
| BS4-local | [Bootstrap leaves a marketplace added in User Local alone](../../../features/plugin/tui/bootstrap.feature#L412) | `[]` | A | 19 skipped bootstrap command |
| BS4-project | [Bootstrap leaves a marketplace added in Project alone](../../../features/plugin/tui/bootstrap.feature#L364) | `[]` | A | 19 skipped bootstrap command |
| BS4-retry-project | [Retry of Bootstrap leaves a marketplace added in Project alone](../../../features/plugin/tui/bootstrap.feature#L320) | `[]` | A | 18 lost result |
| BS1 | [Bootstrap is the first control of an empty browser](../../../features/plugin/tui/bootstrap.feature#L7) | `[]` | A | 16 unexpected request |
| BS2-browse | [Bootstrap adds the official marketplace and shows its plugins](../../../features/plugin/tui/bootstrap.feature#L53) | `[]` | A | 6 lost result |
| BS2-failed | [A failed Bootstrap can be tried again from its message](../../../features/plugin/tui/bootstrap.feature#L89) | `[]` | A | 6 wrong reason |
| BS2-markets | [Bootstrap leads to the new marketplace on its tab](../../../features/plugin/tui/bootstrap.feature#L139) | `[]` | A | 14 lost focus |
| BS2-left | [A Bootstrap that ends late leaves the view of the user](../../../features/plugin/tui/bootstrap.feature#L236) | `[]` | A | 18 submitted paste |
| BS2-closed | [Bootstrap ends by itself after the browser closes](../../../features/plugin/tui/bootstrap.feature#L267) | `[]` | A | 19 lost result |
| BS3 | [Bootstrap shows while no scope has the official marketplace](../../../features/plugin/tui/bootstrap.feature#L175) | `[]` | A | 18 lost control |
| BS3-project | [Bootstrap does not show while Project has the official marketplace](../../../features/plugin/tui/bootstrap.feature#L215) | `[]` | A | 8 needless control |

### browse.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| E1 | [Both commands keep an empty browser open](../../../features/plugin/tui/browse.feature#L6) | `[]` | A | 11 lost row |
| E2 | [Both commands show the same local offers](../../../features/plugin/tui/browse.feature#L51) | `[]` | A | 14 lost row |
| E3 | [An empty marketplace offers no install action](../../../features/plugin/tui/browse.feature#L86) | `[]` | A | 5 lost row |
| E4 | [An unreadable catalog leaves the other offers usable](../../../features/plugin/tui/browse.feature#L104) | `[]` | A | 12 lost row |
| C1 | [Browse separates addable plugins from installed and unavailable records](../../../features/plugin/tui/browse.feature#L148) | `[]` | A | 16 order |
| C3 | [A shared marketplace keeps each scope's installation and availability](../../../features/plugin/tui/browse.feature#L235) | `[]` | A | 21 order |

### bulk.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| B10-thrown | [An error that ends an update names the plugins that moved](../../../features/plugin/tui/bulk.feature#L794) | `[]` | A | 14 wrong reason |
| B10-again | [An error that ends a reinstall asks for a reload](../../../features/plugin/tui/bulk.feature#L833) | `[]` | A | 14 lost notice |
| B11-option | [An option without a value is no content that a reinstall left out](../../../features/plugin/tui/bulk.feature#L872) | `[]` | A | 10 wrong reason |
| B1-actions | [Installed has its actions once a plugin is installed](../../../features/plugin/tui/bulk.feature#L7) | `[]` | A | 11 lost scope action |
| B2-installed | [Update plugins takes both scopes and names what it leaves out](../../../features/plugin/tui/bulk.feature#L52) | `[]` | A | 17 wrong neighbor |
| B2-count | [An update of several plugins says how far it is](../../../features/plugin/tui/bulk.feature#L325) | `[]` | A | 17 lost progress |
| B3-market | [Update plugins of a marketplace opens on Configurations](../../../features/plugin/tui/bulk.feature#L126) | `[]` | A | 15 wrong neighbor |
| B4-local | [Update plugins can take only the plugins of Local](../../../features/plugin/tui/bulk.feature#L209) | `[]` | A | 15 wider update |
| B5-causes | [The result of a bulk update names each plugin by its cause](../../../features/plugin/tui/bulk.feature#L372) | `[]` | A | 16 lost group |
| B6-stopped | [A bulk update that stops names what it did not start](../../../features/plugin/tui/bulk.feature#L446) | `[]` | A | 20 lost group |
| B7-none | [Update plugins with nothing to do changes nothing](../../../features/plugin/tui/bulk.feature#L269) | `[]` | A | 8 false reload |
| B8-installed | [Reinstall plugins opens on Keep data and keeps what the user wants to keep](../../../features/plugin/tui/bulk.feature#L591) | `[]` | A | 19 lost data |
| B8-market | [Reinstall plugins of a marketplace touches no other marketplace](../../../features/plugin/tui/bulk.feature#L658) | `[]` | A | 20 lost data |
| B9-disabled | [Reinstall plugins leaves disabled plugins alone and names them](../../../features/plugin/tui/bulk.feature#L723) | `[]` | A | 17 lost group |
| B10-confirm | [Retry asks before reinstalling the remaining plugins](../../../features/plugin/tui/bulk.feature#L512) | `[]` | A | 19 missing reinstall question |

### catalog-text.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| C5 | [Catalog text cannot forge an action](../../../features/plugin/tui/catalog-text.feature#L336) | `[]` | A | 16 forged success |
| C6 | [Clipped names install the intended plugin](../../../features/plugin/tui/catalog-text.feature#L398) | `[]` | A | 22 missing skill |
| C7-empty | [Catalog text fits the terminal cell boundary](../../../features/plugin/tui/catalog-text.feature#L459) | `["","empty"]` | A | 13 wrong description |
| C7-controls | [Catalog text fits the terminal cell boundary](../../../features/plugin/tui/catalog-text.feature#L459) | `["\\u0001\\u0085\\t\\u2066\\u2029","empty"]` | A | 13 wrong description |
| C7-wide | [Catalog text fits the terminal cell boundary](../../../features/plugin/tui/catalog-text.feature#L459) | `["東京 é 👩‍💻","東京 é 👩‍💻"]` | A | 13 wrong description |
| C8-short | [Marketplace source credentials stay private in the list and detail](../../../features/plugin/tui/catalog-text.feature#L6) | `["url","https://alice:demo@example.test/m?token=DEMO42","https://***@example.test/m?token=***"]` | A | 12 leaked source |
| C8-apostrophe | [Marketplace source credentials stay private in the list and detail](../../../features/plugin/tui/catalog-text.feature#L6) | `["hosted","https://example.test/org's/catalog.json?token=demo","https://example.test/org's/catalog.json?token=***"]` | A | 12 leaked token |
| C8-question | [Marketplace source credentials stay private in the list and detail](../../../features/plugin/tui/catalog-text.feature#L6) | `["url","https://example.test/m?token=demo?private","https://example.test/m?token=***"]` | A | 9 partial query leak |
| C8-long | [Source Info keeps credentials private on every wrapped line](../../../features/plugin/tui/catalog-text.feature#L52) | `["end?token=DEMO42&key=HIDDEN71#ref=PRIVATE8","anifest/catalog-23/regional/2026/manifest/end?token ┃","=***&key=***#ref=***                                ┃"]` | A | 23 wrapped source leak |
| C8-apostrophe-info | [Source Info keeps credentials private on every wrapped line](../../../features/plugin/tui/catalog-text.feature#L52) | `["org's/catalog.json?token=demo&token=HIDDEN71#ref=PRIVATE8","anifest/catalog-23/regional/2026/manifest/org's/cat ┃","alog.json?token=***&token=***#ref=***               ┃"]` | A | 23 wrapped token leak |
| C8-question-info | [Source Info keeps credentials private on every wrapped line](../../../features/plugin/tui/catalog-text.feature#L52) | `["m?token=demo?private&token=HIDDEN71#ref=PRIVATE8","anifest/catalog-23/regional/2026/manifest/m?token=* ┃","**&token=***#ref=***                                ┃"]` | A | 23 wrapped query leak |
| C8-stale | [A hidden source change invalidates the selected offer](../../../features/plugin/tui/catalog-text.feature#L157) | `[]` | A | 15 stale acceptance |
| C9-start | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) | `["❯ Install","❯ Install","│ ❯ Install"]` | A | 10 forged action |
| C9-wrap | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) | `["123456789012345678901234567890123456789012345678901       ❯ Install","❯ Install","123456789012345678901234567890123456789012345678901\n│ ❯ Install"]` | A | 10 forged action |
| C9-feedback | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) | `["✓ Installed","✓ Installed","│ ✓ Installed"]` | A | 10 forged result |
| C9-join-start | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) | `["\\u034f❯ Install","❯ Install","│ \\u034f❯ Install"]` | A | 10 forged action |
| C9-join-wrap | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) | `["123456789012345678901234567890123456789012345678901       \\u034f❯ Install","❯ Install","123456789012345678901234567890123456789012345678901\n│ \\u034f❯ Install"]` | A | 10 forged action |
| C9-join-ok | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) | `["\\u034f✓ Installed","✓ Installed","│ \\u034f✓ Installed"]` | A | 10 forged result |
| C9-join-stop | [Catalog descriptions stay outside action and result rows](../../../features/plugin/tui/catalog-text.feature#L208) | `["\\u034f⊘ Install failed","⊘ Install failed","│ \\u034f⊘ Install failed"]` | A | 10 forged result |
| C10 | [Long descriptions leave room for the component summary](../../../features/plugin/tui/catalog-text.feature#L282) | `[]` | A | 9 missing components |
| C11-forged | [A plugin name cannot forge a row below a failed installation](../../../features/plugin/tui/catalog-text.feature#L496) | `[]` | A | 8 unquoted name |

### configure.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| A8-configure | [Configure keeps a question mark private](../../../features/plugin/tui/configure.feature#L535) | `[]` | A | 16 exposed secret |
| OC2 | [A detail install asks for a missing required value](../../../features/plugin/tui/configure.feature#L6) | `[]` | A | 9 missing option |
| OC3 | [Optional-only detail install goes straight to Configure options](../../../features/plugin/tui/configure.feature#L55) | `[]` | A | 8 lost result |
| OC4 | [A detail install accepts a default for a required value](../../../features/plugin/tui/configure.feature#L106) | `[]` | A | 8 lost result |
| OC5 | [A detail install accepts a saved requirement while a sibling is unset](../../../features/plugin/tui/configure.feature#L147) | `[]` | A | 9 lost result |
| OC6 | [A detail install skips a requirement declared only by a dependency](../../../features/plugin/tui/configure.feature#L198) | `[]` | A | 8 lost result |
| OC7 | [Marked installation never opens Configure](../../../features/plugin/tui/configure.feature#L230) | `[]` | A | 8 lost result |
| OC8 | [Marked installation of several plugins also skips Configure](../../../features/plugin/tui/configure.feature#L271) | `[]` | A | 8 lost result |
| OC9 | [Disabled details open Configure options for the selected scope](../../../features/plugin/tui/configure.feature#L303) | `[]` | A | 19 exposed secret |
| OC10 | [Explicit Enable asks even for an unset optional default](../../../features/plugin/tui/configure.feature#L390) | `[]` | A | 14 missing option |
| OC11 | [Space enables without a form](../../../features/plugin/tui/configure.feature#L454) | `[]` | A | 11 lost result |
| OC12 | [A late result cannot replace another page](../../../features/plugin/tui/configure.feature#L500) | `[]` | A | 14 lost result |

### entry.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| A1 | [Browsing outside the terminal UI is refused with a pointer to list](../../../features/plugin/tui/entry.feature#L44) | `[]` | A | 8 wrong message |
| A2 | [The plugin command with no subcommand is refused as browse outside the terminal UI](../../../features/plugin/tui/entry.feature#L63) | `[]` | A | 8 wrong message |
| A3 | [Browse with an argument is rejected](../../../features/plugin/tui/entry.feature#L82) | `[]` | A | 8 wrong message |
| A7-hosted | [Browse hides an invalid project hosted source](../../../features/plugin/tui/entry.feature#L6) | `[]` | A | 6 leaked token |
| A7-url | [Browse hides an invalid user url source](../../../features/plugin/tui/entry.feature#L25) | `[]` | A | 6 partial query leak |
| A4 | [JSON mode directs both browser commands to list](../../../features/plugin/tui/entry.feature#L101) | `[]` | A | 15 wrong message |
| A5 | [Print mode leaves both browser commands silent](../../../features/plugin/tui/entry.feature#L132) | `[]` | A | 13 printed notice |
| A6-terminal-extra | [The terminal rejects browse arguments before opening the browser](../../../features/plugin/tui/entry.feature#L150) | `["extra","browse takes no arguments."]` | A | 8 wrong usage |
| A6-terminal-scope | [The terminal rejects browse arguments before opening the browser](../../../features/plugin/tui/entry.feature#L150) | `["--scope user","Unknown flag: \"--scope\"."]` | A | 8 wrong usage |
| A6-terminal-bogus | [The terminal rejects browse arguments before opening the browser](../../../features/plugin/tui/entry.feature#L150) | `["extra --bogus","Unknown flag: \"--bogus\"."]` | A | 8 wrong usage |
| A6-json-extra | [Noninteractive browse rejects arguments before opening the browser](../../../features/plugin/tui/entry.feature#L175) | `["json","extra","browse takes no arguments."]` | A | 8 wrong message |
| A6-json-bogus | [Noninteractive browse rejects arguments before opening the browser](../../../features/plugin/tui/entry.feature#L175) | `["json","--bogus","Unknown flag: \"--bogus\"."]` | A | 8 wrong message |
| A6-print-extra | [Noninteractive browse rejects arguments before opening the browser](../../../features/plugin/tui/entry.feature#L175) | `["print","extra",""]` | A | 8 printed notice |
| A6-print-bogus | [Noninteractive browse rejects arguments before opening the browser](../../../features/plugin/tui/entry.feature#L175) | `["print","--bogus",""]` | A | 8 printed notice |

### fetch-many.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| X6-market | [Fetching the plugins of a marketplace says how many](../../../features/plugin/tui/fetch-many.feature#L7) | `[]` | A | 12 wrong count |
| X7-all | [A fetch of every plugin takes a scope](../../../features/plugin/tui/fetch-many.feature#L169) | `[]` | A | 21 wrong count |
| X8-none | [A scope with nothing to fetch cannot be chosen](../../../features/plugin/tui/fetch-many.feature#L247) | `[]` | A | 12 lost focus |
| X9-cancel | [Canceling a fetch says what was fetched and what was not](../../../features/plugin/tui/fetch-many.feature#L96) | `[]` | A | 12 lost cancel |
| X10-again | [A canceled fetch can start again at once](../../../features/plugin/tui/fetch-many.feature#L302) | `[]` | A | 16 lost result |
| X11-closed | [Closing the browser cancels the fetch that runs](../../../features/plugin/tui/fetch-many.feature#L348) | `[]` | A | 20 lost result |
| X12-lock | [A held scope fails only its own plugins](../../../features/plugin/tui/fetch-many.feature#L401) | `[]` | A | 20 wrong reason |

### fetch.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| X16-gone | [A fetch after the marketplace is gone names the plugin and the reason](../../../features/plugin/tui/fetch.feature#L452) | `[]` | A | 9 wrong reason |
| X1-fetch | [Fetching a plugin shows what it contains](../../../features/plugin/tui/fetch.feature#L6) | `[]` | A | 11 lost result |
| X2-none | [A plugin with nothing to fetch offers no Fetch](../../../features/plugin/tui/fetch.feature#L75) | `[]` | A | 9 forged action |
| X3-scope | [Fetching for one of two scopes names the scope](../../../features/plugin/tui/fetch.feature#L129) | `[]` | A | 16 wrong scope |
| X4-keep | [A fetch keeps the search and the filters](../../../features/plugin/tui/fetch.feature#L181) | `[]` | A | 19 ignored query |
| X5-fail | [A failed fetch keeps the version that was there](../../../features/plugin/tui/fetch.feature#L255) | `[]` | A | 12 lost action |
| X13-mark | [A marker that the user moved stays there when the fetch ends](../../../features/plugin/tui/fetch.feature#L312) | `[]` | A | 14 lost focus |
| X14-info | [Info that opened during a fetch shows what the fetch got](../../../features/plugin/tui/fetch.feature#L358) | `[]` | A | 13 stale contents |
| X15-below | [Closing a browser leaves the fetch of the one below it running](../../../features/plugin/tui/fetch.feature#L408) | `[]` | A | 17 lost cancel |

### filters.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| F1 | [Each tab keeps its own scope](../../../features/plugin/tui/filters.feature#L6) | `[]` | A | 13 ignored scope |
| N12 | [A scope change keeps the cursor on its plugin](../../../features/plugin/tui/filters.feature#L92) | `[]` | A | 11 lost focus |
| F21 | [An empty scope names the other scope](../../../features/plugin/tui/filters.feature#L123) | `[]` | A | 6 ignored scope |
| F8 | [Filters opens from the list and from the search field](../../../features/plugin/tui/filters.feature#L167) | `[]` | A | 12 lost focus |
| F9 | [Status filters choose which plugins Browse shows](../../../features/plugin/tui/filters.feature#L234) | `[]` | A | 15 wrong count |
| F12 | [A marketplace in both scopes has one checkbox](../../../features/plugin/tui/filters.feature#L309) | `[]` | A | 15 wrong count |
| F15 | [Bulk choices act on every marketplace during a search](../../../features/plugin/tui/filters.feature#L363) | `[]` | A | 19 lost focus |
| F19 | [Clearing a zero-match filter restores the choices and the row](../../../features/plugin/tui/filters.feature#L460) | `[]` | A | 22 lost focus |
| F20 | [A catalog with nothing to install points to Filters](../../../features/plugin/tui/filters.feature#L516) | `[]` | A | 6 lost row |
| N17 | [Interrupt closes the browser from a search and from Filters](../../../features/plugin/tui/filters.feature#L546) | `[]` | A | 17 lingering overlay |
| N20 | [A reopened browser starts with its first view](../../../features/plugin/tui/filters.feature#L572) | `[]` | A | 18 lost row |

### help.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| HP1 | [Help opens from Settings and returns to Help](../../../features/plugin/tui/help.feature#L12) | `[]` | A | 10 lost focus |
| HP2 | [Help opens a reference from the current page](../../../features/plugin/tui/help.feature#L35) | `[]` | A | 14 wrong check |
| HP3-bootstrap | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["0","bootstrap","bootstrap","none"]` | A | 12 wrong command |
| HP3-browse | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["1","browse","browse","none"]` | A | 12 wrong command |
| HP3-list | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["2","list","list [<marketplace>]","--installed --available --unavailable --partial --remote --scope user\|project"]` | A | 12 wrong command |
| HP3-info | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["3","info","info <plugin>@<marketplace>","--fetch --scope user\|project"]` | A | 12 wrong command |
| HP3-search | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["4","search","search <term>...","--installed --available --unavailable --partial --remote --limit <n> --scope user\|project"]` | A | 12 wrong command |
| HP3-install | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["5","install","install <plugin>@<marketplace>","--map-model --partial --local --config KEY=VALUE --scope user\|project"]` | A | 12 wrong command |
| HP3-update | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["6","update","update [<plugin>@<marketplace> \| @<marketplace>]","--map-model --partial --local --scope user\|project"]` | A | 12 wrong command |
| HP3-fetch | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["7","fetch","fetch [<plugin>@<marketplace> \| @<marketplace>]","--scope user\|project"]` | A | 12 wrong command |
| HP3-reinstall | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["8","reinstall","reinstall [<plugin>@<marketplace> \| @<marketplace>]","--keep-data --local --scope user\|project"]` | A | 12 wrong command |
| HP3-enable | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["9","enable","enable <plugin>@<marketplace>","--local --scope user\|project"]` | A | 12 wrong command |
| HP3-disable | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["10","disable","disable <plugin>@<marketplace>","--local --scope user\|project"]` | A | 12 wrong command |
| HP3-uninstall | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["11","uninstall","uninstall <plugin>@<marketplace>","--keep-data --prune --local --scope user\|project"]` | A | 12 wrong command |
| HP3-prune | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["12","prune","prune","--dry-run --scope user\|project"]` | A | 12 wrong command |
| HP3-pending | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["13","pending","pending","--scope user\|project"]` | A | 12 wrong command |
| HP3-apply | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["14","apply","apply","--scope user\|project"]` | A | 12 wrong command |
| HP3-reset | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["15","reset","reset","--keep-data --scope user\|project"]` | A | 12 wrong command |
| HP3-autoapply | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["16","autoapply","autoapply [on\|off\|inherit]","--local --scope user\|project"]` | A | 12 wrong command |
| HP3-import | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["17","import","import","--scope user\|project"]` | A | 12 wrong command |
| HP3-reload | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["18","reload","reload","none"]` | A | 12 wrong command |
| HP3-marketplace-add | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["19","marketplace add","marketplace add <source>","--local --scope user\|project"]` | A | 12 wrong command |
| HP3-marketplace-remove | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["20","marketplace remove","marketplace remove <name>","--local --scope user\|project"]` | A | 12 wrong command |
| HP3-marketplace-info | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["21","marketplace info","marketplace info <name>","--scope user\|project"]` | A | 12 wrong command |
| HP3-marketplace-list | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["22","marketplace list","marketplace list","--scope user\|project"]` | A | 12 wrong command |
| HP3-marketplace-update | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["23","marketplace update","marketplace update [<name>]","--scope user\|project"]` | A | 12 wrong command |
| HP3-marketplace-autoupdate | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["24","marketplace autoupdate","marketplace autoupdate [<name>]","--local --scope user\|project"]` | A | 12 wrong command |
| HP3-marketplace-noautoupdate | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["25","marketplace noautoupdate","marketplace noautoupdate [<name>]","--local --scope user\|project"]` | A | 12 wrong command |
| HP3-configure | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["26","configure","configure [<plugin>@<marketplace> [KEY=VALUE ...]]","none"]` | A | 12 wrong command |
| HP3-help | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["27","help","help [marketplace\|search]","none"]` | A | 12 wrong command |
| HP3-marketplace-help | [Help describes every plugin and marketplace command](../../../features/plugin/tui/help.feature#L56) | `["28","marketplace help","marketplace help","none"]` | A | 12 wrong command |
| HP4-target | [Help distinguishes flags from browser choices](../../../features/plugin/tui/help.feature#L105) | `[]` | A | 10 wrong target |
| HP5-rewrap | [Help keeps the same command after rewrap](../../../features/plugin/tui/help.feature#L129) | `[]` | A | 24 wrong marketplace default |
| HP6-plugin | [Help returns to the original action](../../../features/plugin/tui/help.feature#L168) | `["Enter","Install"]` | A | 14 lost focus |
| HP6-filters | [Help returns to the original action](../../../features/plugin/tui/help.feature#L168) | `["Ctrl+F","[ ] Installed"]` | A | 14 lost focus |
| HP6-markets | [Help returns to the original action](../../../features/plugin/tui/help.feature#L168) | `["Right Right","tools [project]"]` | A | 14 lost focus |
| HP6-market | [Help returns to the original action](../../../features/plugin/tui/help.feature#L168) | `["Right Right Enter","Browse plugins (1)"]` | A | 14 lost focus |
| HP6-catalog | [Help returns to the original action](../../../features/plugin/tui/help.feature#L168) | `["Right Right Enter Enter","○ app (available)  [project]"]` | A | 14 lost focus |
| HP6-settings | [Help returns to the original action](../../../features/plugin/tui/help.feature#L168) | `["Left Down","Import"]` | A | 14 lost focus |
| HP6-import | [Help returns to the original action](../../../features/plugin/tui/help.feature#L168) | `["Left Down Enter Down","Project"]` | A | 14 lost focus |
| HP6-reset | [Help returns to the original action](../../../features/plugin/tui/help.feature#L168) | `["Left Down Down Enter","All"]` | A | 14 lost focus |
| HP7-installed | [Help restores an empty tab](../../../features/plugin/tui/help.feature#L194) | `["Right","No plugins installed. Install one from Browse."]` | A | 10 lost row |
| HP7-pending | [Help restores an empty tab](../../../features/plugin/tui/help.feature#L194) | `["Right Right Right","No pending changes. Configuration edits appear here."]` | A | 10 lost row |
| HP7-messages | [Help restores an empty tab](../../../features/plugin/tui/help.feature#L194) | `["Left Left","No messages. Operation results appear here."]` | A | 10 lost row |
| HP8-edit | [Help leaves a typed or pasted question mark in its field](../../../features/plugin/tui/help.feature#L217) | `[]` | A | 21 lost question mark |

### import.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| IM1 | [Import returns to Settings without changing either scope](../../../features/plugin/tui/import.feature#L24) | `[]` | A | 19 lost focus |
| IM2 | [Import keeps the scope of each Claude Code item](../../../features/plugin/tui/import.feature#L107) | `[]` | A | 20 newer version |
| IM3-project | [Import changes only the selected scope](../../../features/plugin/tui/import.feature#L208) | `["Down","Project","project","user","1.0.0"]` | A | 24 disabled |
| IM3-user | [Import changes only the selected scope](../../../features/plugin/tui/import.feature#L208) | `["Down Down","User","user","project","2.0.0"]` | A | 24 disabled |
| IM3-up | [Import changes only the selected scope](../../../features/plugin/tui/import.feature#L208) | `["End Up","Project","project","user","1.0.0"]` | A | 22 lost row |
| IM4 | [Import ignores a canceled click](../../../features/plugin/tui/import.feature#L274) | `[]` | A | 20 lost focus |
| IM5 | [Import counts skipped and failed items separately](../../../features/plugin/tui/import.feature#L349) | `[]` | A | 19 lost retry |
| IM6 | [Import finds no settings](../../../features/plugin/tui/import.feature#L405) | `[]` | A | 14 write on cancel |
| IM7 | [Import adds only a marketplace](../../../features/plugin/tui/import.feature#L427) | `[]` | A | 15 lost row |
| IM8 | [Import keeps credentials out of results](../../../features/plugin/tui/import.feature#L465) | `[]` | A | 19 unmasked marketplace |
| IM9 | [Import retries the failed scope after a lock is released](../../../features/plugin/tui/import.feature#L511) | `[]` | A | 19 lost retry |
| IM10 | [Import drops a resolved retry](../../../features/plugin/tui/import.feature#L690) | `[]` | A | 23 stale retry |
| IM11 | [Import still reports a slow operation after close](../../../features/plugin/tui/import.feature#L723) | `[]` | A | 30 duplicate result |
| IM12 | [Import activates the installed skill and server](../../../features/plugin/tui/import.feature#L775) | `[]` | AB | 19 lost notice |
| IM13-repair | [Import retries only the scope whose declarations were not saved](../../../features/plugin/tui/import.feature#L650) | `[]` | A | 19 wrong import scope |
| IM14-enable | [Import retries a failed enable declaration](../../../features/plugin/tui/import.feature#L566) | `[]` | A | 23 unsaved enable |
| IM15-before | [Import retires Retry after a manual repair before opening Messages](../../../features/plugin/tui/import.feature#L598) | `[]` | A | 18 stale retry |
| IM16-visible | [Import retires Retry after a manual repair while Retry is visible](../../../features/plugin/tui/import.feature#L623) | `[]` | A | 20 stale retry |

### install-configuration.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| I2-user-base | [The browser installs a plugin in the chosen scope and configuration](../../../features/plugin/tui/install-configuration.feature#L6) | `["user","( ) Project (this repository)  (x) User (all projects)","Enter","claude-plugins.json"]` | A | 15 wrong layer |
| I2-user-local | [The browser installs a plugin in the chosen scope and configuration](../../../features/plugin/tui/install-configuration.feature#L6) | `["user","( ) Project (this repository)  (x) User (all projects)","Home Down Right End Enter","claude-plugins.local.json"]` | A | 15 wrong layer |
| I2-project-base | [The browser installs a plugin in the chosen scope and configuration](../../../features/plugin/tui/install-configuration.feature#L6) | `["project","Project (this repository)","Enter","claude-plugins.json"]` | A | 15 wrong layer |
| I2-project-local | [The browser installs a plugin in the chosen scope and configuration](../../../features/plugin/tui/install-configuration.feature#L6) | `["project","Project (this repository)","Home Right End Enter","claude-plugins.local.json"]` | A | 15 wrong layer |
| I6 | [A scope change restores the preferred configuration](../../../features/plugin/tui/install-configuration.feature#L58) | `[]` | A | 15 wrong layer |
| I6-local | [A user marketplace declared only in local fixes the configuration](../../../features/plugin/tui/install-configuration.feature#L109) | `[]` | A | 11 wrong layer |
| I8-user-base | [A pending declaration survives installation in another configuration](../../../features/plugin/tui/install-configuration.feature#L141) | `["user","base","Home Down Right End Enter","claude-plugins.json","claude-plugins.local.json"]` | A | 11 lost declaration |
| I8-user-local | [A pending declaration survives installation in another configuration](../../../features/plugin/tui/install-configuration.feature#L141) | `["user","local","Enter","claude-plugins.local.json","claude-plugins.json"]` | A | 11 lost declaration |
| I8-project-base | [A pending declaration survives installation in another configuration](../../../features/plugin/tui/install-configuration.feature#L141) | `["project","base","Home Right End Enter","claude-plugins.json","claude-plugins.local.json"]` | A | 11 lost declaration |
| I8-project-local | [A pending declaration survives installation in another configuration](../../../features/plugin/tui/install-configuration.feature#L141) | `["project","local","Enter","claude-plugins.local.json","claude-plugins.json"]` | A | 11 lost declaration |
| I9-user-base | [An unreadable configuration prevents an install](../../../features/plugin/tui/install-configuration.feature#L178) | `["user","claude-plugins.json","( ) Project (this repository)  (x) User (all projects)"]` | A | 9 missing diagnostic |
| I9-user-local | [An unreadable configuration prevents an install](../../../features/plugin/tui/install-configuration.feature#L178) | `["user","claude-plugins.local.json","( ) Project (this repository)  (x) User (all projects)"]` | A | 9 missing diagnostic |
| I9-project-base | [An unreadable configuration prevents an install](../../../features/plugin/tui/install-configuration.feature#L178) | `["project","claude-plugins.json","Project (this repository)"]` | A | 9 missing diagnostic |
| I9-project-local | [An unreadable configuration prevents an install](../../../features/plugin/tui/install-configuration.feature#L178) | `["project","claude-plugins.local.json","Project (this repository)"]` | A | 9 missing diagnostic |
| R5-local | [A declaration-only install preserves the existing installation](../../../features/plugin/tui/install-configuration.feature#L222) | `[]` | A | 14 lost adopted marketplace |
| R5-base | [A declaration-only install preserves the existing installation when adding Base](../../../features/plugin/tui/install-configuration.feature#L257) | `[]` | A | 15 unexpected enabled field |
| AW1-local | [Install warns when Apply would disable the plugin](../../../features/plugin/tui/install-configuration.feature#L295) | `["true","false","Local","{\"enabled\":false}"]` | A | 12 missing Apply warning |
| AW1-base | [Install warns when Apply would disable the plugin](../../../features/plugin/tui/install-configuration.feature#L295) | `["false","","Base","{}"]` | A | 12 missing Apply warning |
| AW1-both | [Install warns when Apply would disable the plugin](../../../features/plugin/tui/install-configuration.feature#L295) | `["false","false","Local","{\"enabled\":false}"]` | A | 12 missing Apply warning |

### install-many.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| U1-two | [Two checked plugins install one after the other](../../../features/plugin/tui/install-many.feature#L58) | `[]` | A | 17 missing skill |
| U2-one | [One checked plugin shows its offer and loses its check after the install](../../../features/plugin/tui/install-many.feature#L131) | `[]` | A | 6 wrong selection count |
| U3-scope | [The form of several plugins offers only a scope that fits all](../../../features/plugin/tui/install-many.feature#L177) | `[]` | A | 11 wrong scope |
| U22-lacks | [The form of several plugins leaves out a scope that lacks one of them](../../../features/plugin/tui/install-many.feature#L220) | `[]` | A | 7 wrong scope |
| U20-quick | [Quick keys install into the scope that they chose](../../../features/plugin/tui/install-many.feature#L285) | `[]` | A | 8 lost sibling |
| U5-list | [Selected plugins lists the plugins and opens their pages](../../../features/plugin/tui/install-many.feature#L308) | `[]` | A | 6 lost member |
| U23-scoped | [Selected plugins shows what the scope of the form offers](../../../features/plugin/tui/install-many.feature#L377) | `[]` | A | 10 stale offer |
| U24-nofit | [A plugin that the scope does not have is named and gets no Partial](../../../features/plugin/tui/install-many.feature#L248) | `[]` | A | 11 forged action |
| U6-follow | [The form follows what the user installs from its list](../../../features/plugin/tui/install-many.feature#L430) | `[]` | A | 11 wrong selection count |
| U7-mixed | [A batch installs what it can and names the rest](../../../features/plugin/tui/install-many.feature#L547) | `[]` | AB | 12 lost names |
| U8-partial | [A batch that only lacks Partial keeps its form](../../../features/plugin/tui/install-many.feature#L590) | `[]` | A | 10 write on cancel |
| U9-none | [A batch without an available plugin installs nothing](../../../features/plugin/tui/install-many.feature#L630) | `[]` | AB | 14 wrong reason |
| U10-names | [A long result names three plugins and counts the rest](../../../features/plugin/tui/install-many.feature#L673) | `[]` | A | 12 lost names |
| U13-message | [The message of a batch lists the command of each plugin](../../../features/plugin/tui/install-many.feature#L707) | `[]` | A | 7 forged action |
| U4-fail | [A plugin that fails does not stop the others](../../../features/plugin/tui/install-many.feature#L731) | `[]` | AB | 16 wrong selection count |
| U18-one | [One checked remote plugin is fetched before it is installed](../../../features/plugin/tui/install-many.feature#L809) | `[]` | AB | 11 lost cancel |
| U15-progress | [The row above the hints counts the plugins that are done](../../../features/plugin/tui/install-many.feature#L1014) | `[]` | A | 13 lost progress |
| U16-cancel | [Cancel stops a batch before the next plugin](../../../features/plugin/tui/install-many.feature#L1060) | `[]` | A | 20 started member |
| U21-joined | [Cancel names a plugin that came in as a dependency](../../../features/plugin/tui/install-many.feature#L1111) | `[]` | A | 14 wrong reason |
| U25-late | [A plugin that needs Partial and came in as a dependency is named as installed](../../../features/plugin/tui/install-many.feature#L1158) | `[]` | A | 11 wrong reason |
| U26-held | [A plugin that turns out to need Partial is not brought in by the next one](../../../features/plugin/tui/install-many.feature#L1197) | `[]` | A | 9 lost names |
| U26-part | [A plugin that itself needs Partial brings in no plugin that turns out to need it](../../../features/plugin/tui/install-many.feature#L1235) | `[]` | A | 10 lost names |
| U17-closed | [Closing the browser lets the running plugin finish and starts no other](../../../features/plugin/tui/install-many.feature#L1270) | `[]` | A | 21 lost retry |
| U11-known | [Partial covers only the plugins whose content was known](../../../features/plugin/tui/install-many.feature#L875) | `[]` | AB | 14 missing skill |
| U12-dependency | [A dependency that is also checked becomes an explicit installation](../../../features/plugin/tui/install-many.feature#L955) | `[]` | A | 13 pruned dependency |
| U19-brought | [A dependency from another marketplace does not stop the plugins of that marketplace](../../../features/plugin/tui/install-many.feature#L984) | `[]` | A | 12 kept dependency |
| U5-uncheck | [Space removes a plugin from Selected plugins](../../../features/plugin/tui/install-many.feature#L5) | `[]` | A | 13 wrong selection |
| AW3 | [A batch identifies the plugins Apply would disable](../../../features/plugin/tui/install-many.feature#L1337) | `[]` | A | 18 missing Apply warning |

### install-partial.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| H1-partial | [Partial names what it omits and installs the rest](../../../features/plugin/tui/install-partial.feature#L7) | `[]` | AB | 17 lost omission |
| H1-refused | [Install without Partial starts no command](../../../features/plugin/tui/install-partial.feature#L115) | `[]` | A | 14 double lock |
| H3-model | [An install keeps the agent's model in its provenance](../../../features/plugin/tui/install-partial.feature#L151) | `[]` | A | 12 lost model |
| H4-long | [Long compatibility text leaves the choices in place](../../../features/plugin/tui/install-partial.feature#L232) | `[]` | A | 12 wrong range |
| OC1 | [An unset option needs no consent to a partial install](../../../features/plugin/tui/install-partial.feature#L306) | `[]` | A | 10 missing option |
| J7-moved | [New omissions after the offer stop an install without Partial](../../../features/plugin/tui/install-partial.feature#L404) | `[]` | AB | 11 lost omission |
| J2-omits | [A download that finds omissions asks for Partial](../../../features/plugin/tui/install-partial.feature#L471) | `[]` | AB | 9 write on cancel |
| J6-consent | [Partial checked before the download does not cover what it finds](../../../features/plugin/tui/install-partial.feature#L545) | `[]` | AB | 9 write on cancel |
| J8-named | [The result names omissions that came after the consent](../../../features/plugin/tui/install-partial.feature#L608) | `[]` | AB | 12 lost omission |

### install-results.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| R2 | [An install warning stays with the installed plugin](../../../features/plugin/tui/install-results.feature#L257) | `[]` | A | 10 lost result |
| R3 | [A dependency already installed is reported as skipped](../../../features/plugin/tui/install-results.feature#L275) | `[]` | A | 11 lost result |
| R4 | [A concurrent install in the same layer is refused without another write](../../../features/plugin/tui/install-results.feature#L299) | `[]` | A | 9 lost result |
| R11-agent | [A successful install reports its missing agent companion](../../../features/plugin/tui/install-results.feature#L6) | `[]` | A | 14 lost result |
| R12-disabled | [A plugin that installs disabled stays disabled on another Enter](../../../features/plugin/tui/install-results.feature#L72) | `[]` | A | 16 unchanged enabled |
| R13-overflow | [A long installation result keeps its last warning reachable](../../../features/plugin/tui/install-results.feature#L142) | `[]` | A | 34 lost final warning |
| R14-control | [A delayed marketplace refresh shows the installation result](../../../features/plugin/tui/install-results.feature#L569) | `[]` | A | 28 lost final warning |
| R14-short | [Down during a marketplace refresh preserves the short result](../../../features/plugin/tui/install-results.feature#L751) | `[]` | A | 28 lost final warning |
| R14-long | [Down during a marketplace refresh preserves the last warning](../../../features/plugin/tui/install-results.feature#L933) | `[]` | A | 52 lost final warning |
| R10 | [A no-op never reports a new installation](../../../features/plugin/tui/install-results.feature#L315) | `[]` | A | 10 lost result |
| R7 | [A changed generation blocks the confirmed install](../../../features/plugin/tui/install-results.feature#L332) | `[]` | A | 9 lost result |
| R9 | [An unavailable inspection replaces installation choices with Info](../../../features/plugin/tui/install-results.feature#L348) | `[]` | A | 10 lost result |
| J9-broken | [An install that finds the plugin unavailable shows the reason](../../../features/plugin/tui/install-results.feature#L413) | `[]` | AB | 11 wrong reason |
| R6 | [A failed install leaves the browser usable](../../../features/plugin/tui/install-results.feature#L483) | `[]` | AB | 8 lost result |
| R8 | [A failed refresh cannot erase the installation result](../../../features/plugin/tui/install-results.feature#L502) | `[]` | A | 11 lost result |
| U14-omits | [A result names the parts that a dependency loses](../../../features/plugin/tui/install-results.feature#L1242) | `[]` | A | 13 lost omission |
| R15-gone | [An install after the marketplace is gone names the plugin and the reason](../../../features/plugin/tui/install-results.feature#L1303) | `[]` | A | 8 wrong reason |
| R16-lost | [An install after the catalog lost the plugin names the plugin and the reason](../../../features/plugin/tui/install-results.feature#L1321) | `[]` | A | 8 wrong reason |

### install-scope.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| I3 | [A project installation uses a user marketplace only when the project lacks it](../../../features/plugin/tui/install-scope.feature#L6) | `[]` | A | 16 disabled |
| I4 | [A scope change replaces the offer before confirmation](../../../features/plugin/tui/install-scope.feature#L48) | `[]` | A | 13 stale offer |
| I5 | [A missing offer in an existing project marketplace prevents fallback](../../../features/plugin/tui/install-scope.feature#L130) | `[]` | A | 9 wrong scope |
| I7-user-base | [A second install keeps the original scoped page](../../../features/plugin/tui/install-scope.feature#L171) | `["user","","user","Project (this repository)","Enter","Project","● app (installed)  @tools  [project]","❯ ● app (installed)  @tools  [user]","project","claude-plugins.json"]` | A | 19 wrong layer |
| I7-user-local | [A second install keeps the original scoped page](../../../features/plugin/tui/install-scope.feature#L171) | `["user","--local","user (Local)","Project (this repository)","Home Right End Enter","Project","● app (installed)  @tools  [project]","❯ ● app (installed)  @tools  [user]","project","claude-plugins.local.json"]` | A | 19 wrong layer |
| I7-project-base | [A second install keeps the original scoped page](../../../features/plugin/tui/install-scope.feature#L171) | `["project","","project","User (all projects)","Home Right End Enter","User","❯ ● app (installed)  @tools  [project]","● app (installed)  @tools  [user]","user","claude-plugins.local.json"]` | A | 19 wrong layer |
| I7-project-local | [A second install keeps the original scoped page](../../../features/plugin/tui/install-scope.feature#L171) | `["project","--local","project (Local)","User (all projects)","Enter","User","❯ ● app (installed)  @tools  [project]","● app (installed)  @tools  [user]","user","claude-plugins.json"]` | A | 19 wrong layer |
| H5-scope | [A change of the scope keeps the options and the marker](../../../features/plugin/tui/install-scope.feature#L237) | `[]` | A | 9 lost focus |
| H6-second | [A second scope shows what the marketplace offers now](../../../features/plugin/tui/install-scope.feature#L318) | `[]` | A | 10 stale offer |
| H7-offer | [Another scope shows its own offer](../../../features/plugin/tui/install-scope.feature#L363) | `[]` | A | 10 stale offer |

### install.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| I1 | [Add a local marketplace and install through a resized browser](../../../features/plugin/tui/install.feature#L7) | `[]` | A | 28 missing skill |
| R1 | [Repeated confirmation installs the plugin once](../../../features/plugin/tui/install.feature#L130) | `[]` | A | 39 double lock |
| K1 | [Cancelling at the install form leaves both scopes unchanged](../../../features/plugin/tui/install.feature#L249) | `[]` | A | 21 write on cancel |
| I10 | [An installed server is available through the active MCP implementation](../../../features/plugin/tui/install.feature#L286) | `[]` | AB | 16 absent server |
| K7 | [Closing during installation lets the real command finish once](../../../features/plugin/tui/install.feature#L346) | `[]` | A | 18 double lock |
| J1-remote | [Installing a remote plugin downloads it first](../../../features/plugin/tui/install.feature#L370) | `[]` | A | 18 missing skill |
| J3-unavailable | [A download that finds a broken plugin installs nothing](../../../features/plugin/tui/install.feature#L456) | `[]` | AB | 8 wrong reason |
| J5-cancel | [Cancel stops an install while it downloads](../../../features/plugin/tui/install.feature#L500) | `[]` | A | 10 lost cancel |

### installed.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| C2 | [Installed keeps equal names from different marketplaces distinct](../../../features/plugin/tui/installed.feature#L6) | `[]` | A | 17 stale offer |
| C4 | [Installed keeps the same plugin in two scopes](../../../features/plugin/tui/installed.feature#L70) | `[]` | A | 16 stale offer |
| M1 | [The installed detail keeps its scoped actions](../../../features/plugin/tui/installed.feature#L141) | `[]` | A | 12 order |
| M2 | [Changing an installed plugin acts on its own record](../../../features/plugin/tui/installed.feature#L190) | `[]` | A | 13 unchanged enabled |
| M2-space | [Space changes only the selected installation](../../../features/plugin/tui/installed.feature#L270) | `[]` | A | 12 changed sibling |
| M5-space-true | [Space changes the configuration that controls the plugin](../../../features/plugin/tui/installed.feature#L317) | `["true","enable","true","Disable","Local","false","● app (installed)","◍ app (disabled)"]` | A | 21 wrong plugin key |
| M5-space-false | [Space changes the configuration that controls the plugin](../../../features/plugin/tui/installed.feature#L317) | `["false","disable","false","Enable","Local","true","◍ app (disabled)","● app (installed)"]` | A | 22 disabled |
| M5-space-absent | [Space changes the configuration that controls the plugin](../../../features/plugin/tui/installed.feature#L317) | `["","enable","true","Disable","Base","false","● app (installed)","◍ app (disabled)"]` | A | 21 wrote other layer |
| M5-form-true | [The toggle form starts on the controlling configuration](../../../features/plugin/tui/installed.feature#L376) | `["true","enable","true","Disable","Local","false","( ) Base  (x) Local","◍ disabled","Enable","Update now","Local overrides Base"]` | A | 18 wrong configuration |
| M5-form-false | [The toggle form starts on the controlling configuration](../../../features/plugin/tui/installed.feature#L376) | `["false","disable","false","Enable","Local","true","( ) Base  (x) Local","● installed","Disable","Update now\nReinstall","Base, Local"]` | A | 23 wrong plugin key |
| M5-form-absent | [The toggle form starts on the controlling configuration](../../../features/plugin/tui/installed.feature#L376) | `["","enable","true","Disable","Base","false","(x) Base  ( ) Local","◍ disabled","Enable","Update now","Base, Local"]` | A | 18 wrong configuration |
| E32-base | [Choosing the configuration that Local overrides changes nothing](../../../features/plugin/tui/installed.feature#L449) | `[]` | A | 15 wrong reason |
| E34-needed | [Disabling a plugin that an enabled plugin needs names that plugin](../../../features/plugin/tui/installed.feature#L511) | `[]` | A | 7 wrong reason |
| E35-back | [Enabling a plugin names the dependencies that came back with it](../../../features/plugin/tui/installed.feature#L551) | `[]` | A | 11 wrong reason |
| E37-part | [Enabling a plugin without all its parts names what stays out](../../../features/plugin/tui/installed.feature#L582) | `[]` | A | 9 lost omission |
| E38-gone | [Disabling a plugin whose marketplace is gone names the plugin and the reason](../../../features/plugin/tui/installed.feature#L606) | `[]` | A | 10 wrong reason |

### marketplace-autoupdate.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| AU4-scope | [Autoupdate of several marketplaces counts what would change](../../../features/plugin/tui/marketplace-autoupdate.feature#L226) | `[]` | A | 20 lost result |
| AU4-local | [Autoupdate of the Local configurations leaves Base alone](../../../features/plugin/tui/marketplace-autoupdate.feature#L288) | `[]` | A | 16 lost result |
| AU5 | [A switch of all marketplaces writes only what changes a value](../../../features/plugin/tui/marketplace-autoupdate.feature#L348) | `[]` | A | 19 lost result |
| AU6 | [A scope that fails is named beside the one that is done](../../../features/plugin/tui/marketplace-autoupdate.feature#L403) | `[]` | A | 15 lost result |
| AU1-left | [A switch of autoupdate that ends late leaves the page of another marketplace alone](../../../features/plugin/tui/marketplace-autoupdate.feature#L488) | `[]` | A | 16 lost focus |
| AU2 | [Two configurations ask which one takes the value](../../../features/plugin/tui/marketplace-autoupdate.feature#L89) | `[]` | A | 12 lost result |
| AU3-now | [A value that Local overrides is named in the result](../../../features/plugin/tui/marketplace-autoupdate.feature#L148) | `[]` | A | 11 lost result |
| AU3-already | [A value that Base has already is still overridden by Local](../../../features/plugin/tui/marketplace-autoupdate.feature#L189) | `[]` | A | 12 lost result |
| AU1-quoted | [Enable keeps a marketplace name with spaces together in Messages](../../../features/plugin/tui/marketplace-autoupdate.feature#L67) | `[]` | A | 6 stale acceptance |
| AU6-declaration | [Retry leaves a replacement declaration alone when the record did not change](../../../features/plugin/tui/marketplace-autoupdate.feature#L636) | `[]` | A | 13 stale acceptance |
| AU6-replaced | [Retry leaves autoupdate off for a replacement marketplace](../../../features/plugin/tui/marketplace-autoupdate.feature#L614) | `[]` | A | 15 stale acceptance |
| AU5-empty | [Local only succeeds without Retry when the last declaration disappears](../../../features/plugin/tui/marketplace-autoupdate.feature#L525) | `[]` | A | 8 stale acceptance |
| AU6-partial | [A Local write failure names the marketplace already changed in Base](../../../features/plugin/tui/marketplace-autoupdate.feature#L540) | `[]` | A | 14 stale acceptance |
| AU4-base | [All configurations warn when an override hides another Base write](../../../features/plugin/tui/marketplace-autoupdate.feature#L564) | `[]` | A | 10 stale acceptance |
| AU3-refresh | [A failed refresh after enabling Base leaves the Local value unknown](../../../features/plugin/tui/marketplace-autoupdate.feature#L595) | `[]` | A | 9 stale acceptance |
| AU1 | [Autoupdate turns on and off from the page of a marketplace](../../../features/plugin/tui/marketplace-autoupdate.feature#L6) | `[]` | A | 8 lost row |
| AU7-enable-base | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) | `["noautoupdate","Down","Enable","Enabled","true","true","scope","autoupdate","user"]` | A | 27 changed project |
| AU7-enable-local | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) | `["noautoupdate","Enter Down","Enable","Enabled","false","true","scope (Local)","autoupdate","user --local"]` | A | 27 changed project |
| AU7-disable-base | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) | `["autoupdate","Down","Disable","Disabled","false","false","scope","noautoupdate","user"]` | A | 27 changed project |
| AU7-disable-local | [Autoupdate Retry skips a successful scope that changed again](../../../features/plugin/tui/marketplace-autoupdate.feature#L435) | `["autoupdate","Enter Down","Disable","Disabled","true","false","scope (Local)","noautoupdate","user --local"]` | A | 27 changed project |

### marketplace.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| MJ1 | [One session fills an empty browser and empties it again](../../../features/plugin/tui/marketplace.feature#L234) | `[]` | AB | 45 lost row |
| MV4-hidden | [A resize keeps the action under a marketplace form and safely leaves Info](../../../features/plugin/tui/marketplace.feature#L389) | `[]` | A | 11 lost focus |
| MV4 | [A resize keeps the marked action of a marketplace](../../../features/plugin/tui/marketplace.feature#L319) | `[]` | A | 13 lost focus |
| MV3 | [A marketplace that cannot be read keeps its page](../../../features/plugin/tui/marketplace.feature#L79) | `[]` | A | 8 lost marketplace warning |
| MV1-none | [A record that no configuration declares offers no autoupdate](../../../features/plugin/tui/marketplace.feature#L191) | `[]` | A | 7 lost marketplace warning |
| RT1 | [An undeclared marketplace names the plugin that keeps it](../../../features/plugin/tui/marketplace.feature#L144) | `[]` | A | 15 missing retention after notice expires |
| MV1 | [Each record of a marketplace has a page of its own](../../../features/plugin/tui/marketplace.feature#L38) | `[]` | A | 11 lost row |
| MV1-value | [The page of a marketplace shows the autoupdate value that applies](../../../features/plugin/tui/marketplace.feature#L7) | `[]` | A | 8 wrong value |

### messages.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| G1-empty | [Messages says that there are none yet](../../../features/plugin/tui/messages.feature#L6) | `[]` | A | 8 lost row |
| G2-list | [Messages lists results with their scope and command](../../../features/plugin/tui/messages.feature#L26) | `[]` | A | 15 wrong total |
| G3-scope | [The scope of Messages narrows the list and not the count](../../../features/plugin/tui/messages.feature#L66) | `[]` | A | 21 wrong scope |
| G4-page | [A message opens the plugin it is about](../../../features/plugin/tui/messages.feature#L105) | `[]` | A | 16 lost row |
| X30-rows | [A result that needs more than two rows names Messages first](../../../features/plugin/tui/messages.feature#L543) | `[]` | A | 18 late pointer |
| X31-message | [The message of several plugins lists each one](../../../features/plugin/tui/messages.feature#L643) | `[]` | A | 32 lost plugin line |
| G5-gone | [Open plugin is gone when the catalog lost the plugin](../../../features/plugin/tui/messages.feature#L161) | `[]` | A | 15 lost row |
| G6-dismiss | [Dismissing a message removes that one alone](../../../features/plugin/tui/messages.feature#L206) | `[]` | A | 13 lost sibling |
| G7-many | [Messages keeps every result and counts more than a hundred as 100+](../../../features/plugin/tui/messages.feature#L240) | `[]` | A | 10 wrong total |
| G8-reopen | [Messages survive closing the browser and end with a reload](../../../features/plugin/tui/messages.feature#L257) | `[]` | A | 11 lost result |
| G9-cancel | [Clearing the messages asks first and starts on Cancel](../../../features/plugin/tui/messages.feature#L288) | `[]` | A | 14 lost focus |
| G10-clear | [Clear empties the history and leaves the plugins alone](../../../features/plugin/tui/messages.feature#L329) | `[]` | A | 9 wrong total |
| G11-error | [An error stays until its page changes, a success until the next key](../../../features/plugin/tui/messages.feature#L365) | `[]` | A | 18 lingering result |
| G12-fade | [The result of a finished action disappears after ten seconds](../../../features/plugin/tui/messages.feature#L437) | `[]` | A | 8 lost result |
| G13-market | [A change that a message led to stays on the page of the plugin](../../../features/plugin/tui/messages.feature#L464) | `[]` | A | 10 lost focus |

### navigation.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| K6 | [Interrupting the browser returns control to Pi](../../../features/plugin/tui/navigation.feature#L926) | `[]` | A | 8 lingering overlay |
| K8 | [Reloading Pi after browser exit leaves one usable browser](../../../features/plugin/tui/navigation.feature#L943) | `[]` | A | 11 lingering overlay |
| K9 | [Returning before inspection finishes cannot replace a newer selection](../../../features/plugin/tui/navigation.feature#L960) | `[]` | A | 12 lost result |
| K2 | [Cancelling on the first screen leaves both scopes unchanged](../../../features/plugin/tui/navigation.feature#L1022) | `[]` | A | 18 write on cancel |
| K10-install | [Installing from a marketplace preserves every parent page](../../../features/plugin/tui/navigation.feature#L206) | `[]` | A | 29 lost focus |
| K10-fresh | [A fresh browser lists installed plugins alphabetically after installing lib before app](../../../features/plugin/tui/navigation.feature#L361) | `[]` | A | 15 installation order |
| K10-reopen | [Installing from a marketplace keeps the summary alphabetical after reopening](../../../features/plugin/tui/navigation.feature#L414) | `[]` | A | 36 installation order |
| K10-remove | [Removing from a marketplace returns to that catalog](../../../features/plugin/tui/navigation.feature#L623) | `[]` | A | 34 lost focus |
| K10-refuse | [A refused marketplace action keeps the scoped Back path](../../../features/plugin/tui/navigation.feature#L778) | `[]` | A | 30 lost focus |
| K3 | [Returning from Info preserves the selected row](../../../features/plugin/tui/navigation.feature#L1046) | `[]` | A | 14 lost focus |
| PN5 | [Pending is the fourth tab and Back leaves Autoapply on Settings](../../../features/plugin/tui/navigation.feature#L6) | `[]` | A | 16 lost focus |
| PN6 | [Tab and Shift Tab reach every root in order](../../../features/plugin/tui/navigation.feature#L119) | `[]` | A | 16 lost focus |

### operations.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| W1-move | [Users can move, search and read Info while an installation runs](../../../features/plugin/tui/operations.feature#L36) | `[]` | A | 21 lost progress |
| W2-busy | [A second action during an installation only says what still runs](../../../features/plugin/tui/operations.feature#L69) | `[]` | A | 18 lost progress |
| W3-late | [A result never takes the page of a user who went elsewhere](../../../features/plugin/tui/operations.feature#L135) | `[]` | A | 15 submitted paste |
| W4-closed | [A result after closing waits for the next browser](../../../features/plugin/tui/operations.feature#L163) | `[]` | A | 15 lost result |
| W5-toggle | [Space changes a plugin without leaving the list](../../../features/plugin/tui/operations.feature#L238) | `[]` | A | 12 lost progress |
| W6-away | [A toggle lets the user go elsewhere](../../../features/plugin/tui/operations.feature#L275) | `[]` | A | 16 lost focus |
| W7-unread | [A plugin that cannot be read keeps its row and its state](../../../features/plugin/tui/operations.feature#L312) | `[]` | A | 11 lost result |
| W8-gone | [Install works on a page whose marketplace left the scope meanwhile](../../../features/plugin/tui/operations.feature#L389) | `[]` | A | 22 lost focus |
| W9-reopen | [A browser that opens during an installation says what still runs](../../../features/plugin/tui/operations.feature#L449) | `[]` | A | 24 lost result |
| W10-below | [A browser below another one knows what the other one started](../../../features/plugin/tui/operations.feature#L504) | `[]` | A | 18 lost progress |
| X32-closed | [An update ends by itself after the browser closes](../../../features/plugin/tui/operations.feature#L193) | `[]` | A | 27 lost versions |
| W5-closed | [Closing during a marketplace change leaves its result in Messages](../../../features/plugin/tui/operations.feature#L7) | `[]` | A | 10 lost result |

### pending.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| PN1 | [Pending ignores Browse marks and remembers its scope](../../../features/plugin/tui/pending.feature#L6) | `[]` | A | 15 lost row |
| PN2 | [Pending is empty without an Apply action](../../../features/plugin/tui/pending.feature#L49) | `[]` | A | 3 lost row |
| PN3-project | [Apply runs only the displayed scopes and refreshes the plan in sequence](../../../features/plugin/tui/pending.feature#L59) | `[]` | A | 17 disabled |
| PN3-both | [Apply runs only the displayed scopes and refreshes the plan for both scopes](../../../features/plugin/tui/pending.feature#L155) | `[]` | A | 16 unchanged enabled |
| PN3-user | [Apply runs only the displayed scopes and refreshes the plan for one scope](../../../features/plugin/tui/pending.feature#L198) | `[]` | A | 16 disabled |
| PN3-fast | [Apply waits until the browser displays the selected scope](../../../features/plugin/tui/pending.feature#L133) | `[]` | A | 8 wrong scope |
| PN12-open | [Apply closes an open marketplace when it removes the record](../../../features/plugin/tui/pending.feature#L841) | `[]` | A | 10 lost row |
| PN12-configure | [Apply keeps Configure selected on the remaining User installation](../../../features/plugin/tui/pending.feature#L860) | `[]` | A | 20 lost focus |
| PN13-layer | [Apply stops when a disable moves from Base to Local](../../../features/plugin/tui/pending.feature#L598) | `[]` | A | 13 disabled |
| PN4 | [Pending rows never select changes](../../../features/plugin/tui/pending.feature#L242) | `[]` | A | 12 write on cancel |
| PN9-page | [Pending scrolls a complete inert plan on one page](../../../features/plugin/tui/pending.feature#L266) | `[]` | A | 14 write on cancel |
| PN9-scroll | [Pending scrolls a complete inert plan across pages](../../../features/plugin/tui/pending.feature#L294) | `[]` | A | 10 wrong range |
| PN10-held | [Pending explains a blocked plan without Apply for a held move](../../../features/plugin/tui/pending.feature#L386) | `[]` | A | 9 lost row |
| PN10-base | [Pending explains a blocked plan without Apply for a missing base file](../../../features/plugin/tui/pending.feature#L409) | `[]` | A | 9 lost row |
| PN10-invalid | [Pending explains a blocked plan without Apply for an invalid layer](../../../features/plugin/tui/pending.feature#L430) | `[]` | A | 9 lost row |
| PN10-record | [Pending explains a blocked plan without Apply for an unreadable record](../../../features/plugin/tui/pending.feature#L452) | `[]` | A | 9 lost row |
| PN10-retained | [Pending explains a blocked plan without Apply for a retained workflow](../../../features/plugin/tui/pending.feature#L473) | `[]` | A | 5 lost row |
| PN11-project | [Pending keeps diagnostics beside actionable work in Project](../../../features/plugin/tui/pending.feature#L486) | `[]` | A | 16 write on cancel |
| PN11-user | [Pending keeps diagnostics beside actionable work in User](../../../features/plugin/tui/pending.feature#L525) | `[]` | A | 16 write on cancel |
| PN12-add | [Pending includes marketplace changes without plugin rows for an addition](../../../features/plugin/tui/pending.feature#L564) | `[]` | A | 6 lost row |
| PN12-remove | [Pending includes marketplace changes without plugin rows for a removal](../../../features/plugin/tui/pending.feature#L580) | `[]` | A | 7 lost row |
| PN13-extra | [Apply stops for a changed destructive plan after an extra disable](../../../features/plugin/tui/pending.feature#L632) | `[]` | A | 13 disabled |
| PN13-swap | [Apply stops for a changed destructive plan after a swapped target](../../../features/plugin/tui/pending.feature#L668) | `[]` | A | 13 disabled |
| PN13-scope | [Apply stops for a changed destructive plan in another scope](../../../features/plugin/tui/pending.feature#L704) | `[]` | A | 16 disabled |
| PN14 | [Apply preserves a completed scope after a failure](../../../features/plugin/tui/pending.feature#L739) | `[]` | A | 15 unchanged enabled |
| PN15-version | [Apply keeps a matching version and converges an eligible move](../../../features/plugin/tui/pending.feature#L776) | `[]` | A | 13 wider update |
| PN16 | [Apply changes no activation for a marketplace alone](../../../features/plugin/tui/pending.feature#L810) | `[]` | A | 11 false reload |
| PN13-holder | [Apply stops for a changed destructive plan with a new marketplace holder](../../../features/plugin/tui/pending.feature#L924) | `[]` | A | 22 write on cancel |
| PN13-dependent | [Apply stops for a changed destructive plan with a new dependent](../../../features/plugin/tui/pending.feature#L967) | `[]` | A | 20 write on cancel |
| PN15-config | [Apply keeps a matching plugin and installs a required option without opening Configure](../../../features/plugin/tui/pending.feature#L1003) | `[]` | A | 13 lost result |
| PN18 | [Closing during Apply keeps one result](../../../features/plugin/tui/pending.feature#L1043) | `[]` | A | 21 duplicate result |
| PN19-install | [Pending reload activates the changes once for a new plugin](../../../features/plugin/tui/pending.feature#L1080) | `[]` | AB | 18 false reload |
| PN19-busy | [Pending reload activates the changes once after a busy session](../../../features/plugin/tui/pending.feature#L1119) | `[]` | A | 18 lost notice |
| PN17-failure | [Apply Retry returns to the unfinished scope for review after a failure](../../../features/plugin/tui/pending.feature#L1174) | `[]` | A | 24 unchanged enabled |
| PN17-removal | [Apply Retry returns to the unfinished scope for review with newly destructive work](../../../features/plugin/tui/pending.feature#L1220) | `[]` | A | 21 disabled |
| PN17-done | [Apply Retry returns to the unfinished scope for review when the work is already done](../../../features/plugin/tui/pending.feature#L1268) | `[]` | A | 18 lost focus |

### plugin-info.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| D6 | [Info shows which components Pi leaves out](../../../features/plugin/tui/plugin-info.feature#L7) | `[]` | AB | 12 false support |
| D7 | [Info names the reasons of an unavailable plugin](../../../features/plugin/tui/plugin-info.feature#L74) | `[]` | A | 11 missing fact |
| D8 | [Info names the options that are not set](../../../features/plugin/tui/plugin-info.feature#L130) | `[]` | A | 10 missing fact |
| D9 | [Info marks a companion extension that is not loaded](../../../features/plugin/tui/plugin-info.feature#L177) | `[]` | A | 7 missing fact |
| D9-variables | [Info names the variables that a server does not get](../../../features/plugin/tui/plugin-info.feature#L226) | `[]` | AB | 8 missing fact |
| D9-state | [Info names the state of an installed server (BLT-05)](../../../features/plugin/tui/plugin-info.feature#L300) | `[]` | B | 9 missing fact |
| D9-disable | [Disabling a plugin takes the state of its server out of Info (BLT-05)](../../../features/plugin/tui/plugin-info.feature#L350) | `[]` | B | 13 stale state |
| D10 | [Info lists the declared dependencies](../../../features/plugin/tui/plugin-info.feature#L429) | `[]` | A | 9 missing fact |
| E33-needed | [Info of an installed plugin names the plugins that need it](../../../features/plugin/tui/plugin-info.feature#L470) | `[]` | A | 11 missing fact |
| E36-unreadable | [Info says when nobody can tell which plugins need this one](../../../features/plugin/tui/plugin-info.feature#L513) | `[]` | A | 12 missing fact |
| D11 | [Info of a plugin that was not fetched says what is unknown](../../../features/plugin/tui/plugin-info.feature#L572) | `[]` | A | 9 false support |

### pointer.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| P15 | [Page keys reach the first and the last plugin](../../../features/plugin/tui/pointer.feature#L149) | `[]` | A | 12 wrong range |
| P15-mixed | [Page keys leave out no plugin where only some have a description](../../../features/plugin/tui/pointer.feature#L216) | `[]` | A | 10 wrong range |
| P1 | [A click focuses a plugin and a second click opens it](../../../features/plugin/tui/pointer.feature#L260) | `[]` | A | 12 lost focus |
| P2 | [A canceled press never uninstalls](../../../features/plugin/tui/pointer.feature#L298) | `[]` | A | 13 write on cancel |
| P5 | [A checkbox and its row are separate targets](../../../features/plugin/tui/pointer.feature#L348) | `[]` | A | 20 lost focus |
| P6 | [A click on the search field starts typing at the end](../../../features/plugin/tui/pointer.feature#L398) | `[]` | A | 17 lost cut |
| P7 | [Titles, menus, choices and buttons take clicks](../../../features/plugin/tui/pointer.feature#L422) | `[]` | A | 38 lost focus |
| P7-notice | [A click works while an install notice of two rows shows](../../../features/plugin/tui/pointer.feature#L483) | `[]` | A | 12 lost focus |
| P9 | [The scrollbar and the wheel move a long catalog](../../../features/plugin/tui/pointer.feature#L502) | `[]` | A | 44 wrong range |
| P18 | [Long Info scrolls by wheel, scrollbar and keys](../../../features/plugin/tui/pointer.feature#L558) | `[]` | A | 14 wrong range |
| PN7-wide | [Pointer reaches each tab and cancels a stale press on the wide strip](../../../features/plugin/tui/pointer.feature#L6) | `[]` | A | 30 lost row |
| PN7-compact | [Pointer reaches each tab and cancels a stale press on the compact strip](../../../features/plugin/tui/pointer.feature#L73) | `[]` | A | 19 lost focus |

### prune.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| P30-form | [The form of a prune starts on User without a dry run](../../../features/plugin/tui/prune.feature#L7) | `[]` | A | 16 wrong scope |
| P31-dry | [A dry run names what would go and changes nothing](../../../features/plugin/tui/prune.feature#L92) | `[]` | A | 19 write on cancel |
| P32-prune | [A prune removes unused dependencies and names them](../../../features/plugin/tui/prune.feature#L143) | `[]` | A | 23 lingering data |
| P32-none | [A prune with nothing to remove says so](../../../features/plugin/tui/prune.feature#L210) | `[]` | A | 8 false reload |
| P33-kept | [A prune keeps what the user installed and what a disabled plugin needs](../../../features/plugin/tui/prune.feature#L248) | `[]` | A | 18 lost data |
| P34-locked | [A prune while another Pi works changes nothing](../../../features/plugin/tui/prune.feature#L292) | `[]` | A | 14 write on cancel |
| P34-unreadable | [A prune that cannot read a plugin's dependencies removes nothing](../../../features/plugin/tui/prune.feature#L346) | `[]` | A | 16 wrong reason |
| P34-changed | [Prune refuses a new orphan after a dry run](../../../features/plugin/tui/prune.feature#L399) | `[]` | A | 16 missing prune refusal |
| D09-P | [Prune reports saved data it could not delete](../../../features/plugin/tui/prune.feature#L486) | `[]` | A | 21 missing cleanup warning |

### reinstall.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| R32-delete | [Reinstall deletes or keeps the saved data as chosen](../../../features/plugin/tui/reinstall.feature#L89) | `["End","deleted","✓ Reinstalled app.","/claude:plugin reinstall app@tools --scope project"]` | A | 12 lingering data |
| R32-keep | [Reinstall deletes or keeps the saved data as chosen](../../../features/plugin/tui/reinstall.feature#L89) | `["Enter End","kept","✓ Reinstalled app. Data kept.","/claude:plugin reinstall app@tools --scope project --keep-data"]` | A | 12 lost data |
| R31-form | [The form of a reinstall opens on Keep data and says what happens without it](../../../features/plugin/tui/reinstall.feature#L6) | `[]` | A | 22 lost omission |
| R33-moves | [Reinstall names both versions and what it left out](../../../features/plugin/tui/reinstall.feature#L175) | `[]` | A | 10 lost versions |
| R34-offline | [Reinstall needs no network](../../../features/plugin/tui/reinstall.feature#L292) | `[]` | A | 12 unexpected request |
| R32-failed | [A reinstall that fails keeps the saved data](../../../features/plugin/tui/reinstall.feature#L144) | `[]` | A | 12 lost data |
| R34-long | [Reinstall keeps the action visible while the user pages through omissions](../../../features/plugin/tui/reinstall.feature#L412) | `[]` | AB | 17 lost omission |
| R34-offer | [Reinstall asks again when the offered plugin loses another component](../../../features/plugin/tui/reinstall.feature#L212) | `[]` | A | 25 lost omission |
| D09-R | [Reinstall reports a saved data cleanup failure](../../../features/plugin/tui/reinstall.feature#L330) | `[]` | A | 16 missing cleanup warning |
| D09-B | [A bulk reinstall reports the plugin whose saved data may remain](../../../features/plugin/tui/reinstall.feature#L371) | `[]` | A | 15 missing cleanup warning |

### reload-now.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| Z1-key | [Reload now activates the plugin that the browser installed](../../../features/plugin/tui/reload-now.feature#L8) | `[]` | A | 8 lost notice |
| Z2-click | [A click on the reload notice reloads Pi](../../../features/plugin/tui/reload-now.feature#L38) | `[]` | A | 9 lost notice |
| Z3-settings | [Settings offers Reload now when nothing has changed](../../../features/plugin/tui/reload-now.feature#L59) | `[]` | A | 22 lost focus |
| Z4-busy | [A refused reload keeps the notice and says what to do](../../../features/plugin/tui/reload-now.feature#L107) | `[]` | A | 12 lost notice |
| Z5-journey | [A remote plugin works after Fetch, Install and Reload now](../../../features/plugin/tui/reload-now.feature#L144) | `[]` | A | 15 lost result |
| V5-journey | [Several plugins work after a search, an install and Reload now](../../../features/plugin/tui/reload-now.feature#L215) | `[]` | A | 15 lost hidden count |
| V30-journey | [Four operations in one browser need one Reload now](../../../features/plugin/tui/reload-now.feature#L289) | `[]` | A | 26 lost result |

### remove-marketplace.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| RM1-data | [Removal warns about data saved by a previous uninstall](../../../features/plugin/tui/remove-marketplace.feature#L1128) | `[]` | A | 9 missing saved data warning |
| RM6-config | [A removal asks again for a new declaration and an unapplied plugin](../../../features/plugin/tui/remove-marketplace.feature#L1157) | `[]` | A | 19 missing extra |
| RM4-neither | [A plugin declared in neither configuration stays without a Local declaration](../../../features/plugin/tui/remove-marketplace.feature#L1202) | `[]` | A | 10 stale acceptance |
| RM3 | [A removal takes the dependencies that nothing needs any more](../../../features/plugin/tui/remove-marketplace.feature#L441) | `[]` | A | 9 missing unused dependency |
| RM4 | [A dependency that another plugin needs keeps its marketplace](../../../features/plugin/tui/remove-marketplace.feature#L477) | `[]` | A | 13 missing retention reason |
| RT2 | [A retained marketplace refreshes its holders after another change](../../../features/plugin/tui/remove-marketplace.feature#L547) | `[]` | A | 17 missing second holder |
| RM7-refused | [A removal that cannot tell who needs what is not offered](../../../features/plugin/tui/remove-marketplace.feature#L665) | `[]` | A | 9 missing dependency error |
| RM7-goes | [A marketplace whose catalog is broken can still go](../../../features/plugin/tui/remove-marketplace.feature#L707) | `[]` | A | 14 missing holder warning |
| RM8-left | [A removal that ends late closes the page of a plugin that went with it](../../../features/plugin/tui/remove-marketplace.feature#L885) | `[]` | A | 19 lost focus |
| RM10 | [Retry of a failed removal asks again](../../../features/plugin/tui/remove-marketplace.feature#L925) | `[]` | A | 10 lost retry |
| RM10-closed | [A removal ends by itself after the browser closes](../../../features/plugin/tui/remove-marketplace.feature#L1010) | `[]` | A | 26 lost notice |
| RM10-part | [A removal that stops halfway says what went](../../../features/plugin/tui/remove-marketplace.feature#L1056) | `[]` | A | 13 missing failed plugin |
| RM8 | [The last record of a name takes its checks and its filter along](../../../features/plugin/tui/remove-marketplace.feature#L777) | `[]` | A | 18 lost focus |
| RM8-twin | [A name of the other scope keeps its checks and its filter](../../../features/plugin/tui/remove-marketplace.feature#L833) | `[]` | A | 17 lost focus |
| RM5-warns | [Removing a marketplace asks again for a new dependent](../../../features/plugin/tui/remove-marketplace.feature#L100) | `[]` | A | 18 missing new dependent |
| RM5-refused | [A declaration whose plugin is still needed cannot be removed](../../../features/plugin/tui/remove-marketplace.feature#L178) | `[]` | A | 14 missing refusal |
| RM6 | [A plugin that another terminal installs meanwhile is not removed unasked](../../../features/plugin/tui/remove-marketplace.feature#L214) | `[]` | A | 12 missing extra |
| RM2 | [Two configurations ask which declaration goes](../../../features/plugin/tui/remove-marketplace.feature#L262) | `[]` | A | 13 missing retained declaration |
| RM9 | [A long removal question keeps Cancel in view](../../../features/plugin/tui/remove-marketplace.feature#L328) | `[]` | A | 32 missing reload warning |
| RM1 | [Removing a marketplace asks with Cancel selected and names what goes](../../../features/plugin/tui/remove-marketplace.feature#L6) | `[]` | A | 15 lost row |
| D09-M | [A removed marketplace reports undeleted saved data](../../../features/plugin/tui/remove-marketplace.feature#L1222) | `[]` | A | 20 missing cleanup warning |
| DC3 | [Removal keeps its confirmation when only dependent order changes](../../../features/plugin/tui/remove-marketplace.feature#L1257) | `[]` | A | 20 lost result |

### reset.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| RS5-current-current | [Reset reviews the incompatible scopes after Browse opens](../../../features/plugin/tui/reset.feature#L245) | `["current","current","Project and User","scopes","deleted","deleted"]` | A | 17 lost result |
| RS5-earlier-current | [Reset reviews the incompatible scopes after Browse opens](../../../features/plugin/tui/reset.feature#L245) | `["earlier","current","Project","scope","deleted","kept"]` | A | 17 lost result |
| RS5-current-earlier | [Reset reviews the incompatible scopes after Browse opens](../../../features/plugin/tui/reset.feature#L245) | `["current","earlier","User","scope","kept","deleted"]` | A | 17 lost result |
| RS5-earlier-earlier | [Reset reviews the incompatible scopes after Browse opens](../../../features/plugin/tui/reset.feature#L245) | `["earlier","earlier","User and Project","scopes","deleted","deleted"]` | A | 17 lost result |
| RS6-earlier-current-project | [Reset honors a single choice during recovery](../../../features/plugin/tui/reset.feature#L273) | `["earlier","current","Project","Down","project","user"]` | A | 18 changed project |
| RS6-current-earlier-user | [Reset honors a single choice during recovery](../../../features/plugin/tui/reset.feature#L273) | `["current","earlier","User","Down Down","user","project"]` | A | 18 changed project |
| RS6-earlier-current-user | [Reset honors a single choice during recovery](../../../features/plugin/tui/reset.feature#L273) | `["earlier","current","User","Down Down","user","project"]` | A | 18 changed project |
| RS6-current-earlier-project | [Reset honors a single choice during recovery](../../../features/plugin/tui/reset.feature#L273) | `["current","earlier","Project","Down","project","user"]` | A | 18 changed project |
| RS7-state | [Reset refuses an unsafe recovery without losing the other result](../../../features/plugin/tui/reset.feature#L300) | `["state.json"]` | A | 18 lost sweep |
| RS7-local | [Reset refuses an unsafe recovery without losing the other result](../../../features/plugin/tui/reset.feature#L300) | `["claude-plugins.local.json"]` | A | 18 lost sweep |
| RS7-adapter | [Reset refuses an unsafe recovery without losing the other result](../../../features/plugin/tui/reset.feature#L300) | `["mcp-adapter.json"]` | AB | 18 lost sweep |
| RS7-builtin | [Reset refuses an unsafe recovery without losing the other result](../../../features/plugin/tui/reset.feature#L300) | `["mcp.json"]` | AB | 18 lost sweep |
| RS8-repair | [Reset refuses a changed preview](../../../features/plugin/tui/reset.feature#L348) | `["earlier","Project","repairing the record"]` | A | 20 write on cancel |
| RS8-downgrade | [Reset refuses a changed preview](../../../features/plugin/tui/reset.feature#L348) | `["earlier","Project","downgrading user"]` | A | 20 write on cancel |
| RS8-replace | [Reset refuses a changed preview](../../../features/plugin/tui/reset.feature#L348) | `["current","Project and User","replacing a plugin"]` | A | 20 write on cancel |
| RS8-data | [Reset refuses a changed preview](../../../features/plugin/tui/reset.feature#L348) | `["current","Project and User","adding data"]` | A | 20 write on cancel |
| RS8-config | [Reset refuses a changed preview](../../../features/plugin/tui/reset.feature#L348) | `["current","Project and User","changing the declarations"]` | A | 20 write on cancel |
| RS9-project-kept | [Reset retries only the unfinished scope](../../../features/plugin/tui/reset.feature#L379) | `["project","user","Project","User","Enter End Space Home","kept","Keep saved plugin data.","project --keep-data","kept"]` | A | 26 wrong retry |
| RS9-user-kept | [Reset retries only the unfinished scope](../../../features/plugin/tui/reset.feature#L379) | `["user","project","User","Project","Enter End Space Home","kept","Keep saved plugin data.","user --keep-data","kept"]` | A | 26 wrong retry |
| RS9-project-removed | [Reset retries only the unfinished scope](../../../features/plugin/tui/reset.feature#L379) | `["project","user","Project","User","Enter","removed","Delete saved plugin data before rebuilding.","project","deleted"]` | A | 26 wrong retry |
| RS9-user-removed | [Reset retries only the unfinished scope](../../../features/plugin/tui/reset.feature#L379) | `["user","project","User","Project","Enter","removed","Delete saved plugin data before rebuilding.","user","deleted"]` | A | 26 wrong retry |
| RS10-resolved | [Reset retries only unresolved recovery work](../../../features/plugin/tui/reset.feature#L416) | `[]` | A | 20 stale retry |
| RS11-close | [Reset keeps its result after closing during rebuild](../../../features/plugin/tui/reset.feature#L439) | `[]` | A | 23 lost result |
| RS12-activate | [Reset activates the rebuilt skill and server](../../../features/plugin/tui/reset.feature#L469) | `[]` | AB | 14 lost notice |
| RS13-base | [Reset restores a missing base file after Autoapply refuses an old record](../../../features/plugin/tui/reset.feature#L487) | `[]` | A | 21 newer version |
| RS14-old | [Reset leaves both scopes intact when an unreadable user record blocks Project](../../../features/plugin/tui/reset.feature#L510) | `["as release \"0.23.0\" wrote it","with a schema version this release does not read"]` | A | 17 write on cancel |
| RS14-invalid | [Reset leaves both scopes intact when an unreadable user record blocks Project](../../../features/plugin/tui/reset.feature#L510) | `["with a nonnumeric schema version before the reset","with a schema version this release does not read"]` | A | 17 write on cancel |
| RS14-new | [Reset leaves both scopes intact when an unreadable user record blocks Project](../../../features/plugin/tui/reset.feature#L510) | `["with a schema version this release does not read","with a schema version this release does not read"]` | A | 17 write on cancel |
| RS15-alias | [Reset refuses aliased roots before showing a destructive action](../../../features/plugin/tui/reset.feature#L534) | `[]` | A | 10 lost result |
| RS16-marked | [Reset removes marked servers without a project installation folder](../../../features/plugin/tui/reset.feature#L546) | `[]` | AB | 18 lost server owner |
| RS17-apply | [Reset suggests Apply after a successful sweep and failed rebuild](../../../features/plugin/tui/reset.feature#L596) | `[]` | A | 15 stale retry command |
| RS18-replaced | [Reset rejects a changed target after opening a retry](../../../features/plugin/tui/reset.feature#L614) | `[]` | A | 24 write on cancel |
| RS19-local | [Reset identifies the missing marketplace in Local](../../../features/plugin/tui/reset.feature#L334) | `[]` | A | 7 wrong recovery layer |
| RS20-links | [Reset All removes reviewed hard links across scopes](../../../features/plugin/tui/reset.feature#L148) | `[]` | A | 11 retained user link |
| RS3-data | [Reset reports a data-only sweep](../../../features/plugin/tui/reset.feature#L159) | `[]` | A | 17 lost row |
| RS4-owners | [Reset retains saved options and other owners](../../../features/plugin/tui/reset.feature#L181) | `[]` | A | 30 lost row |
| RS1 | [Reset starts with Cancel and keeps both scopes unchanged](../../../features/plugin/tui/reset.feature#L12) | `[]` | A | 14 lost focus |
| RS2-project-discard | [Reset rebuilds only the chosen scope](../../../features/plugin/tui/reset.feature#L89) | `["project","user","Project","Down","Delete saved plugin data before rebuilding.","Delete all other data, including entries without an installation.","1 data entry","deleted","project","Data removed.","app@tools"]` | A | 26 lost removals |
| RS2-user-discard | [Reset rebuilds only the chosen scope](../../../features/plugin/tui/reset.feature#L89) | `["user","project","User","Down Down","Delete saved plugin data before rebuilding.","Delete all other data, including entries without an installation.","1 data entry","deleted","user","Data removed.","app@tools"]` | A | 26 lost removals |
| RS2-project-keep | [Reset rebuilds only the chosen scope](../../../features/plugin/tui/reset.feature#L89) | `["project","user","Project","End Space Up Up","Keep saved plugin data.","Keep data for unrecorded installations too.","data kept","kept","project --keep-data","Data kept.","app@tools (data kept)"]` | A | 26 lost removals |
| RS2-user-keep | [Reset rebuilds only the chosen scope](../../../features/plugin/tui/reset.feature#L89) | `["user","project","User","End Enter Up","Keep saved plugin data.","Keep data for unrecorded installations too.","data kept","kept","user --keep-data","Data kept.","app@tools (data kept)"]` | A | 26 lost removals |

### retry.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| J4-fail | [A failed download installs nothing](../../../features/plugin/tui/retry.feature#L165) | `[]` | A | 12 lost retry |
| V1-again | [A failed batch can be tried again from its message](../../../features/plugin/tui/retry.feature#L716) | `[]` | A | 9 wrong check |
| V2-rest | [Retry installs only the rest, with the choices of the first attempt](../../../features/plugin/tui/retry.feature#L791) | `[]` | A | 19 wrong layer |
| V3-other | [Retry leaves out what another Pi installed](../../../features/plugin/tui/retry.feature#L904) | `[]` | A | 14 changed sibling |
| V6-more | [Retry asks again when Partial would leave out more](../../../features/plugin/tui/retry.feature#L947) | `[]` | A | 15 lost omission |
| V7-hidden | [Retry asks again when only a hidden part of the source changed](../../../features/plugin/tui/retry.feature#L997) | `[]` | A | 12 wrong reason |
| V8-user | [Retry asks nothing about a dependency that did not change](../../../features/plugin/tui/retry.feature#L1028) | `["user","Up End","Installed app"]` | A | 17 wrong reason |
| V8-project | [Retry asks nothing about a dependency that did not change](../../../features/plugin/tui/retry.feature#L1028) | `["project","Home Left End","Installed app in Project scope"]` | A | 17 wrong reason |
| V9-user | [Retry keeps the version of a dependency whose source has a newer one](../../../features/plugin/tui/retry.feature#L1067) | `["user","Up End","Installed app"]` | A | 21 newer version |
| V9-project | [Retry keeps the version of a dependency whose source has a newer one](../../../features/plugin/tui/retry.feature#L1067) | `["project","Home Left End","Installed app in Project scope"]` | A | 21 newer version |
| V12-off | [Retry asks about a changed dependency that is disabled in the scope that the user chose](../../../features/plugin/tui/retry.feature#L1122) | `[]` | A | 19 wrong scope |
| V10-parts | [Retry keeps Partial for dependencies that leave out the same](../../../features/plugin/tui/retry.feature#L1174) | `[]` | A | 18 wrong reason |
| V11-hooks | [Retry installs nothing in part when one plugin would lose more](../../../features/plugin/tui/retry.feature#L1216) | `[]` | A | 14 false success |
| V13-version | [A new version of one plugin takes the consent to Partial from the others](../../../features/plugin/tui/retry.feature#L1251) | `[]` | A | 13 lost names |
| V17-needs | [A new dependency of a plugin that needs Partial takes the consent from every plugin](../../../features/plugin/tui/retry.feature#L1285) | `[]` | A | 15 false success |
| V18-newer | [A new version of an enabled dependency takes the consent to Partial from the others](../../../features/plugin/tui/retry.feature#L1325) | `[]` | A | 17 lost names |
| V14-open | [Retry asks again while another plugin of the attempt still needs Partial](../../../features/plugin/tui/retry.feature#L1371) | `[]` | A | 15 wrong check |
| V15-others | [Retry brings in no plugin that still needs Partial](../../../features/plugin/tui/retry.feature#L1428) | `[]` | A | 15 lost names |
| V16-declared | [A declared plugin that comes in as a dependency can still be made explicit](../../../features/plugin/tui/retry.feature#L1496) | `[]` | A | 18 lost retry |
| V4-declared | [A plugin that is declared but not installed can be tried again](../../../features/plugin/tui/retry.feature#L1542) | `[]` | A | 9 lost retry |
| Y36-needs | [Retry of the last plugin shows the offer that needs Partial now](../../../features/plugin/tui/retry.feature#L1808) | `[]` | A | 14 older offer |
| Y1-fetch | [Retry fetches the plugin that could not be fetched](../../../features/plugin/tui/retry.feature#L41) | `[]` | A | 10 lost retry |
| Y2-install | [Retry installs in the scope and configuration of the first attempt](../../../features/plugin/tui/retry.feature#L225) | `[]` | A | 14 wrong scope |
| Y3-gone | [A failure that was settled offers no Retry](../../../features/plugin/tui/retry.feature#L300) | `[]` | A | 21 stale acceptance |
| Y33-again | [Retry of a removal keeps the choices and names what goes now](../../../features/plugin/tui/retry.feature#L442) | `[]` | A | 18 unnamed removal |
| Y30-update | [Retry of an update repeats its scope, configuration and options](../../../features/plugin/tui/retry.feature#L1585) | `[]` | A | 14 lost option |
| Y30-reinstall | [Retry of a reinstall keeps the choice about saved data](../../../features/plugin/tui/retry.feature#L1698) | `[]` | A | 14 lost data |
| Y34-changed | [Retry of an update asks again when it would leave out more](../../../features/plugin/tui/retry.feature#L1738) | `[]` | A | 18 newer version |
| Y31-rest | [Retry after several plugins runs only what is left](../../../features/plugin/tui/retry.feature#L1884) | `[]` | A | 31 lost option |
| Y31-closed | [Retry of several plugins goes on after the browser closes](../../../features/plugin/tui/retry.feature#L2020) | `[]` | A | 26 lost progress |
| Y35-prune | [Retry of a prune repeats it in the same scope](../../../features/plugin/tui/retry.feature#L2084) | `[]` | A | 17 lost retry |
| Y4-remove | [Retry of a removal asks again](../../../features/plugin/tui/retry.feature#L375) | `[]` | A | 14 lost focus |
| Y5-canceled | [Retry after a cancellation fetches only the rest](../../../features/plugin/tui/retry.feature#L516) | `[]` | A | 16 wrong count |
| Y6-market | [Retry repeats the fetch of a marketplace](../../../features/plugin/tui/retry.feature#L100) | `[]` | A | 12 lost retry |
| Y7-secret | [A failed fetch shows no credential of its source](../../../features/plugin/tui/retry.feature#L569) | `[]` | A | 14 leaked source |
| Y8-dependency | [Retry changes a dependency that no configuration declares](../../../features/plugin/tui/retry.feature#L634) | `[]` | A | 11 lost retry |
| Y9-refused | [Retry repeats a fetch that failed before it named a plugin](../../../features/plugin/tui/retry.feature#L674) | `[]` | A | 11 lost result |
| AU8 | [Autoupdate Retry keeps a scope that never started](../../../features/plugin/tui/retry.feature#L7) | `[]` | A | 24 lost result |
| Y36-confirm | [Retry asks before reinstalling without Keep data](../../../features/plugin/tui/retry.feature#L1648) | `[]` | A | 13 missing reinstall question |
| AW2 | [Retry asks again when Local would undo the install](../../../features/plugin/tui/retry.feature#L2147) | `[]` | A | 14 missing Apply warning |

### search.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| S1 | [A quoted search lists the same plugins in the same order as the search command](../../../features/plugin/tui/search.feature#L6) | `[]` | A | 9 ignored query |
| S2 | [Each tab keeps its own search](../../../features/plugin/tui/search.feature#L68) | `[]` | A | 18 ignored query |
| S3 | [A marketplace search matches the name and the source it shows](../../../features/plugin/tui/search.feature#L116) | `[]` | A | 20 ignored query |
| S4 | [A marketplace catalog starts each visit without a search](../../../features/plugin/tui/search.feature#L157) | `[]` | A | 17 order |
| S6 | [An empty tab has no search field](../../../features/plugin/tui/search.feature#L205) | `[]` | A | 9 unexpected field |
| S9 | [A slash starts an empty search and Up returns to the current one](../../../features/plugin/tui/search.feature#L223) | `[]` | A | 20 wrong caret |
| S11 | [Typing and Enter in one write open the best match](../../../features/plugin/tui/search.feature#L273) | `[]` | A | 6 stale offer |
| S20 | [A search without a match names what is empty](../../../features/plugin/tui/search.feature#L305) | `[]` | A | 7 ignored query |
| S20-long | [A long search without a match keeps the hints on the screen](../../../features/plugin/tui/search.feature#L364) | `[]` | A | 9 lost hints |
| S24 | [Uninstalling the last plugin clears the search of the installed list](../../../features/plugin/tui/search.feature#L397) | `[]` | A | 11 unexpected field |
| N3 | [An empty search field passes the tab keys to the tabs](../../../features/plugin/tui/search.feature#L432) | `[]` | A | 10 lost focus |
| N9 | [Escape clears the search before it closes the browser](../../../features/plugin/tui/search.feature#L505) | `[]` | A | 19 lost row |
| N14 | [A resize keeps the search text and the caret](../../../features/plugin/tui/search.feature#L540) | `[]` | A | 9 wrong caret |
| N18 | [A question mark on a list starts no search](../../../features/plugin/tui/search.feature#L568) | `[]` | A | 6 wrong caret |
| P8 | [A long catalog shows a scrollbar and reaches its last plugin](../../../features/plugin/tui/search.feature#L588) | `[]` | A | 14 lost focus |

### selection.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| Q1-box | [A box stands before each plugin that can be installed](../../../features/plugin/tui/selection.feature#L62) | `[]` | A | 10 wrong check |
| Q2-click | [A click on the box checks a plugin and a click on its name marks it](../../../features/plugin/tui/selection.feature#L149) | `[]` | A | 7 wrong check |
| Q3-keep | [Checked plugins stay checked behind a search, a filter and another tab](../../../features/plugin/tui/selection.feature#L184) | `[]` | A | 10 lost hidden count |
| Q4-none | [A search without matches still offers the checked plugins](../../../features/plugin/tui/selection.feature#L234) | `[]` | A | 12 lost hidden count |
| Q5-market | [The page of a marketplace installs only its own plugins](../../../features/plugin/tui/selection.feature#L286) | `[]` | A | 12 wrong selection count |
| Q6-ends | [A plugin that turns out unavailable is no longer checked](../../../features/plugin/tui/selection.feature#L334) | `[]` | AB | 15 wrong selection count |
| Q7-removed | [Plugins of a removed marketplace are no longer checked](../../../features/plugin/tui/selection.feature#L386) | `[]` | A | 21 wrong selection count |
| Q8-scope | [A plugin installed into the other scope is no longer checked](../../../features/plugin/tui/selection.feature#L449) | `[]` | A | 14 wrong check |
| U5-empty | [Removing the last selected plugin leaves no install action](../../../features/plugin/tui/selection.feature#L5) | `[]` | A | 15 wrong selection |

### terminal.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| E5 | [The browser uses its requested width when reopened](../../../features/plugin/tui/terminal.feature#L88) | `[]` | A | 12 wrong width |
| K4-59x20 | [A small terminal cannot activate a hidden install](../../../features/plugin/tui/terminal.feature#L118) | `["59","20"]` | A | 15 lost focus |
| K4-60x19 | [A small terminal cannot activate a hidden install](../../../features/plugin/tui/terminal.feature#L118) | `["60","19"]` | A | 15 lost focus |
| K4-59x19 | [A small terminal cannot activate a hidden install](../../../features/plugin/tui/terminal.feature#L118) | `["59","19"]` | A | 15 lost focus |
| K4-59x20-Exit | [A small terminal returns to the editor on Escape](../../../features/plugin/tui/terminal.feature#L164) | `["59","20","Escape"]` | A | 14 lingering overlay |
| K4-60x19-Interrupt | [A small terminal returns to the editor on Ctrl+C](../../../features/plugin/tui/terminal.feature#L164) | `["60","19","Ctrl+C"]` | A | 14 lingering overlay |
| K5 | [A released key never confirms installation](../../../features/plugin/tui/terminal.feature#L192) | `[]` | A | 13 lost focus |
| L6 | [A small terminal keeps the search until it grows again](../../../features/plugin/tui/terminal.feature#L243) | `[]` | A | 19 wrong caret |
| L5 | [A terminal without inverse styling marks the active field](../../../features/plugin/tui/terminal.feature#L295) | `[]` | A | 11 lost focus |
| PN8-pending | [The active tab survives a shrink and restore on Pending](../../../features/plugin/tui/terminal.feature#L6) | `[]` | A | 8 lost row |
| PN8-autoapply | [The active tab survives a shrink and restore on Autoapply](../../../features/plugin/tui/terminal.feature#L30) | `[]` | A | 12 lost focus |

### text-editing.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| T10 | [A cut is restored in another search field](../../../features/plugin/tui/text-editing.feature#L57) | `[]` | A | 15 lost cut |
| T6 | [Word cuts join in reading order](../../../features/plugin/tui/text-editing.feature#L89) | `[]` | A | 16 lost cut |
| T11 | [Alt+Y steps through older cuts](../../../features/plugin/tui/text-editing.feature#L118) | `[]` | A | 13 lost cut |
| T2 | [Home, End and word keys move the caret](../../../features/plugin/tui/text-editing.feature#L149) | `[]` | A | 10 wrong caret |
| T16 | [Wide and combined characters stay whole in a search](../../../features/plugin/tui/text-editing.feature#L182) | `[]` | A | 8 wrong caret |
| T17 | [A long search keeps its caret in view](../../../features/plugin/tui/text-editing.feature#L201) | `[]` | A | 6 wrong caret |
| T14 | [A pasted search never submits](../../../features/plugin/tui/text-editing.feature#L216) | `[]` | A | 12 submitted paste |
| T15 | [A paste with a control character is ignored](../../../features/plugin/tui/text-editing.feature#L246) | `[]` | A | 12 unwanted text |
| T12 | [A reopened browser has no earlier cuts](../../../features/plugin/tui/text-editing.feature#L266) | `[]` | A | 13 unwanted text |
| E-ctrl-a | [Ctrl+A moves to the start before Actions can open](../../../features/plugin/tui/text-editing.feature#L6) | `[]` | A | 11 wrong caret |

### uninstall.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| R11-dependent | [Removing a required plugin names its dependents](../../../features/plugin/tui/uninstall.feature#L6) | `[]` | A | 14 lost result |
| M3 | [Leaving the removal question preserves the installation](../../../features/plugin/tui/uninstall.feature#L55) | `[]` | A | 17 write on cancel |
| M3-confirm | [Removing one installed plugin leaves its other scope intact](../../../features/plugin/tui/uninstall.feature#L96) | `[]` | A | 11 lost sibling |
| M3-orphan | [Removing a plugin leaves its unused dependency installed as promised](../../../features/plugin/tui/uninstall.feature#L119) | `[]` | A | 16 pruned dependency |
| N30-options | [Keep data and Prune are offered where a plugin really goes](../../../features/plugin/tui/uninstall.feature#L183) | `[]` | A | 15 wrong check |
| N33-delete | [Uninstall deletes or keeps the saved data as chosen](../../../features/plugin/tui/uninstall.feature#L240) | `["End","deleted","✓ Uninstalled app. Pruned: lib@tools."]` | A | 12 lingering data |
| N33-keep | [Uninstall deletes or keeps the saved data as chosen](../../../features/plugin/tui/uninstall.feature#L240) | `["Space End","kept","✓ Uninstalled app. Pruned: lib@tools. Data kept."]` | A | 12 lost data |
| N31-names | [The question names every plugin that goes and every plugin that still needs it](../../../features/plugin/tui/uninstall.feature#L1082) | `[]` | A | 12 unnamed removal |
| N34-more | [A removal that would take more than the question named asks again](../../../features/plugin/tui/uninstall.feature#L1139) | `[]` | A | 16 write on cancel |
| N34-fewer | [A removal that takes less than the question named goes on](../../../features/plugin/tui/uninstall.feature#L1194) | `[]` | A | 11 pruned dependency |
| N35-needed | [A dependency that another plugin needs cannot go on its own](../../../features/plugin/tui/uninstall.feature#L1235) | `[]` | A | 8 offered removal |
| N36-reload | [A plugin that needs a removed one still loads](../../../features/plugin/tui/uninstall.feature#L1286) | `[]` | A | 12 wrong reason |
| N37-unreadable | [The question says when nobody can tell which plugins need this one](../../../features/plugin/tui/uninstall.feature#L1346) | `[]` | A | 13 offered removal |
| M3-plain-cancel | [Without inverse styling Cancel stays visible before Enter](../../../features/plugin/tui/uninstall.feature#L262) | `[]` | A | 35 write on cancel |
| M3-plain-confirm | [Without inverse styling Uninstall becomes visible before removal](../../../features/plugin/tui/uninstall.feature#L345) | `[]` | A | 32 lost sibling |
| M3-left | [Left keeps Cancel selected at the removal question](../../../features/plugin/tui/uninstall.feature#L424) | `[]` | A | 21 write on cancel |
| M3-arrows | [Repeated arrows select a fixed removal choice](../../../features/plugin/tui/uninstall.feature#L640) | `[]` | A | 27 write on cancel |
| M3-tab | [Tab alternates between the removal choices](../../../features/plugin/tui/uninstall.feature#L698) | `[]` | A | 23 write on cancel |
| M3-reverse | [Shift Tab alternates between the removal choices](../../../features/plugin/tui/uninstall.feature#L752) | `[]` | A | 23 write on cancel |
| M4-cancel | [Cancelling a layered removal keeps both declarations](../../../features/plugin/tui/uninstall.feature#L806) | `[]` | A | 27 write on cancel |
| M4-retain | [Uninstall stops when another session removes the retaining layer](../../../features/plugin/tui/uninstall.feature#L874) | `[]` | A | 40 write on cancel |
| M4-delete | [Uninstall stops when another session adds a retaining layer](../../../features/plugin/tui/uninstall.feature#L980) | `[]` | A | 38 write on cancel |
| M6-base | [Removing Base keeps the Local installation](../../../features/plugin/tui/uninstall.feature#L476) | `[]` | A | 25 false no change |
| M6-local | [Removing Local keeps the Base installation](../../../features/plugin/tui/uninstall.feature#L558) | `[]` | A | 25 missing retention warning |
| N38-one | [A question with one answer names no key that chooses](../../../features/plugin/tui/uninstall.feature#L1268) | `[]` | A | 7 needless hint |
| D09-U | [Uninstall names every removed plugin whose saved data may remain](../../../features/plugin/tui/uninstall.feature#L1375) | `[]` | A | 17 missing cleanup warning |
| DC1 | [Uninstall asks again for a new dependent](../../../features/plugin/tui/uninstall.feature#L1406) | `[]` | A | 18 missing new dependent |

### update-marketplace.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| MU5-moved | [A marketplace update names what happened to its plugins](../../../features/plugin/tui/update-marketplace.feature#L182) | `[]` | A | 13 lost plugin line |
| MU5-notices | [A marketplace update keeps staging and MCP warnings in Messages](../../../features/plugin/tui/update-marketplace.feature#L220) | `[]` | AB | 14 lost staging warning |
| MU5-closed | [A marketplace update ends by itself after the browser closes](../../../features/plugin/tui/update-marketplace.feature#L255) | `[]` | A | 19 lost notice |
| MU5-held | [A marketplace update names the plugins that stayed behind](../../../features/plugin/tui/update-marketplace.feature#L290) | `[]` | A | 17 lost retry |
| MU6 | [An update that finds nothing new asks for no reload](../../../features/plugin/tui/update-marketplace.feature#L326) | `[]` | A | 8 lost result |
| MU3-all | [Updating the marketplaces of both scopes](../../../features/plugin/tui/update-marketplace.feature#L344) | `[]` | A | 16 lost result |
| MU3-user | [Updating the marketplaces of one scope leaves the other alone](../../../features/plugin/tui/update-marketplace.feature#L390) | `[]` | A | 16 lost result |
| MU4 | [One marketplace that cannot be reached does not stop the others](../../../features/plugin/tui/update-marketplace.feature#L440) | `[]` | A | 14 lost result |
| MU4-kept | [A kept download says that the marketplace was not updated](../../../features/plugin/tui/update-marketplace.feature#L471) | `[]` | A | 11 lost retry |
| MU4-closed | [Retry of several marketplaces goes on after the browser closes](../../../features/plugin/tui/update-marketplace.feature#L494) | `[]` | A | 31 wrong reason |
| MU7 | [A marketplace that another terminal removes during an update is named](../../../features/plugin/tui/update-marketplace.feature#L548) | `[]` | A | 19 wrong reason |
| MU1 | [Updating a marketplace from its page](../../../features/plugin/tui/update-marketplace.feature#L6) | `[]` | A | 9 lost row |
| MU2 | [A refreshed catalog renews the counts and the offers](../../../features/plugin/tui/update-marketplace.feature#L72) | `[]` | A | 9 lost row |
| MU5-replaced | [Retry leaves a replacement marketplace alone](../../../features/plugin/tui/update-marketplace.feature#L591) | `[]` | A | 15 stale acceptance |
| MU5-refused | [A refused update of all marketplaces names the reset and the untouched record](../../../features/plugin/tui/update-marketplace.feature#L610) | `[]` | A | 9 stale acceptance |
| MU6-auto-omissions | [A successful automatic update warns about every omitted component](../../../features/plugin/tui/update-marketplace.feature#L127) | `[]` | A | 14 lost result |

### update.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| U34-plain | [Update installs the newer version and says so](../../../features/plugin/tui/update.feature#L465) | `[]` | A | 8 lost versions |
| U31-form | [The form of an update opens on Update, or on Partial when it is needed](../../../features/plugin/tui/update.feature#L6) | `[]` | A | 18 wrong neighbor |
| U32-unknown | [The form of an update opens without its source](../../../features/plugin/tui/update.feature#L81) | `[]` | A | 15 unexpected request |
| U41-same | [Info names what an update of the same version leaves out](../../../features/plugin/tui/update.feature#L198) | `[]` | A | 12 wrong reason |
| U41-none | [Info names what an update of a plugin without a version leaves out](../../../features/plugin/tui/update.feature#L406) | `[]` | A | 12 lost omission |
| U42-off | [Info of an update claims nothing about the installation of a disabled plugin](../../../features/plugin/tui/update.feature#L1069) | `[]` | A | 11 wrong reason |
| U43-gone | [An update after the marketplace is gone names the plugin and the reason](../../../features/plugin/tui/update.feature#L1182) | `[]` | A | 9 wrong reason |
| U44-path | [Info announces no unsupported content for an update that changes nothing](../../../features/plugin/tui/update.feature#L300) | `[]` | A | 8 wrong reason |
| U45-named | [Info of a current plugin names only what its installation does not name](../../../features/plugin/tui/update.feature#L343) | `[]` | A | 9 repeated omission |
| U46-option | [Info shows the new option of an update without requiring Partial](../../../features/plugin/tui/update.feature#L376) | `[]` | A | 9 false loss |
| U47-words | [A description with the words of a lost part hides no lost part in Info](../../../features/plugin/tui/update.feature#L258) | `[]` | AB | 10 hidden omission |
| U48-left | [Info behind the form names what a refused update of the same version leaves out](../../../features/plugin/tui/update.feature#L612) | `[]` | A | 17 lost omission |
| U33-info | [Info shows what an update brings](../../../features/plugin/tui/update.feature#L139) | `[]` | A | 11 lost omission |
| U34-same | [An update can bring new content under the same version](../../../features/plugin/tui/update.feature#L520) | `[]` | A | 12 missing skill |
| U35-current | [Update of a plugin that is up to date changes nothing](../../../features/plugin/tui/update.feature#L574) | `[]` | A | 10 false reload |
| U36-partial | [An update that leaves parts out needs Partial](../../../features/plugin/tui/update.feature#L651) | `[]` | A | 13 newer version |
| U37-omits | [An update with Partial names what it leaves out](../../../features/plugin/tui/update.feature#L684) | `[]` | A | 10 lost omission |
| U38-moved | [An update asks again when it would leave out another part than its form showed](../../../features/plugin/tui/update.feature#L722) | `[]` | AB | 17 newer version |
| U38-grown | [An update asks again when it would leave out one more part than its form showed](../../../features/plugin/tui/update.feature#L796) | `[]` | A | 17 newer version |
| U38-fewer | [An update that leaves out less than its form showed goes on](../../../features/plugin/tui/update.feature#L870) | `[]` | A | 14 lost versions |
| U38-unknown | [An update whose offer nobody could read asks before it leaves something out](../../../features/plugin/tui/update.feature#L925) | `[]` | A | 15 newer version |
| U38-disabled | [A disabled plugin records no loss that its form did not show](../../../features/plugin/tui/update.feature#L993) | `[]` | A | 19 newer version |
| U39-disabled | [Update of a disabled plugin records the version and installs nothing](../../../features/plugin/tui/update.feature#L1105) | `[]` | A | 11 false reload |
| U40-held | [An update that another plugin holds back says which one](../../../features/plugin/tui/update.feature#L1149) | `[]` | A | 10 wrong reason |
| X33-half | [An update that stopped halfway says how to repair it](../../../features/plugin/tui/update.feature#L1233) | `[]` | A | 12 lost retry |
| U40-locked | [An update while another Pi works changes nothing](../../../features/plugin/tui/update.feature#L1201) | `[]` | A | 12 newer version |

### view-state.feature

| ID | Scenario | Tuple | Profile | Control |
| --- | --- | --- | --- | --- |
| N13 | [An install keeps the list on the plugin that took its place](../../../features/plugin/tui/view-state.feature#L6) | `[]` | A | 9 wrong neighbor |
| N19 | [Moving down stops at the last plugin](../../../features/plugin/tui/view-state.feature#L32) | `[]` | A | 8 lost focus |
