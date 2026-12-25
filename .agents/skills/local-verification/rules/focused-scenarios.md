# Focused scenarios

Part of the `local-verification` skill: `.agents/skills/local-verification/SKILL.md`.

While you develop, run only the scenarios that your change can break. The whole behavioral suite runs at the checkpoints that `.agents/skills/local-verification/rules/gates.md` names, and in pull request CI. Do not run a whole profile after each edit, task, fix, or review.

## Choose the scenarios

1. Start with the scenario that fails without your change. Run it alone until it passes.
2. Before you finish the task, run the feature files of every command and component kind that the change reaches. Use the table below, and `codegraph_explore` or a caller search when a module has many callers.
3. If the change reaches more than about ten feature files, run the areas closest to it and leave the rest to the checkpoint. Say in the task record which areas you left out.

| Changed path under `extensions/pi-claude-marketplace/`                                                                                                  | Feature files to run                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `edge/handlers/plugin/<verb>.ts`, `orchestrators/plugin/<verb>*.ts`                                                                                     | `features/plugin/<verb>*.feature`                                                                                                 |
| `edge/handlers/marketplace/<verb>.ts`, `orchestrators/marketplace/<verb>*.ts`                                                                           | `features/marketplace/<verb>*.feature`                                                                                            |
| `orchestrators/plugin/install-*`, `transaction/`                                                                                                        | `features/plugin/install*.feature`, `partial-install.feature`, `enable.feature`                                                   |
| `orchestrators/plugin/update-*`, `reinstall-*`, `materialize-latest.ts`                                                                                 | `features/plugin/update*.feature`, `reinstall.feature`, `apply.feature`                                                           |
| `orchestrators/plugin/dependency-*`, `constraint-fold.ts`, `domain/dependenc*`                                                                          | `features/plugin/install-dependencies.feature`, `update-dependencies.feature`, `prune.feature`                                    |
| `orchestrators/reconcile/`, `persistence/config-*`                                                                                                      | `features/plugin/reconcile.feature`, `apply.feature`, `pending.feature`, `autoapply.feature`, `configuration.feature`             |
| `orchestrators/reset/`                                                                                                                                  | `features/plugin/reset*.feature`, `features/workflow/shared-folder-reset.feature`                                                 |
| `persistence/scope-roots.ts`, `edge/scope-roots-gate.ts`, `platform/directory-identity.ts`                                                              | `features/plugin/*scope-roots*.feature`, `features/workflow/shared-folder*.feature`                                               |
| `persistence/state-io.ts`, `edge/state-generation-gate.ts`                                                                                              | `features/plugin/state-*.feature`, `features/marketplace/state-lock.feature`                                                      |
| `shared/completion-cache.ts`, `orchestrators/plugin/candidate-facts.ts`, `list-*`                                                                       | `features/plugin/list*.feature`, `search.feature`, `status-freshness.feature`, `linked-cache.feature`                             |
| `edge/browser/`                                                                                                                                         | `features/plugin/browse.feature`                                                                                                  |
| `platform/git*.ts`, `platform/process-run.ts`, `orchestrators/github-transport.ts`, `orchestrators/plugin/clone-*`, `orchestrators/marketplace/clone-*` | The `*git*`, `ssh-source`, `submodules`, `credentials`, and `without-git` files of `features/marketplace/` and `features/plugin/` |
| `bridges/skills/`, `edge/skill-*`                                                                                                                       | `features/skill/`                                                                                                                 |
| `bridges/commands/`, `edge/command-*`                                                                                                                   | `features/slash-command/`                                                                                                         |
| `bridges/agents/`                                                                                                                                       | `features/agent/`, `features/mcp-server/agent-grants.feature`                                                                     |
| `bridges/hooks/`                                                                                                                                        | `features/hook/`                                                                                                                  |
| `bridges/mcp/`, `orchestrators/mcp/`, `domain/mcp-*`                                                                                                    | `features/mcp-server/` under both profiles                                                                                        |
| `bridges/workflows/`, `orchestrators/workflow-claims.ts`                                                                                                | `features/workflow/`                                                                                                              |
| `shared/notif*`, `*.messaging.ts`                                                                                                                       | The files of the commands whose message changes, and `failure-messages.feature`                                                   |

A module that the table does not name takes the files of its callers. A changed step module takes the feature files that use its steps, and a change to `features/support/` or `features/lib/` takes one feature file per component directory.

## Run them

The `adapter` profile covers every scenario but the `@builtin-only` ones. Add the `builtin` profile only when the change reaches MCP servers, MCP tool names in hooks, or an `@mcp` or `@builtin-only` scenario.

```bash
npx cucumber-js --profile adapter --name '<scenario title>'
npm run test:cucumber:profile -- --profile adapter features/plugin/uninstall.feature features/skill/lifecycle.feature
```

A plan's `<verify>` names the feature files or the scenario title, never a whole profile. A review runs the feature files that the change touches and the files that this table gives for its source.
