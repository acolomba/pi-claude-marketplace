---
quick_id: 261207-tja
description: "Browse lists each scope's own plugins; the list grouping of UAT F6 stays the documented fold"
date: 2026-12-07
mode: quick-batch
phase: quick-261207-tja
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - features/plugin/browse.feature
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - CHANGELOG.md
autonomous: true
must_haves:
  truths:
    - "`/claude:plugin list` with no `--scope` still shows a plugin that the project installed from a path marketplace that both scopes record under that marketplace's `[user]` header, with a `[project]` bracket (CMC-21, D-13-17). This item changes no list code, list scenario, catalog state, or catalog fixture"
    - "In `/claude:plugin browse`, choosing the project's row of a path marketplace that both scopes record lists the plugins that the project installed as `[installed]` and the other plugins of the catalog as `[available]`"
    - "Choosing the user's row of that marketplace lists as `[installed]` only the plugins that the user scope installed. A plugin that only the project installed reads `[available]` there"
    - "The browse plugin loader asks `loadPluginListPayload` for the chosen row's own scope, so the orphan fold of the unfiltered list never reaches the picker, and a plugin screen holds at most one row for each plugin name"
    - "The two new browse scenarios fail on the tree without the fix and pass with it, and `features/plugin/list.feature` passes unchanged"
  artifacts:
    - path: "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts"
      provides: "the browse plugin loader, which asks for the chosen row's own scope"
      contains: "scope: mp.scope"
    - path: "features/plugin/browse.feature"
      provides: "two scenarios that fail without the per-scope loader"
      contains: "Choosing the project's copy of a path marketplace"
  key_links:
    - from: "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts"
      to: "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts"
      via: "makePluginLoader calls loadPluginListPayload with scope: mp.scope. With a scope set, foldsInBothScopeView is false, and the block filter keeps only that scope's blocks (SC-6, LST-05)"
      pattern: "scope: mp.scope"
    - from: "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts"
      to: "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts"
      via: "the loader's rows become PluginBrowser's plugin entries. pluginsByName maps a chosen row back by name, and pluginScopeOrFallback(p, mp.scope) gives the --scope of its actions"
      pattern: "pluginScopeOrFallback"
---

<objective>
UAT F6 saw `/claude:plugin list` show the project's `hello` under the `uatmp [user]` header, with a `[project]` bracket on its row. This plan reproduces that output and states its root cause. The grouping is the documented orphan fold of the list, so the list does not change. The same fold also reaches the browse picker, and there it is a bug. Task 1 reproduces both and proves the browse bug with failing scenarios. Task 2 fixes browse.

**Root cause.** `loadPluginListPayload` (`orchestrators/plugin/list-flow.ts`) builds the unfiltered list from both scopes. When the project's record of a marketplace has the same `marketplaceRoot` as the user's record (`isOrphanMarketplaceClone`, `orchestrators/plugin/list-orphan-fold.ts`), it emits no project block. It moves the project's installed rows into the user block with `scope: "project"`, and `excludeFromAvailable` drops their `(available)` rows (CMC-21, D-13-17 to D-13-19). A path marketplace (a `dir` or `file` source, or a local git folder) has one root on disk, so the records of both scopes share it. A project install from a user marketplace makes that state: since D-MF-04, the install adds the marketplace to the project scope with the `marketplace add` code. A `url` or `github` marketplace gets one clone for each scope, so its records never share a root, and the list shows one header for each scope. Under `--scope`, the fold is off (SC-6, LST-05).

**The coordinator's hypothesis, checked:**

- "Rows grouped by marketplace name across scopes, keyed without scope": refuted. The fold keys on a shared `marketplaceRoot`, not on the name. `features/plugin/list.feature:255` keeps a project marketplace with the same name and another source under its own header. In the reproduction, the git sources list one header for each scope.
- "A project plugin whose marketplace only the user scope records, made by the cross-scope install (CMC-3, D-MF-04)": partly confirmed. The cross-scope install makes the state, but after it the project records the marketplace too. In the reproduction, `marketplace list` shows `uatmp | project` and `uatmp | user`, and the project's `claude-plugins.json` declares `uatmp`. The fold is older than D-MF-04, and it does not check whether the project now has its own record.

**Verdict for `list`: intended, not a bug.** The F6 output has the shape of the catalog state `project-orphan-folded` in `docs/output-catalog.md`. PR #271 added the sentence there that says the fold still applies to a path marketplace after D-MF-04. Three scenarios pin the fold (`features/plugin/list.feature:207`, `:229`, and `:255`), and so do the fixture at `test/architecture/catalog-uat/fixtures/plugin-list.ts:159` and the fold tests in `test/orchestrators/plugin/list-flow.test.ts`. So, as the coordinator asked, the plan stops for `list` after Task 1: it changes no list file, and it reports the product question below.

**Verdict for `browse`: a bug with the same root.** `makePluginLoader` (`edge/handlers/plugin/browse.ts`) calls `loadPluginListPayload` with no `scope`, so it gets the folded view. The picker's first screen lists the marketplace of each scope (`loadVisibleMarketplaces`), and each row counts what its own scope installed (D-BG-1201). But the project's row opens an empty plugin screen, and the user's row lists the project's plugins as `[installed]`. CMC-21 allows the fold on the plugin-list surface only: "Marketplaces render per scope on every surface (no collapse)." Code reading also shows a wrong-scope risk. `PluginBrowser` maps a chosen row back to a plugin by its name (`pluginsByName` in `edge/browser/plugin-browser.ts`), and the last row of a name wins. When both scopes installed one plugin, as in F6, the user's screen shows two `[installed] hello` rows (the scratch evidence below shows them), and both open the actions of the user's install, with `--scope user`. The test driver refuses a label that is on two rows, so no scenario can choose one of them. The fix passes the row's scope, which gives the per-scope view that `list --scope` uses (SC-6, LST-05).

**Upstream parity.** In Claude Code 2.1.337, `claude plugin list` prints the install records sorted by plugin id. Each record has a `Version:`, `Scope:`, and `Status:` line, and there is no marketplace header, because Claude Code does not scope marketplaces. So parity does not choose between the fold and one header for each scope. Both are project choices.

**Product question for `list` (reported in the SUMMARY, not changed here):**

- Option A: keep the fold. Optionally reword the catalog's first sentence, "`official [project]` does not exist". Since D-MF-04 it is true of the output, but the project does record the marketplace.
- Option B (recommended): remove the fold, so the unfiltered list shows one header for each scope, as it already does for git sources and under `--scope`. Then list, `list --scope`, and browse all show the project's plugins under the project's header. It needs a new decision that amends CMC-21 and D-13-17 to D-13-19. It touches `list-flow.ts`, `list-orphan-fold.ts` and its test, the fold tests in `list-flow.test.ts`, the scenarios at `list.feature:207` and `:229`, the catalog state and its fixture, the notes on the `[<scope>]` bracket (`docs/output-catalog.md` near lines 42 and 49), and the CHANGELOG. The LLM list tool (`edge/handlers/tools.ts`) reads the same payload, so its output changes too.

Purpose: the browse picker lists each scope's own plugins under that scope's row, and every action that it opens acts on the scope that the user chose. The list grouping is classified and reported. It does not change without a user decision.

Output: two scenarios in `features/plugin/browse.feature` that fail without the fix, a one-line fix and its doc comment in `edge/handlers/plugin/browse.ts`, one CHANGELOG sub-bullet, and a SUMMARY with the classification and the product question.

Coverage of the item text: reproduce first (Task 1: the scratch reproduction and the failing browse scenarios), state the root cause (above, confirmed in the SUMMARY), and fix (Task 2 for browse; the coordinator's stop rule applies to `list`, because its grouping is intended).

Task order follows the coordinator: reproduce, then fix. The fix adds one option to an existing call, and it reuses the per-scope view that `list --scope` and the LLM list tool already use, so the plan has no separate tracer slice.

Out of scope:

- Every list file, the output catalog, and its fixtures. Option B is a new item after the user decides.
- The `"hello-greet" collision` warning in F6. Pi core prints it (`core/skills.js`), not this extension.
- `test/edge/handlers/plugin/browse.test.ts`. The fix adds no branch, the loader tests there seed one scope, and the pair keeps 100% direct coverage. The scenarios are the behavior proof (AGENTS.md, "Behavioral tests").

Ordering: no sibling item is a prerequisite. Items 261207-tj7 and 261207-tj9 also edit `CHANGELOG.md`, so the batch can run this item after them. Read `CHANGELOG.md` fresh. Every other line number in this plan comes from commit fdd99578.
</objective>

<execution_context>
@/home/acolomba/src/pi-claude-marketplace-new-backwards-compatibility/.claude/gsd-core/workflows/execute-plan.md
@/home/acolomba/src/pi-claude-marketplace-new-backwards-compatibility/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
Read these before you edit. The skills are tracked, so these paths resolve in any worktree:
@.agents/skills/committing/SKILL.md
@.agents/skills/local-verification/rules/commands.md
@.agents/skills/cucumber/rules/features.md
@.agents/skills/changelog/SKILL.md
@.agents/skills/typescript-style/rules/comments.md
@extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
@extensions/pi-claude-marketplace/orchestrators/plugin/list-orphan-fold.ts

Interfaces at fdd99578:

```ts
// orchestrators/plugin/list-flow.ts
export interface PluginListPayloadOptions {
  readonly ctx: ExtensionContext;
  readonly cwd: string;
  readonly scope?: Scope; // SC-6 / LST-05: set = that scope's records only, with no fold
  readonly marketplace?: string; // PL-3
  // ...the PL-1 status filters and mcpImplementation
}
export async function loadPluginListPayload(
  opts: PluginListPayloadOptions,
): Promise<readonly MarketplaceRows<Exclude<ListMsg, { status: "failed" }>>[]>;
// foldsInBothScopeView(opts, projectMp, userMp)
//   = opts.scope === undefined && isOrphanMarketplaceClone(projectMp, userMp)
// Then: opts.scope === undefined ? blocks : blocks.filter((b) => b.emitScope === opts.scope)

// orchestrators/plugin/list-orphan-fold.ts
// isOrphanMarketplaceClone = both records exist
//   && projectMp.marketplaceRoot === userMp.marketplaceRoot

// edge/handlers/plugin/browse.ts, lines 82-106
function makePluginLoader(ctx, cwd, mcpImplementation) {
  return async (mp) => {
    const payload = await loadPluginListPayload({
      ctx,
      cwd,
      marketplace: mp.name,
      mcpImplementation,
    });
    const block = payload.find((b) => b.name === mp.name && b.scope === mp.scope);
    return block?.plugins ?? [];
  };
}

// edge/browser/plugin-browser.ts
// loadPlugins: each row -> PluginEntry { name, status, scope: pluginScopeOrFallback(p, mp.scope), version? },
//   then pluginsByName.set(entry.name, entry): one entry for each name, and the last row wins
// buildPluginsList: SelectItem { value: p.name, label: `${statusTag(p.status)} ${p.name}` }
// onSelect: pluginsByName.get(item.value) -> showActions(mp, plugin)
// showActions: `${action} ${plugin.name}@${mp.name} --scope ${plugin.scope}`
```

Scratch evidence for Task 1, Step 1. It was run at fdd99578 with `npm run test:cucumber:profile -- --profile adapter <file>`: 7 scenarios and 77 steps, all passed. It is never committed.

```gherkin
Feature: Grouping of one plugin installed in both scopes

  Reproduces the list output of UAT F6 for each marketplace source kind, the project record
  that a project install makes, and what the browse picker shows for the same data. Scratch
  evidence only: it is never committed.

  Scenario Outline: A path marketplace that both scopes record lists both installs under the user header
    Given the marketplace "uatmp" is published as a <source kind> source
    Given the marketplace "uatmp" offers these plugins:
      | name  | version |
      | hello | 1.0.0   |
    Given the marketplace "uatmp" is added to the user scope
    Given the user has run "/claude:plugin install hello@uatmp --scope user"
    Given the user has run "/claude:plugin install hello@uatmp --scope project"
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 2           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | uatmp            | user              | hello@uatmp | hello | installed |         | project | 1.0.0   |
      | uatmp            | user              | hello@uatmp | hello | installed |         | user    | 1.0.0   |

    Examples:
      | source kind |
      | dir         |
      | file        |
      | git-folder  |

  Scenario Outline: A git marketplace that both scopes record lists each install under its own scope header
    Given the marketplace "uatmp" is published as a <source kind> source
    Given the marketplace "uatmp" offers these plugins:
      | name  | version |
      | hello | 1.0.0   |
    Given the marketplace "uatmp" is added to the user scope
    Given the user has run "/claude:plugin install hello@uatmp --scope user"
    Given the user has run "/claude:plugin install hello@uatmp --scope project"
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 2           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | uatmp            | project           | hello@uatmp | hello | installed |         | project | 1.0.0   |
      | uatmp            | user              | hello@uatmp | hello | installed |         | user    | 1.0.0   |

    Examples:
      | source kind |
      | url         |
      | github      |

  Scenario: A project install from a user path marketplace gives the project its own declared marketplace
    Given the marketplace "uatmp" is published as a dir source
    Given the marketplace "uatmp" offers these plugins:
      | name  | version |
      | hello | 1.0.0   |
    Given the marketplace "uatmp" is added to the user scope
    Given the user has run "/claude:plugin install hello@uatmp --scope user"
    Given the user has run "/claude:plugin install hello@uatmp --scope project"
    When the user runs "/claude:plugin marketplace list"
    Then the result lists these marketplaces:
      | name  | scope   | details autoupdate | details last updated at |
      | uatmp | project | false              | {scenario time}         |
      | uatmp | user    | false              | {scenario time}         |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | uatmp | {home}/marketplaces/uatmp |

  Scenario: The user's copy shows a plugin that both scopes installed twice today
    Given the marketplace "uatmp" is published as a dir source
    Given the marketplace "uatmp" offers these plugins:
      | name  | version |
      | hello | 1.0.0   |
    Given the marketplace "uatmp" is added to the user scope
    Given the user has run "/claude:plugin install hello@uatmp --scope user"
    Given the user has run "/claude:plugin install hello@uatmp --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "uatmp [user]" in the plugin picker
    Then the plugin picker shows the screen "Plugins in uatmp [user]" with these rows:
      | label             | description |
      | [installed] hello | 1.0.0       |
      | [installed] hello | 1.0.0       |
```

Browse scenarios for Task 1, Step 2, to append to `features/plugin/browse.feature` as written. They were run at fdd99578 from a scratch copy: 2 scenarios failed, with 20 of 22 steps passed. Each one failed at its `shows the screen` step. The project scenario saw no rows. The user scenario saw `[installed] app | 1.0.0` and `[installed] lint | 2.0.0`.

```gherkin
  Scenario: Choosing the project's copy of a path marketplace that the user scope also added lists the plugins the project installed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 2.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lint@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "tools [project]" in the plugin picker
    Then the plugin picker shows the screen "Plugins in tools [project]" with these rows:
      | label            | description |
      | [available] app  | 1.0.0       |
      | [installed] lint | 2.0.0       |

  Scenario: Choosing the user's copy of a path marketplace that the project also added lists only the plugins the user scope installed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 2.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lint@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "tools [user]" in the plugin picker
    Then the plugin picker shows the screen "Plugins in tools [user]" with these rows:
      | label            | description |
      | [installed] app  | 1.0.0       |
      | [available] lint | 2.0.0       |
```

Executor rules:

- Work only in your worktree. Run Pi only through the cucumber world, which gives every scenario a sandbox home. Run a unit test only through an npm script or with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test`. Never run `pi` or a `/claude:plugin` command by hand, and never read or write the real `~/.pi/agent`.
- Scratch files go in your scratchpad directory, never in the repository. `$SCRATCH` stands for its absolute path. The shell keeps no variables between calls, so start each command that uses it with `SCRATCH=<that path>;`.
- Stage by path with `git add -- <path> ...`, and name each path. zsh does not split a variable into words. Never use `git add -A`, a bare `git stash`, a rebase, `--no-verify`, or `--amend`.
- Commit in the foreground with the longest tool timeout. Do not pipe the commit output: pre-commit runs in two passes, and a tail shows only the last one. Read the exit status. A failed hook means no commit: fix, restage, and commit again.
- Commit messages and code comments cite durable IDs (CMC-21, D-13-17, SC-6, LST-05, D-BG-1201), never UAT F6, M-2, a quick id, a phase, or a plan.
</context>

<tasks>

<task type="auto">
  <name>Task 1: Reproduce the F6 grouping, classify it, and prove the browse bug with failing scenarios</name>
  <files>features/plugin/browse.feature</files>
  <read_first>
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts (`PluginListPayloadOptions` at lines 157-185, `computeOrphanFold` at line 551, and `foldsInBothScopeView` with `loadPluginListPayload` at lines 661-775)
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-orphan-fold.ts (whole file)
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts (`loadMarketplaceEntries` and `makePluginLoader`, lines 60-106)
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts (`loadPlugins` at lines 335-350, and `buildPluginsList` with `showActions` at lines 372-425)
    - docs/output-catalog.md (the state `project-orphan-folded`, lines 265-281)
    - features/plugin/list.feature (lines 157-284: the two scope filters and the three CMC-21 scenarios)
    - features/plugin/browse.feature (whole file) and features/lib/plugin-picker.ts (`choosePickerRow` at line 141 refuses a label that is on two rows)
    - .planning/milestones/new-backwards-compatibility-UAT.md (finding F6)
  </read_first>
  <action>
    Step 1, reproduce the list output (scratch only). With the Write tool, write the "Scratch evidence" feature from `<context>` to `$SCRATCH/f6-evidence.feature`. Never put it under `features/`. Run `npm run test:cucumber:profile -- --profile adapter "$SCRATCH/f6-evidence.feature" features/plugin/list.feature`. The expected result is `25 scenarios (25 passed)`: the 7 scratch scenarios and the 18 list scenarios. Compare the rows of the three path kinds with the catalog state `project-orphan-folded` and with the F6 output. Then classify:
    - The path kinds (`dir`, `file`, `git-folder`) list one `uatmp [user]` block with `hello` in scope project, then `hello` in scope user, and a tally of 2 successes. This is the F6 output and the documented fold (CMC-21, D-13-17). Record "list: intended, not a bug", and change no list file.
    - If any path-kind scenario fails, for example because the list shows one header for each scope or a row is missing, stop. Do not run Step 2 or Task 2. Report the actual table that the failing step printed: the fold no longer matches its own contract, and that defect needs its own plan.
    - The git kinds (`url`, `github`) list `uatmp [project]` and `uatmp [user]`. The ownership scenario shows that the project records and declares `uatmp` (D-MF-04). The last scratch scenario shows the browse picker's user row of `uatmp` listing `[installed] hello` twice.

    Step 2, the browse scenarios (RED). Append the two "Browse scenarios" from `<context>` at the end of `features/plugin/browse.feature`, after the last scenario, with one blank line between scenarios. Keep the titles, steps, and table alignment exactly as shown, and follow `.agents/skills/cucumber/rules/features.md`. Run `npm run test:cucumber:profile -- --profile adapter --name 'copy of a path marketplace' features/plugin/browse.feature`, and save its output to `$SCRATCH/browse-red.log`. Both scenarios must fail at the `the plugin picker shows the screen` step, and every earlier step must pass. The expected actual rows are: none for "Plugins in tools [project]", and `[installed] app | 1.0.0` with `[installed] lint | 2.0.0` for "Plugins in tools [user]". Record both actual tables for the SUMMARY. If either scenario passes, or fails at another step (an undefined step, or a Given that fails), remove the two scenarios, so that `features/plugin/browse.feature` again matches HEAD, then stop and report what you saw. A scenario that passes without the change proves nothing.

    Step 3, the classification. Draft the `## Classification` and `## Product question for list` sections of the SUMMARY from `<objective>`: the root cause, the verdict on each half of the coordinator's hypothesis, the list verdict with its evidence (the catalog state and its PR #271 sentence, the three list scenarios, the fixture), the browse verdict with the duplicate-row evidence of Step 1, the upstream finding, and Options A and B with the recommendation for B. Correct any statement that Step 1 or Step 2 disproved.

    Make no commit in this task. The scenarios are committed with the fix in Task 2, so the branch never holds a failing scenario.
  </action>
  <verify>
    <automated>: "${SCRATCH:?set SCRATCH to your scratchpad path}" && npm run test:cucumber:profile -- --profile adapter "$SCRATCH/f6-evidence.feature" features/plugin/list.feature && { npm run test:cucumber:profile -- --profile adapter --name 'copy of a path marketplace' features/plugin/browse.feature > "$SCRATCH/browse-red.log" 2>&1; grep -q '^2 scenarios (2 failed)$' "$SCRATCH/browse-red.log" && grep -Eq '^[0-9]+ steps \([0-9]+ passed, 2 failed\)$' "$SCRATCH/browse-red.log"; } && grep -q "^  Scenario: Choosing the project's copy of a path marketplace" features/plugin/browse.feature && grep -q "^  Scenario: Choosing the user's copy of a path marketplace" features/plugin/browse.feature && git diff --quiet HEAD -- extensions test docs</automated>
  </verify>
  <acceptance_criteria>
    - The reproduction run prints `25 scenarios (25 passed)`, and the classification records "list: intended, not a bug", with the path-kind rows that match the catalog state `project-orphan-folded`.
    - `$SCRATCH/browse-red.log` holds `2 scenarios (2 failed)`, and its steps line shows 2 failed steps and no undefined, skipped, or pending step. The SUMMARY draft records the two actual tables: none for the project row, and `[installed] app` with `[installed] lint` for the user row.
    - `grep -c "^  Scenario: Choosing the project's copy of a path marketplace that the user scope also added lists the plugins the project installed$" features/plugin/browse.feature` [HEAD=0 EXPECT>=1 @fdd99578]
    - `grep -c "^  Scenario: Choosing the user's copy of a path marketplace that the project also added lists only the plugins the user scope installed$" features/plugin/browse.feature` [HEAD=0 EXPECT>=1 @fdd99578]
    - `git diff --quiet HEAD -- extensions test docs` exits 0: this task changes no production code, test, or doc.
    - `git log -1 --format=%H` is the same as at the start of the task: this task makes no commit.
  </acceptance_criteria>
  <done>The F6 list output is reproduced and classified as the documented fold, with no list file changed. The two browse scenarios are in `features/plugin/browse.feature`, uncommitted, and both fail only at their screen step, with the actual rows recorded. Or the task stopped at a stop condition and the report says which one and what it saw.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Browse asks for the chosen row's own scope, then commit it with the scenarios and a CHANGELOG line</name>
  <files>extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts, features/plugin/browse.feature, CHANGELOG.md</files>
  <read_first>
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts (the header at lines 1-19, the `loadMarketplaceEntries` doc comment at lines 60-65, and `makePluginLoader` with its doc comment at lines 82-106)
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts (`PluginListPayloadOptions` at lines 157-185, and the scope filter at lines 761-775)
    - test/edge/handlers/plugin/browse.test.ts (the loader tests at lines 207, 650, and 721: each one seeds one scope, so a scoped request returns the same rows)
    - CHANGELOG.md (the `## [Unreleased]` section, read fresh: items 261207-tj7 and 261207-tj9 edit it)
    - .agents/skills/changelog/SKILL.md and .agents/skills/changelog/rules/entries.md
    - .agents/skills/typescript-style/rules/comments.md and .agents/skills/committing/SKILL.md
  </read_first>
  <behavior>
    - The project scenario passes: the screen "Plugins in tools [project]" lists `[available] app | 1.0.0` and `[installed] lint | 2.0.0`.
    - The user scenario passes: the screen "Plugins in tools [user]" lists `[installed] app | 1.0.0` and `[available] lint | 2.0.0`.
    - The ten earlier browse scenarios still pass. In the D-BG-1201 scenario, the installed row of the project row `extras [project]` still opens `uninstall fmt@extras --scope project`.
    - All 18 list scenarios pass unchanged, including the three CMC-21 fold scenarios: the unfiltered list keeps its fold.
    - `test/edge/handlers/plugin/browse.test.ts` passes unchanged, and `browse.ts` keeps 100% direct coverage.
  </behavior>
  <action>
    Step 1, the fix (CMC-21, SC-6, LST-05). In `makePluginLoader` in `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, add the property `scope: mp.scope` to the options object that the loader passes to `loadPluginListPayload`, right after `cwd`. Keep `marketplace: mp.name`, `mcpImplementation`, the `find` that matches the name and the scope, and the `?? []` default. The change adds no branch. Do not edit `list-flow.ts`: its `scope` option already exists, and `list --scope` and the LLM list tool already use it.

    Step 2, the doc comment of `makePluginLoader`. Rewrite the sentence that says how the loader chooses its block, so that the comment says the following. The loader asks `loadPluginListPayload` for the chosen marketplace in that row's own scope (SC-6 / LST-05). So the rows come from that scope's record and catalog alone, and they agree with the row's counts (D-BG-1201). They never include the project rows that the unfiltered list folds under a user header (D-13-17), because marketplaces render per scope on every surface except the plugin list (CMC-21). When no block matches, the loader returns no rows. Drop the old clause about a synthetic `(list)` failure: the loader has no such fallback. Keep the sentences about the browser projecting the rows and about MREC-03. Follow `.agents/skills/typescript-style/rules/comments.md`. Change no other comment. The file header at lines 1-19 stays as it is.

    Step 3, GREEN. Run `npm run test:cucumber:profile -- --profile adapter --name 'copy of a path marketplace' features/plugin/browse.feature`: both scenarios pass. Then run the task's `<verify>` command: all of `features/plugin/browse.feature` and `features/plugin/list.feature` under the adapter profile (`30 scenarios (30 passed)`; the builtin profile runs neither file, because neither has an MCP tag), the browse unit test with the isolated home, direct coverage of `browse.ts`, and `npm run check:features`. Record each result.

    Step 4, the CHANGELOG line. Read `CHANGELOG.md` again now. Under `## [Unreleased]`, the first bullet is this branch's reset entry, with indented sub-bullets. Add one sub-bullet at the end of that list of sub-bullets, indented two spaces like the others. Keep every sub-bullet that is already there, including the ones that items 261207-tj7 and 261207-tj9 added. Follow `.agents/skills/changelog/SKILL.md` and its `rules/entries.md`, with the `simple-english` skill in Plain mode and the `humanizer` skill: one sentence of 25 words or fewer, which says what the reader sees, with no PR number. A draft to start from: "`/claude:plugin browse` now lists each scope's own plugins under that scope's row of a marketplace that both scopes added from the same local path."

    Step 5, commit. Write the message to a file in `$SCRATCH`. Run `SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts features/plugin/browse.feature CHANGELOG.md`, and look at any change that a fixer made. Then run `git add -- extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts features/plugin/browse.feature CHANGELOG.md` and `git commit -F <message file>`. Use the title `fix(browse): list each scope's own plugins under its marketplace`. In the body (lines of 80 characters or fewer), say that the picker asked for the list of both scopes, and that for a path marketplace both scopes record, the list's orphan fold moved the project's plugins under the user's row and left the project's row empty. Say that the loader now asks for the chosen row's own scope, as `list --scope` does (LST-05), and that the unfiltered list keeps its fold (CMC-21, D-13-17). The commit hook runs `npm run check:commit`, because `browse.ts` and `browse.feature` are build inputs: the static checks, the unpaired unit tests, and direct coverage of the staged pair. Record its result.
  </action>
  <verify>
    <automated>npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature features/plugin/list.feature && node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/browse.test.ts && npm run test:coverage:direct -- extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts && npm run check:features && grep -q 'scope: mp.scope' extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts && ! grep -q 'first block' extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts</automated>
  </verify>
  <acceptance_criteria>
    - `grep -c 'scope: mp.scope' extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts` [HEAD=0 EXPECT>=1 @fdd99578]
    - `grep -c 'LST-05' extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts` [HEAD=0 EXPECT>=1 @fdd99578]
    - `grep -c 'first block' extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts` [HEAD=1 EXPECT==0 @fdd99578]: the comment no longer claims a fallback that the code lacks.
    - `awk '/^## \[Unreleased\]/{f=1;next} /^## \[/{f=0} f' CHANGELOG.md | grep -c '/claude:plugin browse'` [HEAD=0 EXPECT>=1 @fdd99578]
    - The cucumber run prints `30 scenarios (30 passed)`. Its 18 list scenarios include the three CMC-21 scenarios that pin the fold, so the unfiltered list still folds. The browse unit test passes, direct coverage of `browse.ts` is 100%, and `npm run check:features` passes.
    - `git show --name-only --format= HEAD` prints exactly three lines, in this order: `CHANGELOG.md`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, and `features/plugin/browse.feature`. So the commit changes no list file, catalog state, or fixture.
    - The commit hook (`npm run check:commit`) passed on the commit, with no `--no-verify`.
  </acceptance_criteria>
  <done>Browse lists each scope's own plugins under that scope's row. The two scenarios that failed in Task 1 pass, every browse and list scenario passes, and one commit holds the fix, its scenarios, and the CHANGELOG line, with a passing hook. No list file changed.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| browse plugin rows to the action handlers | A row's scope becomes the `--scope` of the uninstall, enable, disable, or info action that the user starts from it. A row of the wrong scope makes the action change the other scope. |
| test and scenario runs to the developer's real Pi home | Install and uninstall write a scope's files. A test that escapes the sandbox can change the developer's real `~/.pi/agent` state. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261207-tja-01 | Tampering | `edge/handlers/plugin/browse.ts` loader and the `pluginsByName` map of `edge/browser/plugin-browser.ts` | medium | mitigate | Before the fix, the user's row of a path marketplace that both scopes record lists the project's plugins. When both scopes installed one plugin, it lists two rows of that name, and both open the user's actions. The fix passes `scope: mp.scope`, so each screen lists one scope's records, with at most one row for each plugin name, and each action takes the scope of its row. The two scenarios assert the whole row set of both screens. |
| T-261207-tja-02 | Information disclosure | browse plugin rows | low | accept | The fix adds no field, path, or text to a row. It only chooses which scope's rows a screen lists. |
| T-261207-tja-03 | Tampering | test and scenario runs against the real `~/.pi/agent` | medium | mitigate | The cucumber world runs Pi in a sandbox home. The unit test runs with `--import "$PWD/scripts/isolated-pi-home.mjs"`, and the coverage script adds that import itself. Nobody runs `pi` or a `/claude:plugin` command outside the sandbox, and the scratch feature stays in the executor's scratchpad. |
| T-261207-tja-SC | Tampering | npm/pip/cargo installs | low | accept | The plan installs no package and changes no dependency file. The cucumber npm script runs `scripts/install-test-peers.mjs`, which installs only the declared optional peers at their floors into `node_modules/.cache/optional-peers`, as every cucumber run does, and does nothing when that cache is warm. |
</threat_model>

<verification>
1. Task 1 recorded the reproduction run (`25 scenarios (25 passed)`) and the RED run (`2 scenarios (2 failed)`, each at its screen step), with the actual tables.
2. Task 2's `<verify>` command passed: `features/plugin/browse.feature` and `features/plugin/list.feature` (30 scenarios under the adapter profile), the browse unit test, direct coverage of `browse.ts`, and `npm run check:features`.
3. Every gate of both tasks has its EXPECT value.
4. The one commit passed its `check:commit` hook.
5. Gate that this plan does not claim: the item commits build inputs, so after its worktree merges, `npm run check` runs once on the combined tree in the main checkout (`.agents/skills/local-verification/rules/gates.md`). Record its exit status in the SUMMARY once it is known.
</verification>

<success_criteria>
- The SUMMARY states the root cause, the verdict on each half of the hypothesis, the verdict for `list` (intended) and for `browse` (a bug), the upstream finding, and the product question with Options A and B and the recommendation for B.
- In browse, each scope's row of a path marketplace that both scopes record lists that scope's own plugins. The two new scenarios failed before the fix and pass after it.
- No list file, catalog state, or catalog fixture changed, and `features/plugin/list.feature` passes unchanged.
- One commit holds exactly the three files, and its hook passed.
</success_criteria>

<output>
Create `.planning/quick/261207-tja-fix-list-grouping-bug-claude-plugin-list-can-show-a-project/261207-tja-SUMMARY.md` when done. Include:

- `## Classification`: the root cause, the verdict on each half of the hypothesis, the list verdict and its evidence, the browse verdict with the duplicate-row evidence, and the upstream finding.
- `## Product question for list`: Options A and B, the recommendation (B), and the files that Option B touches, so that the coordinator can put the question to the user.
- `## RED` and `## GREEN`: the commands, the tallies, and the actual tables of the RED run.
- The commit hash, its title, and its hook result.
- If a stop condition ended the run: which one, and what the failing step printed.

The SUMMARY must contain a `## Threat Flags` section, even when the answer is "None -- no security-relevant surface outside the plan's `<threat_model>` was introduced."
</output>
