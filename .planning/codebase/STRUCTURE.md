---
last_mapped_commit: 5960d1c02ed242faa6accd4c1ff5da8c84f2accd
last_mapped_at: 2026-10-05
---
# Codebase Structure

**Analysis Date:** 2026-12-28

## Directory Layout

```
pi-claude-marketplace/
├── extensions/pi-claude-marketplace/   # the extension source
│   ├── index.ts                        # extension factory entry point
│   ├── fork-child.ts                   # second entry: pi-subagents loads it only in a fork's child
│   ├── child-hooks.ts                  # third entry: pi-subagents loads it in each child, for the hooks and the models of the agents that the child starts
│   ├── print-option.ts                 # a program of its own: pi-mcp-adapter starts it to print a secret
│   ├── edge/                           # CLI arg parsing, command dispatch, MCP tools
│   ├── orchestrators/                  # install/uninstall/update/marketplace/import/reconcile/reset logic, plus mcp/ session steps and fork/ forked skills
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
├── parity/                             # the parity ledger: one JSON file per area, one row per Claude Code capability
├── docs/                               # ADRs, PRDs, research, plans, style guides
│   ├── adr/
│   ├── prd/
│   ├── research/
│   ├── plans/
│   ├── parity/                         # generated pages of the parity ledger
│   └── competitive-analysis/
├── scripts/                            # pi.sh launcher, run-parallel.mjs, test-coverage-direct.mjs, isolated-pi-home.mjs (the test-run Pi home), check-corresponding-tests.mjs, check-workflow-install-scripts.mjs, check-parity-ledger.mjs (the parity gate) and render-parity-ledger.mjs (its pages) with their modules parity-ledger.mjs, parity-evidence.mjs, and parity-pages.mjs, check-claude-code-release.mjs (the check of new Claude Code releases) with its modules claude-code-*.mjs and its data file claude-code-release.json, build-package.mjs (the npm package in `dist/package`, D-BND-01), init*.sh, codegraph hooks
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
- Contains: `router.ts`, `register.ts`, `args.ts`/`args-schema.ts`, `flag-catalog.ts`, `skill-aliases.ts`, `secret-results.ts` (masks saved secrets in MCP results, D-PO5-06), `typed-refusal.ts` (the refusal of a typed skill or command whose `user-invocable` is not true, the first `input` handler of the extension, D-RG8-01), `scope-roots-gate.ts` (the refusal of a writing command, and the user-scope read view of a read-only one, while the two scope roots are one folder or cannot be told apart, D-SI-01; it runs before the generation gate), `state-generation-gate.ts` (the refusal of a command while a scope is of another generation, GEN-03), `types.ts`, `browser/*.ts` (the terminal browser of `/claude:plugin browse`: `plugin-browser.ts` is the component with its pages, keys and operations; `browser-session.ts` keeps the Messages and the due reload until Pi loads the extension again; `operation.ts` and `retry.ts` hold the results of an operation and the rule for a new attempt; `install-form.ts` holds the choices and rows of an install form and says what needs Partial, `install-outcome.ts` reads the end of a typed install, `update-form.ts` has the lines about versions, left-out parts and saved data on the forms of an update and a reinstall, `change-outcome.ts` holds the ends of a typed change of one plugin with their sentences, `bulk-outcome.ts` the result and the message of a command on several, `removal-text.ts` the options and the question of a removal, `selection.ts` holds the rules of the checked plugins, and `batch.ts` plans, runs and reports an install of several; `browser-list.ts`, `info-rows.ts`, `message-rows.ts`, `notice-rows.ts`, `tab-strip.ts`, `footer-hints.ts`, `viewport.ts`, `open-pages.ts` and `pointer.ts` build what it shows and find what a click hits; `browser-text.ts`, `text-editor.ts`, `shown-command.ts` and `marketplace-source.ts` handle safe text, the search field, the command of a message and the source of a marketplace), `handlers/plugin/*.ts` (apply, autoapply, bootstrap, browse, enable-disable, fetch, help, import, info, install, list, pending, prune, reinstall, reload, reset, search, shared, uninstall, update), `handlers/marketplace/*.ts` (add, autoupdate, info, list, remove, shared, update), `handlers/shared.ts`, `handlers/tools.ts`, `completions/*.ts` (data, normalize, provider, terminal-menu), `fork-output.ts` and `fork-wait-ui.ts` (what a typed fork shows, and its footer line and Escape), `run-model.ts` (the model of a typed start's `model` value and its warning, D-RG7-02, D-RG7-03), `run-settings.ts` (the run settings handlers around the hooks bridge: `registerRunSettingsEarly` and `registerRunSettings`, D-RG5-01, D-RG5-03)
- Marketplace controls in `edge/browser/` use `market-forms.ts` for choices and fields, `market-autoupdate.ts` for counts and switches, `market-command.ts` for command arguments, `market-outcome.ts` for results and `market-removal-text.ts` for the removal question. `edge/handlers/plugin/browse-market.ts` checks scope and generation and calls the typed handlers.
- Outside a pi-subagents child, the factory calls `registerSkillHookSession` in `edge/skill-hooks.ts` immediately after `registerHooksBridge` to handle `session_start` (D-RG10-02).
- Key files: `edge/router.ts` (subcommand table), `edge/handlers/tools.ts` (MCP tool registration)

**`extensions/pi-claude-marketplace/orchestrators/`:**
- Purpose: business logic for every mutating and read-only command
- Contains: `plugin/*.ts` (split verbs pair a `<verb>-flow.ts` ledger entry point with leaf modules: `install-flow.ts` + `install-outcome`/`install-cascade`/`install-clone-probe`/`optional-dependencies`/`install-declared-enabled`/`install-disable-cascade`; `update-flow.ts` + `update-swap`/`update-preflight`/`update-cascade`/`update-row`/`update-constraint-gate`; `reinstall-flow.ts` + `reinstall-record`/`reinstall-targets`; `materialize-latest` (the update/reinstall/converge shared runner); `list-flow.ts` + `list-candidate-row`/`list-installed-row`/`list-orphan-fold`; `candidate-facts` (`readCatalogFacts`, the one reader and writer of the status cache, D-PS-13); `search.ts` with `search.messaging.ts`, the search, which composes its rows through `list-flow.ts`; single-file owners `uninstall.ts`, `info.ts`, `fetch.ts`, `enable-disable.ts`, `configure.ts` with `configure.messaging.ts` (reports the save of option values, D-PO1-07), `option-save.ts` (`savePluginOptions`, the one judge of typed option values, which it saves in two files, the secrets first, for `configure` and `install --config`, D-PO3-03, D-PO4-03), `option-list.ts` (`listPluginOptions`, the list of `configure` with no pair, D-PO3-05), `prune.ts` + `prune-rollback.ts`, `bootstrap.ts`; git/tag seams `clone-cache`, `clone-gc`, `git-source-probe`, `marketplace-tag-probe`, `dependency-tag-probe`; `plugin-details` (reads local display fields for the picker), dependency helpers `own-manifest-read` (reads a local plugin manifest within its allowed roots for info and dependencies), `dependency-declaration-read`, `dependency-index`; `operations.ts` (binds the real `runPhases` transaction), MCP verdicts `mcp-verdict` (pure) and `mcp-verdict-read` (the one record verdict read), `plugin-state-classifier`, `discover-names`, `workflows-staging-gc`, `shared.ts`, plus a `*.messaging.ts` sibling per verb), `marketplace/*.ts` (add, remove, update, autoupdate, info, list, shared, `clone-swap.ts` (the D-SG-10 re-clone and swap, which a plugin ledger may reach because it is not a ledger), `clone-shape.ts` (`cloneMarketplaceCheckout`, one transport attempt of a marketplace clone in its plain or commit-pinned shape, D-SG-40), `submodule-step.ts` (`runMarketplaceSubmoduleStep`, the D-SG-39 step that fills the submodules holding a marketplace's plugin files), plus `*.messaging.ts` siblings), `import/*.ts` (execute, execute.messaging, marketplaces, refs, settings, types, `index.ts` barrel), `mcp/*.ts` (session-materialize, the fixed-order `session_start` steps; builtin-registration-step, the built-in MCP registration and its post-load resync; agent-grants-step, the agent grant-form swap; runtime-servers, the servers that run in pi-mcp-adapter's memory, D-PO5-03; taken-names, the notice about such a server whose name is taken; enabled-records, the one walk over the records whose servers a session runs; recorded-servers, the one reader of a record's stored MCP servers), `reconcile/*.ts` (load, read-pass, catalog-changes, catalog-change-step, apply, apply-outcomes, convergence, autoapply-setting, config-setting (the locked write of one setting, which `autoapply` and `configure` share), delisted-plugins, option-withhold (holds back the MCP servers whose option has no usable value, D-PO1-05), plan, pending, notify, dependency-verdict, reconcile.messaging, types), `reset/*.ts` (reset, reset.messaging, sweep, sweep-removals), `reset/legacy/*.ts` (agent-marker, earlier-state, former-workflows, mcp-json, workflow-project-key: reset's readers of what earlier releases left; the only production files the legacy fence admits, beside the reset tests that `eslint.config.js` lists), top-level `discover.ts`, `edge-deps.ts`, `plugin-path.ts`, `plugin-options.ts` (the option variables of pi-mcp-adapter, D-PG10-23), `secret-values.ts` (`createSecretValues`, the secrets that a server of this session can hold, D-PO5-06), `option-sync.ts` (sets them and syncs the held-back servers at the start of the extension and of a session, and at its end, D-PO1-06), `auth-host.ts` (binds each git request to its host and holds no sign-in, GAUTH-03, D-SG-27), `github-transport.ts` (runs a GitHub clone, freshness `ls-remote`, or pin read over the attempts its plan orders, and holds one command's plugin transport context, D-SG-18, D-SG-19), `submodule-check.ts` (`checkSubmoduleCommits`, the D-SG-36 submodule commit check, which also checks each submodule path stays inside the clone, NFR-10), `scope-fanout.ts`, `state-generation.ts` (the GEN-02/GEN-03 probe), `scope-roots.ts` (the scope-roots probe, `scopeRootsDistinct`, and `projectScopeLoads`, D-SI-01), `workflow-claims.ts` (who may save a workflow in a scope's folder, who holds a name there, and which files a removal keeps, D-SI-02), `skill-alias-state.ts` (also the plugin name table `PluginNames`/`loadPluginNames`, with its `notUserInvocable` set, `aliasPiName`, and its one cache `createPluginNamesCache`), `typed-expansion.ts` (`createTypedExpansionResolver`, the resolver of a typed line to the template or skill it expands, D-PG6-18, and `createTypedRefusalResolver`, the refusal resolver that shares its lookup, D-RG8-02), `skill-invocation.ts` (also `stagedSkillStart`, `stagedSkillName`, and `skillReadPath`, D-RG5-05), `command-invocation.ts` (also `RUN_PLUGIN_COMMAND_TOOL`), `run-settings/*.ts` (run-record, the run record of a skill's effort, limits, and model switch; run-entry, the `claude-run-settings` session entry, with the models to restore and set; tool-limits, the early and late tool limit judge, with limit-rules, the rules read as limits, mcp-limits, the judge of the MCP limits, and start-limits, the judge of the `Agent` and `Skill` limits; child-limits, the `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` reader and writer; FMRUN-01 to FMRUN-03, FMRUN-05, D-RG5-01 to D-RG5-07, D-RG7-04), `fork/*.ts` (run-fork, the fork runner of both lanes, which gives the fork's agent the start's model, D-RG7-06; fork-launch, the launch registry, the bindings reader, the background child's mark, and the claim of a fork's child, D-FCH-03; plugin-agent, the fork's agent; hook-guard, the tools and limits of an agent hook's child; FMRUN-04, D-RG6-01 to D-RG6-06), `agent-models/*.ts` (installed-agent, the installed agent that a start names; agent-file, whether its file or one of the user runs for the name, D-CPL-09; agent-start, the model of each agent of a call or a fork, and the fallback that the warning names, D-CPL4-05; changed-calls, the calls that got a model, so that the hooks see them as the model wrote them, D-CPL4-04; scope-settings, the two settings files of pi-subagents; D-CPL-08), `types.ts`
- `orchestrators/marketplace/removal-plan.ts` identifies what stays and what goes for the preview and the locked removal.
- `orchestrators/skill-hooks.ts` supplies the shared starter and `createSkillHookSession`. `orchestrators/skill-hooks-entry.ts` records starts, spent hooks and removals in `claude-skill-hooks` entries and selects live starts for reload.
- `orchestrators/content-options.ts` holds the option values that skills and commands use for each load of the extension (`createContentOptions`, D-PO2-01). `orchestrators/content-fill.ts` puts them into the text of a typed start (`renderTypedContent`) and of a start by the model (`modelContentFill`, D-PO2-02)
- Key files: `orchestrators/mcp/session-materialize.ts` (the MCP session steps), `orchestrators/plugin/install-outcome.ts` (inner phase ledger), `install-cascade.ts` and `enable-disable.ts` (cascade ledgers), `orchestrators/reconcile/load.ts` (the read-only `resources_discover` pass, or `apply` when `autoapply` is on), `orchestrators/reconcile/apply.ts` (`/claude:plugin apply`)

**`extensions/pi-claude-marketplace/bridges/`:**
- Purpose: translate one Claude-plugin component kind into its Pi-native artifact
- Contains: `agents/` (convert, discover, frontmatter, grant-forms, grant-rewrite, index-mutation, marker, mcp-async-warning, memory-grants (the form of an agent while a server that it grants has no entry, D-PO5-04), option-body (the stored text of an agent that names an option, D-PO2-05), stage, types, unstage, plus barrel `index.ts`), `commands/` (discover, stage, types, unstage, barrel `index.ts`), `mcp/` (adapter-substitution (how the entries of one plugin are filled), builtin-description, builtin-entry, builtin-escape, builtin-overrides, builtin-registration, collision-slots, entry-fields-notice (the user's fields that a server without an entry lost, D-PO5-03), marker, memory-route (`memoryServerKeys`, which servers have no entry, D-PO5-01), option-blocked-notice (`optionBlockedNotice`, the notice of a server that an option holds back, D-PO1-05), runtime-definition (the definition of a server in memory, D-PO5-03), secret-command (the command that gives a server a secret, D-PO5-02), parse, safe-set, stage, substitute, types, unstage, barrel `index.ts`), `skills/` (discover, frontmatter-degrade, frontmatter-scan, rewrite-frontmatter, stage, types, unstage, barrel `index.ts`), `workflows/` (discover, publish (places a staged file without replacing one, and takes it back, D-SI-02), stage, types, unstage, barrel `index.ts`), `hooks/` (agent-tool-source (whether a `subagent` tool is pi-subagents' own, D-RG4-01), bounded-read (`readFileHead` and `readFileTail`), child-last-message (a workflow child's last text and error, read from the end of its session file, D-RG4-04), child-root-session (the root session of a pi-subagents child, D-PG6-02), dispatch, dispatch-exec, event-adapters, event-router, exec-result, exec-timer, hook-env, idle-clock (the idle clock, D-RG9-01), idle-notification (its four `pi.on` sites and the delay reader, D-RG9-01, D-RG9-04), mcp-server-table (the `mcp_server` table from the records' `mcpServerConfigs`, D-PG6-07), mcp-tool-view (the per-event built-in tool view, `createHookToolView(pi)`), model-switch (the `model_select` handler and the resume run of `PostModelSwitch`, D-RG3-04), model-resume (the restored and fresh models of a resume), model-switch-cost (the cost fields, D-RG3-03), routing-state, runtime, settle (also the `SubagentStop` lane, HEVT-06), spawn-helpers, start-error (`startErrorText`, the text for a hook that cannot start, D-PO1-09), stage, stream-text, subagent-lifecycle (the main session's observer of foreground and in-process workflow children, D-RG4-04), subagent-start (a background child's `SubagentStart`, HEVT-05), terminal-key (the first-key filter, D-RG9-01), timeout, tool-input-agent and tool-result-agent (the `Agent` input and response, D-RG4-03), translation-context, wire-protocol, barrel `index.ts`, plus `if-field/` subdir — bash, glob, barrel `index.ts` — and `async-rewake/` subdir — pid-table, registry — and `payloads/` subdir with one file per Claude Code hook event, `subagent-start.ts` and `subagent-stop.ts` among them)
- `bridges/hooks/skill-hook-overlay.ts` replaces each skill’s hooks and removes spent `once` hooks. In `runtime.ts`, `HooksRuntime` holds `skillHookShares`, assigns start numbers with `nextSkillHookStart`, reports changes through `skillHookChanges` and tracks removals with `pluginHookDrops`.
- Hook types in `bridges/hooks/`: handler-router (which executor runs a hook, and its dedupe key) and hook-payload (the stdin payload); HTTP: http-exec, http-headers; prompt: dispatch-prompt, hook-model (the model choice), prompt-request; agent: dispatch-agent, agent-delegation, agent-usage; MCP tool: mcp-tool-exec, late-session-start (the later `SessionStart` run). For all types: abort (the deadline), ended-result (spends `once`), on-failure, hook-labels (the texts). MCP calls that reach a server in memory: proxied-call, gateway-servers, call-runs (what each hook gave for the one call, D-PO5-04), open-calls (the calls that have not ended, with the hooks that ran for each and the tool that it reached, D-PO5-04), and unchecked-calls (the notice about a call that no hook checked, D-PO5-04). Children: child-lane (the hooks of a child in Pi's own process and its reports, D-FCH-02, D-FCH-04), observed-subagent (the events of an observed child), workflow-status (reads `status.json`). `if-field/` has shell-lexer too
- Key files: `bridges/hooks/routing-state.ts` (leaf module that keeps `event-router.ts`, `dispatch.ts`, and `async-rewake/registry.ts` out of an import cycle)

**`extensions/pi-claude-marketplace/domain/`:**
- Purpose: pure, network-free resolution/validation — no disk writes
- Contains: `plugin-resolver.ts` (the discriminated `installable` resolver) with `resolver-types.ts`, `unsupported-components.ts`, `plugin-settings.ts` (reads the settings Claude Code honors, D-CPL5-10), `manifest-fields.ts` (names unused fields for `info`, D-CPL5-10), `component-paths.ts`, `mcp-resolution.ts`, `hooks-resolution.ts`, `hooks-composition.ts` (`composeHooks`, the composed hooks value of every hook source, D-RG2-01), `dependencies.ts`, `dependency-closure.ts`, `dependency-orphans.ts`, `dependency-range.ts`, `release-tag.ts`, `skill-tokens.ts`, `manifest-path.ts`, `workflow-script.ts`, `manifest.ts`, `manifest-cache.ts`, `manifest-lookup.ts`, `catalog-renames.ts` (whether a name is listed, renamed, removed or unknown, and the message for the user, D-CPL5-09), `source.ts` (`parsePluginSource`, and `parseEntrySource` for the source of a catalog entry, D-CPL4-08), `version.ts`, `name.ts`, `plugin-root.ts`, `clone-key.ts` (with `pluginSubmoduleCopyKey`, D-SG-36), `search-match.ts` (`rankMatch` and `compareSearchHits`, D-PS-02, D-PS-11), `commit-pin.ts` (the commit id test and the blob filter rule of a commit-pinned marketplace, D-SG-40), `submodule-selection.ts` (the pure rule that picks a marketplace clone's submodules, D-SG-39), `git-url.ts` (the port of Claude Code's git address validator, D-SG-17), `github-transport.ts` (the marketplace clone plan, `TransportForce`, and `tagReadUrl`, D-SG-20, D-SG-24), `github-plugin-transport.ts` (the plugin clone plan in Claude Code's shell-install order, with the Windows order, D-SG-18, SG-SSH-05), the MCP implementation family `mcp-implementation.ts`, `mcp-builtin-features.ts`, and `mcp-builtin-translation.ts`, `run-settings.ts` (the run settings that a frontmatter gives, its `model` value included, D-RG5-02, D-RG7-01), `claude-model.ts` (Claude Code's alias table and the rule from a `model` value to a Pi model, D-RG7-02), `agent-model.ts` (the choice of an agent's real model, D-CPL-08), `model-scope.ts` (`subagents.modelScope` by the rules of pi-subagents, D-CPL4-09), `tool-list.ts` (`splitToolList`, `toolNameOf`, `toolListEntries`, D-RG5-04, and `mapToolListText`, D-RG17-09), `user-invocable.ts` (`isUserInvocable` and `userInvocableRefusal`, D-RG8-01, D-RG8-03), `components/` (hook-events, hook-if-targets, hook-tool-names, hooks, mcp, plugin, plus a `hooks/` subdir that holds `builtin-mcp-tool-names.ts`, the built-in MCP tool names and matching rules with `isMcpProxyCall`, and `claude-model-names.ts`, Claude Code's model names for a `PostModelSwitch` matcher, D-RG3-01, `name-verdicts.ts`, the one vm run that tests name matchers, D-RG3-02, D-RG9-03, `agent-call.ts`, which calls of pi-subagents' tool are `Agent` calls, D-RG4-02, and `pi-subagents-need.ts`, whether staged hooks need pi-subagents, HMAT-01 — typebox schemas, no barrel)
- `domain/user-config.ts` (the schema of a plugin's options, and `resolveOptions`, the one join of declared options and saved values, D-PO1-03), `domain/option-values.ts` (the rules for a typed value, a saved value, and a secret, D-PO1-02, D-PO4-02), `domain/option-stores.ts` (reads and changes a plugin's entry in the user's two option files, D-PO5-07), `domain/source-identity.ts` (the one identity of a marketplace source, D-PO-06), `domain/secret-field.ts` (the argument of the command that prints a secret, D-PO5-02), `domain/claude-variable-fill.ts` (the parts of Claude Code's variable rule that one text needs), `domain/option-state.ts` (whether each option is set, and how many are not, for the install, `configure`, and `info`, D-PO3-02), and `domain/option-fill.ts` (the marks that hold the place of a value in a skill or a command, and the fill of an agent's text, D-PO2-02, D-PO2-05)
- `domain/fork-plan.ts` and `domain/fork-agent.ts` (what a fork's frontmatter asks for, and its runtime agent), `domain/invocation-frontmatter.ts` (the install notes of a skill or command). In `domain/components/hooks/`: name-holder (which plugin runs its hooks), handler-types (the types that each event runs), hook-verdict (the reply of a prompt or agent hook), http-address, http-allowlist, mcp-tool-answer, mcp-tool-failure, mcp-tool-input, mcp-tool-need, proxied-tool-names (the names by which a proxy call spells a tool, D-PO5-04)
- `domain/skill-discovery.ts` serves both installation and resolution. `domain/skill-source-frontmatter.ts` (`parseSkillSourceFrontmatter`) is the one reading of the source frontmatter of a skill or a command, for discovery, staging, skill hooks, the skill preloads of agents, and `info`. When YAML refuses the block, it applies `repairFrontmatter` of `shared/frontmatter-repair.ts` and reads the block once more, and `bridges/agents/frontmatter.ts` does the same for an agent (D-RG17-09). Its `fillSkillSource` fills the path variables of a skill or command source once (D-RG17-09). It fills no option value: the staged file keeps `${user_config.KEY}`, in the body and in each field (D-PO2-01, D-PO2-06). It refuses a path that would change the top-level keys or the keys inside `hooks`. When Pi would read other `disallowed-tools` entries or another `agent` in the filled text, it writes the author's value, filled, as one line of JSON, and it refuses the install when they still differ. `rewriteSourceReferences` of `domain/skill-tokens.ts` rewrites references in the body and the text fields only (D-RG5-04, D-RG6-03, D-RG17-10). `domain/skill-hooks-resolution.ts` checks for unsupported hooks with `domain/skill-hooks.ts`, which reads skill hooks against the event table in `domain/components/hooks/claude-hook-events.ts`.

**`extensions/pi-claude-marketplace/transaction/`:**
- Purpose: generic phase-ledger primitive + cross-process state-lock guard
- Contains: `phase-ledger.ts`, `with-state-guard.ts`, `rollback.ts`

**`extensions/pi-claude-marketplace/persistence/`:**
- Purpose: atomic reads/writes of every on-disk artifact the extension owns
- Contains: `locations.ts` (branded `ScopedLocations`), `state-io.ts`, `config-io.ts`, `config-merge.ts`, `config-write-back.ts`, `agents-index-io.ts`, `agents-index-schema.ts`, `saved-options.ts` (`readSavedOptions`, the one reader of the saved option values, D-PO1-01), `option-owner.ts` (`optionOwnerOf`, whose saved values a plugin gets, D-PO-06), `secrets-io.ts` (the one reader and the one writer of the user scope's `claude-plugins.secrets.json`, D-PO4-01), `scope-roots.ts` (`scopeRootsRelation`: whether the two scope roots are distinct, shared, or uncertain, D-SI-01), `workflow-dirs.ts` (`workflowDirsRelation`: the same answer for the two scopes' saved workflow folders, D-SI-02)

**`extensions/pi-claude-marketplace/platform/`:**
- Purpose: thin typed wrappers over the Pi extension API and git
- Contains: `pi-api.ts` (sole Pi-peer import site), `http-hook-request.ts` (sends HTTP hooks), `mcp-tool-call.ts` (the client of pi-mcp-adapter's tool call), `mcp-approval.ts` (the reader of the adapter's approval requests, D-PO5-04), `mcp-runtime-register.ts` (the client of its registration in memory, D-PO5-03), `prompt-shell.ts` (`!` commands), `package-manager.ts`, `hosted-manifest-fetch.ts` (the one `fetch` caller), `git.ts` (the `GitOps` verbs on system git and the `GitAuthBundle` type), `git-timeout.ts` (the D-SG-13 limit of each git command), `process-run.ts` (the shared process launcher), `git-process.ts` (the one git process module), `git-failure-kind.ts` (a failed git command's kind), `git-neutral-directory.ts` (the neutral directory of git commands), `os.ts`, `workflow-home.ts`, `mcp-builtin-status.ts` (status of the servers registered with Pi's built-in MCP), `subagent-child.ts` (the pi-subagents background child check), `subagent-bus.ts` (pi-subagents' `subagent:async-started` events, for the runs that a background runner owns, D-RG4-04, and its `subagent:async-complete` events, for the background runs that have not ended, D-RG9-01, and the client of its runtime agents, delegations, and RPC `spawn`, FMRUN-04), `required-child-extensions.ts` (the adapter to pi-subagents' registry of required child extensions, D-FCH-01), `directory-identity.ts` (a folder's identity by real path and device and inode, and `directoryRelation`, the comparison of a user folder and a project folder, D-SI-01, D-SI-02)

**`extensions/pi-claude-marketplace/shared/`:**
- Purpose: cross-cutting leaf utilities, no upward dependencies
- Contains: `notification-types.ts`, `notification-grammar.ts`, `notification-summary.ts`, `notification-dispatch.ts` (sole `ctx.ui.notify` site), `notify-context.ts`, `notify-reasons.ts`, `compare-name-scope.ts`, `redact-absolute-paths.ts` (`redactShownText`, the one D-SG-35 pass over git's output and the debug log), `redact-secrets.ts` (`[secret]` in the place of a known secret, D-PO5-06), `settles-within.ts` (the wait with a limit), `redact-credentials.ts` (`redactCredentials` and `redactUrlSpellings`, which also cover URL query and fragment values, percent-encoded userinfo, and provider token shapes, D-SG-35), `option-remedies.ts` (the sentences that say what to do about an option with no usable value, D-PO1-08), `own-model-switch.ts` (the mark of the extension's own model switches, which the hooks bridge reads, D-RG7-05), `child-hooks-slot.ts` (the slot on `globalThis` through which the main session offers its hooks to a child, D-FCH-02), `agent-model-slot.ts` (the slot on `globalThis` for the function that registers the handlers of the calls that start agents on a child, D-CPL4-04), `child-output.ts` (`compactOutput` and `boundedNote`, the one-line compaction and 500-character bound a package install's output and git's output share, D-PL9-10, D-SG-32), `git-failure-remedy.ts` (`gitFailureRemedy`, the plain-English remedy of each git failure class, D-SG-33), `github-base-url.ts` (the `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` `insteadOf` pairs for every GitHub spelling, D-SG-16, D-SG-21, and the submodule pairs, D-SG-38), `upstream-flag.ts` (Claude Code's boolean variable reader and `preferHttps`, D-SG-15, D-SG-24), `hidden-characters.ts`, `ipv6.ts`, `path-containment.ts`, `bom.ts`, `regexp.ts`, `errors.ts`, `errors-bridges.ts`, `path-safety.ts`, `atomic-json.ts`, `fs-utils.ts`, `debug-log.ts`, `types.ts`, `vars.ts`, `git-failure-classifiers.ts`, `probe-classifiers.ts`, `markers.ts`, `session-env.ts`, `subprocess-env.ts` (`withoutRemovedVariables`, the token and telemetry variables that a hook and a `!` command do not get, D-CPL4-08), `completion-cache.ts` (the store of the status cache, D-PS-13), `file-identity.ts` (how the catalog memory and the status cache see a change of a file, D-PS-14), `state-generation-remedy.ts` (the GEN-02/GEN-03 remedy text), `concerns/` (soft-dep, hooks)
- `display-text.ts` provides `displayText` for one plain line and `displayLink` for canonical web addresses without credentials (D-CPL5-05).

## Key File Locations

**Entry Points:**
- `extensions/pi-claude-marketplace/index.ts`: extension factory — registers `resources_discover`, `session_start`, `/claude:plugin` command, MCP tools
- `extensions/pi-claude-marketplace/fork-child.ts`: the fork child entry, which pi-subagents loads only in a fork's child through `subagentOnlyExtensions`; `pi.extensions` never names it (D-RG6-04)
- `extensions/pi-claude-marketplace/child-hooks.ts`: the child hooks entry, which pi-subagents loads in each child of a session that registered it; `pi.extensions` never names it (D-FCH-01). It also registers the handlers of the calls that start agents (D-CPL4-04, D-CPL-08)
- `extensions/pi-claude-marketplace/print-option.ts`: a program and no Pi extension. pi-mcp-adapter starts it with Node to print the text of an `env` or `headers` value that names a secret (D-PO5-02)

**Configuration:**
- `.fallowrc.json`: fallow entry point, health thresholds (`maxCyclomatic: 20`, `maxCognitive: 15`, and `maxCrap: 0`, which switches CRAP off), the zone boundary rules, and `rulePacks`, which loads `rule-packs/architecture.json`
- `rule-packs/architecture.json`: the fallow rule pack, the call and import bans (stdio, console, `ui.notify`, Pi peer, `isomorphic-git`, `proper-lockfile`, `write-file-atomic`, network modules, `fetch`) scoped to `extensions/pi-claude-marketplace/**` with per-file chokepoint exemptions; the `isomorphic-git` ban has none (see ARCHITECTURE.md and CONVENTIONS.md)
- `eslint.config.js`: flat ESLint config, incl. `import-x/no-restricted-paths` (BLOCK C: the folder boundary matrix plus the D-v1.0-01-11 ledger zones over `PLUGIN_LEDGERS`/`MARKETPLACE_LEDGERS`), and BLOCK F's default-deny NFR-5 network-free rules over every `orchestrators/` and `domain/` module outside `NETWORK_SEAMS`
- `tsconfig.json`: strict compiler options, includes `extensions/**/*.ts` and `test/**/*.ts`

**Core Logic:**
- `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow.ts`: install composition root; `install-outcome.ts` holds the phase ledger body
- `extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts`: update ledger (hand-rolled heterogeneous undo, no `runPhases`)
- `extensions/pi-claude-marketplace/domain/plugin-display.ts` selects each display field from the entry or local manifest.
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

**New row or new area of the parity ledger:**
- Edit `parity/<area>.json`, or add a file for a new area directly in `parity/`. Its name has only lower-case letters, digits, and dashes, and it holds `title`, `about`, and `rows`. `scripts/parity-ledger.mjs` defines the states and the evidence that each state needs (D-CPL1-01). `parity/` holds no other file
- For a new area, add its name and its number of rows to `AREAS` in `scripts/check-parity-ledger.mjs`. The gate refuses a file that this list does not name, and a name that has no file (D-CPL2-13)
- The gate also refuses an area with fewer rows than `AREAS` says. When you add rows, raise the number. When you remove rows on purpose, lower it in the same commit
- In the text of a row, only a code span of one backtick and a URL are Markdown. The page shows all other text as it stands in the row
- Keep the rows sorted by `id`. An `id` stands only once in the whole ledger
- Run `npm run parity:render`, then `npm run check:parity`, and commit the ledger and the pages together
- When a new Claude Code release turns `npm run check:claude-code-release` red, follow "When the release check is red" in `.agents/skills/claude-code-compat-research/SKILL.md` (D-CPL3-02)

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
- Contains: one directory of `.feature` files per component kind (including `plugin/optional-dependencies.feature`), `step_definitions/`, `support/` (the per-scenario world), and `lib/` (harness modules and stand-ins). The git harness under `lib/` is `hermetic-git.ts` (the scratch-HOME environment of every suite git, DRV-03, SG-HRN-01), `https-git-host/` (the loopback HTTPS git host over `git http-backend`), `ssh-git-host/` (the SSH stand-in a run puts first on every Pi's `PATH`, serving the same bare repositories), and `github-redirect/` (a harness Pi extension that sends github.com requests to the stand-in, D-BG-01) `lib/upstream/` holds the projections of upstream output a scenario states: `mcp.ts`, `pi.ts`, `subagents.ts`, and `tool-search.ts`, which reduces Pi's `tool_search` result to the tools it loads. The idle notification scenarios load `idle-witness.ts` (a harness Pi extension that writes a `due` line one delay and a witness line four delays after the last chance for the idle hook) and `subagent-background-run-stand-in.ts` (the tool `start_background_run`, which announces and ends a background run on pi-subagents' two bus channels) through the world's `addTuiExtension`, a second extension list of the terminal session (D-RG9-01). `step_definitions/plugin/secrets.steps.ts` holds the steps on the secrets file, with the search for a secret in every file (D-PO4-01, D-PO4-05)
- Committed: Yes

**`test/live-uat/`:**
- Purpose: standalone `.mjs` UAT drivers, excluded from the typed TypeScript tree (see the `eslint.config.js` ignored paths) and containing no `.test.ts` suites
- Committed: Yes

**`parity/`:**
- Purpose: the parity ledger, with the state of each listed Claude Code capability and the evidence for it. `npm run check:parity` checks it (D-CPL1-06)
- Generated: No
- Committed: Yes

**`docs/parity/`:**
- Purpose: the pages of the parity ledger, one for each area, and the index `README.md`
- Generated: Yes, by `npm run parity:render`. Do not edit a page or add a file by hand, because the gate refuses both
- Committed: Yes

**`docs/`:**
- Purpose: ADRs (`docs/adr/`), PRDs (`docs/prd/`), research notes (`docs/research/`), execution plans (`docs/plans/`), competitive analysis, plus root-level `env-vars.md`, `hooks-compatibility.md`, `messaging-style-guide.md`, `output-catalog.md`
- Generated: No, except `docs/parity/`
- Committed: Yes
- Note: there is no `test/docs` directory in this tree

---

*Structure analysis: 2026-12-27*
