---
phase: 07-documentation
reviewed: 2026-12-07T22:06:11Z
depth: standard
files_reviewed: 22
files_reviewed_list:
  - .agents/skills/cucumber/rules/layout.md
  - .agents/skills/cucumber/rules/world-and-stand-ins.md
  - .planning/PROJECT.md
  - .planning/codebase/ARCHITECTURE.md
  - .planning/codebase/CONCERNS.md
  - .planning/codebase/CONVENTIONS.md
  - .planning/codebase/INTEGRATIONS.md
  - .planning/codebase/STACK.md
  - .planning/codebase/STRUCTURE.md
  - .planning/codebase/TESTING.md
  - AGENTS.md
  - CHANGELOG.md
  - README.es.md
  - README.md
  - docs/env-vars.md
  - docs/hooks-compatibility.md
  - docs/mcp-compatibility.md
  - docs/messaging-style-guide.md
  - docs/output-catalog.md
  - docs/prd/pi-claude-marketplace-prd.md
  - docs/skills-commands-compatibility.md
  - docs/workflows-compatibility.md
findings:
  critical: 2
  warning: 6
  info: 6
  total: 14
  necessity: 0
status: issues_found
---

# Phase 7: Code Review Report

**Reviewed:** 2026-12-07T22:06:11Z
**Depth:** standard
**Files Reviewed:** 22
**Status:** issues_found

## Summary

Scope: `git diff 7cd2e8ca HEAD -- README.md README.es.md CHANGELOG.md AGENTS.md docs .agents .planning/PROJECT.md .planning/codebase`. All 22 files are documents. I checked each claim against the code: `orchestrators/reset/{reset,sweep,sweep-removals,reset.messaging}.ts`, `orchestrators/reset/legacy/*`, `edge/state-generation-gate.ts`, `edge/handlers/plugin/{reset,install}.ts`, `orchestrators/state-generation.ts`, `shared/state-generation-remedy.ts`, `shared/notification-grammar.ts`, `persistence/{state-io,config-io}.ts`, `bridges/mcp/{stage,collision-slots}.ts`, `orchestrators/reconcile/apply.ts`, `eslint.config.js`, `rule-packs/architecture.json`, and the reset and state-generation feature files.

What checks out:

- The CHANGELOG warning text matches `notification-grammar.ts:1492` with `stateGenerationRemedy("3", "user")`.
- The exempt commands (reset, help, reload) match `EXEMPT_COMMAND_IDS` in `edge/state-generation-gate.ts:21-26`.
- The scope order (project, then user), the `--keep-data` behavior (`clearExtensionRoot` keeps `data/` and always keeps `data/_shared`), the rule that reset never changes an existing config, the config write from the records, and `Reset: nothing to change.` all match the code.
- The README and README.es.md changes are parallel. Their code blocks, commands, and flags are identical.
- The Recovery model, Network policy, and Containment lines of AGENTS.md and PROJECT.md are byte-identical. Both Output channel lines say the same thing, and `shared/debug-log.ts:34` is the only `console.*` call in the extension.
- No document says that the `CLAUDE_PROJECT_DIR` marker-tail guard is gone. `PARTIAL_MARKER_TAIL` is still in `shared/session-env.ts:97`.
- `.planning/codebase/*.md` names no module, rule, or exemption from `LEGACY_MODULES`, `LEGACY_NAMES`, `LEGACY_TEXTS`, or the old `migrate-console-warn-only` rule. Every module path that the phase added there exists.
- A heading-slug check found no broken link or anchor in any reviewed file. Every `../README.md#upgrading` link resolves.

The defects:

- Two Critical claims in the README pair. The README says a config entry can name a version, and no config field does that. Its upgrade guidance for a second project also leads to a bare `reset`, which deletes the user scope's plugin data again.
- Several statements say that staging never reads `mcp.json`. The MCP collision check still reads it.
- The PRD still says that `reload` is refused.
- The output catalog has no entries for the new command or for its two notices.
- The codebase map calls every name on the fence lists "removed", but the lists include live reset modules.

## Critical Issues

### CR-01: The README says a config entry can name a plugin version. No config field does.

**File:** `README.md:572`, `README.es.md:572`
**Issue:** "A plugin installs at the marketplace's current version, unless its config entry names a version." (Spanish: "salvo que su entrada en la configuración indique una versión"). The config schema has no version field. `PLUGIN_CONFIG_ENTRY_SCHEMA` in `persistence/config-io.ts:55-57` holds only `enabled`, and its comment says "No `version` field per D-06 -- versions are a machine fact owned by `state.json`". The schema is lenient (D-09), so a `"version": "1.0.0"` that a user adds after reading this passage passes validation, and the rebuild ignores it without a message. Reset then installs a version that the user did not ask for. RST-03's "unless its declaration pins it" means a pin in the marketplace entry, which `features/plugin/reset.feature:97` ("Reset installs a pinned git plugin at the commit its marketplace entry pins") proves.
**Fix:**

```markdown
A plugin installs at the version that its marketplace offers now. A plugin whose marketplace entry pins a commit installs at that commit.
```

Make the same change in `README.es.md:572`: "Un complemento se instala en la versión que ofrece ahora su mercado. Un complemento cuya entrada en el mercado fija un commit se instala en ese commit."

### CR-02: The README's guidance for a second project leads to a bare `reset`, which deletes the user scope's plugin data again

**File:** `README.md:102-113`, `README.es.md:102-113` (same passage in `CHANGELOG.md:5`)
**Issue:** The upgrade step shows a bare `/claude:plugin reset`. Then it says: "Any other project shows its own warning until you run reset in that project." Line 111 says that reset deletes plugin data, but in the singular ("every plugin in the scope"). With no `--scope`, `createResetScopes` runs `["project", "user"]` (`orchestrators/reset/reset.ts:323`). `sweepLocked` sweeps a scope whatever its generation (`orchestrators/reset/sweep.ts:139-195`). It calls `clearExtensionRoot(locations, keepData)`, which deletes every plugin's data directory except `_shared` (`sweep-removals.ts:83-104`). So a user who follows the README in a second project clears the user scope a second time. That deletes the user-scope plugin data again and fetches the user-scope clones again, although the user scope is already current. The refusal and warning texts name `--scope project` (`shared/state-generation-remedy.ts:33-37`), but the README does not.
**Fix:** In both READMEs, name the scope for the other projects, and say that a bare reset covers both scopes:

```markdown
Reset deletes the data directory of every plugin in each scope that it resets. With no `--scope`, that is the project scope and the user scope. Keep the plugin data with `--keep-data`.

The project scope belongs to one project. Any other project shows its own warning until you run `/claude:plugin reset --scope project` in that project.
```

## Warnings

### WR-01: The `--partial` remedy has no `--scope`, so a failed project-scope plugin is installed in the user scope

**File:** `README.md:572`, `README.es.md:572`, `docs/env-vars.md:252`, `docs/hooks-compatibility.md:300`
**Issue:** Each passage tells the user to run `/claude:plugin install --partial <plugin>@<marketplace>` after a reset that could not install a plugin. `install` defaults to the user scope: `scope: flagged.scope ?? "user"` (`edge/handlers/plugin/install.ts:90`). For a plugin that failed in the project scope, the command as written installs it in the user scope and writes the user config. The project declaration then stays unsatisfied.
**Fix:** Write `/claude:plugin install --partial <plugin>@<marketplace> --scope <scope>` and add "with the scope that the failed row names". Make the same change in the Spanish copy.

### WR-02: Some documents say that install, update, and uninstall never read `mcp.json`. The MCP collision check does.

**File:** `docs/prd/pi-claude-marketplace-prd.md:492` (MC-10), `docs/output-catalog.md:5432`
**Issue:**

- MC-10 says: "No other command writes `mcp.json`, and install, update, and uninstall MUST NOT read it (RMV-03)."
- The catalog says: "no staging command reads the scope's `mcp.json` (RMV-03)."

Staging does read it. `assertNoMcpCollisions` in `bridges/mcp/stage.ts:181-186` calls `walkMcpSources`, which reads `<agentDir>/mcp.json` and `<cwd>/.pi/mcp.json` (`bridges/mcp/collision-slots.ts:93,101`). PROJECT.md D-NBC-08 records this read too: "The MCP collision check and the built-in MCP status of `info` still read it". A contributor who enforces MC-10 as written would remove a working collision check.
**Fix:** Change MC-10 to: "No other command writes `mcp.json`. Install, update, and uninstall no longer read the entries that this extension marked there (RMV-03). The MCP collision check still reads the file as a foreign source (D-NBC-08)." In the catalog, give the true reason: the collision walk ignores a `mcp.json` that is not valid, and only `mcp-adapter.json` is rewritten.

### WR-03: PRD ST-1 leaves `reload` off the list of exempt commands

**File:** `docs/prd/pi-claude-marketplace-prd.md:642`
**Issue:** "every command except `reset` and `help` refuses it (GEN-02, GEN-03)". The gate also exempts `plugin reload` (`edge/state-generation-gate.ts:21-26`). `features/plugin/state-generation.feature` runs `/claude:plugin reload` in a scope of another generation and gets `reload-started`. The README, the CHANGELOG, AGENTS-adjacent ARCHITECTURE.md, PROJECT.md D-NBC-10, and `docs/hooks-compatibility.md:121` all say "reset, help, and reload".
**Fix:** "every command except `reset`, `help` (plugin and marketplace), and `reload` refuses it (GEN-02, GEN-03)."

### WR-04: The output catalog has no entries for `/claude:plugin reset` or the two generation notices

**File:** `docs/output-catalog.md` (whole file; command sections at lines 205-5158, out-of-band notices at line 5351)
**Issue:** The catalog says that it holds "Per-command rendered output for each user-visible state". The phase removed the sections of the migrations that the milestone deleted, but it added nothing for the surfaces that replaced them:

- There is no `/claude:plugin reset` section, neither for the `Reset` cascade (`reset.messaging.ts`, terminal form in `features/plugin/reset.feature:349-361`) nor for `Reset: nothing to change.` (`notification-grammar.ts:920`).
- There is no entry for `state-generation-skipped` (`notification-grammar.ts:1488-1494`).
- There is no entry for `state-generation-refused` (`notification-grammar.ts:1436-1439`), in either of its two remedy forms (an earlier release, or a newer or unknown release).

`grep -n -i reset docs/output-catalog.md` returns only three passing mentions.
**Fix:** Add a `## /claude:plugin reset` section, modeled on the `/claude:plugin apply` section at line 4004, with the cascade and the empty form. Add the warning and the refusal to Out-of-band notifications, with both remedy texts. Copy the byte forms from the terminal scenarios in `features/plugin/state-generation.feature` and `state-generation-refusal.feature`.

### WR-05: The codebase map calls every entry on the fence lists "removed", but the lists also name live reset code

**File:** `.planning/codebase/ARCHITECTURE.md:247`, `.planning/codebase/STACK.md:46`, `.planning/codebase/STRUCTURE.md:62`
**Issue:**

- ARCHITECTURE.md and STACK.md say that the rule fails "at the line of a removed legacy name (`LEGACY_NAMES`) ... or a removed module path (`LEGACY_MODULES`)". But `LEGACY_MODULES` lists `extensions/pi-claude-marketplace/orchestrators/reset/legacy/workflow-project-key` (`eslint.config.js:158`), which is a live module that `reset/legacy/former-workflows.ts:18` imports. `LEGACY_NAMES` lists `workflowProjectKey`, `formerWorkflowsSavedDir`, and `formerWorkflowArtifactPath` (`eslint.config.js:137-140`), and `former-workflows.ts` and `workflow-project-key.ts` define and use all three.
- STRUCTURE.md calls `reset/legacy/*.ts` "the only files the legacy fence admits". But `eslint.config.js:812-825` also exempts seven tests.

A contributor who reads "removed" will not expect lint to fail when `reset/sweep.ts` imports `workflow-project-key.ts` directly.
**Fix:** Write "a legacy name", "a legacy module path (a removed module, or a reset legacy module that only `reset/legacy/` may import)". In STRUCTURE.md, write "the only production files the legacy fence admits, beside the reset tests that `eslint.config.js` lists".

### WR-06: The Containment line contradicts itself and leaves out a file that reset writes

**File:** `AGENTS.md:61`, `.planning/PROJECT.md:2044` (and NFR-10 in `docs/prd/pi-claude-marketplace-prd.md`)
**Issue:** The line begins "Refuse to write outside" four roots. It then names a write and a removal outside them:

- the workflow envelopes in the engine's user `saved/` directory, and in `<scopeRoot>/workflows/saved/`;
- the RST-05 removal that this phase added, in the engine's former `projects/<key>/saved/` directory.

It ends: "the extension itself still writes nothing outside these roots (D-SG-03)". It also leaves out `<scopeRoot>/claude-plugins.json`, which the reset sweep writes (`orchestrators/reset/sweep.ts:233` `saveConfig(locations.baseConfigJsonPath, ...)`), as `install`, `enable`, `disable`, and `autoapply` already do. This line is a published constraint (NFR-10, amended by D-NBC-08), so it must list every write root.
**Fix:** List the config files and the workflow directories as write roots. Limit the closing clause to "apart from the files that the user's own git and ssh setup writes". Make the same change in AGENTS.md and PROJECT.md, so they stay identical.

## Info

### IN-01: The CHANGELOG quotes one warning text as if every user scope shows it

**File:** `CHANGELOG.md:7`
**Issue:** "For the user scope, it reads `user scope skipped: ... (schema version 3). Run /claude:plugin reset --scope user to rebuild it.`". The version is `none`, `1`, `2`, or `3`, depending on the earlier release (`shared/state-generation-remedy.ts:20`). A newer or unknown release gets a different remedy. Pi's terminal also puts `Warning: ` before the text (`state-generation.feature`, the terminal scenario).
**Fix:** "For example, after release 0.23.0 the user-scope warning reads `...`."

### IN-02: The CHANGELOG entry breaks the `changelog` skill's rules

**File:** `CHANGELOG.md:5-18`
**Issue:**

- Several sub-bullets have more than one sentence. Line 7 has three. `rules/entries.md` says: "Write one sentence. Add a second only if the reader must do something."
- The `Internal:` sub-bullet (line 18) describes internals, which the rule keeps out ("Put rationale, internals ... never here").
- The lead bullet has no `(#N)`. Add it when the PR opens.

**Fix:** Split or trim the sub-bullets to one sentence each. Drop the internal sub-bullet. Add the PR number.

### IN-03: The README says "as `apply` does" without its two differences from `apply`

**File:** `README.md:572-576`, `README.es.md:572-576`
**Issue:** Reset differs from `apply` in two cases that the passage leaves out:

- A bare entry whose manifest says `defaultEnabled: false` installs enabled under reset, with no config stamp (`orchestrators/reconcile/apply.ts:613`, `features/plugin/reset.feature:215`). `apply` installs it disabled and stamps the config.
- An invalid config layer, or a layer gap, makes reset remove nothing and report only the config (`sweep.ts:131-133,161-163`, `reset-recovery.feature:88`). The README says only "If reset cannot read the records, it changes nothing".

**Fix:** Add one sentence for each case.

### IN-04: The reset path in ARCHITECTURE.md always takes the lock, but the code does not

**File:** `.planning/codebase/ARCHITECTURE.md:190`
**Issue:** "Then it takes the scope lock (`retries: 0`)...". When a scope has no extension root, the sweep runs `sweepWithoutRoot` with no lock. It removes only the marked `mcp-adapter.json` and `mcp.json` entries and the agent files (`sweep.ts:101-103,113-133`). PROJECT.md D-NBC-05 describes this branch, but the map does not.
**Fix:** Add: "A scope with no extension root has no lock to take. It removes only the marked MCP entries and the agent files, unlocked."

### IN-05: STACK.md says the fence applies "everywhere"

**File:** `.planning/codebase/STACK.md:46`
**Issue:** "It applies everywhere except in reset's legacy readers...". The rule's `files` are `extensions/**/*.ts`, `test/**/*.ts`, `features/**/*.ts`, and `scripts/**/*.mjs` (`eslint.config.js:803`). CONVENTIONS.md:55 says so correctly.
**Fix:** Name the four globs, as CONVENTIONS.md does.

### IN-06: "50 ms later each time" misdescribes Node's retry delay

**File:** `.agents/skills/cucumber/rules/world-and-stand-ins.md:22`
**Issue:** `RESET_REMOVAL` sets `maxRetries: 10, retryDelay: 50` (`features/support/pi-process.ts:112`). Node's `fs.rm` waits `retryDelay` ms longer on each retry (a linear backoff), not a fixed 50 ms.
**Fix:** "tries again up to 10 times, and waits 50 ms longer before each try."

---

_Reviewed: 2026-12-07T22:06:11Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Fixes

Fixed: 13. Skipped: 1.

| Finding | Status | Commit | Note |
| ------- | ------ | ------ | ---- |
| CR-01 | fixed | `95ac41b9` | Both READMEs: a plugin installs at the version that its marketplace lists now, or from the branch, tag, or commit that its marketplace entry pins. |
| CR-02 | fixed | `95ac41b9`, `8f38b9ed` | Both READMEs: a bare reset runs on both scopes. Each other project runs `/claude:plugin reset --scope project`, because a bare reset runs on the user scope again and deletes its plugin data unless `--keep-data`. The CHANGELOG entry says the same. |
| WR-01 | fixed | `95ac41b9`, `b3055b48` | Every `install --partial` step after a reset names `--scope <scope>`, the scope of the failed row: both READMEs, `docs/env-vars.md`, `docs/hooks-compatibility.md`. |
| WR-02 | fixed | `f897658b` | PRD MC-10 and the AFILE-02 text of the output catalog: only `reset` writes `mcp.json`. The MCP collision check of staging reads it for the user's own servers and skips a file that is not valid. `info` reads it for the built-in MCP status. |
| WR-03 | fixed | `7a4c609b` | PRD ST-1 lists `reset`, `help` (plugin and marketplace), and `reload` as exempt. |
| WR-04 | skipped | | Adding catalog sections for reset and the state-generation texts needs contract tests; deferred. |
| WR-05 | fixed | `c78d3349` | ARCHITECTURE.md and STACK.md describe the fence lists as legacy names that only reset's legacy readers and the listed tests may use, some of them live reset code. STRUCTURE.md names the exempt tests. |
| WR-06 | fixed | `9db538ff` | AGENTS.md and PROJECT.md carry one identical Containment line that lists the config files and the workflow directories as write roots and names the RST-05 removal as the one removal outside them. |
| IN-01 | fixed | `8f38b9ed` | The CHANGELOG quotes the warning with its `Warning: ` prefix, as the example for a user scope that release 0.23.0 wrote. |
| IN-02 | fixed | `8f38b9ed` | One sentence per sub-bullet, the internal sub-bullet removed. The PR number waits for the PR step. |
| IN-03 | fixed | `95ac41b9` | Both READMEs name the bare-entry `defaultEnabled: false` difference from `apply` and the invalid-config or layer-gap case. |
| IN-04 | fixed | `c78d3349` | ARCHITECTURE.md: a scope with no extension root takes no lock and removes only the marked MCP entries and the agent files. |
| IN-05 | fixed | `c78d3349` | STACK.md names the four trees, as CONVENTIONS.md does. |
| IN-06 | fixed | `fc49fad3` | The cucumber rule says that each retry waits 50 ms longer. |
