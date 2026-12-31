# Interactive TUI harness

Use the harness to operate real Pi with this checkout's extension. Each session gets a temporary home, project, and local marketplace. Pi starts offline without a model, account, or user settings. The fixture offers `lint` and a plugin with a long name for inspecting truncation.

The harness uses the same `PiTuiSession` driver as Cucumber. Python supplies the pseudoterminal (PTY). xterm.js parses its output, including styles, cursor movement, wide characters, and alternate screens. Chromium renders that output for PNG captures. It loads xterm.js from `node_modules` and blocks page network requests.

## Setup and replay

Install the dependencies and Chromium once:

```sh
npm ci
npx playwright install chromium
```

Linux hosts also need Chromium's system libraries. If Chromium reports a missing library, use Playwright's documented `install-deps chromium` command for the host. An execution sandbox that blocks Chromium needs permission to run the capture command outside that sandbox.

Run both fixture journeys and save their screenshots:

```sh
npm run test:tui -- /tmp/tui-review
```

This uses `node:test`. Each light and dark run adds the local marketplace through `/claude:plugin marketplace add`, then installs `lint` through the browser. It starts at 120 columns by 40 rows and resizes the open browser to 80 by 24. It checks focus, the Scope row, the search field, the visible install result, the project declaration, the installation record, the installed skill's contents, and unchanged user-scope files. A failed journey saves a diagnostic capture before cleanup.

The regular `npm run check` gate exercises the shared terminal buffer and the Cucumber browser journey. It does not need Chromium. Run `test:tui` separately when changing screenshot capture or inspecting the interface.

## Compare with the pinned browser

The screenshot journey above runs the production extension alone. It also works in a clean copy without `.git/` or `.planning/`. The comparison below needs Git, Python 3 with PTY support, the repository's locked Node dependencies, the active planning state and the original commit `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Keep enough space for both terminal recordings. Run one suite at a time.

```sh
export TMPDIR=$(realpath "${TMPDIR:-/tmp}")
node scripts/tui-scenarios.mjs
node scripts/tui-reference.mjs --probe
node scripts/tui-compare.mjs --self-test
node scripts/tui-compare.mjs --case M2
node scripts/tui-compare.mjs --all
```

The first command after setup runs shared Gherkin examples on the archived renderer alone. Pass a title expression such as `'^Changing an installed'` to narrow it. The probe checks the archived files against Git and opens independent Pi terminals. The comparison drives the prototype and the production extension with the same fixture facts and separate homes. It covers dark, light and monochrome terminals, including resize and recovery. The opening commands differ.

The first JSON line gives the run directory under `$TMPDIR`. For a sweep, start with `matrix.json`. Use the failed folder name as the argument to `--case` to replay that size and theme. Read its `run.json` for revisions, ordered inputs, matched steps and the first difference. Compare `N-expected.json` with `N-actual.json` at that step. They retain the input, events, screen and raw cells. `hosts.json` records the underlying Pi screens.

After exit, the comparison marks only cells that match that terminal's idle Pi screen at the same size. On the resize screen this rule applies only below the first four rows. It checks glyphs, widths, wrapping, attributes and colors. The monochrome projection drops foreground and background colors and keeps the other attributes. All Settings rows, descriptions and `? help` hints must match. Both terminals receive the same Settings keys. The comparison has no temporary omissions. Keep the [Pending and Autoapply checks](../.planning/phases/07-pending-and-autoapply/07-CASES.md), [marketplace fixtures](../.planning/phases/06-marketplace-management/06-CASES.md) and [installed plugin fixtures](../.planning/phases/05-installed-plugin-management/05-CASES.md) in view when reviewing recorded differences.

Run `node scripts/tui-compare.mjs --negative focus`, then repeat with `control` and `missing-transition`. Each must exit with status 1 and save both sides. The self-test also checks the adjacent cell of a missing hint. Its `help/lost-help.json` records the stale screen when the idle question mark in N18 fails to open Help.

A plugin with `sourceType: "git"` comes from a bare repository in the home folder of the run, with a `file://` address. So a fetch in the comparison runs the real git and uses no network. The pin receives the contents of the plugin from the fixture. On Messages, the pin names the command `info --fetch` where Pi names `fetch`. The comparison reads both as the same command and records the change in `run.json`.

A fixture can have a `failure` with an operation, a reason and its causes. Pi fails for real: the driver moves the repository away, or another process holds the state lock, until Pi shows the result. The launcher gives the pin the same reason and causes, because the pin always says `source unreachable`. In a route, `fails` and `failing(...)` mark the step whose operation fails. After a failed install, Add or Bootstrap, both browsers keep the form or question open. Set `failure.afterBootstrap` when the next command should fail after a successful Bootstrap. For other failures where the pin keeps a form or question open, Pi goes back to the page. So the pin alone gets one Escape for each of these pages. The driver saves the frames as `N-left-1.json` and so on, and puts the rows of the failure back where they were. It stops when they would cover another row.

### Give a plugin a newer version

An installation in a fixture can have these fields:

- `updateAvailable: true` says that the marketplace offers a newer version. `candidateVersion` is that version, and it must be there.
- `candidateComponents` lists the components of the newer version, for example `Skills`, `Commands` or `Hook: ConfigChange`. Without it, they are those of the installed version.
- `candidatePartial: true` says that Pi cannot use a part of the newer version.

The driver installs each plugin first. Then it publishes the marketplace again with the newer version, so Pi reads real files and calls the plugin `upgradable`. The pin gets the same fields. The marketplace must not have a plugin with `sourceType: "git"`, because its repository would change too.

A replayed scenario needs no fields. When a `Given` offers an installed plugin again at another version, `scripts/tui-scenarios.mjs` fills them in.

### Words that only Pi has

Some decisions give Pi a row or a sentence that the pin lacks, such as `Required by:` in Info. Write these words in `seed` in `scripts/tui-reference.mjs`, and take the names from the fixture. The pin then lays out the row and moves over it with its own code, so every cell is compared. Never copy the words from the output of Pi. The [record of installed plugins](../.planning/phases/05-installed-plugin-management/05-CASES.md) lists all of them with the decision behind each.

### Name a pointer target

A pointer event of a route names its target, for example a row, a checkbox or a part of the scrollbar. The driver finds that target in the last frame of each side, because one route runs at six sizes. A target that is missing or appears twice fails the case before any report is sent. `run.json` holds the reports that each side got.

### Check alphabetical order

Run `node scripts/tui-compare.mjs --case E2,K3,K10-fresh,K10-reopen,R14-long`. Browse lists `app` from the User marketplace before `lint` from Project. Down selects `lint`, and Back from Info restores that selection. The reference launcher supplies offers in name order because the pinned browser displays unfiltered offers in the order it receives them.

The marketplace summary on the pin lists installations in insertion order. D-PBT-07 requires alphabetical names in Pi. K10-fresh installs `lib` before `app` and opens a new browser. K10-reopen installs `app` while browsing. Both must show `app, lib` in Pi. R14-long checks the same behavior for a long list after the refresh. The comparison keeps the raw rows and records the exact name change in `run.json`. On narrow screens it checks where the alphabetical text is clipped. The adjustment applies only to those summaries.

### Compare the result of an operation

A result takes at most two rows above the footer, and the page stays where it was. When a result does not fit, its first row starts with `See Messages.` and Messages holds the whole text. The reference launcher gives the pin the same lines as Pi in the same order, and the rows must match. R13-overflow and R14-long then open the message and scroll to its end.

A successful result disappears on the next input or after ten seconds. The routes send their keys sooner, so no comparison sees a result go by itself. The scenario of G12-fade checks that in Pi, and the unit tests check the ten seconds with a mocked clock.

### Replay a restored refusal

To replay only the restored 60×20 dark terminal with color, run this command.

```sh
node scripts/tui-compare.mjs --case K10-refuse-restored-60x20-dark-color
```

The old selector reported `unknown case K10-refuse-restored-60x20-dark-color`. Make sure that `matrix.json` now lists one folder with status `passed` and 11 planned and matched steps. In `run.json`, both terminals start with `app@tools` installed in Project. The last four inputs go back three times and return to the editor.

To run both parts, use `--case K10-refuse` or the full name of the parent folder. The first pair stops at the install form. Only the Pi scenario runs a competing install and checks the refusal. A fresh pair starts with the resulting installation at the same size, theme and color setting. If a comma-separated list also names that restored folder, it runs once.

### Check what Uninstall keeps

Run these commands in order. The first runs the shared scenarios on the pin. The second command checks real Pi files. The third compares both terminals, including Cancel and a second visit to the preview.

```sh
node scripts/tui-scenarios.mjs '^(Removing a plugin leaves|Keep data and Prune)'
npm run test:cucumber:profile -- --profile adapter features/plugin/tui/uninstall.feature --parallel 2
node scripts/tui-compare.mjs --case M3,M3-confirm,M3-orphan,M3-orphan-60x20-light-color
```

The fixture installs `app@tools` in both scopes. Only the dependency on `lib` installs `lib@tools`. Cancel must leave both scopes unchanged. After confirmation the Project record and staged files must contain only `lib@tools` and its skill. Both User installations stay in place.

The form opens with `Keep data` off and `Prune unused dependencies` on, and the marker is on `Keep data`. This scenario turns Prune off, so `lib@tools` stays. "Uninstall deletes or keeps the saved data as chosen" keeps Prune on and checks the files of both plugins. The form of a plugin that Base and Local both declare has neither box, because its installation stays.

The question names what goes and who still needs the plugin. "The question names every plugin that goes and every plugin that still needs it" has each kind of name. The browser reads these facts when the question opens, and the command checks the names of the dependencies again under the scope lock. To test that check, run "A removal that would take more than the question named asks again". A dependency that another plugin needs has a question with `Cancel` alone.

To test a terminal without inverse styling, run `node scripts/tui-compare.mjs --case M3-plain-cancel,M3-plain-confirm`. Both hosts use `FORCE_COLOR=0` and `TERM=xterm-256color`. The ordinary monochrome comparison keeps inverse styling. On the plain prompt, the pin shows identical choices after each arrow key. Pi replaces one space with `❯` at column 3 for Cancel or column 13 for Uninstall. This is the only prompt difference that D-PBT-06 allows. Compare the raw frames before Enter and the destination after Enter. Left must restore Cancel. The question before `Clear messages ^L` has the same rule, and `Clear` is its second choice.

Case L5 uses the same terminal for a search, its result and the install form. Those parts have a marker on both sides, so the comparison allows no difference there. Neither side draws a caret in the field.

### Check what Update installs

The scenarios are in `features/plugin/tui/update.feature`. Run them on the pin first, then in Pi, and compare both terminals last.

```sh
node scripts/tui-scenarios.mjs '(update|Update)'
npm run test:cucumber:profile -- --profile adapter features/plugin/tui/update.feature --parallel 4
node scripts/tui-compare.mjs --case U31-form,U33-info,U34-plain,U35-current,U36-partial,U39-disabled
```

The form names the installed version and the offered one, as far as the machine knows them without the network. "The form of an update opens without its source" counts the requests at the git host. Its fault sends one more request, and the step that expects none must fail.

"An update that leaves parts out needs Partial" compares the declarations, the record and the staged files before and after the refused command. The comparison of `U37-omits` has the result too.

The scenarios whose titles say "asks again", "asks before" or "did not show" publish another version while the form is open. The first `Update` must then change no declaration, record or staged file. "An update ends by itself after the browser closes" is in `operations.feature`.

### Check what Reinstall deletes

Run the shared steps of `features/plugin/tui/reinstall.feature` on the pin before the Pi scenarios.

```sh
node scripts/tui-scenarios.mjs '^(The form of a reinstall|Reinstall names both|Reinstall asks again)'
npm run test:cucumber:profile -- --profile adapter features/plugin/tui/reinstall.feature --parallel 4
node scripts/tui-compare.mjs --case R31-form,R33-moves,R33-moves-60x20-dark-color,R34-offer
```

A reinstall deletes the saved data unless `Keep data` is on. The form must open on that box, with the box off, and `Enter` there must start nothing. The pin has no files, so only Pi can show what happened to them. "Reinstall deletes or keeps the saved data as chosen" reads the data folder and the staged files on disk. "A reinstall that fails keeps the saved data" holds the lock of the scope. "Reinstall needs no network" counts the requests at a git host that answers 503.

In R34-offer, the fixture changes the offer after the form opens (D-PBT-10). A new omission must bring the form back with `Keep data` unchanged. Check both versions and the newly omitted hook. Escape must leave the saved file in place. An automatic marketplace update can omit components without that question. MU6-auto-omissions requires a warning in the result and the omitted kinds in Messages.

### Check what Update plugins leaves out

Run these checks for `features/plugin/tui/bulk.feature`.

```sh
node scripts/tui-scenarios.mjs '^(Installed has its actions|Update plugins)'
npm run test:cucumber:profile -- --profile adapter features/plugin/tui/bulk.feature --parallel 4
node scripts/tui-compare.mjs --case B1-actions,B2-installed,B3-market,B4-local,B7-none
```

The result must name each plugin that did not get its new version. The pin has no group for a plugin whose new version came in with parts left out, so `scripts/tui-reference.mjs` adds the group `Content left out` to its words. It also adds a line for each plugin to the message.

The pin holds no plugin back, and its updates never fail or stop early. So three scenarios run only in Pi: "An update of several plugins says how far it is", "The result of a bulk update names each plugin by its cause" and "A bulk update that stops names what it did not start". The last one also compares the files of the other scope before and after the command.

### Check what Reinstall plugins and Prune delete

Use `features/plugin/tui/bulk.feature` for `Reinstall plugins` and `features/plugin/tui/prune.feature` for `Prune unused dependencies`.

```sh
node scripts/tui-scenarios.mjs '^(Reinstall plugins|The form of a prune|A dry run names|A prune removes unused|A prune with nothing|Prune refuses a new orphan|Retry asks before reinstalling)'
npm run test:cucumber:profile -- --profile adapter features/plugin/tui/bulk.feature features/plugin/tui/prune.feature features/plugin/tui/retry.feature --parallel 4
node scripts/tui-compare.mjs --case B8-installed,B8-market,B9-disabled,P30-form,P31-dry,P32-prune,P32-none,P34-changed,B10-confirm,Y36-confirm
```

Both commands delete saved data. The form of `Reinstall plugins` must open on `Keep data`, with the box off, and `Enter` there must start nothing. The form of a prune must say that the saved data goes, and a dry run must leave every file of both scopes as it was. The pin has no files, so only Pi can show this.

P34-changed replaces the old case that allowed a prune to expand after a dry run. The pin previews `old@tools`. In Pi, another command leaves `fresh@tools` unused. Prune must refuse both until a new dry run and a fresh prune. A smaller set can proceed. The browser remembers a preview by scope across visits in one session. The typed `prune --dry-run` does not limit a later typed command.

Y36-confirm and B10-confirm require a new decision about deleting data on Retry (D-PBT-09). Inspect the remaining plugin names, scope and configuration before submitting. The D09 cases make saved data read-only and require the warning to identify the affected plugins. Inspect the files even when the command succeeds.

### Replay the reviewed differences

Use the [case record](../.planning/phases/06-marketplace-management/06-CASES.md) to find where each shared route ends. The pin runs the common steps. Only Pi can change a declaration from another session, hold a lock or read the saved files. Keep the first differing frames apart from the clean run. Use local fixtures and invented values because recordings include keystrokes.

```sh
node scripts/tui-scenarios.mjs
node scripts/tui-compare.mjs --case RM5-warns,RM4,AU6
node scripts/tui-compare.mjs --case DC1,DC3,RT1,RT2,AU7-enable-local,AU8,W5-closed,MU6-auto-omissions
node scripts/tui-compare.mjs --case U5-uncheck,U5-empty,E-ctrl-a,AW1-base,AW1-local,AW1-both,AW2,AW3,H3-model
node scripts/tui-compare.mjs --case OC2,OC3,OC4,OC5,OC6,OC7,OC8,OC9,OC10,OC11,OC12
npm run test:cucumber:profile -- --profile adapter features/plugin/tui --parallel 2 \
  --name '^(Removing a marketplace asks again|A dependency that another plugin needs keeps|A scope that fails|An undeclared marketplace|Autoupdate Retry|Space removes|Ctrl\+A moves|Install warns|Retry asks again when Local|Uninstall asks again|Removal keeps its confirmation|A retained marketplace|Closing during a marketplace|A successful automatic update|Removing the last selected|A batch identifies|An install keeps the agent)'
npm run test:cucumber:profile -- --profile adapter features/plugin/tui/configure.feature
npm run test:cucumber:profile -- --profile adapter features/plugin/model-tools.feature features/plugin/enable.feature features/plugin/install-dependencies.feature \
  --name '^(A mapped agent|Enable restores the model|An agent keeps its model|Promoting )'
```

- RM5-warns opens the removal question on both terminals. The pin treats `lib@tools` as a Local declaration. In Pi, the Base declaration stands alone. Add `two@spare` after the question opens. The first confirmation must leave both scopes intact and select Cancel again. Confirm the new list, reload and run Apply. Both dependents lose their dependency and Apply disables them. DC1 and DC3 cover Uninstall and a change of order alone (D-PBT-13).
- RM4 keeps a dependency that another plugin needs. RT1 and RT2 check that the marketplace still names both plugins after Messages clears and refreshes the reason on reentry (D-PBT-14).
- AU6 and AU7 cover a User failure after Project succeeds. Retry must leave Project alone. AU8 fails in Project before User starts, so both remain eligible. W5-closed checks that a running change finishes and leaves a result after close (D-PBT-12). Each scope has its own lock. A Base write can succeed before a Local write fails. Bootstrap holds the User lock while it reads Project. A later Project change can still race that write.
- U5-uncheck and U5-empty exercise Space in Selected plugins. E-ctrl-a moves to the start of the search. Down then Ctrl+A opens Actions (D-PBT-15).
- AW1 through AW3 check which layer disables the plugin on Apply, even on Retry and in a batch. H3-model uses automatic model selection. Compare agent files after re-enabling, the recorded commit for a git dependency and the installed version for a local folder (D-PBT-11).
- OC2 through OC12 exercise the Pi form after a single install, on demand and on explicit Enable. Check that an optional-only install, a marked install and Space on Installed skip it. A secret must remain masked and an untouched value must survive Save (D-PBT-16 through D-PBT-18).

### Compare Pending and Autoapply

Use a fresh directory for each run. Run the shared steps on spike 029 first. Its original Disable rows omit the layer. In a paired terminal the reference uses the edited declarations to name Base or Local (D-PBT-11). A different layer, scope or control in Pi must fail the comparison.

```sh
export TMPDIR=/var/tmp/pbt
node scripts/tui-scenarios.mjs '^(Autoapply |An Autoapply |Pending |Apply |Closing during Apply)'
node scripts/tui-compare.mjs --case AA3-pl,PN3-project,PN9-scroll-60x20-dark-color
npm run test:cucumber:profile -- --profile adapter features/plugin/tui/autoapply.feature features/plugin/tui/pending.feature
npm run test:cucumber:profile -- --profile builtin features/plugin/tui/pending.feature
```

AA3-pl clicks Project Local from another cell, changes On to Off and clears the key. Check the resulting file, the absence of the other three and the effective default. A wrong write in Project Base fails step 11. PN3-project applies Project first. A change to User at that point fails step 17. After the refresh, apply User separately. PN9-scroll counts Apply in the range, scrolls the plan, clicks an inert row and resizes to show every change.

A paired route can end before an operation that only Pi can perform. The `productionOnly` note on the route names the limit. Check both profiles for PN19-install, where the new skill and MCP tool must work after a real reload. A paired run alone cannot prove storage, lock refusal, a delayed result, Retry or activation.

### Check Import, Reset and Help

Use a fresh home for each example. Run the shared steps first. Compare the paired terminals, then check the effects in Pi.

```sh
names='^(Import keeps the scope of each Claude Code item|Reset starts with Cancel and keeps both scopes unchanged|Help opens a reference from the current page)$'
node scripts/tui-scenarios.mjs "$names"
node scripts/tui-compare.mjs --case IM2,RS1,HP2
npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name "$names" --parallel 2
```

IM2 opens Import on All. The pin checks the command. In Pi, the Project and User settings point at different versions of the same plugin. Check both declarations, records, staged skills and the scoped message. RS1 opens Reset on All. The pin checks the common question and Cancel. Pi adds the file inventory and data consequences, then verifies both scope snapshots and zero Project lock attempts during confirmation. HP2 checks an app, opens Help with `?`, opens the Browse reference and goes back twice. Check the command focus and the original checkmark.

The [case index](../.planning/phases/08-import-reset-and-command-help/08-CASES.md) gives all titles, tuples, profiles and fault steps. Test IM12, RS7-adapter, RS7-builtin, RS12-activate and RS16-marked under both MCP profiles. A8-configure starts the typed form directly. Only Pi has that editor, its mask, validation and protected files.

The raw pin has 26 command entries. The paired fixture adds Configure, Help and Marketplace Help after them. This changes the range and scrollbar. It also supplies the plain Browse, Marketplace List and Marketplace Update documents used on the return paths. HP3 compares command selection. The raw replay checks historical syntax and flags separately from the 29 current reference checks in Pi. On shorter screens the replay uses Page Down to reach the first command, three times at 60 and 61 columns, twice at 79 and 80, once at 100. HP5-rewrap uses the wheel, scrollbar and pointer instead.

### Replay a changed case

Use `--record-selected DIRECTORY ID,ID` while you work on one area. Give the checker a new directory and the exact case IDs, separated by commas without spaces. Run the shared steps on the pin first. Then run the same scenarios in Pi. These examples use the adapter profile. For a case that also runs under the builtin profile, collect both profiles in that directory.

For R5, the pin checks the selected Project form. Only Pi can pause the configuration read and run a competing install. The Local test removes the adopted marketplace. The Base test adds an incorrect `enabled` value. Both faults keep `app@tools`. The clean run checks the entire target document and every other saved file.

```sh
ids=R5-local,R5-base
names='^A declaration-only install'
```

For K9, use these values instead. Pi finishes the older inspection of `app` after the inspection of `lib`. Info must still show `lib`.

```sh
ids=K9
names='^Returning before inspection finishes'
```

Run the following commands with the values for one area. For direct entry or Configure cases without paired journeys, leave those IDs out of the comparison command. Keep them in the production selection. The negative run must fail at the named outcome in each scenario.

```sh
export TMPDIR=$(realpath "${TMPDIR:-/tmp}")
reports=$(mktemp -d "$TMPDIR/browser-selected.XXXXXX")
node scripts/tui-scenarios.mjs "$names" || exit 1
node scripts/tui-compare.mjs --case "$ids" || exit 1
for color in red green; do
  faults=0
  if [ "$color" = red ]; then faults=1; fi
  result=0
  TUI_CASE_FAULTS=$faults npm run test:cucumber:profile -- --profile adapter features/plugin/tui \
    --name "$names" --parallel 2 --import scripts/tui-case-proof.mjs \
    --format "message:$reports/$color-adapter.ndjson" --format summary || result=$?
  test "$result" = "$faults" || exit 1
done
node scripts/tui-browser-cases.mjs --record-selected "$reports" "$ids" > "$reports/candidate.json" || exit 1
diff -u scripts/tui-browser-evidence.json "$reports/candidate.json"
```

Review the changed rows and the failures before you copy the candidate into the ledger. The checker keeps unselected rows only if their fingerprints still match. Run `node scripts/tui-browser-cases.mjs --audit-cases` after the update.

### Repeat the full comparison

The current inventory has 677 paired journeys, 10,824 primary folders and 16 restored siblings, for 10,840 expected folders. Fourteen entry checks and one direct Configure example run outside the matrix. Of the 692 production examples, 690 run under adapter and 30 under builtin, with 28 in both. These counts describe the expected coverage. Verify the results with the reports below. Reserve space for the recordings and keep the output. To split it, divide the primary folder names among concurrent runs with `--case`. Each `K10-refuse` folder automatically brings its `K10-refuse-restored` sibling. Leave those restored names out of your selections.

Run this from the repository root with all the parts of one comparison. It derives the expected folders from the current journeys and checks that each appears exactly once and passed every planned transition. Omit the file arguments to print just the inventory.

```sh
node --input-type=module -e '
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cases, journeys } from "./scripts/tui-browser-cases.mjs";

const expected = [];
for (const scenario of cases) {
  for (const { id, columns, rows, theme, noColor } of journeys(scenario, true)) {
    const suffix = [columns + "x" + rows, theme, noColor ? "no-color" : "color"].join("-");
    expected.push(id + "-" + suffix);
    if (scenario.restored) expected.push(scenario.restored.id + "-" + suffix);
  }
}
assert.equal(new Set(expected).size, expected.length);
console.log(cases.length, "cases,", expected.length, "folders");
const paths = process.argv.slice(1);
if (paths.length) {
  const actual = paths.flatMap(path => JSON.parse(readFileSync(path, "utf8")).results);
  assert.deepEqual(actual.map(row => row.folder).sort(), expected.sort());
  assert.ok(actual.every(row => row.status === "passed" && row.matched === row.planned));
}
' part-*/matrix.json
```

Before handoff, keep the code, fixtures and tests fixed. Run the full shared scenarios, probe, self-tests and `node scripts/tui-compare.mjs --all` from the comparison section. Check every planned transition in `matrix.json`. Repeat the production checks below in a new directory without a name filter. Never combine selected runs or reuse old reports. A matching fingerprint can still point to an old assertion line. Review the full candidate and audit the updated ledger against all four fresh reports.

## Write a browser scenario

The steps in `features/step_definitions/plugin/picker-input.steps.ts`, and the one for quick keys in `selection.steps.ts`, work in Pi, and `scripts/tui-scenarios.mjs` replays the same steps on the pin.

| To do this                                        | Use a step such as                                                                                       |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Press keys that redraw the browser                | `the user presses "Down Enter" in the plugin browser`                                                    |
| Press keys faster than the browser draws          | `the user presses "Left End Enter" before the next frame of the plugin browser`                          |
| Type into a search                                | `the user types "lint" in the plugin browser`                                                            |
| Type text that needs a frame for each character   | `the user types "lint" one key at a time in the plugin browser`                                          |
| Move the caret, which can leave the text as it is | `the user presses "Left" in the search field`                                                            |
| Paste a text                                      | `the user pastes "app\u000a" in the plugin browser`                                                      |
| Click, or press, drag and release one at a time   | `the user clicks "lint" in the plugin browser`, `the user presses the pointer on "Uninstall"`            |
| Turn the wheel or use the scrollbar               | `the user turns the wheel down over the plugin browser`, `the user drags the scrollbar thumb to the end` |

The steps in `features/step_definitions/plugin/operations.steps.ts` act while an operation runs. The pin finishes each operation at once, so these scenarios run in Pi only. The step "while the read of the plugin is pending" holds the catalog of `tools`, and only one reader gets a held file. The search for the plugins that need this one reads the catalogs of all other installed plugins of the scope, so install those from another marketplace.

| To do this                                     | Use a step such as                                                                                              |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Press, type or click before the operation ends | `the user presses "Down" while the browser works and sees "❯ ○ lint"`                                           |
| Check the row that names the running operation | `the browser says "Installing app…" above its hints`                                                            |
| Wait for a result                              | `the plugin browser waits until it says "✓ Installed app."`                                                     |
| Stop a fetch while its request is open         | `the git host is holding a request for "two"`, then `the git host sees the request for "two" end early`         |
| Hold one plugin of a batch                     | `the git host holds its answer for the plugin "two"`, then `the git host gives its answer for the plugin "two"` |

Several of the steps in the first table also exist with `, which changes nothing` at the end. They wait for a quiet terminal and require the same screen text. Use that form for input that has nothing to do, because the ordinary form waits for a change.

The click steps find a text on the screen, and the text must appear there once. A small terminal draws the resize page over the browser, so a click on a word of that page can test the hidden control at the same place.

The step `the plugin browser shows these rows` leaves out the Scope row, Filters and the search field. Check them with their own steps. A plugin that can be installed has a box, and that step also leaves out a box that is not checked, so the older scenarios keep their rows. A checked box stays in the row. The step with the boxes shows both, with the columns before them:

| To check this                                     | Use a step such as                                                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| The Scope row and Filters                         | `the plugin browser shows these controls:`                                                                               |
| A field with the keyboard, and its caret as a bar | `the search field shows "lin\|t"`                                                                                        |
| A field without the keyboard                      | `the search field keeps "lint"`                                                                                          |
| The boxes of a list, checked or not               | `the plugin browser shows these boxes:`                                                                                  |
| The two rows of hints                             | `the plugin browser shows these hints:`                                                                                  |
| The scrollbar from top to bottom                  | `the scrollbar shows "↑┃┃│││↓"`                                                                                          |
| The count row and the marked row                  | `the list shows the range "1\u201314 of 40"`, `the plugin browser marks the row "○ lint (available)  @tools  [project]"` |

The commit hooks replace curly quotes and long dashes, so write them as `\u` escapes, as in the ranges above.

## Check production outcomes

Run `node scripts/tui-browser-cases.mjs --test-audit` to test the checker. Run `node scripts/tui-browser-cases.mjs --audit-cases` to check the parsed features and examples against the recorded proofs. To reproduce the proofs from fresh Cucumber messages, use the commands below. Each negative run must return 1. Each ordinary run must pass.

```sh
export TMPDIR=$(realpath "${TMPDIR:-/tmp}")
reports=$(mktemp -d "$TMPDIR/browser-cases.XXXXXX")
for profile in adapter builtin; do
  result=0
  TUI_CASE_FAULTS=1 npm run test:cucumber:profile -- --profile "$profile" features/plugin/tui \
    --parallel 2 --import scripts/tui-case-proof.mjs \
    --format "message:$reports/red-$profile.ndjson" --format summary || result=$?
  test "$result" = 1 || exit 1
  TUI_CASE_FAULTS=0 npm run test:cucumber:profile -- --profile "$profile" features/plugin/tui \
    --parallel 2 --import scripts/tui-case-proof.mjs \
    --format "message:$reports/green-$profile.ndjson" --format summary || exit 1
done
node scripts/tui-browser-cases.mjs --record-cases "$reports" > "$reports/candidate.json" || exit 1
diff -u scripts/tui-browser-evidence.json "$reports/candidate.json"
```

The optional Cucumber import records the active profile. In a negative run it changes one observed result in each disposable scenario after the real action. It can change a terminal row, a command result, the lock trace or a file in that scenario's home. The step's expectation stays fixed. The audit requires an assertion failure at that exact step, passing setup and cleanup, and a complete passing rerun. A timeout or skipped target fails the audit. The ordinary profiles run without this import.

When a scenario changes, review the case ID, title, example values, target step and fault in `scripts/tui-browser-cases.mjs`. Run `node scripts/tui-browser-cases.mjs --record-cases "$reports"` to print a candidate for `scripts/tui-browser-evidence.json`. Review the failures before replacing the record. Each entry contains the ID, profile, fingerprint of the example and its steps, step number, expected observation, fault, assertion location and passing step count. Keep the raw messages for diagnosis.

After you review and apply the candidate, run both checks in the same shell.

```sh
node scripts/tui-browser-cases.mjs --audit-cases "$reports"
node scripts/tui-browser-cases.mjs --audit-cases
```

## Agent controls

Start a persistent process with stdin kept open:

```sh
node scripts/tui-harness.mjs /tmp/tui-exploration
```

Send one JSON object per line. Each command returns one JSON response with `ok` and either `result` or `error`. Send `start` first:

```json
{"op":"start","theme":"dark"}
{"op":"type","text":"/claude:plugin marketplace add {marketplace} --scope project\r"}
{"op":"wait","text":"● inspection-tools [project] (added)"}
{"op":"capture","name":"marketplace-added"}
{"op":"type","text":"/claude:plugin browse\r"}
{"op":"wait","text":"❯ ○ formatter-with-a-long-readable-name (available)"}
{"op":"resize","columns":80,"rows":24}
{"op":"wait","text":"❯ ○ formatter-with-a-long-readable-name  @inspection-tools"}
{"op":"key","key":"down"}
{"op":"wait","text":"❯ ○ lint (available)  @inspection-tools"}
{"op":"capture","name":"lint-focused"}
{"op":"type","text":"form"}
{"op":"wait","text":"❯ ⌕ form"}
{"op":"key","key":"enter"}
{"op":"wait","text":"❯ ○ formatter-with-a-long-readable-name  @inspection-tools"}
{"op":"key","key":"escape"}
{"op":"wait","text":"⌕ Search plugins…"}
{"op":"type","text":"\u0006"}
{"op":"wait","text":"‹ Filters"}
{"op":"screen"}
{"op":"stop"}
```

`start` returns the fixture paths. `type` expands `{marketplace}` to the local fixture path. It sends exactly the supplied characters; `\r` presses Enter, `\u0006` presses Ctrl+F and `\u0013` presses Ctrl+S. On an idle list, `?` opens Help. Other text starts a search. An editor treats `?` as text. `key` accepts `up`, `down`, `left`, `right`, `enter`, `escape`, `tab`, `backspace`, and `ctrl-c`. `start` also accepts the `light` theme.

`screen` returns the current rows, dimensions, and zero-based cursor position. The cursor column can equal the width when a terminal wrap is pending. `wait` looks for a substring on the current screen, with a 20-second deadline. It never matches old scrollback. Wait for a loaded row instead of a title that also appears while loading. Include the focus mark and plugin name when checking the selection.

`type` and `key` return after sending input. `resize` returns when the PTY acknowledges the new size. Wait for a row that identifies the new state before capturing it. For example, at 80 columns the formatter row drops `(available)` while the shorter `lint` row keeps it. The lower-level TypeScript API accepts screen predicates. `features/lib/plugin-picker.ts` supplies helpers for reading the current rows, the controls, the search field, the hints and the scrollbar.

`stop`, stdin EOF, SIGINT, and SIGTERM release the session. The fixture directories are removed, so inspect installed files before stopping. Captures remain in the output directory.

## Captures and review

Each `capture` saves four files with the requested name:

| Suffix          | Contents                                 |
| --------------- | ---------------------------------------- |
| `.png`          | Styled terminal screenshot               |
| `.screen.json`  | Current rows, dimensions, and cursor     |
| `.ansi`         | Raw PTY output                           |
| `.events.jsonl` | Ordered output, input, and resize events |

The screenshot renderer replays every output and resize event. It compares its current rows, dimensions, and cursor with the driver's snapshot before saving the PNG. Input events are diagnostic records; replay does not execute commands. The `.ansi` file alone lacks resize boundaries, so use the event record when reconstructing a resized session.

Open the PNGs to assess colors, focus, clipping, and cursor placement. Text assertions and matching emulator buffers cannot judge visual quality. Screenshots use the host's monospace font, so pixel identity across operating systems is not promised.

Generated artifacts belong under `/tmp` or the ignored repository `tmp/` directory. Keep captures that explain a failure or a review finding. Do not commit routine captures or accept them as pixel baselines. The fixture recipes, journeys, and assertions are committed; screenshots require deliberate review.

References: [xterm.js](https://github.com/xtermjs/xterm.js) documents its headless terminal and browser renderer. [Playwright screenshots](https://playwright.dev/docs/screenshots) documents the capture API.
