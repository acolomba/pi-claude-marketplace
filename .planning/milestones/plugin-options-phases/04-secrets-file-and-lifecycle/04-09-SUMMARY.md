---
phase: 04-secrets-file-and-lifecycle
plan: 09
subsystem: plugin-options
tags: [userConfig, secrets, documentation, decisions, containment, changelog]
requires:
  - "the secrets file, its save, and the deletion with the last uninstall, from plans 04-01 to 04-08"
provides:
  - "The parts Secrets, Where a typed secret can stay, Write a secret by hand, and When saved options go away in docs/env-vars.md"
  - "Eight catalog states for saved options that are deleted, kept, or saved in part"
  - "The rows D-PO4-01 to D-PO4-07, and the user's claude-plugins.secrets.json in the containment rule"
  - "The part Option Deletion Path in the architecture map"
affects: [secrets for MCP servers, secret prompts, documentation]
actuals:
  tokens: 102540
  tasks: 3
  commits: 4
plan_head_before: 83b243e372c0b14b5d793aef30dd618d8a04424c
plan_head_after: b58b7e61f4b6ed699a3161c7c53cd8dc6fc64916
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - .agents/skills/claude-tui-alignment/references/pi-differences.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/CONCERNS.md
    - .planning/codebase/CONVENTIONS.md
    - .planning/codebase/INTEGRATIONS.md
    - .planning/codebase/STACK.md
    - .planning/codebase/STRUCTURE.md
    - AGENTS.md
    - CHANGELOG.md
    - docs/agents-compatibility.md
    - docs/dependency-resolution.md
    - docs/env-vars.md
    - docs/hooks-compatibility.md
    - docs/json-output.md
    - docs/mcp-compatibility.md
    - docs/output-catalog.md
    - docs/skills-commands-compatibility.md
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
    - test/architecture/catalog-uat/fixtures/marketplace-remove.ts
    - test/architecture/catalog-uat/fixtures/plugin-configure.ts
    - test/architecture/catalog-uat/fixtures/plugin-install.ts
    - test/architecture/catalog-uat/fixtures/plugin-prune.ts
    - test/architecture/catalog-uat/fixtures/plugin-uninstall.ts
key-decisions:
  - "The documents show the way by hand as the safe one, and no shell line holds a secret or a stand-in for one"
  - "The containment rule names one new file, in the same words in AGENTS.md and PROJECT.md (D-PO4-01)"
requirements-completed: []
duration: 25min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 09: Documents and Decisions on Secrets Summary

**The documents say where a plugin's secrets are, who gets them, where a typed one can stay, and which command deletes them. The decision log, the containment rule, and the code maps say the same.**

## Accomplishments

- `docs/env-vars.md` has the parts on secrets, on a typed secret, on the way by hand, and on the end of saved options. The hook, MCP, skill, agent, and dependency documents no longer say that a sensitive option has no place.
- The output catalog has eight new states. Each fixture takes its sentences from the functions of the code. The pinned numbers are now 403 states, 422 presented rows, and 79,783 bytes.
- `docs/json-output.md` says which lines a removal puts into `advisories`. The changelog entry on `configure` has three more bullets.
- `.planning/PROJECT.md` has seven new rows, and 14 older rows name the decision that amends them, with the date. The containment rule names the user scope's `claude-plugins.secrets.json`. One line of `AGENTS.md` changed.
- Six code maps describe the secrets file, its writer, the two writes of a save, and the deletion.

## Task Commits

1. **Task 1: the documents on secrets and on the end of saved options** - `dc5adc4` (docs)
2. **Task 2: the catalog, the JSON reference, and the changelog** - `202921f` (docs)
3. **Task 3: the decision rows, the containment rule, and the code maps** - `7a426e6` (docs)
4. **A correction to Task 2: which held lock leaves options behind** - `b58b7e6` (docs)

## Checks

| Check | Result |
|-------|--------|
| `test/architecture/**/*.test.ts` | 1130 passed, on the tree of `b58b7e6` |
| Commit hook `npm run check:commit`, commits `202921f` and `b58b7e6` | passed |
| `pre-commit run --files` over every changed file (npm check skipped) | passed |
| ESLint over the project, one worker | exit 0 |
| `npx tsc --noEmit` | exit 0 |
| The `grep` checks that the plan gives for Task 1 and Task 3 | passed |
| Each `features/...feature:line` in `docs/*.md`, against the tree before this phase | none moved |
| Each `file#anchor` link in `docs/*.md` | resolves |

The scripts for the last two rows were thrown away. Not run: `npm run check`, `npm run check:merge`, and any cucumber profile, because the plan leaves them to the gates after the merge. This plan changes no source and no feature file.

## Deviations from Plan

1. **The documents follow the code where the plan was older.** A `marketplace remove` also deletes the options of a plugin that it takes out of the config, also of one that was never installed. The secrets file as a link is read and not written. An empty secret is refused. While the secrets file cannot be read, an option that is not declared sensitive uses its other value or its default.
2. **`docs/env-vars.md` has a part of its own on the way by hand**, "Write a secret by hand". It says that an empty new file counts as unreadable.
3. **The catalog says more than the eight states.** It corrects the sentences that named only `claude-plugins.json`, and the part on lock failures now covers a deletion that meets a held lock.
4. **One more commit.** The first text on that held lock did not separate the scopes. A held lock of the user scope stops an uninstall there before it removes anything.
5. **The changelog sentence on a fixed text moved.** It stood in the bullet on required options and now stands in the bullet on who gets a sensitive option.

The commits change only files of the plan's list. `package-lock.json` showed as modified when the worktree was made. It was put back, and no commit holds it.

## Questionable decisions

1. **The documents say that the mode has no effect on Windows, and that nobody tested it.** Why: D-PO4-01 asks for the sentence, and no test runs there. The alternative is no word on Windows. A change is one sentence.
2. **The way by hand is the safe one until a form exists.** The user has to edit JSON and set the mode. From the plan. The alternative recommends `configure` with a warning. A change is the order of two parts.
3. **The documents say that no step starts a server that names a secret in this release.** From the plan. The phase that gives secrets to servers has to correct these sentences. The alternative says nothing, and the user tries `configure` in vain.
4. **The changelog says "waits" for such a server, "also after you set it".** The user learns the limit from the release notes. The alternative leaves the limit to the documents. A change is one sentence.
5. **The row of D-PO-01 says that MCP servers wait, and names D-PO-04 for the adapter only.** D-PO-04 says nothing on Pi's built-in MCP. A change is one clause.
6. **D-PO4-07 states a known limit.** The values of a plugin that `apply` uninstalled stay until the user deletes the entry by hand. The alternative is a command that deletes the entry of a plugin with no record. That is new behavior.
7. **The `tokens` number counts reformatted tables.** One changed cell in `pi-differences.md` changes each line of its table. The count is the size of the diff divided by four, as the scale asks.

## For the next plans

- `docs/prd/` rows TC-6 and TC-10 do not name `configure`. The plan says not to edit that folder.
- The changelog entry still has no pull request number.
- When MCP servers get secrets, correct: `docs/env-vars.md` ("Secrets"), `docs/mcp-compatibility.md` (the part on held-back servers), the catalog states with the reason `secret`, the changelog bullet, the row D-PO4-04, and "Option Values" in `ARCHITECTURE.md`.
- When a form with a masked field exists, it takes the place of "Write a secret by hand" as the safe way.
- `README.md` and `README.es.md` say nothing on secrets yet (OPTDOC-01).
- STATE.md, ROADMAP.md, and REQUIREMENTS.md have no change from this plan.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-04-28 has the parts on a typed secret and on the way by hand, and no shell line in the documents holds a secret. T-04-29 has a containment rule with one new file of one scope, the same in both places.

## Self-Check: PASSED

The four commits are ancestors of `HEAD`, and every changed file exists.
