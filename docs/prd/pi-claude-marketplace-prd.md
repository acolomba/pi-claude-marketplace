# Product Requirements Document: pi-claude-marketplace

**Document version:** 1.0 (derived from the existing implementation) **Status:** Reference for designing a successor architecture **Audience:** Architects, engineers, and product owners building the next iteration

______________________________________________________________________

## Table of Contents

- [Product Requirements Document: pi-claude-marketplace](#product-requirements-document-pi-claude-marketplace)
  - [Table of Contents](#table-of-contents)
  - [1. Overview & Purpose](#1-overview--purpose)
    - [Goals](#goals)
    - [Non-goals (V1)](#non-goals-v1)
  - [2. Personas, Goals, and Use Cases](#2-personas-goals-and-use-cases)
  - [3. Glossary](#3-glossary)
  - [4. System Context](#4-system-context)
  - [5. Functional Requirements -- Vertical (Per Feature)](#5-functional-requirements----vertical-per-feature)
    - [5.1 Marketplace Lifecycle](#51-marketplace-lifecycle)
      - [5.1.1 `marketplace add <source> [--scope user|project]`](#511-marketplace-add-source---scope-userproject)
      - [5.1.2 `marketplace remove <name> [--scope user|project]` (alias `rm`)](#512-marketplace-remove-name---scope-userproject-alias-rm)
      - [5.1.3 `marketplace list [--scope user|project]`](#513-marketplace-list---scope-userproject)
      - [5.1.4 `marketplace update [<name>] [--scope user|project]`](#514-marketplace-update-name---scope-userproject)
      - [5.1.5 `marketplace autoupdate [<name>]` and `marketplace noautoupdate [<name>]`](#515-marketplace-autoupdate-name-and-marketplace-noautoupdate-name)
    - [5.2 Plugin Lifecycle](#52-plugin-lifecycle)
      - [5.2.1 `install <plugin>@<marketplace> [--scope user|project] [--map-model]`](#521-install-pluginmarketplace---scope-userproject---map-model)
      - [5.2.2 `uninstall <plugin>@<marketplace> [--scope user|project]`](#522-uninstall-pluginmarketplace---scope-userproject)
      - [5.2.3 `update [<plugin>@<marketplace> | @<marketplace>] [--scope user|project] [--map-model]`](#523-update-pluginmarketplace--marketplace---scope-userproject---map-model)
    - [5.3 Listing & Inspection](#53-listing--inspection)
      - [5.3.1 `list [<marketplace>] [--installed] [--available] [--unavailable] [--scope user|project]`](#531-list-marketplace---installed---available---unavailable---scope-userproject)
    - [5.4 Autoupdate & Update Cascade](#54-autoupdate--update-cascade)
    - [5.5 Skills Bridge (Pi resources)](#55-skills-bridge-pi-resources)
    - [5.6 Commands Bridge (Pi prompt templates)](#56-commands-bridge-pi-prompt-templates)
    - [5.7 Agents Bridge (pi-subagents soft dependency)](#57-agents-bridge-pi-subagents-soft-dependency)
    - [5.8 MCP Servers Bridge (pi-mcp-adapter soft dependency)](#58-mcp-servers-bridge-pi-mcp-adapter-soft-dependency)
  - [6. Functional Requirements -- Horizontal (Cross-cutting)](#6-functional-requirements----horizontal-cross-cutting)
    - [6.1 Source Parsing & Validation](#61-source-parsing--validation)
    - [6.2 Scopes & Resolution](#62-scopes--resolution)
      - [6.2.1 Scope-aware Marketplace/Plugin Rules](#621-scope-aware-marketplaceplugin-rules)
    - [6.3 Manifest Schema & Strict Mode](#63-manifest-schema--strict-mode)
    - [6.4 Plugin Compatibility Resolver](#64-plugin-compatibility-resolver)
    - [6.5 Resource Naming, Generation & Conflicts](#65-resource-naming-generation--conflicts)
    - [6.6 Tab Completion](#66-tab-completion)
    - [6.7 Argument Parsing](#67-argument-parsing)
    - [6.8 Reload Hint & Soft-Dependency Probing](#68-reload-hint--soft-dependency-probing)
    - [6.9 State Persistence, Migration & Concurrency](#69-state-persistence-migration--concurrency)
    - [6.10 Path Safety & Containment](#610-path-safety--containment)
    - [6.11 Atomic Staging, Commit & Rollback](#611-atomic-staging-commit--rollback)
    - [6.12 Error Surfaces & Severity](#612-error-surfaces--severity)
    - [6.13 Internationalization, Logging & Telemetry](#613-internationalization-logging--telemetry)
  - [7. User Journeys](#7-user-journeys)
    - [7.1 First-time install (happy path)](#71-first-time-install-happy-path)
    - [7.2 Plugin with agents and MCP servers, soft-deps unloaded (degraded path)](#72-plugin-with-agents-and-mcp-servers-soft-deps-unloaded-degraded-path)
    - [7.3 GitHub source -- non-fast-forward divergence (unhappy path, recovery)](#73-github-source----non-fast-forward-divergence-unhappy-path-recovery)
    - [7.4 Plugin removal with locked data dir (warning, retryable)](#74-plugin-removal-with-locked-data-dir-warning-retryable)
    - [7.5 Concurrent install converges via state-guard (race recovery)](#75-concurrent-install-converges-via-state-guard-race-recovery)
    - [7.6 Marketplace remove with unloaded soft-deps (reload hint emitted)](#76-marketplace-remove-with-unloaded-soft-deps-reload-hint-emitted)
  - [8. State Diagrams](#8-state-diagrams)
    - [8.1 Per-plugin state](#81-per-plugin-state)
    - [8.2 Per-marketplace state](#82-per-marketplace-state)
    - [8.3 Install transaction](#83-install-transaction)
    - [8.4 Update transaction (3-phase)](#84-update-transaction-3-phase)
  - [9. Architecture Diagrams](#9-architecture-diagrams)
    - [9.1 Extension module layout (V1)](#91-extension-module-layout-v1)
    - [9.2 Persistence layout per scope](#92-persistence-layout-per-scope)
    - [9.3 Soft-dependency probing](#93-soft-dependency-probing)
  - [10. Non-functional Requirements](#10-non-functional-requirements)
  - [11. Out of Scope (V1)](#11-out-of-scope-v1)
  - [12. Acceptance Criteria Summary](#12-acceptance-criteria-summary)
  - [Appendix A: Subcommand index](#appendix-a-subcommand-index)
  - [Appendix B: Generated-name conventions](#appendix-b-generated-name-conventions)
  - [Appendix C: Reload-hint verbs](#appendix-c-reload-hint-verbs)

______________________________________________________________________

## 1. Overview & Purpose

`pi-claude-marketplace` is a Pi extension that gives Pi users access to Claude plugin marketplaces using a command surface intentionally aligned with Claude Code's upstream `/plugin`. The extension translates Claude plugin artifacts (skills, commands, agents, MCP servers) into the equivalent Pi-native artifacts (Pi skills, Pi prompt templates, pi-subagents agents, pi-mcp-adapter MCP entries) and manages the lifecycle of those translations (install, update, uninstall, remove, list).

### Goals

- **Reuse the Claude plugin ecosystem from inside Pi** -- every supported Claude plugin component should be installable through a single namespaced command (`/claude:plugin …`).
- **Preserve familiar UX** -- subcommand names, syntax for plugin references (`<plugin>@<marketplace>`), and source forms (`owner/repo`, `https://github.com/...#<ref>`, local paths) match Claude Code parity within the V1 scope.
- **Two scopes only** -- `user` (Pi agent dir, default `~/.pi/agent/`, honoring `PI_CODING_AGENT_DIR`) and `project` (`<cwd>/.pi/`), mirroring Pi's scope model rather than Claude Code's `local` scope.
- **Soft-degrade** -- features that require companion extensions (`pi-subagents`, `pi-mcp-adapter`) must not block installs; instead they degrade gracefully with explicit guidance.
- **Atomic, recoverable operations** -- install, update, uninstall, and marketplace removal must never leave on-disk artifacts and persisted state in irrecoverable disagreement; failures must surface a recovery path.

### Non-goals (V1)

- Claude `local` scope (no Pi equivalent).
- SSH or arbitrary git URLs, remote `marketplace.json` URLs, sparse checkouts, browser-paste tree URLs (`/tree/<ref>`).
- Plugin sources beyond local relative paths (`./`, `../`); GitHub object/git-URL/git-subdir/npm sources are parsed and listed as **unavailable**.
- Components beyond skills, commands, agents, and MCP servers (hooks, LSP servers, monitors, themes, output styles, channels, userConfig, settings) -- detected and surfaced with explanatory notes, rendered `{unsupported component}` for a dropped non-carve-out kind (D-90-05). A plugin's `<pluginRoot>/bin` is NOT in this set: it is appended to `PATH` at runtime (PENV-01), supported at Claude Code parity.
- Automatic dependency resolution; declared `dependencies` produce a manual-install warning only.
- Mutating LLM tools (install/update/uninstall) -- only listing tools are exposed.

______________________________________________________________________

## 2. Personas, Goals, and Use Cases

| Persona                     | Goal                                                                           | Representative use cases                                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Pi end user (developer)** | Install familiar Claude plugins inside Pi without restarting                   | Add a marketplace; browse plugins; install/uninstall plugins; pin a marketplace to a tag; inspect what's installed; refresh upstream changes     |
| **Project lead**            | Curate a per-project marketplace set so the team gets the same skills/commands | Add a marketplace to project scope; commit `.pi/` artifacts; document a `pi install` flow                                                        |
| **Plugin author**           | Verify plugins resolve correctly under Pi                                      | Install from a local path source; verify all components stage; verify update flow lands new version                                              |
| **Operator / power user**   | Detect drift, recover from broken state                                        | Diagnose unavailable plugins (component or source-kind reasons); recover from non-fast-forward divergence; recover after partial-failure removal |

______________________________________________________________________

## 3. Glossary

- **Pi** -- the host coding agent (`@earendil-works/pi-coding-agent`).
- **Extension** -- a Pi extension; this product registers the `claude:plugin` LLM tool family, one `resources_discover` listener (the bridge that exposes staged skills/prompts to Pi), and one `session_start` listener (the wrapper that adds `/claude:plugin`-scoped fish-style space normalization to the autocomplete provider; see §6.6 TC-7).
- **Scope** -- `user` or `project`. User scope writes to the Pi agent dir (default `~/.pi/agent/`, overridden by `PI_CODING_AGENT_DIR`); project scope writes to `<cwd>/.pi/`.
- **Marketplace** -- a Claude marketplace, identified by a name from its `marketplace.json`. A marketplace record is scoped: it may be added to `user` scope, `project` scope, or both.
- **Marketplace source** -- how a marketplace is fetched: GitHub `owner/repo[#<ref>]`, GitHub HTTPS URL, or a local path.
- **Plugin** -- a Claude plugin, identified by `<plugin>@<marketplace>`. A plugin install record is scoped independently from the marketplace record that supplied its manifest/source.
- **Target scope** -- the scope where a mutating plugin operation writes or changes the plugin install record and generated Pi artifacts.
- **Component** -- one of skills, commands, agents (supported); hooks (supported in part, see [Hook compatibility](../hooks-compatibility.md)); workflows (supported, with a soft dependency on `@quintinshaw/pi-dynamic-workflows`); mcpServers (supported, with soft dep); userConfig (supported for declared defaults, PG-CORE-03); or lspServers, monitors, themes, outputStyles, channels, settings, syntaxHighlighting, mod, binaries (unsupported, as `domain/unsupported-components.ts` lists them). `mod` is a hooks module that a hooks file declares in `modules`, and `binaries` counts only for Claude Code's official marketplaces. A plugin's `bin` is not a staged component: `<pluginRoot>/bin` is appended to `PATH` at runtime (PENV-01), so a bin-shipping plugin installs by default at Claude Code parity (D-90-06).
- **Strict marketplace** -- `marketplace.json` `strict: true` (default) → resolver takes the union of four declaration sources: the marketplace-entry component fields, the plugin-manifest component fields, implicit-by-convention directories (`skills/`, `commands/`, `agents/`), and standalone files at the plugin root (`hooks/hooks.json`, `.mcp.json`). `strict: false` → resolver uses the marketplace-entry declarations only and treats any of the other three sources declaring unsupported components (or declaring `mcpServers` without a matching entry-level declaration) as conflicts.
- **Generated name** -- the deterministic name produced for a Pi-side artifact: `<plugin>-<skill>` for skills, `<plugin>:<command>` for commands, `pi-claude-marketplace-<plugin>-<agent>` for agents.
- **Reload hint** -- the trailing `Run /reload to <verb> ...` line appended to messages whenever generated resources changed.
- **Soft dependency** -- a runtime dependency probed via Pi's tool and command registration, not via a manifest field. `pi-subagents` (probed by the `subagent` tool) and `pi-mcp-adapter` (probed by its `mcp-adapter` command, or by an extension command or tool whose `sourceInfo.source` contains `pi-mcp-adapter`).
- **State guard** -- a transactional helper that re-reads state on entry, applies a closure, and atomically saves; throws and skips save on closure throw.
- **Installable** -- the resolver returned `installable: true` for the plugin: source kind is `path`, source dir exists, manifest is well-formed, no unsupported components are declared, no path-containment violation. An installable plugin can be installed; it is not yet installed unless a state record exists.
- **Installed** -- a state record for `(target scope, marketplace, plugin)` exists in `state.json`; the plugin's resources are presumed staged on disk per the record's `resources.*` fields.
- **Available** -- shorthand used by the `list` subcommand and install completion for plugins that are installable AND not currently installed in the chosen target scope. Available plugins can be installed without warnings other than the ones the resolver attached as notes.
- **Unavailable** -- the resolver's `unavailable` arm: the plugin cannot be installed even with `--partial`, for one of two causes. The first is a structural defect (e.g., `unsupported source kind: github`, a missing source directory, a malformed manifest, an NFR-10 containment violation). The second is at least one unsupported component and no supported component (D-NSC-01). On the `list` surface it is the shorthand for these non-installable plugins. The row shows the structural reason as a note, or each unsupported kind's own reason (RSTATE-02, D-NSC-01).
- **Partially-available** -- the resolver's partially-available arm (`partially-available`): the plugin is structurally sound, declares one or more component kinds Pi does not support (e.g., `contains hooks`, `lsp`), and has at least one supported component (D-NSC-01). Without `--partial` it blocks install/update at `error`; with `--partial` the supported components install and the unsupported ones are skipped (RSTATE-01 / FORCE-01..03). The `partially-available` arm carries `pluginRoot`; the `unavailable` arm exposes it to no consumer (RSTATE-03, NFR-7).
- **Partially-installed** -- a DERIVED status (no persisted flag, no migration): a plugin recorded as installed that currently re-resolves to the `partially-available` arm -- i.e., it was installed with one or more components dropped. It renders with the `◉` glyph, distinct from a clean `(installed)` row's `●` (FSTAT-01..02). A fully-supported upgrade returns it to `(installed)` automatically (FSTAT-03).
- **Partially-upgradable** -- a DERIVED status for a currently-clean installed plugin whose newer no-network cache candidate would NEWLY degrade it (re-resolve to `partially-available`). It wears the clean `●` glyph because it is clean today; only its candidate would degrade. A partially-installed plugin is never partially-upgradable (FSTAT-04..05).

______________________________________________________________________

## 4. System Context

```mermaid
flowchart LR
  user([User]) -- "/claude:plugin ..." --> pi[Pi host]
  pi --> ext[pi-claude-marketplace extension]
  ext --> stateFile[(state.json per scope)]
  ext --> resourcesDir[(resources/skills, resources/prompts)]
  ext --> agentsDir[(scope/agents/)]
  ext --> mcpFile[(scope/mcp-adapter.json)]
  ext --> sourcesClone[(extension/sources/&lt;name&gt;)]

  pi <-. resources_discover .-> resourcesDir
  pi <-. tool registration .-> ext

  subgraph Soft deps
    subagents[pi-subagents]
    mcpAdapter[pi-mcp-adapter]
  end
  agentsDir -. discovers .-> subagents
  mcpFile -. discovers .-> mcpAdapter

  ext --> git[git CLI]
  git --> github[(github.com)]
  ext --> fs[(local marketplace path)]
```

The extension owns three persistence surfaces:

1. **`<scope>/pi-claude-marketplace/state.json`** -- single source of truth for which marketplaces are configured, source kinds, plugin install records (skills, prompts, agents, mcpServers), versions, autoupdate flags, etc.
2. **`<scope>/pi-claude-marketplace/resources/{skills,prompts}/`** -- generated Pi skill directories and prompt template files, exposed back to Pi via `resources_discover`.
3. **Out-of-extension bridge files** for soft deps:
   - `<scope>/agents/pi-claude-marketplace-*.md` (with a separate `<extension>/agents-index.json`).
   - `<scope>/mcp-adapter.json` (entries under the key `plugin_<plugin>_<server>_`, marked with `_piClaudeMarketplace: { plugin, marketplace }`).
   - `<scope>/mcp.json` holds only the entries that releases before 0.20.0 wrote there. Only `reset` writes this file, to remove those entries (RST-05).

______________________________________________________________________

## 5. Functional Requirements -- Vertical (Per Feature)

### 5.1 Marketplace Lifecycle

#### 5.1.1 `marketplace add <source> [--scope user|project]`

| ID        | Requirement                                                                                                                                                                                                                                           |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MA-1**  | The user MUST be able to add a marketplace by `owner/repo`, by `https://github.com/owner/repo[.git]`, by `https://github.com/owner/repo[.git]#<ref>`, or by any local path (`/`, `./`, `../`, `~`, `~/...`).                                          |
| **MA-2**  | When `--scope` is omitted, the default for `marketplace add` MUST be `user`.                                                                                                                                                                          |
| **MA-3**  | For local paths, the system MUST accept either a directory containing `.claude-plugin/marketplace.json` or a direct path to a `marketplace.json` file.                                                                                                |
| **MA-4**  | The system MUST store paths in their portable form: a leading `~` or `~/...` is preserved verbatim and expanded at access time.                                                                                                                       |
| **MA-5**  | For GitHub sources, the system MUST `git clone` into `<staging>/<uuid>/`, read the manifest, and only after a successful read rename into `<scope>/pi-claude-marketplace/sources/<marketplace-name>/`.                                                |
| **MA-6**  | A non-empty target directory at `sourceCloneDir(name)` from a prior failed add MUST cause the add to fail with a clear "stale source clone" message -- the system MUST NOT clobber it.                                                                |
| **MA-7**  | If `git` is not on PATH, GitHub sources MUST fail with `"git" not found on PATH. Install git to use GitHub-source marketplaces.`                                                                                                                      |
| **MA-8**  | If a marketplace with the same name already exists in the chosen scope, the add MUST fail with a "remove it first or use a different source" message.                                                                                                 |
| **MA-9**  | If clone succeeds but manifest read or state save fails, the staged clone MUST be cleaned up; cleanup failures MUST be appended to the original error rather than masking it.                                                                         |
| **MA-10** | SSH URLs (`git@…`), arbitrary `://` URLs (GitLab, self-hosted), `owner/repo@<ref>` syntax, and browser-paste `…/tree/<ref>` URLs MUST be rejected with explanatory hints. The `owner/repo@<ref>` rejection MUST point users at the URL `#<ref>` form. |
| **MA-11** | A successful add MUST emit `Added marketplace "<name>" in <scope> scope.` and MUST NOT emit a reload hint (no resources change).                                                                                                                      |

#### 5.1.2 `marketplace remove <name> [--scope user|project]` (alias `rm`)

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MR-1** | If `--scope` is omitted, the system MUST resolve the scope from state; if the name exists in both scopes, the project-scope record is used (project takes precedence, consistent with CMP-5).                                                                                                                                                                                                                                                                                                               |
| **MR-2** | Removing a marketplace MUST drop installed-plugin staged resources (skills, prompts, agents, MCP servers) for every plugin in that marketplace, then drop the marketplace record.                                                                                                                                                                                                                                                                                                                           |
| **MR-3** | Per-plugin failures during cleanup MUST be caught individually (so other plugins can continue) and collected into `failedPlugins[]` with their original error chained via `Error.cause`. The marketplace record MUST be preserved when any plugin failed; plugins that were cleaned successfully MUST be dropped from the record. The per-plugin failure conditions themselves are error-grade (e.g., foreign-content guard per AG-5/PU-7); cascade aggregation does not soften them, it only batches them. |
| **MR-4** | A removal in which one or more plugins failed cleanup MUST surface ONE aggregated `warning`-severity notification listing every failed plugin with its (possibly chained) cause and ending with "fix the underlying issue and retry." Cascade does NOT emit a separate notify call per failed plugin.                                                                                                                                                                                                       |
| **MR-5** | After successful state commit, the system MUST clean up: per-plugin data dirs, the marketplace data dir (only on full success), and the GitHub source clone dir.                                                                                                                                                                                                                                                                                                                                            |
| **MR-6** | Post-state cleanup failures MUST be aggregated into one "removed but post-state cleanup failed for N path(s)" error with every leaked path listed.                                                                                                                                                                                                                                                                                                                                                          |
| **MR-7** | GitHub clone dirs MUST be retained when any plugin cleanup failed.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **MR-8** | Successful removal MUST emit a reload hint (verb: `drop`) listing the dropped plugins, but ONLY when at least one plugin's resources were actually removed. A removal that found no installed plugins (or whose plugins all failed cleanup) MUST NOT emit a hint.                                                                                                                                                                                                                                           |

#### 5.1.3 `marketplace list [--scope user|project]`

| ID       | Requirement                                                                                                                                     |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **ML-1** | Output MUST be one line per marketplace, grouped by scope under headings `user scope marketplaces:` / `project scope marketplaces:`.            |
| **ML-2** | Each line MUST show `<icon> <name> (<source.logical>) [autoupdate]?` where the autoupdate tag appears only when the per-marketplace flag is on. |
| **ML-3** | This view MUST NOT load each marketplace's manifest. (Plugin-level inspection lives at top-level `list`.)                                       |
| **ML-4** | The empty case MUST emit `No marketplaces configured.`                                                                                          |

#### 5.1.4 `marketplace update [<name>] [--scope user|project]`

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MU-1** | Without a name, the command MUST refresh every marketplace in the chosen scope (or both scopes if `--scope` is omitted). When no marketplaces are configured in the resolved scope set, the command MUST succeed silently with the message `No marketplaces configured.` and MUST NOT emit a reload hint.                                                                                               |
| **MU-2** | For GitHub sources, the system MUST `git fetch` then either `git pull --ff-only` (symbolic HEAD) or re-checkout the stored ref (detached HEAD).                                                                                                                                                                                                                                                         |
| **MU-3** | A non-fast-forward divergence MUST surface as an error and MUST NOT clobber local work; recovery is `marketplace remove` + re-add.                                                                                                                                                                                                                                                                      |
| **MU-4** | The manifest pointer MUST be re-read from the refreshed clone and persisted before any plugin cascade runs (so an interrupted cascade still leaves the marketplace pointing at the latest manifest).                                                                                                                                                                                                    |
| **MU-5** | If the clone advanced but the manifest save failed, the error message MUST tell the user "Retry the command."                                                                                                                                                                                                                                                                                           |
| **MU-6** | The plugin upgrade cascade MUST run only when the per-marketplace `autoupdate` flag is true. With autoupdate off (default), `marketplace update` is just a manifest refresh.                                                                                                                                                                                                                            |
| **MU-7** | The cascade MUST partition every installed plugin into `updated`, `unchanged`, `skipped`, `failed` and render them in that order; "skipped" includes "not in manifest" and "no longer installable."                                                                                                                                                                                                     |
| **MU-8** | If a refreshed manifest adds plugins not currently installed, the cascade MUST NOT auto-install them.                                                                                                                                                                                                                                                                                                   |
| **MU-9** | A successful update MUST emit a reload hint listing every plugin whose resources changed. When staged agents or MCP servers exist and their companion is not loaded, the update rows MUST carry `{requires pi-subagents}` or `{requires pi-mcp-adapter}` (ADET-01). `info` MUST tag a missing companion `(missing)` on its `requires:` line. Pi's built-in MCP does not count as pi-mcp-adapter (RH-4). |

#### 5.1.5 `marketplace autoupdate [<name>]` and `marketplace noautoupdate [<name>]`

| ID        | Requirement                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **MAU-1** | `autoupdate` MUST set the per-marketplace flag to true; `noautoupdate` MUST clear it. The default is off.                                                                                                          |
| **MAU-2** | Without a name, both commands MUST flip the flag for every marketplace in the chosen scope when `--scope` is provided, or for every marketplace in BOTH scopes when `--scope` is omitted (matching SC-6 and MU-1). |
| **MAU-3** | The operation MUST be idempotent: marketplaces whose flag already matches the requested state MUST be reported as `Already enabled/disabled: ...`.                                                                 |
| **MAU-4** | The autoupdate flag MUST round-trip through `state.json`. A missing/undefined value MUST be treated as `false`.                                                                                                    |

```mermaid
stateDiagram-v2
  [*] --> NotConfigured
  NotConfigured --> Configured : marketplace add
  Configured --> Configured : marketplace update
  Configured --> Configured : autoupdate / noautoupdate
  Configured --> NotConfigured : marketplace remove (full success)
  Configured --> Configured : marketplace remove (partial failure -- record retained)
```

### 5.2 Plugin Lifecycle

#### 5.2.1 `install <plugin>@<marketplace> [--scope user|project] [--map-model]`

The `--map-model` flag is accepted and has no effect (D-CPL4-01). AG-7 holds without it: an agent gets the model of its source, as §5.7 AG-7 detail says.

| ID        | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PI-1**  | The token MUST be parsed as `<plugin>@<marketplace>` with exactly one `@`, both halves non-empty. Empty plugin half (`@mp`) and multiple `@` MUST be rejected.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **PI-2**  | Resolution MUST consult the marketplace's stored manifest at `marketplaceRoot`. Install MUST NOT refresh that marketplace. A git-source plugin can fetch its own source on a cache miss under NFR-5. Its package step can contact the package registry under NFR-5.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **PI-3**  | Plugins not present in the manifest MUST fail with `Plugin "<name>" not found in marketplace "<mp>".`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **PI-4**  | Plugins whose resolver result is non-installable MUST fail with `Plugin "<name>" is not installable: <notes>`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **PI-5**  | Plugins already installed in this marketplace MUST fail with an "already installed" error.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **PI-6**  | Cross-plugin name conflicts (skill, prompt, or agent generated names) MUST block install and list every conflicting name in one message.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **PI-7**  | The version recorded MUST come from (in order): the plugin manifest `version`, then the marketplace entry `version`, then a `hash-<12hex>` content hash of the plugin directory. ENOENT/ENOTDIR on the plugin dir during hashing MUST surface, not silently record `unknown`. The hash MUST be computed as SHA-256 over a recursive walk of the plugin directory: at each directory, sort entries by name; for each entry, hash the entry name followed by either the file contents (for files) or a recursive descent (for directories). File mtimes, permissions, ownership, and symlink targets MUST NOT be included. The hex digest MUST be truncated to its first 12 characters and prefixed with `hash-`. The 12-char truncation is a stable contract: changing it would silently invalidate every existing user's hash-versioned install record on next `update`. (12 hex chars ≈ 48 bits is well above the per-user collision threshold; for context, git's `core.abbrev=auto` lands around 10-12 chars on mature repos.) |
| **PI-8**  | Staging MUST happen in a tmp dir on the same filesystem as the destination; commit is an atomic rename. Staging dir leaks MUST surface as `cleanupWarnings` rather than block the install.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **PI-9**  | Staging order MUST be: skills/prompts → agents → MCP servers → state commit. Failure at any later phase MUST roll back earlier phases and surface a single error containing `(rollback partial: …)` when any rollback step itself failed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **PI-10** | `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}` MUST be substituted in skill bodies, command files, and agent bodies.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **PI-11** | When ≥1 agent is staged and `pi-subagents` is unloaded, the message MUST include `pi-subagents is not loaded; install/load it and run /reload to make these agents available.`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **PI-12** | When ≥1 MCP server is staged and `pi-mcp-adapter` is not loaded, the install row MUST carry `{requires pi-mcp-adapter}` (ADET-01), and `info` MUST tag the companion `(missing)` on its `requires:` line. Pi's built-in MCP does not count (RH-4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **PI-13** | Plugins that declare `dependencies` MUST install with a warning: `This plugin declares dependencies that must be installed manually.`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **PI-14** | Path-containment violations (e.g., a component path that escapes the plugin root) MUST throw a `PathContainmentError` and MUST NOT be folded into the soft "rollback partial" line.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **PI-15** | Concurrent install of the same plugin (detected at state-guard commit) MUST roll back staged resources and surface a "was installed concurrently" error.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **PI-16** | The install target scope and the marketplace source scope are distinct per CMP-2..CMP-4: project-scope installs may use a project-scope marketplace or, if absent there, a user-scope marketplace; user-scope installs may only use user-scope marketplaces.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **PI-17** | The same `<plugin>@<marketplace>` may be installed in both user and project target scopes. Already-installed checks and generated-resource conflict checks are scoped to the target scope only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

The `--partial` flag is a per-invocation opt-in (absent by default) that lets a _partially_-supported plugin install anyway: it stages the supported components and skips the unsupported ones, never blocking. It applies identically on `install` and `update` (§5.2.3) and is the ONLY opt-in to component degradation -- without it, a `partially-available` plugin still fails.

| ID            | Requirement                                                                                                                                                                                                                                                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **FORCE-01**  | `install --partial` on a `partially-available` plugin installs the supported components and skips the unsupported ones; `--partial` on a fully-supported plugin is a no-op and installs normally as `(installed)`.                                                                                                                                                        |
| **FORCE-04**  | No `Warning:` summary is emitted on any `--partial` path -- the explicit `--partial` is the opt-in; the dropped-component detail lives in `info`. A direct partial degrade renders at `info` severity (SEV-01).                                                                                                                                                           |
| **FORCE-05**  | `--partial` never bypasses hard failures: an `unavailable` plugin, whatever the cause (a structural defect, or no supported component, D-NSC-01), an NFR-10 path-containment violation, a missing marketplace, or an unresolvable source fail/block regardless of `--partial`.                                                                                            |
| **FSTAT-01a** | A partially-installed plugin's state is DERIVED -- recorded-installed AND currently re-resolving `partially-available` -- with no persisted flag and no migration; it renders with the `partially-installed` status and the `◉` glyph, distinct from `(installed)`'s `●` (FSTAT-01/02).                                                                                   |
| **FSTAT-03a** | A partially-installed plugin whose newer version is fully supported returns to `(installed)` automatically after upgrade -- no lingering partial state (FSTAT-03).                                                                                                                                                                                                        |
| **SEV-02a**   | Installing a `partially-available` plugin WITHOUT `--partial` renders at `error` with the frozen hint `Re-run with --partial to install the supported components.` (SEV-02 / D-70-01); installing an `unavailable` plugin, whatever the cause (a structural defect, or no supported component, D-NSC-01), renders at `error` with NO `--partial` hint (SEV-02 / D-70-02). |

#### 5.2.2 `uninstall <plugin>@<marketplace> [--scope user|project]`

| ID       | Requirement                                                                                                                                                                                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PU-1** | Order of operations: remove recorded skills/prompts → unstage agents → unstage MCP servers → state-guard commit → clean per-plugin data dir.                                                                                                                                            |
| **PU-2** | Per-plugin data dir cleanup happens AFTER state commit so an `EACCES` there cannot strand state in `installed=true`.                                                                                                                                                                    |
| **PU-3** | Failures earlier than data-dir cleanup MUST cause the uninstall to abort with the marketplace record intact (retryable).                                                                                                                                                                |
| **PU-4** | Post-commit data-dir cleanup leaks are intentionally NOT surfaced. The cleanup runs AFTER the durable atomic state save (PU-2), so a leak cannot corrupt state; surfacing it was dropped to reduce notification noise. The `rm` still runs; only the user-facing warning is suppressed. |
| **PU-5** | Uninstall MUST tolerate concurrent uninstall by another process (silent converge if the record is already gone at commit time).                                                                                                                                                         |
| **PU-6** | Uninstall MUST read `resources.agents` and `resources.mcpServers` from the record as written. Every record carries both (GEN-05), and no code fills a missing one (RMV-01). Uninstall refuses a scope that another generation of the extension wrote, until `reset` runs (GEN-03).      |
| **PU-7** | Foreign content at an agent target file (basename does not start with `pi-claude-marketplace-` or file is missing the generated marker) MUST cause that entry to be retained in the index with `failed[]` rather than silently kept. The uninstall MUST fail loudly.                    |
| **PU-8** | Uninstall MUST emit a reload hint (`Run /reload to drop "<plugin>"`) when any resource was removed.                                                                                                                                                                                     |

#### 5.2.3 `update [<plugin>@<marketplace> | @<marketplace>] [--scope user|project] [--map-model]`

The `--map-model` flag is accepted and has no effect, as on `install` (see §5.2.1). AG-7 gives the `model:` line of each re-staged agent, and the marketplace autoupdate cascade (`updateSinglePlugin`) writes the same line.

The `--partial` flag (see §5.2.1) applies to `update` exactly as on `install`: `update --partial` on a plugin whose newer version became `partially-available` updates it by degrading the now-unsupported components instead of failing (FORCE-02). Without `--partial`, a targeted `update` of a `partially-upgradable` plugin declines the degrading upgrade and renders at `warning`; a bulk/untargeted `update` that skips it renders at `info` (SEV-04). The marketplace autoupdate cascade does NOT take a `--partial` flag (see §5.4).

| ID        | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PUP-1** | Three forms: bare → every installed plugin in the chosen scope; `@mp` → every installed plugin in `mp`; `pl@mp` → just `pl`. When the resolved target set is empty (no plugins installed in the chosen scope; no plugins installed in `mp`), the command MUST succeed silently with the message `No plugins installed.` and MUST NOT emit a reload hint.                                                                                                                                                                                                                                                                            |
| **PUP-2** | `update` MUST refresh the github clone (`syncClone`) for each marketplace once before reading the manifest. (This is asymmetric with `install`, which does not sync.)                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **PUP-3** | If the resolved version equals the recorded version, the plugin MUST be reported `unchanged` (no I/O on disk artifacts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **PUP-4** | If the resolver refuses the plugin's entry (a field of a wrong type, an unsupported source, a git path the clone does not hold, a partial candidate without `--partial`), the outcome MUST be `skipped` with `no longer installable: <notes>`, or with `unparseable` for a `plugin.json` that is not valid JSON (D-CPL5-08). A missing source directory, or a fetch the git host refuses, MUST fail the plugin with its reason (`source missing`, `network unreachable`, `network error`, or `authentication required`) and the error as its cause; a failure no ladder classifies MUST fail with its cause and no reason (SRC-01). |
| **PUP-5** | If the plugin is missing from the refreshed manifest, the outcome MUST be `skipped: not in manifest`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **PUP-6** | Update MUST be three phases: prepare (write to staging) → state-guard swap → physical replace + commit prepared agents/MCP. A failure in phase 3 (post-state) MUST surface the recovery hint `Run /claude:plugin reinstall <name>@<marketplace> --keep-data to repair it.`, which `update` and `reinstall` share.                                                                                                                                                                                                                                                                                                                   |
| **PUP-7** | On failure during phase 3, the staging dir MUST be cleaned up and the partially-prepared agents/MCP staging MUST be aborted; aborts must not mask the original error.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **PUP-8** | Reload hint MUST be emitted when at least one plugin was actually updated.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **PUP-9** | A direct (non-cascade) `update` that throws at any phase MUST surface as an `error`-severity notification with the original cause chained via `Error.cause` (per ES-4). The `failed` partition (MU-7) is used only by cascade-mode updates that aggregate per-plugin outcomes.                                                                                                                                                                                                                                                                                                                                                      |

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant H as Update handler
  participant R as Resolver
  participant S as Staging
  participant ST as State guard
  participant FS as On-disk resources

  U->>H: /claude:plugin update plugin@mp
  H->>H: parse args + ref
  H->>H: resolveMarketplaceScope(name)
  H->>FS: refreshGitHubClone (syncClone)
  H->>R: loadManifest + resolvePlugin
  alt version unchanged
    H-->>U: "unchanged"
  else version changed
    H->>S: phase 1: prepareStage skills/prompts/agents/MCP
    H->>ST: phase 2: state-guarded swap (read fresh, capture old, set new)
    alt state-guard throws
      H->>S: abort (clean up tmp)
      H-->>U: error (state untouched)
    else
      H->>FS: phase 3a: removeRecordedResources(old)
      H->>FS: phase 3b: moveStagedResources(new)
      H->>FS: phase 3c: commitPreparedAgents + commitPreparedMcp
      H-->>U: "Updated <fromV> -> <toV>" + reload hint
    end
  end
```

### 5.3 Listing & Inspection

#### 5.3.1 `list [<marketplace>] [--installed] [--available] [--unavailable] [--scope user|project]`

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PL-1** | Without flags, every bucket (installed, available, unavailable) MUST be shown. With one or more `--installed/--available/--unavailable`, only those buckets MUST be shown (union).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **PL-2** | Without a marketplace name, output MUST be a nested tree grouped by scope, with each marketplace as a section heading and plugins indented underneath.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **PL-3** | With a marketplace name, only that marketplace's plugin list MUST be shown. A name that neither consulted scope records MUST fail as `{marketplace not added}`. With `--scope`, a name absent from that scope MUST carry the requested scope and MUST say when the other scope holds it. A scope filter MUST render installations under that scope's own marketplace block. It MUST NOT fold them under a marketplace block from the other scope.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **PL-4** | Each plugin entry MUST show its icon (one of `●` / `○` / `⊘` / `⊖` / `◉` / `◌` / `◍` -- the seven `ICON_*` constants `shared/notification-grammar.ts` exports), name, optional `(<version>)`, and a status marker drawn from the closed set `(installed)` / `(partially-installed)` / `(upgradable)` / `(partially-upgradable)` / `(available)` / `(unavailable)` / `(uninstalled)` / `(updated)` / `(reinstalled)` / `(skipped)` / `(failed)` / `(manual recovery)` / `(disabled)` / `(remote)`, optionally followed by a `{reasons}` brace on the reason-bearing variants (including `partially-installed` and `partially-upgradable`, SEV-05). Glyph roles: `●` installed or pending-positive transition (also a clean `partially-upgradable` row, which is clean today); `○` not-installed with no error or pending-removal; `⊘` error/blocked (unavailable, failed, skipped, manual recovery); `⊖` partially-available -- a not-installed plugin whose components would be dropped under `--partial` (USTAT-01); `◉` partially-installed (recorded-installed but currently re-resolving `partially-available`); `◌` a not-installed git-source plugin whose clone is not yet materialized locally (RSTA-01 / D-80-01); `◍` the deliberate, user-requested disabled state, which D-80-01 moved off `◌` when `◌` took the remote state. A description (when present) appears on a second indented line, truncated at column 66. |
| **PL-5** | A plugin is `upgradable` iff its candidate version differs (string compare) from the install record. The candidate version is the one the version rule derives offline: plugin.json, then the manifest entry, then the commit version (GV-01) of a warm git tree that declares none; when no candidate resolves (a cold git source or an unreadable tree), the manifest entry version (VER-01, VER-02).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **PL-6** | If a marketplace's manifest fails to load (malformed JSON, missing file, permission denied), that marketplace MUST render as the bare `⊘ <name> [<scope>] (failed)` header alone, with no child rows -- neither its own installed records nor the rows folded in from the other scope. BOUND-01 settles this output and the current tests pin it. The block claims nothing about membership, because a manifest that did not load cannot settle whether it declares a plugin; the failed header is the honest statement, and hiding a read failure behind rows the manifest never confirmed is the failure mode BOUND-01 forbids. A marketplace whose manifest DOES load renders its installed records regardless of whether the manifest still declares them (INV-01) -- that, and not a fallback on the failure path, is what keeps installed plugins from silently disappearing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **PL-7** | Per-marketplace headers in the nested tree MUST include the `[autoupdate]` tag when the flag is on.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **PL-8** | `list` gains a `--partial` filter; `--installed` spans BOTH `installed` and `partially-installed`. No `--upgradable` filter is added (LIST-01).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **PL-9** | A recorded-installed plugin that currently re-resolves `partially-available` renders as `partially-installed` with the `◉` glyph (FSTAT-02). An installed CLEAN plugin whose newer no-network cache candidate would NEWLY degrade it renders as `partially-upgradable` with the clean `●` glyph; a partially-installed plugin is never partially-upgradable (FSTAT-04). The candidate version driving `upgradable` / `partially-upgradable` is resolved without network access, from cache (FSTAT-05).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

```mermaid
flowchart TD
  A[/claude:plugin list/] --> B{name given?}
  B -- yes --> H[find by name]
  H -- not added --> I[error: "marketplace not added"]
  H -- found --> C
  B -- no --> C[listVisibleMarketplaces]
  C --> D[per marketplace: read the manifest<br/>its OWN record names]
  D -- read failed --> F["bare (failed) header, no child rows<br/>BOUND-01"]
  D -- read ok --> L[per installed record:<br/>manifestLookupFor]
  L --> M{ManifestLookup}
  M -- declared --> N["candidate version drives the PL-5 compare<br/>entry drives the PL-4 description"]
  M -- absent --> O["(installed) {not in manifest}<br/>INV-01"]
  M -- unverified --> P["bare (installed), no brace<br/>BOUND-03"]
  D -- read ok --> Q[manifest entries with no record:<br/>available / partially-available /<br/>unavailable / remote rows]
  N --> G[render nested tree]
  O --> G
  P --> G
  Q --> G
  F --> G
  G --> Z[ctx.ui.notify]
```

The `unverified` arm is reachable only on the cross-scope fold: the header marketplace read its manifest, but a folded record from the other scope could not read the manifest ITS own record names. A same-scope read failure takes the `BOUND-01` arm instead, so the two failures never produce the same output.

### 5.4 Autoupdate & Update Cascade

The two commands `marketplace update` and `update` interact:

| Trigger                                          | Manifest refresh                    | Plugin upgrade                             |
| ------------------------------------------------ | ----------------------------------- | ------------------------------------------ |
| `marketplace update <name>` (autoupdate **off**) | yes                                 | no                                         |
| `marketplace update <name>` (autoupdate **on**)  | yes                                 | yes (cascade)                              |
| `marketplace update` (bare, no name)             | yes for every marketplace           | per-marketplace cascade gated on each flag |
| `update` (bare or scoped)                        | **no** (uses cached manifest as-is) | yes                                        |

```mermaid
flowchart LR
  start[marketplace update] --> ref[refresh manifest]
  ref --> au{autoupdate on?}
  au -- no --> done1[done]
  au -- yes --> casc[cascade upgrade installed plugins]
  casc --> done2[done]

  start2[plugin update] --> sync[syncClone if github]
  sync --> upd[updatePlugin per target]
  upd --> done3[done]
```

**Partially-upgradable behavior in the cascade (SEV-03).** When the per-marketplace `autoupdate` flag is on, the cascade takes a `partially-upgradable` plugin's degrading upgrade automatically -- it is NOT reported as `(skipped) {no longer installable}` for the unsupported-component case. The cascade renders at `warning` only when the upgrade NEWLY degrades a previously-clean plugin, and at `info` when the plugin was already degraded.

**Soft-dependency companion warning scope (WR-01 / D-70-03).** The missing-soft-dep-companion warning (a declared `pi-subagents` / `pi-mcp-adapter` companion that is unloaded -- SEV-01) is raised on `install` and manual `update` success ONLY. It is deliberately NOT added to the marketplace autoupdate cascade: autoupdate severity is governed by SEV-03, and the cascade's actionable signal is the new-degradation warning described above. This scoping is intentional and shipped, not a gap.

### 5.5 Skills Bridge (Pi resources)

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SK-1** | Skills MUST be staged as Pi skills under `<scope>/pi-claude-marketplace/resources/skills/<plugin>-<skill>/SKILL.md` (with the entire skill directory copied recursively).                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **SK-2** | The generated skill name MUST be `<plugin>-<skill>`, with a matching `<plugin>-`, `<plugin>:`, or `<plugin>.` prefix stripped from the source name when present. A source skill name equal to the plugin name becomes `<plugin>`. Skill names MUST satisfy Pi's validator: lowercase `a-z`, `0-9`, and single interior hyphens only, with a 64-character limit. Other source characters become hyphens; a segment with no letters or digits and an overlong name receive deterministic hash suffixes.                                                                                                                |
| **SK-3** | The generated `SKILL.md` frontmatter MUST have its `name` field rewritten to the generated name (or added if missing). Other frontmatter MUST be preserved. The staged frontmatter also ends with one `pi-claude-marketplace` key that records the skill's Claude Code names and its install-time plugin root and data directory (D-CF2-02).                                                                                                                                                                                                                                                                         |
| **SK-4** | `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}` MUST be substituted inside `SKILL.md`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **SK-5** | `resources_discover` MUST report `skills/` directories from both scopes; per-scope failures MUST aggregate into a single thrown error rather than silently dropping the working scope.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **SK-6** | Loaded marketplace skills MUST offer `/plugin:skill` completion in interactive Pi sessions and invocation from interactive and RPC input after `/reload` (D-CF2-05). The aliases MUST be Claude Code's names for the skill: `<plugin>:<folder>` with characters outside `[a-zA-Z0-9_-]` changed to `-`, and, when frontmatter `name` is set, `<plugin>:<name>` and, for a name with no `:`, the bare `<name>` (D-CF2-02). The native `/skill:name` form remains available. An existing command or prompt template with the name takes priority, and a frontmatter-name alias goes to the first skill that claims it. |
| **SK-7** | The skills, commands, agents, and copied skill Markdown files of an installed plugin MUST rewrite known same-plugin references to Pi invocations. Skills use `/skill:<generated name>`; commands use their generated slash name, with dots on Windows. For an ambiguous source name, a command wins unless the source explicitly uses `/skill:`. Rewrite fenced examples and references without an initial slash. Leave unknown and foreign-plugin names unchanged.                                                                                                                                                  |

### 5.6 Commands Bridge (Pi prompt templates)

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CM-1** | Commands MUST be staged as `<scope>/pi-claude-marketplace/resources/prompts/<generated name>.md`, where the generated name is the `<plugin>:<command>` form CM-2 defines. A nested source carries one colon per path segment, so `commands/build/web.md` stages as `acme:build:web.md`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **CM-2** | Generated command name MUST be `<plugin>:<command>`, with the `<plugin>-` prefix stripped from the head of the source name when present. The head is the first path segment when the source is a nested path, so `acme-tools/lint.md` in plugin `acme` becomes `acme:tools:lint` (D-141-01) where Claude Code registers `acme:acme-tools:lint`; Claude Code performs no elision at all, which is the same divergence CM-2 already carried for flat files. The strip MUST NOT fire when it would leave the head empty, so `commands/acme-.md` becomes `acme:acme-` and `commands/acme-/lint.md` becomes `acme:acme-:lint`, matching Claude Code (D-141-02).                                                                                                                                                                                                                 |
| **CM-3** | Variable substitution (`${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, and, at project scope, `${CLAUDE_PROJECT_DIR}`) MUST apply to command bodies at install. A typed command MUST fill its arguments with Claude Code's rules and `${CLAUDE_SESSION_ID}` and `${CLAUDE_EFFORT}` at invocation, then run its `` !`command` `` lines; a failure aborts with nothing sent to the model (D-CF3-06).                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **CM-4** | Discovery MUST enumerate `*.md` files under each `commands/` path **recursively**. A nested file (e.g. `commands/build/web.md`) is discovered with source name `build/web` and generated name `<plugin>:build:web` -- the path separator becomes a colon. Recursion and colon-joining are exact parity to arbitrary depth, measured against Claude Code 2.1.228 rather than taken from its documentation, which calls the field flat. Symlinks (files and directories) MUST be skipped. Dotfile-prefixed entries MUST also be skipped, which is a deliberate divergence: Claude Code registers `commands/.hidden/secret.md` as `acme:.hidden:secret`. A declared `commands` path that names a `.md` file is one command named from its basename (D-CF3-05). A marketplace entry's `commands` adds to `commands/`; only a `plugin.json` declaration replaces it (D-CF3-04). |
| **CM-5** | A command without a non-empty `description` MUST be staged with Claude Code's fallback, `descriptionFallback(body, "Plugin command")`, and install MUST report the frontmatter fields Pi cannot honor as `[<source>] dropped fields: <fields>` (D-CF3-08, D-CF3-09).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **CM-6** | A `commands` object map in `plugin.json` MUST install each entry as `<plugin>:<key>` from its `source` file or inline `content`, with the manifest's `description`, `argumentHint`, and `model` applied; a malformed entry makes the plugin unavailable (D-CF3-03).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **CM-7** | A project-scope command MUST run only when Pi trusts the project (D-LOC-01).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### 5.7 Agents Bridge (pi-subagents soft dependency)

| ID        | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AG-1**  | Agent files MUST be staged at `<scope>/agents/pi-claude-marketplace-<plugin>-<agent>.md` (deliberately outside the extension's `resources/` because pi-subagents reads from a fixed convention path). The `<agent>` part joins the agent's folder segments and its name with `-`, so `agents/review/security.md` stages as `pi-claude-marketplace-<plugin>-review-security.md` and lists as `<plugin>:review:security`. Discovery walks each agents folder recursively, up to 32 segments, skips symlinks, includes dotfiles, and matches `.md` in any case. A declared agent file keeps its bare name (D-CF4-01).                                                                                                                                                                                                                              |
| **AG-2**  | An on-disk agent index `<extensionRoot>/agents-index.json` (schemaVersion 1) MUST track `(plugin, marketplace, sourceAgent, generatedName, sourcePath, targetPath, sourceHash, originalModel?, droppedFields, droppedTools, warnings)`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **AG-3**  | The index MUST be partitioned by `(marketplace, plugin)` so re-staging affects only entries owned by the current operation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **AG-4**  | Per-row index validation failures MUST soft-fail (drop the row, surface a "agent index corruption (entry dropped)" warning); file-level corruption MUST throw.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **AG-5**  | Generated agent files MUST start with `pi-claude-marketplace-` (basename) AND carry a `provenance:` mapping inside the frontmatter whose line `generatedBy: pi-claude-marketplace` is the marker (`bridges/agents/marker.ts`). A file that carries only the HTML comment that releases before 0.10 wrote (`generated by pi-claude-marketplace`) is foreign content, and only `reset` removes it (RST-05, RMV-05). Removal MUST refuse to touch any file failing either check (foreign content).                                                                                                                                                                                                                                                                                                                                                 |
| **AG-6**  | Source frontmatter MUST be parsed (line-based YAML; supports tolerating `:` in description values). Body is everything after the closing `---`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **AG-7**  | Field mappings (see AG-7 detail below the table). Each frontmatter field MUST be translated according to the rules in §5.7 AG-7 detail.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **AG-8**  | YAML emitter MUST be parser-safe (single quotes flipped if value already double-quoted; embedded newlines normalized to spaces; HTML-comment-style `-->` escaped).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **AG-9**  | Cross-plugin name guard MUST refuse to overwrite agents owned by a different `(marketplace, plugin)` and report `"<name>" already owned by <other-mp>/<other-plugin>"`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **AG-10** | Staging is two-phase: write to a tmp dir under the extension's `agents-staging/`, then atomic rename + index save. The "noop" branch (no agents declared and no previous entries) MUST not materialize any directory.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **AG-11** | `convertAgent` MUST throw when an explicitly declared `tools:` maps to an empty list, because this extension does not install an agent with no tools. When `tools:` is empty, or `disallowedTools:` takes every entry away, Claude Code starts the agent with no tools. When the entries only have no Pi form, such as `WebFetch`, Claude Code runs the agent with them. pi-subagents runs an agent with an empty list with no tools. The error message MUST list the source `tools:` and `disallowedTools:`. An omitted `tools:` MUST NOT throw -- see the AG-7 `tools:` detail (#179). `tools: *` grants what an omitted `tools:` grants, so it does not throw (D-CF4-08). `memory: user` or `memory: project` adds its three tools before this test, so such an agent throws only when `disallowedTools:` leaves no mapped tool (D-RG15-01). |
| **AG-12** | Within a plugin, the first discovered exact source name MUST win; later exact duplicates MUST be skipped with a warning. The warning MUST identify both full source paths and the retained source. Discovery follows resolved directory order and sorts filenames with the existing comparator. Distinct complete source names MUST remain distinct; this directory adapter does not implement custom-file replacement ordering.                                                                                                                                                                                                                                                                                                                                                                                                                |

Update and reinstall MUST migrate previous indexed agent names to the complete-source names without changing schemaVersion. They MUST preserve unrelated content and other owners at newly claimed targets. Commit MUST check occupied new targets before removing previous owned files. Reinstall retains its existing permission to overwrite previous indexed plugin targets (D-18-15). A commit that fails partway is reported as `rollback partial`, and running `reinstall` again repairs it (D-18-10).

#### AG-7 detail -- frontmatter field mappings

- `model:` -- An agent runs on the model of its file, and no flag is needed (D-CPL4-01). Install, update, reinstall, and the marketplace autoupdate cascade write the same line:
  - A source value other than `inherit` gives no `model:` line. The real model MUST be chosen when the agent starts, and the extension MUST write it as `provider/id` into the call that starts the agent or into the definition of a fork (D-CPL-08). It MUST NOT register a model of its own in Pi.
  - `inherit`, in any case, gives the empty model, `model: ""` (D-PG7-17).
  - A missing or blank `model:` gives no line.
  - `originalModel` records the source value in the first two cases.
  - A start with no call of the tool `subagent`, as with `/run`, in a workflow of pi-subagents, or from another extension, runs the agent on the session's model or on `subagents.defaultModel` (D-CPL-08).
  - A step of a plugin's workflow that names a plugin agent and no model runs on the model that the workflow engine gives such a step: its `medium` model when a model-tiers config exists, else Pi's default model. With the engine's setting `inheritMainModel`, it runs on the session's model (D-CPL-08).
  - When the word in the agent's file or in the call that starts it names the family of the conversation's model, the agent runs on that same model. Otherwise, the agent runs on the newest version of the family that the provider of the conversation offers. When that provider has none, the newest version that another provider with a key offers runs (D-CPL4-02). When no such model can run, the agent runs on the session's model, and one warning says so (D-CPL4-05).
- `tools:` -- Split on commas and whitespace outside parentheses; a `Tool(spec)` entry maps by its tool name, and `*` grants what an omitted `tools:` grants (D-CF4-08). Map known Claude tools to Pi names per the table below. Unknown tools (e.g., `WebFetch`, `NotebookEdit`) are silently dropped. Missing `tools:` → omit the allowlist entirely (#179): Claude Code grants an agent every tool available to subagents when `tools:` is omitted, and the faithful pi-subagents equivalent is no `tools:` line, which grants Pi's default builtin tools (plus ambient extension tools for background children).
  - `Read` → `read`
  - `Bash` → `bash`
  - `Edit` → `edit`
  - `Write` → `write`
  - `Grep` → `grep`
  - `Glob` → `find` (note: name change, not a 1:1 rename of the Pi tool)
  - `LS` → `ls`
- `disallowedTools:` -- Split as `tools:` is (D-CF4-08). An entry that is exactly `*` cancels the whole list, and the generated file holds one warning (D-RG17-08). Filtered out of the mapped list. `mcp__*` removes every `mcp:` entry of the mapped list, or with `tools:` omitted emits `excludeTools: mcp,mcp__*` (D-RG17-08). With `tools:` omitted, mapped names emit as `excludeTools:` instead, narrowing pi-subagents' default tool set (#179). With `tools:` present, a per-tool MCP deny under a whole-server grant emits as `excludeTools:` beside `tools:` (D-PG7-12). `excludeTools` applies at the declared pi-subagents floor, so the conversion gives no floor warning (D-PG7-13). Any other disallowed name with no `TOOL_MAP` entry cannot narrow the omitted-tools default set, so that case warns.
- `allowed-tools:` / `mcpServers:` / `permissionMode:` / `hooks:` -- Dropped with a targeted guidance warning (#179). Upstream parity: Claude Code's sub-agents documentation states plugin subagents do not support `hooks`, `mcpServers`, or `permissionMode` (the fields are ignored when agents load from a plugin), and `allowed-tools` is a slash-command field absent from the agent frontmatter schema. The `mcpServers` warning points at pi-subagents' `subagents.agentOverrides.<generated-name>.tools` (with `mcp:<server>` entries) as the working mechanism. All four fields stay off the generic `dropped fields:` summary line to avoid double-reporting.
- `initialPrompt:` / `observer:` / `observerMessage:` / `observeSubagents:` -- Dropped with the warning that Claude Code also ignores them in plugin agents (D-CF4-05).
- `background:` -- `true`, `"true"`, or `'true'` writes `async: true` (D-CF4-05). An agent that runs plugin MCP tools (an `mcp:` entry, or no `tools` list in a plugin that writes MCP servers) gets `async: true` too, even with `background: false` (D-CF6-10). An agent without a `tools` list that denies `mcp__*` runs none (D-RG17-08). Any other agent gets no `async` key, so pi-subagents and its user configuration choose the launch mode (D-PG3-01).
- `memory:` -- Exactly `user` or `project` writes `memory:` with that `scope:` and a `path:`, so pi-subagents keeps the agent's notes in Pi's folders. The path is the plugin, the folders and the agent joined with `-`. Each character outside `[A-Za-z0-9_-]` becomes `-`, and a name that this changed, or that already ends in `-` and 8 hex digits, ends with `-` and the first 8 hex digits of the SHA-256 of the joined name. `Write`, `Edit` and `Read` join an explicit `tools:` before `disallowedTools:` applies (D-RG15-01). `local` and every other value is dropped and adds no tool (D-RG15-02).
- `maxTurns:` / `isolation:` -- Dropped (D-RG15-03, D-RG15-04). pi-subagents has no turn limit, and it starts a worktree only for a call.
- `thinking:` / `effort:` -- Allowlist `off,minimal,low,medium,high,xhigh,max`. `effort` is trimmed and lower-cased, and `med` maps to `medium`; `thinking` is matched exactly (D-CF4-06). `thinking` wins; invalid → fall back to `effort` if valid; otherwise omit + warn.
- `skills:` -- Split as `tools:` is. Each token resolved as `<plugin>-<skill>`; unknown → drop + warn. A preloaded plugin skill's content is written after the body, under `Base directory for this skill: <staged skill folder>`, and that skill leaves `skills:`. A skill the model cannot invoke is skipped with a warning (D-CF4-04).
- `description:` -- Missing/empty → fallback `when_to_use`, then `when-to-use`, then `Agent from <plugin> plugin`, each trimmed, + warning (D-CF4-03).

### 5.8 MCP Servers Bridge (pi-mcp-adapter soft dependency)

| ID        | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MC-1**  | A plugin's MCP servers MUST be the ordered union of its sources, as Claude Code merges them (D-CF6-01): the plugin-root `.mcp.json` first, then the declared `mcpServers` value, which is the plugin manifest's, or the marketplace entry's only when the plugin has no `plugin.json`. A declared value is a server map, a `./` path, or an array of both, read in order. A server that a later source declares replaces the server of the same name and keeps its position. The entry's `mcpServers` is ignored when the plugin has a `plugin.json`, and it raises no `strict: false` conflict (MM-7). A path without `./` still resolves from the plugin root (a residual kept under D-CF6-01). An `.mcpb` or `.dxt` path makes the plugin partially available with `{unsupported mcp}`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **MC-2**  | A `.mcp.json` may use either the canonical unwrapped form (top-level entries) or the legacy wrapped form (`{ "mcpServers": { ... } }`). Both MUST parse. A file that a path names may use either form too (D-CF6-01).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **MC-3**  | A plugin whose inline `mcpServers` declaration (in the manifest or the marketplace entry) holds a server that Claude Code's schema rejects, or whose path is absolute or leaves the plugin root, MUST surface as **unavailable** with `{malformed mcp}`. A missing, unreadable, or unparseable MCP file, a file that holds no server map, and a rejected server inside a file contribute no server, silently, as Claude Code's loader does (D-CF6-02).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **MC-4**  | Server-name collisions MUST be checked across pi-mcp-adapter 7's nine config sources, in its precedence order, lowest first: `~/.config/mcp/mcp.json`, `~/.agents/mcp.json`, `~/.agents/mcp/mcp.json`, `<Pi agent dir>/mcp.json` (default `~/.pi/agent/mcp.json`, honoring `PI_CODING_AGENT_DIR`; `mcpServers` only), `<Pi agent dir>/mcp-adapter.json`, the ancestor files (`<dir>/.mcp.json` then `<dir>/.pi/mcp-adapter.json` for each directory from the configured root down to the parent of `<cwd>`, read only when a user-global source sets `settings.ancestorConfigRoots`), `<cwd>/.mcp.json`, `<cwd>/.pi/mcp.json` (`mcpServers` only), `<cwd>/.pi/mcp-adapter.json`. A later source wins. Only a full definition (a string `command`, `url` or `socket`) declares a server name; a partial entry is an override and never collides. An entry marked for the same plugin never collides, in any source, so self-replace is allowed. Any other declarer MUST refuse stage, and the refusal MUST name the source pi-mcp-adapter would load. Out of contract: `imports` host configs, `pi.mcp` package entries, `settings.agentPluginPaths`, `claudePlugins`, runtime `registerMcpServer`, host-config discovery, `--mcp-config`, `PI_MCP_CONFIG_MODE=exclusive`, the adapter's deeper settings validation, and de-duplication of sources that alias each other through symlinks. |
| **MC-5**  | Each staged entry MUST carry a `_piClaudeMarketplace: { plugin, marketplace }` marker so uninstall/update drops only its own entries. When the entry replaces a marker-less user override under the same server name, the marker also keeps that override verbatim as `keptOverride`; uninstall, disable and every other unstage write it back marker-less, each of its carried fields taking the value the entry then holds; a carried field it lacks is not added (AFILE-06, AFILE-01). A marker without `keptOverride` stays valid.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **MC-6**  | Staging MUST be two-phase (compute next doc in memory; commit via atomic JSON write). The "noop" branch (no new servers AND no previous ours) MUST not materialize the file.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **MC-7**  | Unstage MUST tolerate a missing `mcpServers` field (null/missing) without crashing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **MC-8**  | An unloaded `pi-mcp-adapter` MUST NOT block install/update. When servers were staged, the install, update and reinstall rows MUST carry `{requires pi-mcp-adapter}` (ADET-01), and `info` MUST tag the companion `(missing)` on its `requires:` line. Pi's built-in MCP does not count (RH-4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **MC-9**  | Variables MUST follow Claude Code's rule (AVAR-01..AVAR-05). Only Claude Code's five fields expand: stdio `command`, `args` and `env` values, and remote `url` and `headers` values. `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, project-scope `${CLAUDE_PROJECT_DIR}` and `${VAR:-default}` resolve at install. A plain `${VAR}` is left for pi-mcp-adapter. Text that pi-mcp-adapter would expand a second time is escaped. Claude Code's credential deny-list applies. Install warns about variables that are not set and about withheld credentials.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **MC-10** | `reset` MUST remove every `mcp.json` entry that carries this extension's marker, keep every other entry and member, and delete the file when nothing else is left (RST-05). No other command writes `mcp.json` (RMV-03). The MCP collision check of staging still reads it, because it holds the user's own servers, and `info` reads it for the built-in MCP status (D-NBC-08).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **MC-11** | `info` MUST show the last state that pi-mcp-adapter reported for each written server, read from the `pi-mcp-adapter/status/v1` events, without importing the adapter or connecting a server (ASTAT-01, ASTAT-02). With no state for a server, `info` shows `status unknown` or `not loaded`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

```mermaid
flowchart LR
  s[.mcp.json wrapped or unwrapped] --> u[merge in order by name, later wins]
  d{plugin.json present?} -- yes --> m[manifest mcpServers]
  d -- no --> e[marketplace entry mcpServers]
  m --> u
  e --> u
  u -- inline defect or bad path --> err[unavailable: malformed mcp]
  u -- file defect --> skip[server or file skipped]
  u -- ok --> stage["write the translated, marked entry under plugin_&lt;plugin&gt;_&lt;server&gt;_ into mcp-adapter.json"]
```

______________________________________________________________________

## 6. Functional Requirements -- Horizontal (Cross-cutting)

### 6.1 Source Parsing & Validation

| ID       | Requirement                                                                                                                                                             |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SP-1** | The parser MUST accept these forms and only these forms (see SP-1 detail below the table).                                                                              |
| **SP-2** | The parser MUST reject `owner/repo@<ref>` with a hint pointing at `https://github.com/<owner/repo>#<ref>`.                                                              |
| **SP-3** | The parser MUST reject `git@…`, any other `://` URL, and `https://github.com/<owner/repo>/tree/<ref>` (with hint about `#<ref>`).                                       |
| **SP-4** | The parser MUST reject per-user tilde forms (`~user/foo`) with a clear error.                                                                                           |
| **SP-5** | Validation of `owner/repo` MUST require exactly one slash, both halves non-empty, no further segments. Empty fragment after `#` MUST be dropped (not left empty).       |
| **SP-6** | Source factory functions (`pathSource`, `githubSource`) MUST validate at every boundary that promotes an arbitrary string into a stored source -- including state-load. |
| **SP-7** | Tilde paths MUST be stored unchanged in `state.json`; `expandTildePath` is applied at access time.                                                                      |

#### SP-1 detail -- accepted source forms

These are the forms of `marketplace add` and of a recorded source. A plugin entry of a catalog takes fewer: a text source is `.` or starts with `./`, and any other text is `unknown`, so that a path without its `./` never becomes a GitHub repository. A git repository takes an object source there (BAREPLUGINSRC-01, D-CPL4-08).

- `owner/repo` (one slash, no `@`)
- `https://github.com/owner/repo[.git][#<ref>]`
- `https://github.com/owner/repo/` and `…/repo.git/` trailing-slash variants
- `https://github.com/owner/repo#` (empty fragment dropped)
- `~`, `~/...`, `./...`, `../...`, `/...`

### 6.2 Scopes & Resolution

| ID       | Requirement                                                                                                                                                                                                                                                                                                                      |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SC-1** | The system MUST support exactly two scopes: `user` (Pi agent dir, default `~/.pi/agent/`, honoring `PI_CODING_AGENT_DIR`) and `project` (`<cwd>/.pi/`). Claude Code's `local` scope MUST NOT be introduced unless Pi adds an equivalent.                                                                                         |
| **SC-2** | All extension data lives at `<scopeRoot>/pi-claude-marketplace/`. Bridge files live at `<scopeRoot>/agents/` and `<scopeRoot>/mcp-adapter.json` (deliberately outside the extension's resources/); only `reset` writes `<scopeRoot>/mcp.json`, to remove the entries that releases before 0.20.0 wrote there (RST-05, D-NBC-08). |
| **SC-3** | A `ScopedLocations` object MUST be a typed bundle that's the only way to derive on-disk paths for an operation; hand-crafted shapes that mix scopes MUST not type-check (brand symbol).                                                                                                                                          |
| **SC-4** | Scope resolution rules for name-targeted commands. When `--scope` is provided, use that scope and error if the name is not found there. When `--scope` is omitted, search both scopes; if found in both, the project-scope record is used (project takes precedence, per CMP-5); error if found in neither.                      |
| **SC-5** | `marketplace add` defaults to `user` when scope is omitted.                                                                                                                                                                                                                                                                      |
| **SC-6** | `marketplace list`, `marketplace update` (no name), `marketplace autoupdate` (no name), and `marketplace noautoupdate` (no name) MUST enumerate both scopes when `--scope` is omitted.                                                                                                                                           |
| **SC-7** | Path containment MUST be enforced for every name-derived path: plugin data dirs, marketplace data dirs, source clone dirs, recorded skill/prompt paths, agent target paths.                                                                                                                                                      |

#### 6.2.1 Scope-aware marketplace/plugin rules

These rules clarify how marketplace records and plugin install records interact across scopes:

| ID        | Requirement                                                                                                                                                                                                                                                                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **CMP-1** | Marketplaces MAY be added independently to user scope, project scope, or both. Adding a duplicate name is forbidden only within the chosen scope (MA-8); the same marketplace name in the other scope is allowed.                                                                                                                                                              |
| **CMP-2** | Plugin lifecycle operations MUST distinguish target scope from source marketplace scope. The target scope is where plugin state and generated artifacts are written; the source marketplace scope is only where the marketplace manifest/source is read from.                                                                                                                  |
| **CMP-3** | For a project-target install, the marketplace is visible if it exists in project scope OR user scope. If both scopes contain that marketplace name, the project-scope marketplace record takes precedence as the source.                                                                                                                                                       |
| **CMP-4** | For a user-target install, the marketplace is visible only if it exists in user scope. A marketplace that exists only in project scope MUST NOT be used to install into user scope.                                                                                                                                                                                            |
| **CMP-5** | The same `<plugin>@<marketplace>` MAY be installed in both user and project target scopes. When an unqualified plugin lifecycle operation would otherwise match both installs, the project-scope install takes precedence; explicit `--scope user` or `--scope project` overrides this. Multi-target/list operations that intentionally enumerate both scopes still show both. |
| **CMP-6** | Completion MUST apply the same target-scope/source-marketplace visibility rules as execution. In particular, `install ... --scope project` completion may draw plugin names from a user-scope marketplace when no project-scope marketplace of that name exists.                                                                                                               |
| **CMP-7** | Install completion MUST suggest plugins that are **available** for the current target scope: present in a visible marketplace, resolver-installable, and not already installed in that target scope. Already-installed and unavailable plugins MUST NOT be suggested for install.                                                                                              |
| **CMP-8** | When project-target install completion sees the same marketplace name in both scopes, suggestions MUST be computed from the project-scope marketplace. When it falls back to a user-scope marketplace, the completed token remains `<plugin>@<marketplace>`; execution still writes the install to project scope.                                                              |

### 6.3 Manifest Schema & Strict Mode

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MM-1** | `marketplace.json` MUST have a string `name`, an array `plugins`, optional boolean `strict`, optional `owner.name`. Two plugins MUST NOT have the same `name` (D-PS-16). Other shapes throw a structural error.                                                                                                                                                                                                                                                                                                                               |
| **MM-2** | Plugin entries MUST validate as objects with safe-name `name`, present `source` field, optional string `description`/`version`, optional component-path fields (string OR string[]), optional opaque unsupported-component declarations, optional opaque `dependencies`. D-CPL5-08 amends this row: a field of a wrong type refuses its entry and not the marketplace. The plugin is `unavailable` with `{invalid manifest}`, and `info`, `install`, and `update` name the field and the rule.                                                |
| **MM-3** | `parsePluginSource` MUST classify into `path`/`github`/`url`/`git-subdir`/`npm` or `unknown`-with-reason. Only `path` is installable in V1; the rest are parsed and reported via resolver notes. A plugin entry goes through `parseEntrySource`, which accepts as a text only `.` and a path that starts with `./` (BAREPLUGINSRC-01, D-CPL4-08).                                                                                                                                                                                             |
| **MM-4** | A non-relative string source (e.g., `foo/bar` without `./` or `../`) MUST become `{ kind: "unknown", reason: "non-relative string source ... }` rather than `{ kind: "github" }`.                                                                                                                                                                                                                                                                                                                                                             |
| **MM-5** | `strict=true` (default) -- resolver takes union of marketplace-entry, plugin-manifest, implicit-by-convention components (skills/, commands/, agents/ dirs), and standalone-file declarations (hooks/hooks.json, .mcp.json). D-RG2-03 amends this row: the resolver reads the entry's own boolean `strict` for one case, the `strict: false` conflict of MM-6.                                                                                                                                                                                |
| **MM-6** | `strict=false` -- resolver uses marketplace-entry declarations only; plugin-manifest declarations of unsupported components OR convention-detected unsupported declarations MUST cause a "component declarations conflict" non-installable result. As built (D-RG2-03): with a `plugin.json` present, a `strict: false` entry that holds `hooks`, `commands`, `agents`, `skills`, `outputStyles`, or `themes`, whatever the value, makes the plugin `unavailable` with `{invalid manifest}` and Claude Code's conflicting-manifests sentence. |
| **MM-7** | `strict=false`: a manifest/standalone `mcpServers` declaration without an entry-level declaration MUST also conflict.                                                                                                                                                                                                                                                                                                                                                                                                                         |

### 6.4 Plugin Compatibility Resolver

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PR-1** | The resolver MUST return a three-way discriminated state -- `installable` / `partially-available` / `unavailable` (RSTATE-01) -- replacing the original binary `installable: true \| false`. The `installable` and `partially-available` arms carry `pluginRoot`; the `unavailable` arm MUST NOT expose `pluginRoot` (RSTATE-03, NFR-7 refined not weakened).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **PR-2** | The resolver MUST yield `unavailable` for structural defects: non-`path` source kind, source path escaping marketplace root, source directory missing on disk, malformed plugin manifest, malformed `mcpServers`, a component path that's not a non-empty string, a component path escaping the plugin root, an array-form supported-component path. Declared or convention-detected UNSUPPORTED component kinds instead yield the `partially-available` arm when the plugin also has a supported component, and `unavailable` when it has none (PR-3, D-NSC-01, RSTATE-01..02). As built (D-CPL5-02, D-CPL5-08): a `plugin.json` with no `name`, with a name that breaks a rule of Claude Code, or with a field of a wrong type gives `{invalid manifest}`, and one with a syntax error gives `{unparseable}`. `info`, `install`, and `update` name the rule, and never the value. |
| **PR-3** | An unsupported component name (e.g., hooks) MUST produce a note `contains <name>`. When the plugin also has a supported component, the plugin is in the `partially-available` arm: it disqualifies a default install but is partially installable via `--partial` (RSTATE-04 / FORCE-01). When the plugin has no supported component, it MUST resolve `unavailable` with one note for each unsupported kind, and `--partial` MUST NOT install it (D-NSC-01). A supported component is a supported kind (skills, commands, agents, workflows, hooks), or a declared MCP server that at least one MCP implementation runs under the neutral verdict (D-P3-01). Claude Code hosts LSP servers and hook modules. This project does not support them, by a project decision (D-CPL-02), so a plugin with nothing else has nothing to install.                                            |
| **PR-4** | The resolver MUST detect implicit components by convention only when the corresponding manifest field is absent. The conventions are: supported component dirs (`skills/`, `commands/`, `agents/`); `hooks/hooks.json` (an unsupported `hooks` declaration); and `.mcp.json` (a supported `mcpServers` declaration).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **PR-5** | When `dependencies` are present, the resolver MUST add note `declares dependencies that must be installed manually` but MUST keep the plugin installable.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **PR-6** | `requireInstallable` MUST narrow a `ResolvedPlugin` to its installable variant or throw `Plugin "<n>" is not installable: <notes>` (or `is no longer installable` for update).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **PR-7** | A structural defect (unreadable/invalid manifest, malformed `hooks.json`, path / NFR-10 containment violation) MUST yield `unavailable` and take PRECEDENCE over unsupported component kinds -- a plugin that is both broken and partial resolves `unavailable` (RSTATE-02).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **PR-8** | Two narrowing gates MUST exist: `requireInstallable` (→ `installable` only; default path, PR-6) and `requirePartialInstallable` (→ `installable \| partially-available`; the `--partial` path) (RSTATE-04).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **PR-9** | Unsupported-component reasons MUST be derived per-kind from the component list as a marker family distinct from structural reasons, and MUST be identical across `list`, `info`, and every partial state (RSTATE-05). A plugin that is `unavailable` only for its unsupported kinds shows the same per-kind markers, read from its notes (D-NSC-01). A kind note beside a structural note keeps the `unsupported source` marker (D-90-05).                                                                                                                                                                                                                                                                                                                                                                                                                                          |

### 6.5 Resource Naming, Generation & Conflicts

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **RN-1** | Generated names MUST be deterministic functions of `(plugin, source-name)`. Skill: `<plugin>-<skill>` (prefix elided). Command: `<plugin>:<command>` (prefix elided). Agent: `pi-claude-marketplace-<plugin>-<agent>` (the complete validated source name is preserved, including any `<plugin>-` prefix).                                                                                                                                                                                                                                                                                                                                                         |
| **RN-2** | All names -- marketplace, plugin, skill, command, agent, MCP server -- MUST be `assertSafeName`: non-empty, trimmed, not `.`/`..`, no path separators, no control chars.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **RN-3** | Cross-plugin install conflict guard MUST run BEFORE any disk write and MUST list every conflicting name in one message.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **RN-4** | Cross-marketplace agent ownership: re-staging an agent name owned by a different `(marketplace, plugin)` MUST throw with the conflicting owner identified.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **RN-5** | MCP server-name collisions MUST be checked against pi-mcp-adapter's nine config sources, later source winning (see MC-4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **RN-6** | Within a single plugin, two distinct skill or command source names that elide to the same generated name (e.g., a plugin `foo` with sources `foo-bar` and `bar`) MUST NOT throw. The second occurrence is the D-07 first-wins skip and a warning. That holds for skills (D-141-04) and for commands (D-141-01), where the collision is reachable between two files of one directory as well as between two declared entries. Both warnings name the WINNING source. A source name equal to the plugin name becomes skill `foo` and command `foo:foo`. (For agents, AG-12 skips only exact source-name duplicates; distinct complete source names do not collapse.) |

### 6.6 Tab Completion

| ID        | Requirement                                                                                                                                                                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **TC-1**  | The first positional after `/claude:plugin` MUST surface `browse / install / uninstall / update / list / marketplace`.                                                                                                                                                             |
| **TC-2**  | After the `marketplace` keyword, completion MUST surface `add / remove / list / update / autoupdate / noautoupdate` (and `rm` is accepted but not surfaced).                                                                                                                       |
| **TC-3**  | Whenever the cursor sits at a token starting with `-` (single OR double dash), completion MUST surface `--scope` plus, for `list`, `--installed / --available / --unavailable`. Single-dash and double-dash MUST behave identically (Pi has no short flags).                       |
| **TC-4**  | The token immediately following `--scope` MUST surface `user` and `project` only.                                                                                                                                                                                                  |
| **TC-5**  | For `list <here>` and `marketplace <remove\|rm\|update\|autoupdate\|noautoupdate> <here>`, completion MUST list the union of marketplace names from both scopes.                                                                                                                   |
| **TC-6**  | For `install / uninstall / update <here>`, completion MUST emit `<plugin>@<marketplace>` tokens (see TC-6 detail below the table). `install` completion MUST be available-only per CMP-6..CMP-8.                                                                                   |
| **TC-7**  | All terminal completions MUST include a trailing space so the next argument can be typed without a manual space. The system MUST also collapse a "double space" caused when text already follows the cursor (fish-style normalization), scoped to lines invoking `/claude:plugin`. |
| **TC-8**  | Manifest-load failures during plugin completion for one marketplace MUST NOT blank completion for the others (per-marketplace soft-fail to empty set).                                                                                                                             |
| **TC-9**  | Completion MUST NOT reject when a scope's `state.json` does not load: Pi does not await the lookup, and a rejection ends the Pi process (NFR-2). That scope offers no completion, and the other scope offers its own. The load and the command the user runs report the state.     |
| **TC-10** | In Pi's terminal, Enter MUST run a `/claude:plugin` command as typed once its last word is finished and it needs no other argument: the menu MUST NOT open by itself there. Tab MUST still offer the next argument. A typed trailing space asks for one, so the menu opens there.  |

#### TC-6 detail -- `<plugin>@<marketplace>` token rules

- Plugins unique to one marketplace produce a fully-qualified `name@mp` suggestion (with trailing space).
- Plugins present in multiple marketplaces produce `name@` (no trailing space) so the user picks a marketplace next.
- For `install`, candidate plugins are available-only for the current target scope (CMP-7). With no `--scope`, the target scope is `user`; with `--scope project`, candidates may come from project marketplaces or user marketplaces according to CMP-3/CMP-8.
- For `uninstall` and `update`, candidates come from installed plugins. If a plugin is installed in both user and project target scopes and `--scope` is omitted, the project-scope install is the completion target (CMP-5); explicit `--scope` overrides.
- `update` (only) MUST also accept `@<marketplace>` for the marketplace-only target.

### 6.7 Argument Parsing

| ID       | Requirement                                                                                                                                                                                                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AP-1** | Tokenization MUST honor single and double quotes for arguments containing spaces.                                                                                                                                                                           |
| **AP-2** | `--scope` MUST require exactly `user` or `project` as its value; missing value or any other value MUST raise a clear error.                                                                                                                                 |
| **AP-3** | Subcommand routing MUST dispatch empty input to the browse picker (interactive mode) / list fallback (non-interactive mode), and surface a `Usage:` block on unknown input (top-level and `marketplace`-nested).                                            |
| **AP-4** | `--scope` MUST be accepted at any position in the arg list; positionals are extracted in order.                                                                                                                                                             |
| **AP-5** | Every command MUST reject unknown long flags and surplus positional arguments before dispatch.                                                                                                                                                              |
| **AP-6** | Flag extraction MUST preserve quoted positional text, including explicitly empty arguments, and retain a scope value even when that value spells `--local`. A supplied empty or whitespace-only optional argument MUST be rejected, not treated as omitted. |

### 6.8 Reload Hint & Soft-Dependency Probing

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **RH-1** | A reload hint MUST be emitted ONLY when generated resources changed. Operations that change nothing (e.g., `marketplace add` to a brand-new marketplace, `update` with everything `unchanged`) MUST NOT emit one.                                                                                                                                                                                                                                                                                                                   |
| **RH-2** | The hint format. For a single name: `Run /reload to <verb> it.` For N names: `Run /reload to <verb> "n1", "n2", ...".` Verbs: `load` (install), `refresh` (update / cascade), `drop` (uninstall, remove).                                                                                                                                                                                                                                                                                                                           |
| **RH-3** | `pi-subagents` detection MUST probe for a tool named `subagent` in `pi.getAllTools()`.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **RH-4** | `pi-mcp-adapter` detection MUST match any of: an extension command named `mcp-adapter` in `pi.getCommands()`, or `mcp-adapter:<n>` when Pi suffixes a name that two extensions registered; or any extension command or tool whose `sourceInfo.source` substring-matches `pi-mcp-adapter` (covers `npm:pi-mcp-adapter`, `github:.../pi-mcp-adapter`, local-path forms). A prompt template or skill MUST NOT count, whatever its source, and a tool named `mcp` alone MUST NOT count, and Pi's built-in MCP MUST NOT count (ADET-02). |
| **RH-5** | When a soft dep is not loaded AND staged resources of its kind exist, the install, update and reinstall rows MUST carry `{requires pi-subagents}` or `{requires pi-mcp-adapter}` (ADET-01). `info` MUST tag a missing companion `(missing)` on its `requires:` line. Pi's built-in MCP does not count (RH-4).                                                                                                                                                                                                                       |

### 6.9 State Persistence, Migration & Concurrency

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ST-1** | State MUST live at `<extensionRoot>/state.json`. Its `schemaVersion` names the generation of every file the extension derives in the scope, and this build reads and writes only its own value (GEN-01). A scope with another value is skipped at load, and every command except `reset`, `help` (plugin and marketplace), and `reload` refuses it (GEN-02, GEN-03). Save MUST be atomic (tmp + rename). |
| **ST-2** | Per-marketplace records MUST carry: name, scope, source, addedFromCwd, manifestPath, marketplaceRoot, optional lastUpdatedAt, optional autoupdate, plugins map.                                                                                                                                                                                                                                          |
| **ST-3** | Per-plugin install records MUST carry: version, `resolvedSource` (an absolute filesystem path string; always absolute, no kind discriminator), compatibility, resources (skills, prompts, agents, mcpServers), installedAt, updatedAt.                                                                                                                                                                   |
| **ST-4** | Marketplace records MUST carry `manifestPath`, `marketplaceRoot`, and `lastSuccessfulManifest`. No load derives or saves a missing field (RMV-01), and a record without one is malformed.                                                                                                                                                                                                                |
| **ST-5** | Plugin records MUST carry `resources.agents` and `resources.mcpServers` (GEN-05). No load fills a missing one (RMV-01).                                                                                                                                                                                                                                                                                  |
| **ST-6** | Source-record validation MUST funnel through the same factory as parse-time validation, so corrupt state is caught at load.                                                                                                                                                                                                                                                                              |
| **ST-7** | All mutating operations MUST run inside `withStateGuard`, which re-loads fresh state on entry, hands the closure a mutable copy, saves only if the closure does not throw, and returns whatever the closure returns.                                                                                                                                                                                     |
| **ST-8** | Concurrent install/uninstall MUST be detected at commit time and treated as either a soft-converge (uninstall: record already gone → skip delete) or hard-fail-with-rollback (install: record now present → roll back).                                                                                                                                                                                  |
| **ST-9** | Update MUST detect concurrent change at commit (`installed=false` or `version !== fromVersion`) and abort with `changed concurrently; retry the update.`                                                                                                                                                                                                                                                 |

### 6.10 Path Safety & Containment

| ID       | Requirement                                                                                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PS-1** | Every name-derived path MUST be path.resolve'd and checked with `assertPathInside(parent, child)`. Violations throw `PathContainmentError`.           |
| **PS-2** | Plugin source paths MUST be relative; absolute paths in `source.path` (string-form) MUST be rejected by the resolver as unavailable.                  |
| **PS-3** | Component paths in `plugin.json` and `marketplace.json` MUST be relative; absolute paths produce a resolver note and disqualify install.              |
| **PS-4** | Containment violations during rollback MUST propagate (state corruption is loud), NOT be folded into a soft "rollback partial" line.                  |
| **PS-5** | Generated agent files MUST be inside `locations.agentsDir`; agent-staging tmp files inside `locations.agentsStagingDir`; both checked at every write. |

### 6.11 Atomic Staging, Commit & Rollback

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AS-1** | All disk-write phases MUST stage to a tmp dir on the same filesystem as the destination, then atomic-rename.                                                                                                                                                                                                                                          |
| **AS-2** | Install ordering MUST be: skills/prompts → agents → MCP servers → state commit.                                                                                                                                                                                                                                                                       |
| **AS-3** | Update MUST be three-phase: prepare in tmp → state-guard swap (with old-resource snapshot) → physical replace + soft-dep commit.                                                                                                                                                                                                                      |
| **AS-4** | Rollback MUST collect failures from each phase (`skills/prompts`, `agents`, `mcpServers`, `data dir`) into a single `(rollback partial: [phase] msg; …)` summary on the thrown error.                                                                                                                                                                 |
| **AS-5** | Cleanup leaks MUST be appended to errors via `appendLeaks`/`appendLeakToError` so a leak doesn't mask the original cause.                                                                                                                                                                                                                             |
| **AS-6** | Post-commit cleanup leaks (e.g., uninstall data-dir rm failure, marketplace-update completion-cache refresh failure) are intentionally NOT surfaced. Because the cleanup runs only AFTER the durable atomic state save, a leak cannot corrupt state; the warning surface was dropped to reduce notification noise. The underlying cleanup still runs. |
| **AS-7** | Specific guidance MUST be emitted when an install rollback leaves orphan agent index entries. When the whole-plugin index is unreadable: `MANUAL RECOVERY REQUIRED: agent index could not be loaded …`. When specific entries are orphaned: `MANUAL RECOVERY REQUIRED: one or more agent files could not be removed …`.                               |
| **AS-8** | An empty `mcpServers` map combined with no previous-ours entries MUST NOT materialize `mcp-adapter.json`.                                                                                                                                                                                                                                             |
| **AS-9** | An empty agents source dir AND no previous-ours entries MUST NOT materialize the scoped agents dir or the index file.                                                                                                                                                                                                                                 |

### 6.12 Error Surfaces & Severity

| ID       | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ES-1** | All user-visible failure modes MUST go through `ctx.ui.notify(message, severity)`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **ES-2** | `severity` choices. Default (success): operation fully succeeded. `warning`: operation succeeded but produced cleanup leaks, partial failures, soft-dep warnings, or cascade skips/fails. `error`: operation did not succeed; state unchanged or fully rolled back.                                                                                                                                                                                                                                                                                                                                                                                                  |
| **ES-3** | Usage errors (malformed args, unknown subcommand, missing required positional) MUST surface at `error` severity with the relevant Usage block appended.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **ES-4** | Errors MUST include the original cause via `Error.cause` chain; `formatErrorWithCauses` MUST flatten the chain (bounded depth 5) for cascade reporting.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **ES-5** | v1.3 supersedes the V1 ES-5 marker strings; see the "ES-5 Supersession Table" section of `docs/messaging-style-guide.md` for the replacement table.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **ES-6** | The partial-feature severities (SEV-01..05) stamp the partial surfaces. A direct `install --partial` / `update --partial` degrade renders at `info` with no `Warning:` summary (FORCE-04). Installing a `partially-available` plugin WITHOUT `--partial` renders at `error` WITH the frozen hint trailer `Re-run with --partial to install the supported components.` (SEV-02 / D-70-01); installing an `unavailable` plugin, whatever the cause (a structural defect, or no supported component, D-NSC-01), renders at `error` with NO `--partial` hint (SEV-02 / D-70-02). The hint references only the user's own flag, with no plugin/marketplace interpolation. |

### 6.13 Internationalization, Logging & Telemetry

| ID       | Requirement                                                                                                                                                                                                                                                                                                                      |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **IL-1** | All user-visible messages MUST be English-only in V1; no message catalog, no locale negotiation.                                                                                                                                                                                                                                 |
| **IL-2** | Every user-visible message MUST be delivered through `ctx.ui.notify(message, severity)` (see ES-1). Direct writes to `process.stdout`/`process.stderr` are forbidden in command and bridge code.                                                                                                                                 |
| **IL-3** | Retired by RMV-01, which removed the load-time `state.json` conversion and the warning it wrote to the console. No code path writes a warning to the console now. The one console call left is the `console.error` of `shared/debug-log.ts`, which writes the debug log only when `PI_CLAUDE_MARKETPLACE_DEBUG` is `1` (OBS-01). |
| **IL-4** | V1 MUST NOT emit telemetry (no metrics, no event sink, no analytics endpoint). Adding telemetry is a successor-architecture concern.                                                                                                                                                                                             |
| **IL-5** | The successor architecture should consider: a pluggable message catalog for i18n; a structured event channel for `success` / `warning` / `error` / `cleanup-leak` / `rollback`; and severity-aware log levels separate from the user-facing notify channel.                                                                      |

______________________________________________________________________

## 7. User Journeys

### 7.1 First-time install (happy path)

```mermaid
journey
  title First-time install of a Claude plugin into Pi
  section Discovery
    User reads about a plugin: 4: User
    Pi prompts to add a marketplace: 3: Pi
  section Add the marketplace
    Run /claude:plugin marketplace add owner/repo: 5: User
    Extension git-clones into staging: 4: Extension
    Manifest read + state save: 4: Extension
    "Added marketplace ... in user scope.": 5: User
  section Browse plugins
    Run /claude:plugin list: 5: User
    See nested tree by scope: 5: User
  section Install
    Run /claude:plugin install hello@official: 5: User
    Resolver checks compatibility: 4: Extension
    Two-phase staging into resources/skills + prompts: 4: Extension
    Reload hint emitted: 5: Extension
  section Activate
    Run /reload: 5: User
    Skill auto-triggers and command available: 5: User
```

### 7.2 Plugin with agents and MCP servers, soft-deps unloaded (degraded path)

```mermaid
journey
  title Install a richer plugin without pi-subagents/pi-mcp-adapter loaded
  section Install
    Run /claude:plugin install rich@official: 5: User
    Resolver classifies plugin as installable with agents + MCP: 4: Extension
    Skills + prompts staged: 4: Extension
    Agents staged into scope/agents/: 4: Extension
    MCP servers written to scope/mcp-adapter.json: 4: Extension
    State commit succeeds: 4: Extension
  section Soft-dep markers
    Row carries the requires pi-subagents marker: 3: Extension
    Row carries the requires pi-mcp-adapter marker: 3: Extension
    Reload hint appended: 4: Extension
  section User remediation
    pi install npm:pi-subagents: 5: User
    pi install npm:pi-mcp-adapter: 5: User
    Run /reload: 5: User
    Agents and MCP servers now discoverable: 5: User
```

### 7.3 GitHub source -- non-fast-forward divergence (unhappy path, recovery)

```mermaid
journey
  title marketplace update encounters a non-fast-forward divergence
  section Trigger
    Run /claude:plugin marketplace update mp: 4: User
    Extension git-fetches origin: 4: Extension
    git pull --ff-only fails (divergence): 1: Extension
  section Surface
    Error notify: "git ... fatal: ...": 1: Extension
    State is untouched (manifestPath/Root unchanged): 4: Extension
  section Recovery
    Run /claude:plugin marketplace remove mp: 4: User
    Run /claude:plugin marketplace add ...: 4: User
    Re-install plugins: 5: User
```

### 7.4 Plugin removal with locked data dir (warning, retryable)

```mermaid
journey
  title Uninstall when the per-plugin data dir cannot be removed
  section Uninstall
    Run /claude:plugin uninstall plugin@mp: 4: User
    Recorded skills/prompts removed: 4: Extension
    Agents unstaged: 4: Extension
    MCP entries dropped: 4: Extension
    State commit (record removed): 4: Extension
  section Cleanup leak
    chmod-protected data dir rm fails: 2: Extension
    cleanupWarnings populated with leaked path: 2: Extension
    Severity warning, message names the path: 3: Extension
  section User remediation
    User removes leaked path manually: 4: User
    Future installs see a clean slate: 5: User
```

### 7.5 Concurrent install converges via state-guard (race recovery)

```mermaid
journey
  title Two install invocations race on the same plugin
  section Both invocations begin
    Process A reads state (plugin not installed): 4: User
    Process B reads state (plugin not installed): 4: User
  section A wins the commit
    A stages skills, agents, MCP: 4: Extension
    A enters state-guard, re-reads state, sees no record, saves NEW: 5: Extension
    A emits Run /reload to load it.: 5: User
  section B detects the race at commit
    B stages skills, agents, MCP: 4: Extension
    B enters state-guard, re-reads state, sees A's record: 3: Extension
    B detects concurrent install (PI-15), rolls back staged resources: 3: Extension
    B reports plugin "X" was installed by another process; retry if needed.: 3: User
  section No corruption
    State has exactly one install record: 5: User
    Disk has exactly one set of staged resources: 5: User
```

### 7.6 Marketplace remove with unloaded soft-deps (reload hint emitted)

```mermaid
journey
  title Remove a marketplace whose plugins staged agents and MCP servers when pi-mcp-adapter is unloaded
  section Setup
    Marketplace mp has plugin pl with agents and MCP entries: 4: User
    pi-mcp-adapter is not loaded in this Pi session: 3: User
  section Remove
    Run /claude:plugin marketplace remove mp: 4: User
    Cascade unstages agents (pi-subagents loaded; succeeds): 4: Extension
    Cascade unstages MCP entries (writes the scope's mcp-adapter.json directly): 4: Extension
    State commit drops the marketplace record: 5: Extension
  section Surfaced messaging
    Success line: Removed marketplace mp: 5: User
    Reload hint per MR-8: Run /reload to drop "pl".: 4: User
  section Followup
    User loads pi-mcp-adapter and runs /reload: 5: User
    pi-mcp-adapter no longer lists the removed servers: 5: Extension
```

______________________________________________________________________

## 8. State Diagrams

### 8.1 Per-plugin state

```mermaid
stateDiagram-v2
  [*] --> NotPresent
  NotPresent --> Available : marketplace add\n(plugin in manifest)
  NotPresent --> Unavailable : marketplace add\n(unsupported source/components)
  Available --> Installed : install
  Available --> Unavailable : marketplace update\n(component classes added)
  Installed --> InstalledUpgradable : marketplace update\n(manifest version differs)
  InstalledUpgradable --> Installed : update
  Installed --> Available : uninstall
  Installed --> Available : marketplace remove\n(cascade)
  Unavailable --> Available : marketplace update\n(plugin became compatible)
  Available --> NotPresent : marketplace remove
  Installed --> NotPresent : marketplace remove
  Unavailable --> NotPresent : marketplace remove
```

### 8.2 Per-marketplace state

```mermaid
stateDiagram-v2
  [*] --> Configured : marketplace add (success)
  Configured --> Configured : marketplace update\nmarketplace autoupdate\nmarketplace noautoupdate
  Configured --> ConfiguredAutoupdate : marketplace autoupdate
  ConfiguredAutoupdate --> Configured : marketplace noautoupdate
  Configured --> [*] : marketplace remove (full success)
  ConfiguredAutoupdate --> [*] : marketplace remove (full success)
  Configured --> ConfiguredPartial : marketplace remove (failure on one or more plugins)
  ConfiguredPartial --> Configured : retry remove (after fixing root cause)
  ConfiguredPartial --> [*] : retry remove (full success)
```

### 8.3 Install transaction

```mermaid
stateDiagram-v2
  [*] --> Validating
  Validating --> NotInstallable : resolver rejects
  Validating --> Conflict : cross-plugin name conflict
  Validating --> StagingSkillsPrompts : pre-checks pass
  StagingSkillsPrompts --> StagingAgents : success
  StagingSkillsPrompts --> Failed : staging error\n(no on-disk changes)
  StagingAgents --> StagingMcp : success
  StagingAgents --> RollingBack : staging error
  StagingMcp --> Committing : success
  StagingMcp --> RollingBack : staging error
  Committing --> Installed : state-guard save ok
  Committing --> RollingBack : concurrent install or save error
  RollingBack --> [*] : rollback complete\n(possibly with warnings)
  Failed --> [*]
  NotInstallable --> [*]
  Conflict --> [*]
  Installed --> [*]
```

### 8.4 Update transaction (3-phase)

```mermaid
stateDiagram-v2
  [*] --> Refreshing
  Refreshing --> ResolvingTarget : syncClone (github) or noop (path)
  ResolvingTarget --> NoChange : toVersion == fromVersion
  ResolvingTarget --> Preparing : version differs
  Preparing --> SwappingState : staging tmp ok
  Preparing --> AbortStaging : staging error\n(rollback partial: ...)
  SwappingState --> ReplacingDisk : state-guard saves NEW
  SwappingState --> AbortConcurrent : concurrent change\n(changed concurrently; retry the update)
  ReplacingDisk --> Committing : old removed, new in place
  ReplacingDisk --> RecoveryRequired : phase 3 error\n(state already NEW)
  Committing --> Updated : agents/MCP committed
  Committing --> RecoveryRequired : commit error
  AbortStaging --> [*]
  AbortConcurrent --> [*]
  RecoveryRequired --> [*] : message advises\nuninstall + install
  NoChange --> [*]
  Updated --> [*]
```

______________________________________________________________________

## 9. Architecture Diagrams

### 9.1 Extension module layout (V1)

```mermaid
flowchart TB
  subgraph entry [Entry]
    idx[index.ts<br/>/claude:plugin command + resources_discover + session_start]
  end

  subgraph commands [commands/]
    router[router.ts]
    addmp[add-marketplace.ts]
    rmmp[remove-marketplace.ts]
    listmp[list-marketplaces.ts]
    updmp[update-marketplace.ts]
    aump[marketplace-autoupdate.ts]
    inst[install-plugin.ts]
    uninst[uninstall-plugin.ts]
    upd[update.ts]
    pluglist[list.ts]
    refparse[_plugin-ref.ts]
    cargs[_args.ts]
  end

  subgraph marketplace [marketplace/]
    mp_add[add.ts]
    mp_rm[remove.ts]
    mp_upd[update.ts]
    mp_au[autoupdate.ts]
    mp_man[manifest.ts]
    mp_git[git.ts]
    mp_rs[resolve-scope.ts]
  end

  subgraph plugin [plugin/]
    pl_inst[install-flow.ts + install-outcome.ts]
    pl_uninst[uninstall.ts]
    pl_upd[update.ts]
    pl_res[resolve.ts]
    pl_list[list.ts]
    pl_lc[lifecycle.ts]
    pl_vars[vars.ts]
  end

  subgraph agent [agent/]
    ag_st[stage.ts]
    ag_cv[convert.ts]
    ag_fm[frontmatter.ts]
  end

  subgraph mcp [mcp/]
    mc_st[stage.ts]
    mc_us[unstage.ts]
    mc_mk[marker.ts]
    mc_doc[adapter-doc.ts]
    mc_ent[adapter-entry.ts]
    mc_sub[substitute.ts]
  end

  subgraph shared [Shared]
    types[types.ts]
    src[sources.ts]
    valid[validation.ts]
    args[args.ts]
    errs[errors.ts]
    fs[fs-utils.ts]
    loc[location/index.ts]
    state[state/io.ts]
    txn[transaction/state-guard.ts]
    pres_rh[presentation/reload-hint.ts]
    pres_cs[presentation/cascade.ts]
    pres_ml[presentation/marketplace-list.ts]
    res_st[resource/stage.ts]
    comp[completions.ts]
  end

  idx --> commands
  commands --> marketplace
  commands --> plugin
  commands --> shared
  marketplace --> shared
  plugin --> agent
  plugin --> mcp
  plugin --> shared
  agent --> shared
  mcp --> shared
```

### 9.2 Persistence layout per scope

```text
<scopeRoot>/                          # Pi agent dir (user; defaults to ~/.pi/agent) or <cwd>/.pi (project)
├── pi-claude-marketplace/               # extensionRoot
│   ├── state.json                    # marketplaces + plugins
│   ├── agents-index.json             # generated-agent index
│   ├── agents-staging/               # tmp dir for in-flight agent staging
│   ├── staging/                      # tmp dir for skills/prompts staging
│   ├── data/<marketplace>/<plugin>/  # ${CLAUDE_PLUGIN_DATA}
│   ├── sources/<marketplace>/        # github clones (path sources don't touch)
│   └── resources/
│       ├── skills/<plugin>-<skill>/SKILL.md
│       └── prompts/<plugin>:<command>.md
├── agents/                           # pi-subagents reads here (NOT extensionRoot)
│   └── pi-claude-marketplace-<plugin>-<agent>.md
├── mcp-adapter.json                  # pi-mcp-adapter reads here (NOT extensionRoot)
└── mcp.json                          # entries of releases before 0.20.0; only reset writes it (RST-05)
```

### 9.3 Soft-dependency probing

```mermaid
flowchart LR
  ext[pi-claude-marketplace] --> probe[hasLoadedPiSubagents / hasLoadedPiMcpAdapter]
  probe --> tools["pi.getAllTools()"]
  probe --> commands["pi.getCommands()"]
  tools -- "name == 'subagent'" --> sa[pi-subagents loaded]
  commands -- "extension command 'mcp-adapter' (or 'mcp-adapter:n')" --> mc[pi-mcp-adapter loaded]
  commands -- "extension command sourceInfo.source contains 'pi-mcp-adapter'" --> mc
  tools -- "sourceInfo.source contains 'pi-mcp-adapter'" --> mc
  probe -- "no arm matches" --> none[Soft dep unloaded → emit warning]
```

______________________________________________________________________

## 10. Non-functional Requirements

| ID         | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **NFR-1**  | All disk mutations MUST be atomic at the file level (tmp + rename or atomic JSON write).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **NFR-2**  | No fix may require a Pi process restart: `/claude:plugin apply`, then `/reload`, MUST suffice (APL-D2). A scope that another generation of the extension wrote needs `/claude:plugin reset`, then `/reload` (D-NBC-07).                                                                                                                                                                                                                                                                                                                                                                                                         |
| **NFR-3**  | All operations MUST be safe to retry on transient failure (idempotent or fail-clean).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **NFR-4**  | The extension MUST work with Node 22.22.2 or a later 22.x release, Node 24.15.0 or a later 24.x release, and Node 26.0.0 or later.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **NFR-5**  | `list`, `info` without `--fetch`, `uninstall`, `marketplace remove`, and a load without `autoapply` MUST stay network-free. Git marketplace add and update operations can use the network. Git plugin materialization can use the network on a cache miss. A version constraint can read source tags. Hosted marketplace add and update operations download the catalog. Their apply, reset, install, and autoupdate callers reuse those operations (D-NBC-03). A supported plugin package step can contact its package registry. A path-source plugin uses the network only for that package step inside a cloned marketplace. |
| **NFR-6**  | The full quality bar is `npm run check`: type checking, ESLint, Fallow, Prettier, source/test pairing, unit tests, integration tests, behavioral tests, and 100% direct coverage for every source/test pair. The successor MUST keep these gates.                                                                                                                                                                                                                                                                                                                                                                               |
| **NFR-7**  | The TypeScript surface MUST use `strictly typed` resolved-plugin variants -- installable consumers do not get to read `pluginRoot` from a non-installable plugin.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **NFR-8**  | The successor SHOULD cache marketplace manifests with mtime invalidation to remove the per-`list` re-read cost (BACKLOG performance item).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **NFR-9**  | The system MUST never print sensitive paths beyond what's already in the user's terminal session.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **NFR-10** | The system MUST refuse to write outside `<scopeRoot>/pi-claude-marketplace/`, `<scopeRoot>/agents/`, `<scopeRoot>/mcp-adapter.json`, or `<scopeRoot>/mcp.json` (only `reset` writes it, to remove the entries an earlier release marked, D-NBC-08) for any reason.                                                                                                                                                                                                                                                                                                                                                              |
| **NFR-11** | The Pi extension API dependency is `@earendil-works/pi-coding-agent`, with peer range `>=1.0.0` and development range `^1.0.0`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **NFR-12** | The Claude `marketplace.json` parser is forward-compatible: it does not check or assume any schema version field. Unknown plugin source kinds parse to `{ kind: "unknown", reason }` rather than failing. The parser targets the de-facto schema observable in `anthropics/claude-plugins-official` as of the V1 implementation date.                                                                                                                                                                                                                                                                                           |

______________________________________________________________________

## 11. Out of Scope (V1)

These items are documented in `BACKLOG.md` and intentionally deferred from V1 to keep the surface manageable:

- **Components beyond skills/commands/agents/mcpServers** -- hooks, lspServers, monitors, themes, output styles, syntax highlighting, hooks modules, channels, userConfig, settings (each integrated through dedicated Pi extensions where appropriate). A plugin's `<pluginRoot>/bin` is already runtime-honored (appended to `PATH` at load, PENV-01) rather than dropped; only heavier binary-asset provisioning (BINP-01) stays deferred, so a `binaries` map from an official marketplace makes the plugin partially available.
- **Plugin sources beyond local paths** -- github / git / git-subdir / npm object sources surface as unavailable.
- **Marketplace source kinds beyond GitHub + local** -- SSH URLs, arbitrary HTTPS git URLs, remote `marketplace.json` URLs, sparse checkout, browser-paste tree URLs.
- **Claude `local` scope** (no Pi equivalent).
- **Managed/allowlist/blocklist policies** (no Pi equivalent).
- **Automatic dependency resolution / pruning** -- manual-install warning only.
- **Custom component-path arrays as supplemental** -- currently the explicit declaration replaces the default rather than supplementing it. Spec says it should supplement. For commands, a marketplace entry's declaration now supplements the folder (D-CF3-04); a `plugin.json` declaration still replaces it, as in Claude Code.
- **Performance: manifest caching with mtime invalidation.**
- **Rich interactive marketplace/plugin selectors.**
- **JSON output / dry-run modes for install/update/uninstall.**
- **Session-start autoupdate run** (Claude Code parity).
- **`info` subcommand** for plugins/marketplaces.
- **Mutating LLM tools** for install/update/remove.

______________________________________________________________________

## 12. Acceptance Criteria Summary

The V1 implementation has unit and integration tests covering the requirements above; each requirement traces to at least one named test. Representative examples by area:

| Area               | Representative tests (excerpts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Source parsing     | "owner/repo parses as github source"; "owner/repo@v1 throws and points users at the URL form"; "`https://github.com/owner/repo/tree/main` throws with hint about `#<ref>`"; "~user/foo throws"; "SSH URL throws not supported yet"                                                                                                                                                                                                                                                                                       |
| Add marketplace    | "addMarketplace adds a record from fixture manifest"; "addMarketplace clones a github source into sourceCloneDir and writes state"; "addMarketplace cleans up staging when the manifest is missing in the clone"; "addMarketplace rejects when sourceCloneDir already exists from a prior crash"                                                                                                                                                                                                                         |
| Remove marketplace | "removeMarketplace deletes marketplace and its installed plugin records"; "removeMarketplace converges state even when a plugin's resources can't be cleaned"; "removeMarketplace retains the github source clone dir when a plugin cleanup fails"                                                                                                                                                                                                                                                                       |
| Update cascade     | "update cascade re-stages installed plugins whose version bumped"; "update cascade marks plugins that became uninstallable as skipped"; "update cascade does not auto-install new plugins"; "updateMarketplace skips plugin cascade when autoupdate flag is off"                                                                                                                                                                                                                                                         |
| Plugin install     | "install compatible plugin writes staged resources"; "project-scope install can use a user-scope marketplace when absent in project scope"; "user-scope install rejects a project-only marketplace"; "same plugin can be installed in both scopes"; "same-scope resource conflict blocks install"; "install retains distinct complete agent names"; "install keeps the first exact duplicate and reports both full source paths"; "install rollback removes a pre-existing per-plugin data dir on agent-staging failure" |
| Plugin update      | "update no-ops when resolved version matches installed version"; "update phase-3 cleanup failure surfaces the …" recovery message; "update agent-only re-stages agents on version bump"; "update mcp-only: empty new mcpServers map clears previously staged entries"                                                                                                                                                                                                                                                    |
| Plugin uninstall   | "uninstall removes only resources recorded for that plugin"; "uninstall plugin record without resources.agents does not crash (legacy state)"; "uninstall tolerates a concurrent uninstall by another process"                                                                                                                                                                                                                                                                                                           |
| Strict mode        | "strict=true: implicit skills/ directory is detected"; "strict=false: implicit directories are ignored"; "strict=false with conflicting plugin manifest component declarations is not installable"; "strict=true: standalone .mcp.json at plugin root makes plugin installable"                                                                                                                                                                                                                                          |
| Agent conversion   | "convertAgent: missing tools omits the allowlist"; "convertAgent: all tools disallowed throws"; "convertAgent: invalid thinking + valid effort falls back to effort with warning"; "stagePluginAgents: refuses to overwrite a foreign plugin's content"                                                                                                                                                                                                                                                                  |
| MCP bridge         | "stageMcpServers: writes entries with marker"; "stageMcpServers: refuses when name already exists in scope file"; "unstageMcpServers: leaves user-owned entries untouched"; "resolvePluginMcpServers: marketplace-entry wins over manifest"; "resolvePlugin: .mcp.json wrapped form is parsed when convention file uses {mcpServers: {...}}"                                                                                                                                                                             |
| Soft-dep probing   | "hasLoadedPiSubagents: returns true when subagent tool is registered"; "hasLoadedPiMcpAdapter: matches npm install spec"; "install handler emits pi-subagents warning when agents staged and subagent tool is absent"                                                                                                                                                                                                                                                                                                    |
| Tab completion     | "getArgumentCompletions: single dash surfaces the same flags as double dash"; "normalizeCompletionWhitespace collapses run after the inserted trailing space"; "install completion suggests only plugins available in the current target scope"; "install --scope project completion can source plugins from user-scope marketplaces"; "getPluginRefCompletions: installed mode returns full plugin@marketplace when name is unique"                                                                                     |
| Listing            | "renderNestedMarketplaceList includes [autoupdate] tag when flag is on"; "unloadable manifest emits [warning] and still renders installed plugins"; "installed plugin is upgradable when manifest version differs from record version"                                                                                                                                                                                                                                                                                   |
| State & migration  | "state defaults and round trips"; "loadState carries autoupdate flag through a save/load round trip"; "uninstall plugin record without resources.mcpServers does not crash (legacy state)"                                                                                                                                                                                                                                                                                                                               |
| Concurrency        | "withStateGuard sees writes that landed between caller's read and the closure"; "uninstall tolerates a concurrent uninstall by another process"; "update rejects when the marketplace record disappears between phases"                                                                                                                                                                                                                                                                                                  |
| End-to-end         | "anthropics/claude-plugins-official: install + uninstall every supported plugin" (live integration test)                                                                                                                                                                                                                                                                                                                                                                                                                 |

______________________________________________________________________

### Appendix A: Subcommand index

```text
/claude:plugin
├── install      <plugin>@<marketplace>            [--scope user|project] [--map-model] [--partial]
├── uninstall    <plugin>@<marketplace>            [--scope user|project]
├── update       [<plugin>@<marketplace> | @<marketplace>]
│                                                  [--scope user|project] [--map-model] [--partial]
├── list         [<marketplace>] [--installed] [--available] [--unavailable] [--partial]
│                                                  [--scope user|project]
└── marketplace
    ├── add          <source>                      [--scope user|project]
    ├── remove (rm)  <name>                        [--scope user|project]
    ├── info         <name>                        [--scope user|project]
    ├── list                                       [--scope user|project]
    ├── update       [<name>]                      [--scope user|project]
    ├── autoupdate   [<name>]                      [--scope user|project]
    └── noautoupdate [<name>]                      [--scope user|project]
```

### Appendix B: Generated-name conventions

| Artifact   | Generated form                                                                                                                                                                                       | Stripping rule                                                                                                                                                               |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Skill      | `<plugin>-<skill>`                                                                                                                                                                                   | drop leading `<plugin>-` from source                                                                                                                                         |
| Command    | `<plugin>:<command>`, one colon per path segment for a nested source (`build/web` -> `acme:build:web`)                                                                                               | drop leading `<plugin>-` from the head of the source -- the first path segment when the source is nested (D-141-01) -- unless the drop would leave the head empty (D-141-02) |
| Agent      | `pi-claude-marketplace-<plugin>-<agent>`                                                                                                                                                             | none; preserve the complete source name                                                                                                                                      |
| MCP server | key `plugin_<plugin>_<server>_` (every character outside `[A-Za-z0-9_-]` becomes `_`), whose tools reach the model as `mcp__plugin_<plugin>_<server>__<tool>` through `toolPrefix: "mcp"` (ANAME-01) | none (`_piClaudeMarketplace` marker added)                                                                                                                                   |

### Appendix C: Reload-hint verbs

| Operation                             | Verb      | Trigger                                       |
| ------------------------------------- | --------- | --------------------------------------------- |
| `install`                             | `load`    | any resource staged                           |
| `update` / cascade                    | `refresh` | any plugin actually updated                   |
| `uninstall` / `remove`                | `drop`    | any resource removed                          |
| `marketplace add` (success)           | (none)    | adding empty marketplace surfaces nothing yet |
| `marketplace update` (autoupdate off) | (none)    | manifest pointer change is invisible to Pi    |

______________________________________________________________________

_End of document._
