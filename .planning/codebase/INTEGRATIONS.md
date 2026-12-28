---
last_mapped_commit: 5960d1c02ed242faa6accd4c1ff5da8c84f2accd
last_mapped_at: 2026-10-05
---
# External Integrations

**Analysis Date:** 2026-12-28

## APIs & External Services

**Model providers for installed prompt hooks**

- D-RG12-01 amends NFR-5 for one tool-free `ctx.modelRegistry.streamSimple(...).result()` call per matching prompt after trust and duplicate checks. Pi supplies authentication. A provider can retry within the hook deadline. No provider client runs outside the registry.
- The provider sees the rule and event JSON. Stop and active SubagentStop add recent conversation evidence from the acting session before other extensions filter the main context. The call bypasses the agent's provider callbacks. A virtual router can also see the data and select another provider.
- Explicit model names follow D-RG7-02. The default prefers keyed Haiku on the session provider, then the session model. The child uses its own session. Calls can cost money. `pi.appendUsage` records the reported provider, model and usage under `claude_hook` (D-RG12-02, D-RG12-03).
- Untrusted project declarations, observer-only children, reloads, synthetic resume and command-only shutdown trigger no evaluation. A load without `autoapply`, `list`, `info` without `--fetch`, `uninstall` and `marketplace remove` stay offline. See [prompt hooks](../../docs/hooks-compatibility.md#prompt-hooks).

**Model providers and pi-subagents for installed agent hooks**

- D-RG13-01 amends NFR-5 for one guarded foreground pi-subagents child per matching `agent` hook after trust and duplicate checks. The child can make many model calls. `platform/subagent-bus.ts` starts it over `pi.events`, and the extension opens no provider client of its own.
- The provider sees the rule, the event JSON and what the child reads with `read`, `grep`, `find` and `ls`. The child can read any file that the Pi process can read, also outside the working directory. The parent conversation is not in the task. pi-subagents saves the child's input, output and transcript by default.
- The model choice follows D-RG12-02. An explicit name can select another provider.
- pi-subagents records each child's usage in the parent session as `subagent` (D-RG13-01). The extension adds no entry of its own.
- Without pi-subagents the check is skipped. No child starts a check, in the background or in Pi's own process, and an observed child starts none either (D-RG13-04, D-FCH-05). Untrusted project declarations, reloads, synthetic resume and command-only shutdown start none either. A load without `autoapply`, `list`, `info` without `--fetch`, `uninstall` and `marketplace remove` stay offline. See [agent hooks](../../docs/hooks-compatibility.md#agent-hooks).

**MCP servers that a load connects**

- D-PO5-03 amends NFR-5 for the servers that run in pi-mcp-adapter's memory, because their `command`, `args`, or `url` names a secret. `platform/mcp-runtime-register.ts` registers each one through the event `pi-mcp-adapter:runtime-register:v1` at each `session_start`, and this uses no network.
- After the load, `orchestrators/mcp/runtime-servers.ts` makes one call for each such server that is not disabled, through `platform/mcp-tool-call.ts`. The call names a tool that does not exist, so it only makes pi-mcp-adapter connect the server, which can be remote. The extension opens no connection of its own.
- The servers are those of enabled plugins. A project's servers count only when Pi trusts the project, and pi-mcp-adapter asks for no approval of them.
- Pi waits 10 seconds at most, and a slower server connects later. A server with an entry in `mcp-adapter.json` gets no such call. See [Servers that use a secret](../../docs/mcp-compatibility.md#servers-that-use-a-secret).

**MCP servers for installed MCP tool hooks**

- D-RG14-01 amends NFR-5 for one tool call per matching `mcp_tool` hook after the trust and duplicate checks. `platform/mcp-tool-call.ts` makes the call through pi-mcp-adapter's event, and the extension opens no connection of its own. Pi's built-in MCP has no such call.
- The server gets the values that the hook's `input` names: prompts, tool input, tool results and paths. It can be a server of the plugin or one of the user's own, and it can be remote. The call asks for no confirmation unless the user sets `approveTools`.
- When the hook's timeout ends, the server's call can go on, because the adapter takes no cancel signal. The extension never repeats a call.
- Without pi-mcp-adapter the hook is skipped, also with `onFailure: "block"` (D-RG14-04). For such a hook, a start of Pi, a reload, a restored model and a session with no turn call nothing. A load after `/new`, a resume or a fork makes the calls of its `SessionStart` hooks (D-RG14-05). Apart from the servers of D-PO5-03 above, any other load without `autoapply`, `list`, `search`, `info` without `--fetch`, `uninstall` and `marketplace remove` stay offline. See [MCP tool hooks](../../docs/hooks-compatibility.md#mcp-tool-hooks).

**Git hosting (marketplace/plugin sources):**
- Any git host serves marketplace and plugin sources: GitHub `owner/repo` sources, and `url` and `git-subdir` sources on any host (GitHub, GitLab, Gitea, Bitbucket, self-hosted). Authentication is the user's own: ssh keys and the ssh agent, and the git credential helpers the user configured (`gh auth setup-git`, Git Credential Manager, `glab auth setup-git`, `store`, and others). The extension has no OAuth client, no token of its own, and no host registry (D-SG-27). A token an earlier release stored through its own sign-in stays in the user's helper and keeps working; the extension never deletes one (D-SG-28)
- Client: the user's system git, run by `extensions/pi-claude-marketplace/platform/git.ts` through `platform/git-process.ts`, the one git transport (D-SG-01, SG-TRN-01). A missing git fails as `{git missing}`. Every remote command (`clone --depth 1`, the SHA fetch, `ls-remote`) goes through `runRemote` in `git.ts`: the network lane, the time limit from `platform/git-timeout.ts` (`CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`, D-SG-13), the command's abort signal, and, for a `https://github.com/` URL while `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` is set, the `url.<base>/.insteadOf=https://github.com/` pair (D-SG-16). git asks the user's credential helpers itself, with the non-interactive environment of D-SG-05, and each command runs once. A host that gets no credential fails as `authentication required`, and a stored credential that the host refuses fails as `StoredCredentialRejectedError` (GAUTH-04)
- GitHub transport (D-SG-18, D-SG-20, D-SG-24): a clone, refresh, or freshness `ls-remote` of a GitHub `owner/repo` source may first run the user's own `ssh -T git@github.com` probe (TCP 22, 3 seconds at most), and a failed clone may retry over the other transport; on Windows a plugin clone may try SSH, then HTTPS, then SSH once more. A plugin clone may also run `ssh -G` and a local `git ls-remote --get-url`, which read the user's ssh and git settings and reach no network. With `GIT_SSH_COMMAND`, `GIT_SSH`, or `core.sshCommand` set, a plugin's GitHub clone skips the probe and goes SSH only. Tag reads of a GitHub source use SSH by default. `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` and the GitHub base override skip the probe and every SSH attempt. `list`, `info` without `--fetch`, and a load without `autoapply` run none of this
- Update model (D-SG-10): a marketplace update, a warm plugin mirror refresh, and `plugin update`'s marketplace sync (PUP-2) run `refreshCloneBySwap` (`orchestrators/marketplace/clone-swap.ts`). An `ls-remote` of the ref decides freshness. A current checkout stays as it is. A stale one is cloned again into `sources-staging/<uuid>/` and swapped in through `sources-backup/<marketplace>/` or `plugin-clones-backup/<key>/`, and an interrupted swap is recovered on the next run. Each installed plugin's `node_modules` is carried from the old checkout into the new one. `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE` keeps an unreachable marketplace checkout (D-SG-15); a plugin mirror is never kept
- Auth: git reads the user's own credential helper chain (osxkeychain, manager-core, libsecret, `store`) itself; the extension starts no `git credential` command, and `extensions/pi-claude-marketplace/platform/git-process.ts` is the one git process module. The files that may import `node:child_process` are the ones that the rule pack's `child-process-chokepoint` rule exempts: `platform/git-process.ts`, `bridges/hooks/dispatch-exec.ts` (sync hook-command execution, EXEC-01..04), `bridges/hooks/async-rewake/registry.ts` (fire-and-forget async hook spawns with PID-table persistence, EXEC-05/HOOK-06), `platform/package-manager.ts`, and `platform/prompt-shell.ts`. `test/architecture/no-shell-out.test.ts` checks that list against the tree
- Network policy: git-source `marketplace add`/`update` require network; `install`/`update`/`reinstall` of git-source plugins require network only on cache miss (warm sha-pinned cache stays offline). A `github` or `url` plugin mirror clones and refreshes its submodules shallowly; its per-commit copy fills them from the mirror with no network and fetches a missing submodule commit with `git submodule update --init --recursive --depth 1`, inside the install family (D-SG-36). A marketplace clone, and its D-SG-09 tag copy, fetch the submodules that hold its plugin files (D-SG-39), and a marketplace pinned to a commit id clones its whole history and fetches the files of its commit on demand (D-SG-40). `list`, `search` (D-PS-03), `info` without `--fetch`, `uninstall`, `marketplace remove`, and path-source operations never touch the network. A load is offline unless `autoapply` is on, in which case it runs `apply` and may use the network as `apply` does (AAP-D1). ESLint BLOCK F in `eslint.config.js` enforces this at the source level: no `orchestrators/` or `domain/` module outside `NETWORK_SEAMS` (a default-deny list of the modules that must name the git surface) may import `platform/git` or name `gitOps`, `DEFAULT_GIT_OPS`, or `refreshCloneBySwap`, so the list, search, info, uninstall, and `marketplace remove` owners are all gated

## Data Storage

**Databases:**
- None -- no external database. State is plain JSON on the local filesystem

**File Storage:**
- Local filesystem only, scope-rooted under `~/.pi/agent/` (user scope) or `<cwd>/.pi/` (project scope), addressed exclusively through `extensions/pi-claude-marketplace/persistence/locations.ts`'s `ScopedLocations` bundle. Key files: `pi-claude-marketplace/state.json`, `agents/agents-index.json`, `mcp-adapter.json`, `claude-plugins.json`/`claude-plugins.local.json`, the user scope's `claude-plugins.secrets.json` (the secrets of plugin options, mode 0600, D-PO4-01). The last file is the `mcp.json` that only reset rewrites, to remove the entries an earlier release marked (RST-05). The program `print-option.ts`, which pi-mcp-adapter starts, reads the user scope's `claude-plugins.secrets.json` and `claude-plugins.json` at the paths of its argument, and writes no file (D-PO5-02)
- Git clones are cached on disk under the scope's extension root: a marketplace checkout under `sources/<marketplace>/`, a git-source plugin mirror under `plugin-clones/<key>/`. A refresh stages its new clone in `sources-staging/` and keeps the old one in `sources-backup/` or `plugin-clones-backup/` until the swap ends (D-SG-10)

**Caching:**
- `extensions/pi-claude-marketplace/shared/completion-cache.ts` -- the status cache: what the plugin files of each catalog entry say, for each scope and marketplace, in memory and in `cache/plugins/<marketplace>.json` under the scope's extension root. `list`, `search`, the plugin browser, the LLM tool `pi_claude_marketplace_plugin_list`, and tab completion read it, and each read checks it first (D-PS-13, D-PS-14). It is not authoritative state
- Git-source plugin clones are sha-pinned and cached on disk (see Network policy above) so warm operations avoid network entirely

## Authentication & Identity

**Auth Provider:**
- No user-account auth for the extension itself, and no sign-in of its own: git authenticates with what the machine holds, ssh keys and the user's git credential helpers (see APIs & External Services above, D-SG-27)
- Implementation: `extensions/pi-claude-marketplace/orchestrators/auth-host.ts` binds each git request to its host (`authBundleFor`) and holds no hint text (D-SG-31); `platform/git.ts` maps a refused credential to `StoredCredentialRejectedError`, a `GitCommandError` subclass, only for a request to the bundle's host (GAUTH-04), and every HTTPS authentication failure shows the one HTTPS remedy (D-SG-31, D-SG-33)
- Credential redaction: every git output a notice, the JSON output, or the debug log shows goes through one pass, `redactShownText` in `shared/redact-absolute-paths.ts` (D-SG-35)
- Credential-leak discipline: no credential field (access token, etc.) is ever interpolated into an `Error` or `notify()` call; enforced by `test/architecture/no-credential-leak.test.ts`

## Monitoring & Observability

**Error Tracking:**
- None -- no external error-tracking/APM service integrated

**Logs:**
- `extensions/pi-claude-marketplace/shared/debug-log.ts` (`hookDebugLog`) -- a local debug-only trace channel, distinct from user-facing output; no external log shipping
- SonarCloud (`sonarcloud.yml`) is the closest thing to an external quality-observability integration -- static analysis + coverage reporting, not runtime monitoring

## CI/CD & Deployment

**Hosting:**
- npm registry (`https://registry.npmjs.org`) -- package published as `pi-claude-marketplace`

**CI Pipeline:**
- GitHub Actions workflows (`ci.yml`, `lint.yml`, `sonarcloud.yml`, `canary-marketplace.yml`, `canary-pi.yml`, `canary-claude-code.yml`, `publish.yml`) -- see STACK.md "CI Workflows" for the full breakdown
- SonarCloud (`SonarSource/sonarqube-scan-action@v8`) -- static analysis + coverage gate, project key `acolomba_pi-claude-marketplace`, organization `acolomba`; secrets (`SONAR_TOKEN`, `GITHUB_TOKEN`) unavailable to Dependabot and fork-originated PRs, so `sonarcloud.yml` skips those
- `fallow-rs/fallow@v3` GitHub Action (`lint.yml`'s `fallow-audit` job) -- runs `command: audit`, `format: github-annotations`, gating PRs on newly-introduced fallow findings only and failing on a `warn` verdict or degraded analysis (distinct from the full local `npm run fallow` gate)
- `canary-claude-code.yml` and `npm run check:claude-code-release` read the npm registry, the documentation on `code.claude.com`, and the changelog of Claude Code on `raw.githubusercontent.com` (D-CPL3-03). They send no credentials and run nothing that they download (D-CPL3-08). The extension itself never reads these hosts to compare releases

## Environment Configuration

**Required env vars:**
- None required for normal operation; all are optional overrides (`PI_CODING_AGENT_DIR`, `TEST_CONCURRENCY`, `PI_CM_E2E_REF`) or set internally by the extension itself (`GIT_TERMINAL_PROMPT`, `GCM_INTERACTIVE`) on every git command it starts

**Secrets location:**
- CI secrets (`SONAR_TOKEN`, npm publish token via OIDC `id-token: write` + `--provenance`) live in GitHub Actions repository/environment configuration, not in the repo
- No `.env` file or committed secrets file found in this tree

## Webhooks & Callbacks

**Incoming:**
- None

**Outgoing:**
- Installed HTTP hooks send one JSON POST per match through `platform/http-hook-request.ts` (D-RG11-01). A request can carry prompts, tool data and paths in unattended sessions and on permitted child events. The adapter never follows redirects or retries.
- `bridges/hooks/http-exec.ts` checks the combined URL and header permissions from user and trusted project files on each dispatch. If all files omit the URL list, this step permits every destination. An empty combined list denies all. A trusted project can add destinations. An invalid file blocks requests. Headers can expose permitted variables, and explicit URL credentials supply Basic authentication.
- Direct connections use guarded literals or a pinned DNS lookup. A proxy can resolve a destination that the direct address rules refuse. See [HTTP hooks](../../docs/hooks-compatibility.md#http-hooks) for restrictions and examples.
- Hosted marketplace catalogs still use `platform/hosted-manifest-fetch.ts`, the only `fetch` caller. System git handles remote git operations.

---

*Integration audit: 2026-12-27*
