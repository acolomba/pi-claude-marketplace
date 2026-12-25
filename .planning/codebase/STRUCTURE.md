---
last_mapped_commit: 5960d1c02ed242faa6accd4c1ff5da8c84f2accd
last_mapped_at: 2026-10-05
---
# Codebase Structure

**Analysis Date:** 2026-12-15

## Directory Layout

```
pi-claude-marketplace/
├── extensions/pi-claude-marketplace/   # the extension source
│   ├── index.ts                        # extension factory entry point
│   ├── edge/                           # CLI arg parsing, command dispatch, MCP tools
│   ├── orchestrators/                  # install/uninstall/update/marketplace/import/reconcile/reset logic, plus mcp/ session steps
│   ├── bridges/                        # per-artifact-kind translation (skills/commands/agents/mcp/hooks/workflows)
│   ├── domain/                         # pure resolution/validation (no disk writes)
│   ├── transaction/                    # phase-ledger primitive + state-lock guard
│   ├── persistence/                    # atomic state.json / config.json / agents-index.json I/O
│   ├── platform/                       # Pi API + git wrappers
│   └── shared/                         # leaf utilities: notify, errors, path-safety, atomic-json
├── test/                              # *.test.ts files, mirrors extensions/ layout and index.test.ts
│   ├── architecture/                   # source-scan gates, the harness module tests under features/lib/, catalog-uat/
│   ├── bridges/
│   ├── domain/
│   ├── e2e/                            # exercises upstream refs (PI_CM_E2E_REF)
│   ├── edge/
│   ├── fixtures/                       # shared fixture data, no .test.ts files
│   ├── integration/
│   ├── live-uat/                       # standalone .mjs UAT drivers, no .test.ts files
│   ├── orchestrators/                  # tests across plugin/, marketplace/, import/, reconcile/
│   ├── persistence/
│   ├── platform/
│   ├── shared/
│   └── transaction/
├── features/                           # cucumber behavioral tests: one directory per component kind, plus lib/, step_definitions/, support/
├── docs/                               # ADRs, PRDs, research, plans, style guides
│   ├── adr/
│   ├── prd/
│   ├── research/
│   ├── plans/
│   └── competitive-analysis/
├── scripts/                            # pi.sh launcher, run-parallel.mjs, test-coverage-direct.mjs, isolated-pi-home.mjs (the test-run Pi home), check-corresponding-tests.mjs, check-workflow-install-scripts.mjs, init*.sh, codegraph hooks
├── .planning/                          # GSD planning artifacts (codebase docs, milestones, seeds)
├── .fallowrc.json                      # fallow zone/boundary/health config
├── rule-packs/architecture.json        # fallow rule pack: call and import bans for the extension
├── eslint.config.js                    # flat ESLint config incl. architecture-boundary rules
├── tsconfig.json                       # strict TypeScript compiler options
└── package.json                        # scripts, deps, engines
```

## Directory Purposes

**`extensions/pi-claude-marketplace/edge/`:**
- Purpose: parse `/claude:plugin` subcommand strings and CLI flags, dispatch to exactly one orchestrator
- Contains: `router.ts`, `register.ts`, `args.ts`/`args-schema.ts`, `flag-catalog.ts`, `skill-aliases.ts`, `scope-roots-gate.ts` (the refusal of a writing command, and the user-scope read view of a read-only one, while the two scope roots are one folder or cannot be told apart, D-SI-01; it runs before the generation gate), `state-generation-gate.ts` (the refusal of a command while a scope is of another generation, GEN-03), `types.ts`, `browser/*.ts` (the terminal browser of `/claude:plugin browse`: `plugin-browser.ts` is the component with its pages, keys and operations; `browser-session.ts` keeps the Messages and the due reload until Pi loads the extension again; `operation.ts` and `retry.ts` hold the results of an operation and the rule for a new attempt; `browser-list.ts`, `info-rows.ts`, `message-rows.ts`, `notice-rows.ts`, `tab-strip.ts`, `viewport.ts`, `open-pages.ts` and `pointer.ts` build what it shows and find what a click hits; `browser-text.ts`, `text-editor.ts`, `shown-command.ts` and `marketplace-source.ts` handle safe text, the search field, the command of a message and the source of a marketplace), `handlers/plugin/*.ts` (apply, autoapply, bootstrap, browse, enable-disable, fetch, help, import, info, install, list, pending, prune, reinstall, reload, reset, search, shared, uninstall, update), `handlers/marketplace/*.ts` (add, autoupdate, info, list, remove, shared, update), `handlers/shared.ts`, `handlers/tools.ts`, `completions/*.ts` (data, normalize, provider)
- Key files: `edge/router.ts` (subcommand table), `edge/handlers/tools.ts` (MCP tool registration)

**`extensions/pi-claude-marketplace/orchestrators/`:**
- Purpose: business logic for every mutating and read-only command
- Contains: `plugin/*.ts` (split verbs pair a `<verb>-flow.ts` ledger entry point with leaf modules: `install-flow.ts` + `install-outcome`/`install-cascade`/`install-clone-probe`/`install-declared-enabled`/`install-disable-cascade`; `update-flow.ts` + `update-swap`/`update-preflight`/`update-cascade`/`update-row`/`update-constraint-gate`; `reinstall-flow.ts` + `reinstall-record`/`reinstall-targets`; `materialize-latest` (the update/reinstall/converge shared runner); `list-flow.ts` + `list-candidate-row`/`list-installed-row`/`list-orphan-fold`; `candidate-facts` (`readCatalogFacts`, the one reader and writer of the status cache, D-PS-13); `search.ts` with `search.messaging.ts`, the search, which composes its rows through `list-flow.ts`; single-file owners `uninstall.ts`, `info.ts`, `fetch.ts`, `enable-disable.ts`, `prune.ts` + `prune-rollback.ts`, `bootstrap.ts`; git/tag seams `clone-cache`, `clone-gc`, `git-source-probe`, `marketplace-tag-probe`, `dependency-tag-probe`; dependency helpers `dependency-declaration-read`, `dependency-index`; `operations.ts` (binds the real `runPhases` transaction), MCP verdicts `mcp-verdict` (pure) and `mcp-verdict-read` (the one record verdict read), `plugin-state-classifier`, `discover-names`, `workflows-staging-gc`, `shared.ts`, plus a `*.messaging.ts` sibling per verb), `marketplace/*.ts` (add, remove, update, autoupdate, info, list, shared, `clone-swap.ts` (the D-SG-10 re-clone and swap, which a plugin ledger may reach because it is not a ledger), `clone-shape.ts` (`cloneMarketplaceCheckout`, one transport attempt of a marketplace clone in its plain or commit-pinned shape, D-SG-40), `submodule-step.ts` (`runMarketplaceSubmoduleStep`, the D-SG-39 step that fills the submodules holding a marketplace's plugin files), plus `*.messaging.ts` siblings), `import/*.ts` (execute, execute.messaging, marketplaces, refs, settings, types, `index.ts` barrel), `mcp/*.ts` (session-materialize, the fixed-order `session_start` steps; builtin-registration-step, the built-in MCP registration and its post-load resync; agent-grants-step, the agent grant-form swap; recorded-servers, the one reader of a record's stored MCP servers), `reconcile/*.ts` (load, read-pass, apply, apply-outcomes, convergence, autoapply-setting, delisted-plugins, option-withhold, plan, pending, notify, dependency-verdict, reconcile.messaging, types), `reset/*.ts` (reset, reset.messaging, sweep, sweep-removals), `reset/legacy/*.ts` (agent-marker, earlier-state, former-workflows, mcp-json, workflow-project-key: reset's readers of what earlier releases left; the only production files the legacy fence admits, beside the reset tests that `eslint.config.js` lists), top-level `discover.ts`, `edge-deps.ts`, `plugin-path.ts`, `auth-host.ts` (binds each git request to its host and holds no sign-in, GAUTH-03, D-SG-27), `github-transport.ts` (runs a GitHub clone, freshness `ls-remote`, or pin read over the attempts its plan orders, and holds one command's plugin transport context, D-SG-18, D-SG-19), `submodule-check.ts` (`checkSubmoduleCommits`, the D-SG-36 submodule commit check, which also checks each submodule path stays inside the clone, NFR-10), `scope-fanout.ts`, `state-generation.ts` (the GEN-02/GEN-03 probe), `scope-roots.ts` (the scope-roots probe, `scopeRootsDistinct`, and `projectScopeLoads`, D-SI-01), `workflow-claims.ts` (who may save a workflow in a scope's folder, who holds a name there, and which files a removal keeps, D-SI-02), `skill-alias-state.ts` (also the plugin name table `PluginNames`/`loadPluginNames` and its one cache `createPluginNamesCache`), `typed-expansion.ts` (`createTypedExpansionResolver`, the resolver of a typed line to the template or skill it expands, D-PG6-18), `types.ts`
- Key files: `orchestrators/mcp/session-materialize.ts` (the MCP session steps), `orchestrators/plugin/install-outcome.ts` (inner phase ledger), `install-cascade.ts` and `enable-disable.ts` (cascade ledgers), `orchestrators/reconcile/load.ts` (the read-only `resources_discover` pass, or `apply` when `autoapply` is on), `orchestrators/reconcile/apply.ts` (`/claude:plugin apply`)

**`extensions/pi-claude-marketplace/bridges/`:**
- Purpose: translate one Claude-plugin component kind into its Pi-native artifact
- Contains: `agents/` (convert, discover, frontmatter, grant-forms, grant-rewrite, index-mutation, marker, mcp-async-warning, stage, types, unstage, plus barrel `index.ts`), `commands/` (discover, stage, types, unstage, barrel `index.ts`), `mcp/` (builtin-description, builtin-entry, builtin-escape, builtin-overrides, builtin-registration, collision-slots, marker, parse, safe-set, stage, substitute, types, unstage, barrel `index.ts`), `skills/` (discover, frontmatter-degrade, frontmatter-scan, rewrite-frontmatter, stage, types, unstage, barrel `index.ts`), `workflows/` (discover, publish (places a staged file without replacing one, and takes it back, D-SI-02), stage, types, unstage, barrel `index.ts`), `hooks/` (child-root-session (the root session of a pi-subagents child, D-PG6-02), dispatch, dispatch-exec, event-adapters, event-router, exec-result, exec-timer, hook-env, mcp-server-table (the `mcp_server` table from the records' `mcpServerConfigs`, D-PG6-07), mcp-tool-view (the per-event built-in tool view, `createHookToolView(pi)`), routing-state, runtime, settle, spawn-helpers, stage, stream-text, timeout, translation-context, wire-protocol, barrel `index.ts`, plus `if-field/` subdir — bash, glob, barrel `index.ts` — and `async-rewake/` subdir — pid-table, registry — and `payloads/` subdir with one file per Claude Code hook event)
- Key files: `bridges/hooks/routing-state.ts` (leaf module that keeps `event-router.ts`, `dispatch.ts`, and `async-rewake/registry.ts` out of an import cycle)

**`extensions/pi-claude-marketplace/domain/`:**
- Purpose: pure, network-free resolution/validation — no disk writes
- Contains: `plugin-resolver.ts` (the discriminated `installable` resolver) with `resolver-types.ts`, `unsupported-components.ts`, `component-paths.ts`, `mcp-resolution.ts`, `hooks-resolution.ts`, `dependencies.ts`, `dependency-closure.ts`, `dependency-orphans.ts`, `dependency-range.ts`, `release-tag.ts`, `skill-tokens.ts`, `manifest-path.ts`, `workflow-script.ts`, `manifest.ts`, `manifest-cache.ts`, `manifest-lookup.ts`, `source.ts`, `version.ts`, `name.ts`, `plugin-root.ts`, `clone-key.ts` (with `pluginSubmoduleCopyKey`, D-SG-36), `search-match.ts` (`rankMatch` and `compareSearchHits`, D-PS-02, D-PS-11), `commit-pin.ts` (the commit id test and the blob filter rule of a commit-pinned marketplace, D-SG-40), `submodule-selection.ts` (the pure rule that picks a marketplace clone's submodules, D-SG-39), `git-url.ts` (the port of Claude Code's git address validator, D-SG-17), `github-transport.ts` (the marketplace clone plan, `TransportForce`, and `tagReadUrl`, D-SG-20, D-SG-24), `github-plugin-transport.ts` (the plugin clone plan in Claude Code's shell-install order, with the Windows order, D-SG-18, SG-SSH-05), the MCP implementation family `mcp-implementation.ts`, `mcp-builtin-features.ts`, and `mcp-builtin-translation.ts`, `components/` (hook-events, hook-if-targets, hook-tool-names, hooks, mcp, plugin, plus a `hooks/` subdir that holds `builtin-mcp-tool-names.ts`, the built-in MCP tool names and matching rules — typebox schemas, no barrel)

**`extensions/pi-claude-marketplace/transaction/`:**
- Purpose: generic phase-ledger primitive + cross-process state-lock guard
- Contains: `phase-ledger.ts`, `with-state-guard.ts`, `rollback.ts`

**`extensions/pi-claude-marketplace/persistence/`:**
- Purpose: atomic reads/writes of every on-disk artifact the extension owns
- Contains: `locations.ts` (branded `ScopedLocations`), `state-io.ts`, `config-io.ts`, `config-merge.ts`, `config-write-back.ts`, `agents-index-io.ts`, `agents-index-schema.ts`, `scope-roots.ts` (`scopeRootsRelation`: whether the two scope roots are distinct, shared, or uncertain, D-SI-01), `workflow-dirs.ts` (`workflowDirsRelation`: the same answer for the two scopes' saved workflow folders, D-SI-02)

**`extensions/pi-claude-marketplace/platform/`:**
- Purpose: thin typed wrappers over the Pi extension API and git
- Contains: `pi-api.ts` (sole Pi-peer import site), `git.ts` (the `GitOps` verbs on system git and the `GitAuthBundle` type), `git-timeout.ts` (the D-SG-13 limit of each git command), `process-run.ts` (the shared process launcher), `git-process.ts` (the one git process module), `git-failure-kind.ts` (a failed git command's kind), `git-neutral-directory.ts` (the neutral directory of git commands), `os.ts`, `workflow-home.ts`, `mcp-builtin-status.ts` (status of the servers registered with Pi's built-in MCP), `subagent-child.ts` (the pi-subagents background child check), `directory-identity.ts` (a folder's identity by real path and device and inode, and `directoryRelation`, the comparison of a user folder and a project folder, D-SI-01, D-SI-02)

**`extensions/pi-claude-marketplace/shared/`:**
- Purpose: cross-cutting leaf utilities, no upward dependencies
- Contains: `notification-types.ts`, `notification-grammar.ts`, `notification-summary.ts`, `notification-dispatch.ts` (sole `ctx.ui.notify` site), `notify-context.ts`, `notify-reasons.ts`, `compare-name-scope.ts`, `redact-absolute-paths.ts` (`redactShownText`, the one D-SG-35 pass over git's output and the debug log), `redact-credentials.ts` (`redactCredentials` and `redactUrlSpellings`, which also cover URL query and fragment values, percent-encoded userinfo, and provider token shapes, D-SG-35), `child-output.ts` (`compactOutput` and `boundedNote`, the one-line compaction and 500-character bound a package install's output and git's output share, D-PL9-10, D-SG-32), `git-failure-remedy.ts` (`gitFailureRemedy`, the plain-English remedy of each git failure class, D-SG-33), `github-base-url.ts` (the `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` `insteadOf` pairs for every GitHub spelling, D-SG-16, D-SG-21, and the submodule pairs, D-SG-38), `upstream-flag.ts` (Claude Code's boolean variable reader and `preferHttps`, D-SG-15, D-SG-24), `path-containment.ts`, `bom.ts`, `regexp.ts`, `errors.ts`, `errors-bridges.ts`, `path-safety.ts`, `atomic-json.ts`, `fs-utils.ts`, `debug-log.ts`, `types.ts`, `vars.ts`, `git-failure-classifiers.ts`, `probe-classifiers.ts`, `markers.ts`, `session-env.ts`, `completion-cache.ts` (the store of the status cache, D-PS-13), `file-identity.ts` (how the catalog memory and the status cache see a change of a file, D-PS-14), `state-generation-remedy.ts` (the GEN-02/GEN-03 remedy text), `concerns/` (soft-dep, hooks)

## Key File Locations

**Entry Points:**
- `extensions/pi-claude-marketplace/index.ts`: extension factory — registers `resources_discover`, `session_start`, `/claude:plugin` command, MCP tools

**Configuration:**
- `.fallowrc.json`: fallow entry point, health thresholds (`maxCyclomatic: 20`, `maxCognitive: 15`, and `maxCrap: 0`, which switches CRAP off), the zone boundary rules, and `rulePacks`, which loads `rule-packs/architecture.json`
- `rule-packs/architecture.json`: the fallow rule pack, the call and import bans (stdio, console, `ui.notify`, Pi peer, `isomorphic-git`, `proper-lockfile`, `write-file-atomic`, network modules, `fetch`) scoped to `extensions/pi-claude-marketplace/**` with per-file chokepoint exemptions; the `isomorphic-git` ban has none (see ARCHITECTURE.md and CONVENTIONS.md)
- `eslint.config.js`: flat ESLint config, incl. `import-x/no-restricted-paths` (BLOCK C: the folder boundary matrix plus the D-v1.0-01-11 ledger zones over `PLUGIN_LEDGERS`/`MARKETPLACE_LEDGERS`), and BLOCK F's default-deny NFR-5 network-free rules over every `orchestrators/` and `domain/` module outside `NETWORK_SEAMS`
- `tsconfig.json`: strict compiler options, includes `extensions/**/*.ts` and `test/**/*.ts`

**Core Logic:**
- `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow.ts`: install composition root; `install-outcome.ts` holds the phase ledger body
- `extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts`: update ledger (hand-rolled heterogeneous undo, no `runPhases`)
- `extensions/pi-claude-marketplace/domain/plugin-resolver.ts`: discriminated-union plugin resolver

**Testing:**
- `test/architecture/source-scan.ts`: shared grep/comment-stripping helpers used by architecture tests

## Naming Conventions

**Files:**
- `kebab-case.ts` throughout the extension and tests
- `*.messaging.ts` sibling holds a verb's notification-message builder (e.g. `install-flow.ts` uses `install.messaging.ts`); `-flow.ts` marks a split verb's ledger entry point
- `*.test.ts` for every test file; test directories mirror `extensions/pi-claude-marketplace/` subdirectory names 1:1

**Directories:**
- Layer names are singular-plural mixed by convention, not a rule: `orchestrators/`, `bridges/`, `domain/`, `transaction/`, `persistence/`, `platform/`, `shared/`, `edge/`
- `bridges/<kind>/` and `orchestrators/<verb-group>/` subdirectories are named after the Claude-plugin artifact kind or command family they own

## Where to Add New Code

**New module under `orchestrators/` or `domain/`:**
- Default-deny applies from the first commit: it may not import `platform/git` or name `gitOps`/`DEFAULT_GIT_OPS`/`refreshCloneBySwap` (BLOCK F). Add it to `NETWORK_SEAMS` in `eslint.config.js`, with a one-line reason, only when it must name the git surface itself.

**New CLI subcommand:**
- Router entry: `extensions/pi-claude-marketplace/edge/router.ts`
- Handler: `extensions/pi-claude-marketplace/edge/handlers/plugin/<verb>.ts` or `handlers/marketplace/<verb>.ts`
- Business logic: `extensions/pi-claude-marketplace/orchestrators/plugin/<verb>.ts` or `<verb>-flow.ts` (+ `<verb>.messaging.ts`) or `orchestrators/marketplace/<verb>.ts`
- Tests: `test/edge/handlers/...` and `test/orchestrators/plugin/<verb>.test.ts` or `test/orchestrators/marketplace/<verb>.test.ts`

**New artifact-kind bridge:**
- Implementation: `extensions/pi-claude-marketplace/bridges/<kind>/` following the `discover.ts`/`stage.ts`/`unstage.ts`/`types.ts` shape, plus a barrel `index.ts`
- Wire into the install ledger: `orchestrators/plugin/install-outcome.ts` (add a phase to the literal `Phase<C>[]` array passed to `transaction.runPhases`); mirror it in `install-cascade.ts` and `enable-disable.ts` as needed
- Add a `.fallowrc.json` zone entry (`bridges-<kind>`) and a `rule-packs/architecture.json` exemption if it must own a chokepoint dependency; BLOCK C in `eslint.config.js` treats `bridges/` as one zone

**Utilities:**
- Cross-cutting, no-dependency helpers: `extensions/pi-claude-marketplace/shared/`
- Pure validation/resolution logic: `extensions/pi-claude-marketplace/domain/`

## Special Directories

**`.fallow/cache`:**
- Purpose: fallow's incremental-analysis cache
- Generated: Yes
- Committed: No

**`test/fixtures/` and the `_fixtures/` directories under `test/orchestrators/plugin/`, `test/orchestrators/marketplace/`, and `test/e2e/`:**
- Purpose: static fixture plugin trees (manifests, skills, agents, commands) consumed by bridge/discover tests
- Generated: No — hand-authored fixture data
- Committed: Yes
- Contains no `.test.ts` files itself

**`features/`:**
- Purpose: the cucumber behavioral suite, run under the `adapter` and `builtin` profiles; see `.agents/skills/cucumber/`
- Contains: one directory of `.feature` files per component kind, `step_definitions/`, `support/` (the per-scenario world), and `lib/` (harness modules and stand-ins). The git harness under `lib/` is `hermetic-git.ts` (the scratch-HOME environment of every suite git, DRV-03, SG-HRN-01), `https-git-host/` (the loopback HTTPS git host over `git http-backend`), `ssh-git-host/` (the SSH stand-in a run puts first on every Pi's `PATH`, serving the same bare repositories), and `github-redirect/` (a harness Pi extension that sends github.com requests to the stand-in, D-BG-01) `lib/upstream/` holds the projections of upstream output a scenario states: `mcp.ts`, `pi.ts`, `subagents.ts`, and `tool-search.ts`, which reduces Pi's `tool_search` result to the tools it loads
- Committed: Yes

**`test/live-uat/`:**
- Purpose: standalone `.mjs` UAT drivers, excluded from the typed TypeScript tree (see the `eslint.config.js` ignored paths) and containing no `.test.ts` suites
- Committed: Yes

**`docs/`:**
- Purpose: ADRs (`docs/adr/`), PRDs (`docs/prd/`), research notes (`docs/research/`), execution plans (`docs/plans/`), competitive analysis, plus root-level `env-vars.md`, `hooks-compatibility.md`, `messaging-style-guide.md`, `output-catalog.md`
- Generated: No
- Committed: Yes
- Note: there is no `test/docs` directory in this tree

---

*Structure analysis: 2026-12-15*
