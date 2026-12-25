# Phase 4 browser cases and evidence contract

This file records the cases of compatibility, Partial, Map model, remote plugins, the selection and the batch install. The execution rules, the meaning of **Read**, **Write** and **Cancel**, and the reference are those of [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The decisions are in [04-CONTEXT.md](04-CONTEXT.md).

A new case needs all of these:

- a scenario that passes on the pin and in Pi
- a comparison case in `scripts/tui-browser-cases.mjs` and its number of transitions in `scripts/tui-compare.mjs`
- a fault run that fails at the named step
- a row in `scripts/tui-browser-evidence.json`

A scenario that the pin cannot run goes into the `onlyInPi` list of `scripts/tui-scenarios.mjs`, and one that the pin can run up to a step into `firstOnlyInPi`. The comparison case then has a route with the nearest screens that both sides have.

The letters are H for the form of one plugin, J for remote plugins and the ends of an install, Q for the selection, U for the batch, and V for Retry of a batch.

## Production feature files

| Feature | Cases |
| --- | --- |
| [install-results.feature](../../../features/plugin/tui/install-results.feature) | J9-broken |

Each plan adds its own rows.

## Rules of the comparison

`scripts/tui-unshipped.mjs` holds one entry for each control that the pin has and Pi does not have yet. `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs` and `scripts/tui-reference.mjs` ask this list by the name of the entry. No rule reads a phase number. Outside the milestone `plugin-browser-tui` of STATE.md the list counts as empty.

| Entry | What it hides | Ends with |
| --- | --- | --- |
| `partial install` | `Install` and `Install shows what Partial will omit.` with its gap, on the page of a partially available plugin | 04-02 |
| `install options` | `[ ] Partial (omit unsupported components)`, `[ ] Map model (Claude to Pi)`, and the repairs of a form with two rows less | 04-02 |
| `remote install` | `Install` on the page of a remote plugin | 04-03 |
| `selection` | The boxes, their four columns, `Space select`, and the repairs of names, descriptions and markets | 04-04 |
| `selected plugins` | The row `Selected plugins (N)` of an install form, with any number | 04-05 |
| `plugin updates` | `Update now`, `Reinstall`, `Update plugins`, `Reinstall plugins`, `Prune unused dependencies`, and the spare row that `Reinstall` takes from a page. `Actions ^A` on Installed where no plugin comes from git | Phase 5 |
| `removal options` | `[ ] Keep data`, `[ ] Prune unused dependencies`, and the keys that clear Prune on the pin | Phase 5 |
| `marketplace actions` | The rows and controls that change marketplaces, Bootstrap, and the guidance of an empty Browse | Phase 6 |
| `pending` | The tab Pending in the full and in the compact strip | Phase 7 |
| `autoapply` | The row in Settings and its second row | Phase 7 |
| `import`, `reset` | Each row in Settings and its description | Phase 8 |
| `help` | The row in Settings, its description, and `? help` in the footer | Phase 8 |

A plan ships a control by deleting its entry and every rule that names it. The self-test "every control that Pi lacks has a rule, and every rule has its control" fails while one of the two is left. "each row of a control that Pi lacks goes with its entry, and stays without it" draws every row of the list. No plan adds an entry or widens a rule. `selected plugins` stands here before Pi has a form of several plugins, so that the plan of that form adds no allowance.

These rules have no end, because each is a decided difference. They come from [03-CASES.md](../03-fetch-messages-and-reload/03-CASES.md):

- D-PBT-06: the marker of a question in a terminal without inverse styling.
- D-PBT-07: installed names in alphabetical order on the page of a marketplace.
- PBC-04: the line `Dependencies:` in Info, and `Requires mcp` where the pin names the MCP implementation.
- PBC-05: `nameFetch`, the command of a fetch in Messages.
- PBO-05: `leaveFailure`, the page after a failed operation.

## The ends of a typed install

`installOutcome` in `edge/browser/install-outcome.ts` reads the status and the reasons of the row, never its text.

| Row | End | What the browser says |
| --- | --- | --- |
| `installed`, also with `already installed` or `dependency promoted`, and `disabled` with `installs disabled` | `installed` | As before |
| `partially-installed` | `partial`, with the reasons that name an omission: `lsp`, `unsupported component`, `unsupported hooks`, `unsupported mcp`, `options not set` | A success. 04-02 adds the text that names the omissions |
| `partially-available` | `needs-partial` | The raw text of the command until Partial ships in 04-02 |
| `unavailable` | `unavailable` | `This plugin is unavailable and cannot be installed.` Info has the place of the form, and the message has no Retry |
| `failed` | `failed` | As before |
| Any other | none | As before |

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| J9-broken (Pi only, both MCP implementations) | `app@gits` was fetched while it could be installed. Then its repository gets a malformed server. The install says that the plugin is unavailable, Info shows `Status: unavailable` and `⊘ malformed mcp`, and Escape goes back to the page of the plugin. The Project scope declares and records no plugin | `wrong reason` |

## The form of one plugin

Cases H1 to H8 and J7. 04-02 fills this section.

## Remote plugins

Cases J1 to J6 and J8. 04-03 fills this section.

## The selection

Cases Q1 to Q8. 04-04 and 04-05 fill this section.

## The batch

Cases U1 to U14 and U18. 04-04, 04-05 and 04-06 fill this section.

## Progress, Cancel and Retry of a batch

Cases U15 to U17 and V1 to V4. 04-07 fills this section.

## Inventory rows

The rows are those of [04-RESEARCH.md](04-RESEARCH.md), "Inventory of prototype behavior". The plan that owns a row fills in its evidence.

| ID | Behavior | Plan | Evidence |
| --- | --- | --- | --- |
| O1 | The form of one plugin shows name, status, version, support and description inline | 04-02 |  |
| O2 | Omissions and `{options not set}` come first | 04-02 |  |
| O3 | A second scope shows the offered version and content | 04-02 |  |
| O4 | Page keys and wheel scroll Info. Arrows stay with the choices. The range shows only when needed | 04-02 |  |
| O5 | Warning, choices and action stay on screen at 60×20 | 04-02 |  |
| O6 | A change of the scope reads the offer again and keeps marker and options | 04-02 |  |
| O7 | An unavailable plugin shows its reason in place of the form | 04-02 |  |
| O8 | `Install` and "Install shows what Partial will omit." on the page of a partial plugin. `Install` on the page of a remote one | 04-03 (the partial half in 04-02) |  |
| O9 | The form opens on Install, or on its first choice when Partial is needed | 04-02 |  |
| P1 | Partial and Map model are checkboxes, off at first, and become flags | 04-02 |  |
| P2 | Without consent nothing changes, and Info is at its top | 04-02 |  |
| P3 | A partial install names what was omitted | 04-02 |  |
| P4 | Map model sets the model of the installed agent | 04-02 |  |
| P5 | A remote plugin is downloaded, read and then installed | 04-03 |  |
| P6 | Cancel during the download, not during the install | 04-03 |  |
| P7 | Consent from before the content was known does not count | 04-03 |  |
| P8 | A failed download changes nothing | 04-03 |  |
| P9 | Requirements that are not met give a warning, not a refusal | 04-02 |  |
| C1 | Box and columns on Browse and in a catalog. Description indented by 6 | 04-04 |  |
| C2 | Only available, partial and remote rows have a box | 04-04 |  |
| C3 | Space and a click on the box toggle | 04-04 |  |
| C4 | The selection survives search, filters, paging, tabs and refresh | 04-04 |  |
| C5 | `i` installs the selection, and starts a search without one | 04-04 |  |
| C6 | The footer shows the count, and `(H hidden)` | 04-04 |  |
| C7 | A narrow footer drops the search hint, then the movement hint | 04-04 |  |
| C8 | A search or filter without rows still shows the key | 04-05 |  |
| C9 | A marketplace's page installs only its own plugins | 04-04 |  |
| C10 | An unavailable plugin or a lost marketplace ends a check | 04-05 |  |
| C11 | Two rows of one name share a check and count once | 04-04 |  |
| B1 | A selection of one opens the form of one plugin | 04-04 |  |
| B2 | The rows and the header `Install · N plugins` | 04-04 |  |
| B3 | The starting scope, and only scopes and configurations that all members permit | 04-04 |  |
| B4 | `Selected plugins` lists members, and each opens its page | 04-05 |  |
| B5 | Coming back keeps options and marker | 04-05 |  |
| B6 | The form follows its members when the lists change | 04-05 |  |
| B7 | One typed install for each member, in the order of the list | 04-04 |  |
| B8 | A failure does not stop the others | 04-04 |  |
| B9 | A member that came in as a dependency becomes explicit | 04-06 |  |
| B10 | The work row counts members | 04-07 |  |
| B11 | Cancel and closing stop before the next member | 04-07 |  |
| X1 | `Installed N plugins`, with the scope when it differs | 04-04 |  |
| X2 | Needs Partial beside installed ones keeps ✓ | 04-06 |  |
| X3 | All need Partial: ⊘, the form stays | 04-06 |  |
| X4 | Unavailable members are named and lose their check | 04-06 |  |
| X5 | Failed and not started members are named and stay checked | 04-07 |  |
| X6 | Three names, then `and N more` | 04-06 |  |
| X7 | The message has one command and the causes for each member | 04-06 |  |
| X8 | One reload notice when any member needs it | 04-04 |  |
| Y1 | Retry repeats only failed and not started members | 04-07 |  |
| Y2 | It keeps scope, configuration, Map model and consent for each member | 04-07 |  |
| Y3 | It never repeats one that is installed now, also by another Pi | 04-07 |  |
| Y4 | It goes away when nothing is left | 04-07 |  |
| Y5 | Its success ends the checks | 04-07 |  |

## Reviewed differences

None is new. The reviewed differences of [03-CASES.md](../03-fetch-messages-and-reload/03-CASES.md) still hold.

## Prohibitions that a person must judge

No tool checks these sentences as a whole. Each row says where to look.

| Rule | Where the proof is |
| --- | --- |
| PBL-01. The browser must never report a plugin as installed when its typed row says something else | `resultFor` in `handlers/plugin/browse.ts` is the only code that classifies the row of an install, through `installOutcome`. The table in `install-outcome.test.ts` has every status of `install.messaging.ts`. Case J9-broken |

## Flagged assumptions

None is new in this plan. 04-02 records the two of PBL-01 and PBL-03.

## Pi only

| Case | Why the pin cannot show it |
| --- | --- |
| J9-broken | The pin has no source that changes. Its text for an unavailable plugin is the one that Pi shows |

## Where the two sides are not compared

| Cases | What the comparison shows instead |
| --- | --- |
| J9-broken | The page of a remote plugin, its fetch, and the form of its install, up to the last screen before the install |

## Evidence

### The list of controls

Before the change, I1, X1-fetch and D6 failed at 60x20 in their first step: row 6, column 5 has `[` on the pin and the mark of the plugin in Pi. The self-test passed 43 of 44.

After it, all 222 cases match at their first size and at 60x20: 446 cells in four runs, `pi-tui-compare-{cCtQN2,Rrg4ff,6CbR1v,mTIaX4}` under `/var/tmp/pbt`. The self-test passes 46 of 46. `node scripts/tui-scenarios.mjs` passes 173 of 173 on the pin.

### The ends of an install

Before the change, J9-broken failed in Pi at the step with the result. The page of the plugin stood there with `⊘ A plugin operation has failed.  ● gits [project]   ⊘ app (unavailable) {malformed mcp}` and the clone note of the command.

After it, the case passes under both MCP implementations. With its fault it fails at that step, because `⊘ source missing` stands in the place of `⊘ malformed mcp`. The reports are in `/var/tmp/pbt/browser-selected.3GWMqd`. The route matches at 120x40 and 60x20 in `/var/tmp/pbt/pi-tui-compare-EcJKSh`. The ledger has 242 rows, 235 for pi-mcp-adapter and 7 for the built-in MCP. No row of another case changed.

### The final tree

At commit `4f7d52bae` all 223 cases match at their first size and at 60x20: 448 cells in four runs, `pi-tui-compare-{dguMTX,Fgm0Xt,t5Nbof,MnNIvx}` under `/var/tmp/pbt`.
