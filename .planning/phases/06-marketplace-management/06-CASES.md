# Phase 6 browser cases and evidence contract

This file records the cases of Bootstrap and of the commands that add, update, switch and remove a marketplace. The execution rules, the meaning of **Read**, **Write** and **Cancel**, and the reference are those of [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The decisions are in [06-CONTEXT.md](06-CONTEXT.md). What a new case needs is in [05-CASES.md](../05-installed-plugin-management/05-CASES.md) and in the execution contract of [06-01-PLAN.md](06-01-PLAN.md).

The letters are those of the inventory: BS for Bootstrap, AD for Add, MU for Update, AU for Autoupdate, RM for Remove, and MV for the page of a marketplace.

## Production feature files

| Feature | Cases |
| --- | --- |
| [bootstrap.feature](../../../features/plugin/tui/bootstrap.feature) | BS1, BS2-browse, BS2-markets, BS2-failed, BS2-left, BS2-closed, BS3, BS3-project |
| [marketplace.feature](../../../features/plugin/tui/marketplace.feature) | MV1-value |
| [browse.feature](../../../features/plugin/tui/browse.feature) | The changed E1 |
| [filters.feature](../../../features/plugin/tui/filters.feature), [pointer.feature](../../../features/plugin/tui/pointer.feature), [terminal.feature](../../../features/plugin/tui/terminal.feature) | 18 changed steps: the controls end with `Bootstrap ^B` |

## Rules of the comparison

`scripts/tui-unshipped.mjs` holds one entry for each control that the pin has and Pi does not have yet. The entry `marketplace actions` of Phase 4 is split into three. The entry `bootstrap` ended when the control was in Pi on both tabs.

| Entry | What it hides | Ends with |
| --- | --- | --- |
| `bootstrap` | `Bootstrap ^B` with its key on Browse and Marketplaces | 06-01. The entry has ended |
| `add marketplace` | `Add marketplace ^N` with its key on Marketplaces, and the guidance of an empty browser that names it | 06-02 |
| `marketplace actions` | `Actions ^A` with its key on Marketplaces, the rows `Update marketplace`, `Enable autoupdate`, `Disable autoupdate` and `Remove marketplace` of a marketplace, the row `Autoupdate` of the page of actions, and the parts of two sentences that name them | The last plan that ships one of them |

`keys` of an entry names controls by their key, each with the tabs that lack it. `leaveOut(app, names)` in `scripts/tui-reference.mjs` drops these controls from the pin before it draws, so the pin itself places the others, gives the first one the marker, and ignores the missing key. Before that, the comparison cut the controls out of the finished frame, with one rule for each place. Those rules are deleted, and with them `stageEmpty`, `stageNoOffers` and `withoutMarketplaceActions`. No plan adds an entry or widens a rule.

`leaveOut` also gives the pin three texts of Pi. Each goes with the entry that it names.

| Text | Entry |
| --- | --- |
| `No marketplaces. After closing, run` and `/claude:plugin marketplace add <source>` | `add marketplace` |
| `No plugins in your marketplaces. See Installed.` on Browse | `marketplace actions` |
| `No plugins in this marketplace.` in a catalog | `marketplace actions` |

## Reviewed differences

`seed` and its helpers in `scripts/tui-reference.mjs` give the pin words that only Pi has. The words come from the plans, never from the output of Pi.

| Words | What the tool does | Reason |
| --- | --- | --- |
| `https://github.com/anthropics/claude-plugins-official` as the source of the official marketplace | `addressOfficial` wraps `notify`, and `sourceOf` gives it to a fixture. The pin shows the short name `anthropics/claude-plugins-official` | Pi shows the address of a source everywhere, and the typed `marketplace list` does too |
| `Autoupdate:  on` for a marketplace whose Base says on and whose Local says nothing | A market of a fixture has the field `autoLayers`. `seed` computes the value from it, and `setup` runs the typed commands. `setup` gives Base its value before it adds the marketplace to Local, because Pi replaces its last status row and two equal results cannot be told apart | The value is a fact of the fixture, not a word of Pi. The pin has one value for a record |

The page of Bootstrap stays open on both sides after a failure, so `leaveAfterFailure` and the driver leave it alone, like the form of an installation.

## The ends of Bootstrap

`bootstrapEnd` in `edge/browser/market-outcome.ts` reads the status and the reasons of the row, never its text.

| Typed row | Kind | What the browser says | Retry |
| --- | --- | --- | --- |
| `(added)` | ✓ | `Added marketplace claude-plugins-official.` | None |
| `(skipped) {already added}` | ✓ | `Marketplace claude-plugins-official is already added.` | None |
| `(failed) {reason}` | ⊘, the page stays | `Bootstrap failed: ` and the reasons. The message has the causes | While no scope has the marketplace |
| No row of a marketplace, such as the refusal of a gate | ⊘, the page stays | The first line of the answer. The rest are causes | The same |
| The handler throws | ⊘ | `Command failed unexpectedly.` | The same |

The row of the work says `Adding claude-plugins-official…`. A second action is refused with `Still adding claude-plugins-official. Wait for it to finish.` The command has no point where it could stop, so `Ctrl+X` does nothing. The note of the typed command about the transport of the clone is not in the message.

After a success that started on Marketplaces the new record has the marker (TUI-S104). The search goes only when it hides the record, and so does the scope. On Browse both stay, and the first row has the marker. A result that comes after the user left the page moves nothing.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| BS1 | Browse and Marketplaces have `❯ Bootstrap ^B` without any marketplace, and `Down` does nothing. The page says what it downloads and into which scope. The git host receives no request | `unexpected request` |
| BS2-browse | Two times Enter adds the marketplace, and Browse shows `frontend-design` and no Bootstrap. Base of User declares it, no other configuration file exists, and no reload is due | `lost result` |
| BS2-markets | `tools` is in Project. With the search `to` and the scope Project, the new record shows with the marker, the search is empty and the scope is All | `lost focus` |
| BS2-failed | Another process holds the lock of User. The page stays with the reason. Retry of the message adds the marketplace later, and the old message then has no Retry | `wrong reason` |
| BS2-left (only Pi) | The user left the page and searches when the answer comes. The search, its caret and the only row stay, and the result shows. Messages has it | `submitted paste` |
| BS2-closed (only Pi) | The browser closes while the host holds its answer. Nothing is written until then. The next browser has the plugins and one message, and shows no notice | `lost result` |
| BS3 | `tools` is in User. The control is the last one on Browse and Marketplaces, and absent on Installed and Messages. Its key works in the open search field, and the search stays. No request | `lost control` |
| BS3-project | Project has the official marketplace. Neither tab has the control, and the key does nothing | `needless control` |
| MV1-value | `tools` is in Base and Local of User, and only Base says on. The page says `Autoupdate:  on`. It said `off` before | `wrong value` |
| E1 | The empty browser has the control above its two rows of text | `lost row` |

BS2-left and BS2-closed run only in Pi, because an operation of the pin ends at once. Their routes go on after the end of the operation, and there both sides are compared.

## Narrow screens

All 389 cases match at 60×20 and at 61×21. The control took these places there.

| Page | Place of `Bootstrap ^B` | Effect |
| --- | --- | --- |
| Browse | A line of its own below Scope and Filters. With a filter set, Filters moves down and the control stands beside it | The list has one row fewer |
| Marketplaces | On the line of Scope | None |
| Both, without any marketplace | The first line of the page, with the marker | None |

## Autoupdate value

A field of Local wins over the same field of Base (LAYER-09). So the page takes the own value of Local, then that of Base, then the default for the name. An entry of Local without a value hides nothing. `browse.test.ts` has all 16 pairs of a file that has no entry, an entry without a value, on, and off, for `tools` and for the official name.

`MarketplaceEntry.layer` is one of `none`, `base`, `local` and `both`. The page of a record that no configuration declares still looks like that of a record in Base. 06-05 gives it a row of its own.

## Paths without a scenario of their own

| Path | Case that proves the same code | Why that is enough |
| --- | --- | --- |
| A Retry of Bootstrap ends after its message or its browser closed | BS2-left and BS2-closed | It starts the same command in the same session. `finish` gives the result to the session and moves no page, wherever the command started |

## Inventory rows

The rows are those of [06-RESEARCH.md](06-RESEARCH.md), "Inventory of prototype behavior". The third column names the plan that owns the row. The plan that finishes a row fills its last cell.

| ID | Behavior | Plan | Evidence |
| --- | --- | --- | --- |
| BS1 | An empty Browse starts on `Bootstrap ^B`. Enter opens its page | 06-01 | BS1, and E1 for both commands that open the browser |
| BS2 | The page says what it downloads. It adds, returns, and Browse shows the offers | 06-01 | BS2-browse, BS2-markets, BS2-failed, BS2-left, BS2-closed |
| BS3 | It shows on both tabs while no scope has the marketplace, and not when only Project has it | 06-01 | BS3, BS3-project |
| BS4 | It arrived meanwhile: action and Retry say so and add nothing | 06-03 | |
| AD1 | `Add marketplace ^N` opens with the caret in Source, User, Base | 06-02 | |
| AD2 | Words, cuts, Ctrl+Y and Alt+Y over both fields, wide characters, a text wider than the field | 06-02 | |
| AD3 | Alt+Delete, Home and End in Source | 06-02 | |
| AD4 | A paste never submits. `/` and `?` are text | 06-02 | |
| AD5 | Empty: `Enter a marketplace source.`, gone at the first letter | 06-02 | |
| AD6 | A refused source stays with reason and caret, is corrected and added | 06-02 | |
| AD7 | The new record has the cursor. Only a hiding scope or search changes | 06-02 | |
| AD8 | `Marketplace tools is already added in User scope.`, `Declared marketplace tools in Local.` | 06-03 | |
| AD9 | Another source under the name is an error that names the recorded one | 06-03 | |
| AD10 | The name in the other scope: the result says the scope, the filter stays | 06-03 | |
| AD11 | A credential shows in no place, and Retry works | 06-03 | |
| AD12 | A waiting dependency is named, reload due. Blanks, quotes, `~`, `--` in a source | 06-03 | |
| MU1 | `Update marketplace` runs from the page, and the marker stays | 06-04 | |
| MU2 | A new catalog renews counts, offers, open pages and checks | 06-04 | |
| MU3 | `Actions ^A`, `Update marketplaces` with All, Project, User | 06-04 | |
| MU4 | One of several is unreachable: named, and Retry takes it alone | 06-04 | |
| MU5 | Plugins of the update: versions, lost, held, failed, new dependency | 06-04 | |
| MU6 | Nothing new: `already up to date`, no reload | 06-04 | |
| MU7 | The record goes during the update | 06-04 | |
| AU1 | One configuration: runs at once, and the row changes its verb | 06-05 | |
| AU2 | Two: a form on the deciding one | 06-05 | |
| AU3 | Local overrides: the result names it | 06-05 | |
| AU4 | Bulk form: scope, `All` / `Local only`, counts | 06-05 | |
| AU5 | What is written to the four files | 06-05 | |
| AU6 | One scope fails, the other is done | 06-05 | |
| RM1 | The question, Cancel selected, names plugins and data | 06-06 | |
| RM2 | Two configurations: form, question, `Local still declares it.` | 06-06 | |
| RM3 | Unused dependencies go and are named | 06-07 | |
| RM4 | A needed dependency and its record stay | 06-07 | |
| RM5 | A plugin elsewhere needs one: a warning, or a refusal for one of two files | 06-06 | |
| RM6 | Another Pi installed a plugin: nothing goes, a fresh question | 06-06 | |
| RM7 | A catalog that cannot be read: reason, no Remove. Without a dependency it can go | 06-07 | |
| RM8 | After it: the next row, and name, checks and Retry go. The other scope stays | 06-07 | |
| RM9 | A long question at 60×20 keeps Cancel in view | 06-06 | |
| RM10 | Retry of a failed removal asks again | 06-07 | |
| MV1 | Page: source, counts, autoupdate, configuration, who decides | 06-05. 06-01 delivered the value of autoupdate | |
| MV2 | All actions of the page, packed at 60×20 | 06-06 the packed page, 06-08 the route Q1-box | |
| MV3 | The page of an unreadable catalog | 06-05 | |
| MV4 | A resize keeps the marked action | 06-08 | |
