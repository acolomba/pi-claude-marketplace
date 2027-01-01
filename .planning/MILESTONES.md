# Milestones: pi-claude-marketplace

## plugin-browser-tui Plugin Browser TUI (Completed 2026-12-31)

[PR #413](https://github.com/acolomba/pi-claude-marketplace/pull/413) covers 9 phases, 103 plans and 299 planned tasks on `features/tui`.
The [audit](milestones/plugin-browser-tui-MILESTONE-AUDIT.md) verified all
[55 requirements](milestones/plugin-browser-tui-REQUIREMENTS.md) and 12 workflows.
See the [roadmap](milestones/plugin-browser-tui-ROADMAP.md) and
[phase records](milestones/plugin-browser-tui-phases/).

- Browse, search, inspect and manage plugins and marketplaces in one terminal session.
- Configure plugin options on demand. Single interactive installs prompt when saved values and defaults leave a required field unset.
- Review pending changes, choose Autoapply by scope and layer, import settings and recover a damaged installation. Import and Reset report partial completion.
- Open contextual Help and return to the same action. Use either language guide to activate the changes.

The maintainer moved [Pi startup latency](debug/pi-startup-latency.md) to a separate project investigation.
Known verification overrides: 1 newly acknowledged, 17 carried forward from a prior close (see STATE.md Deferred Items).

## plugin-options Plugin Options (Completed: 2026-12-28)

7 phases, 49 plans, 69 tasks. Draft [PR #399](https://github.com/acolomba/pi-claude-marketplace/pull/399).

- Users can set options at install or with `configure`. Values follow the plugin and its marketplace source.
- Run `/claude:plugin configure` to see which options are set and why any are invalid.
- Hooks and MCP servers can use saved secrets. Skills, commands and agents get placeholders for sensitive values.
- The [audit](milestones/plugin-options-MILESTONE-AUDIT.md) covers [27 requirements](milestones/plugin-options-REQUIREMENTS.md) and 24 flows across [seven phases](milestones/plugin-options-ROADMAP.md).

## foreground-child-hooks Foreground Child Hooks (Completed: 2026-12-25)

**Branch:** `features/runtime-gaps` (PR [#391](https://github.com/acolomba/pi-claude-marketplace/pull/391), merged to main 2026-12-25 as squash `4b35314e`, version not raised).

**Phases completed:** 1 phase, 9 plans

**Key accomplishments:**

- A plugin's hooks run inside a subagent that the main session waits for: a waiting fork, a child of any agent, and a workflow child in Pi's own process.
- A `PreToolUse` guard sees and can block the child's tool calls, `SubagentStart` context reaches the child, and a `SubagentStop` block keeps it running.
- The tool limits of a fork hold before and after the hooks, and the main session keeps its own state.
- The hooks, the `Agent` limits, and the cost of agent hooks follow the split tools of pi-subagents 0.91.

This milestone closes the limits that HEVT-05 and HEVT-06 of runtime-gaps name below.

**Archives:** [roadmap](milestones/foreground-child-hooks-ROADMAP.md), [requirements](milestones/foreground-child-hooks-REQUIREMENTS.md), [audit](milestones/foreground-child-hooks-MILESTONE-AUDIT.md).

## runtime-gaps Claude Code Run-time Parity Gaps (Completed: 2026-12-24)

**Branch:** `features/runtime-gaps` (PR [#391](https://github.com/acolomba/pi-claude-marketplace/pull/391), merged to main 2026-12-25 as squash `4b35314e`, version not raised).

**Phases completed:** 17 phases, 166 plans

**Key accomplishments:**

- Hooks of all five Claude Code handler types run: `command`, `http`, `prompt`, `agent` (through pi-subagents), and `mcp_tool` (through pi-mcp-adapter).
- Hooks in `plugin.json` and in a marketplace entry run together with those in `hooks/hooks.json`.
- `PostModelSwitch`, `SubagentStart`, `SubagentStop`, and the `idle_prompt` `Notification` hooks run, and the matchers `Agent` and `Task` name the tool of pi-subagents.
- A skill or command can set `effort`, `disallowed-tools`, `model`, `context: fork`, and `hooks`. Typing one with `user-invocable: false` shows Claude Code's refusal.
- An agent with `memory: user` or `memory: project` keeps its notes from run to run.
- Install and `info` name what a plugin loses, and the compatibility guides say the same.

**Requirements that did not ship:**

| Requirement | Reason |
| --- | --- |
| HEVT-04 | Pi gap: Pi has no event before a model change that a handler can cancel (HKMS-01) |
| HEVT-10 | D-RG16-01: no hook runs for a typed `!` line |
| HVAR-03 | D-RG1-01: the extension never sets `CLAUDE_CODE_SESSION_ATTENDED`, because Claude Code documents no contract for it. A value that Pi inherits passes through |
| AGFD-02 | `isolation`: D-RG15-04. `maxTurns`: D-RG15-03, because pi-subagents has no turn limit |
| GAPS-05 | D-RG17-05: no capability needs a newer companion, so no floor rises |

**Requirements that shipped with a limit:**

| Requirement | What is missing |
| --- | --- |
| HMAT-03 | pi-subagents starts some children with no approval call, so no hook can stop them (SAGAP-03, SAGAP-07) |
| HEVT-01 | Pi has no automatic model switch, so the source `auto` never comes |
| HEVT-05 | A foreground child gets no start context. Open work of this project (D-RG4-04, SAGAP-01) |
| HEVT-06 | A block cannot keep a foreground child running. Open work of this project (D-RG4-04, SAGAP-01) |
| HEVT-07 | pi-subagents does not report the end of every workflow child, and a delegation names no child session (SAGAP-02, SAGAP-04). A child that moves to the background gets no end event, which is open work of this project (SAGAP-06) |
| HTYP-05 | Pi cannot end the turn from a result after a tool (D-RG12-04) |
| HTYP-06 | A delegation of pi-subagents has no turn limit, so the check counts 50 tool calls (D-RG13-01 to D-RG13-04) |
| HTYP-07 | Pi's built-in MCP gives an extension no tool call (MCPTOOLHOOK-04). pi-mcp-adapter cannot cancel a call and drops the text of a failed tool |
| FMRUN-01 | A child that is no fork does not get the skill's effort. Open work of this project (D-RG5-07, SKEFFCHILD-01) |
| FMRUN-02 | A rule for one of the user's own MCP servers misses some calls (D-RG17-06, OWNSERVERLIMIT-01). A child in Pi's own process and an agent of a pi-dynamic-workflows workflow get no limits (D-RG5-07, SAGAP-01). Both are open work of this project |
| FMRUN-01, FMRUN-04, FMRUN-05, FMRUN-07 | A YAML alias of the `name` line can change `effort`, `context`, `model`, or `user-invocable` (D-RG17-11, RUNFIELDALIAS-01) |
| FMRUN-05 | Pi cannot run a line that you send during a run as a turn of its own, and it sends no event when you pick the model already in use (D-RG7-04) |
| FMRUN-07 | Pi's print mode draws no message of an extension (D-RG8-01), and Pi keeps its own menu rows (D-RG8-04) |
| FMRUN-08 | Pi has no event for a skill whose file the model reads itself, so its arguments and `!` commands do not apply (SKILLMODEL-01) |
| AGFD-01 | pi-subagents has no `local` memory scope (D-RG15-02, AGTMEM-01) |

Correction, 2026-12-24: the rows HEVT-05, HEVT-06, HEVT-07 and FMRUN-02 describe the state at the close. Later that day a child in Pi's own process got its own plugin hooks (D-FCH-01 to D-FCH-05), so it gets start context, a block keeps it running, and it runs its own end, also after it moves to the background. The gaps of SAGAP-01, SAGAP-02 and SAGAP-04 now concern only a child that cannot run its own hooks. A `SubagentStop` hook that takes longer than one second still loses its block (SAGAP-10). The missing tool limits of FMRUN-02 in a child of Pi's own process are now FGCHILDLIMIT-01.

The other 25 requirements shipped in full. The table "Closing states" in [the archived requirements](milestones/runtime-gaps-REQUIREMENTS.md) names the evidence of all 45. Drafted requests to the companion projects are in `.planning/upstream/`. None was sent.

**Closeout:** Audit `tech_debt`, no blockers: 45/45 requirements have a closing state, 17/17 phases passed, 7/7 integration seams, 9/9 flows. Every part of `npm run check` passes at `cc5382c3` (3,464 adapter and 271 builtin scenarios). The close ran unattended: the maintainer has not yet reviewed decisions D-RG1-01 to D-RG17-12 or the accepted risks. The open-item scan also lists one dormant seed that this milestone does not touch (SEED-261212-hfz).

---

## scope-isolation Scope Isolation (Shipped: 2026-12-19)

**Branch:** `features/scope-isolation` (PR [#380](https://github.com/acolomba/pi-claude-marketplace/pull/380), merged to main 2026-12-20 as squash `0951267b`, version not raised).

**Phases completed:** 2 phases, 24 plans

**Key accomplishments:**

- When this project's `.pi` folder is also the Pi agent folder, directly or through a link, the two scopes are one store. The extension reads it once, as the user scope, warns, and refuses every command that writes (D-SI-01).
- When the two scopes save workflows in one folder, as in the home folder, a project command that would place a workflow there is refused with `{workflow folder shared}` (D-SI-02).
- In that folder, neither scope replaces or removes a workflow that the other scope claims. A taken name fails with `{workflow name taken}`, and a removal that leaves a file says `{workflow kept}`.
- While the other scope's `state.json` cannot be read, commands that place or remove such workflows refuse and change nothing.
- A load warns about project workflows that are already in the shared folder, and `info` shows how to fix each plugin.
- A project `reset` refuses while the user scope's `state.json` does not load. Before, it removed the project's plugins and could not install them again.

**Closeout:** Audit `tech_debt`, no blockers: 12/12 requirements, 7/7 integration seams, 8/8 flows. Every part of `npm run check` passes on the build inputs of `7583380a` (2,782 adapter and 249 builtin scenarios). Closed as `override_closeout` by the maintainer's decision on 2026-12-19: both phases are `human_needed`, because nobody tested letter case on macOS or Windows, or hard-link refusal on Android or AFS. Both reports also predate `7583380a`, which edits files they cover and had no separate review. The maintainer confirmed the two refusals for an unreadable record (CR2-02, CR2-19) and accepted the logged risks. The open-item scan also lists one dormant seed that this milestone does not touch (SEED-261212-hfz).

---

## plugin-search Plugin Search (Shipped: 2026-12-16)

**Branch:** `features/plugin-search` (PR [#374](https://github.com/acolomba/pi-claude-marketplace/pull/374), merged to main 2026-12-16 as squash `7d82fec3`, version not raised).

**Phases completed:** 6 phases, 35 plans

**Key accomplishments:**

- `/claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]` prints one list, best match first, of the plugins of every recorded marketplace and of every installed plugin in both scopes. Each row names the plugin as `plugin@marketplace` and otherwise reads like a `list` row.
- A plugin matches when each term is in its name, display name, description, or marketplace name, with no regard to case. A quoted term matches a string with spaces. Claude Code's `/plugin` filter reads the same four fields.
- A search shows at most 20 rows unless `--limit` sets another number, and its count line tells how many matched and how many it did not show.
- The search scans each catalog and keeps no index. The first design had a MiniSearch index, and the maintainer dropped it after a measurement.
- `list`, `search`, the plugin browser, the LLM tool, and tab completion read one status cache. It checks itself on every read, so each of them is right after every command, also in a second Pi process. `list` on 5,000 plugins takes about 100 ms with a current cache.
- The search uses no network, and `search` is on the NFR-5 list.

**Closeout:** Audit `tech_debt`, no blockers: 42/42 active requirements (5 retired), 6/6 phases, 11/11 integration seams, 13/13 flows. `npm run check` exit 0 at `5b3652b0` (2,656 adapter and 249 builtin scenarios). First closed on 2026-12-15, and reopened the same day after the maintainer's review of the decision log. On 2026-12-16 the maintainer confirmed P6-DC-01 and replaced P5-DC-08 by the refusal of a catalog that repeats a plugin name (D-PS-16). Known open: the guessable temporary name of the general file writer (ATOMICTMP-01). The maintainer kept version 0.24.0. The open-item scan also lists one dormant seed that this milestone does not touch (SEED-261212-hfz).

---

## new-backwards-compatibility New Backwards Compatibility (Shipped: 2026-12-07)

**Branch:** `features/new-backwards-compatibility` (PR [#353](https://github.com/acolomba/pi-claude-marketplace/pull/353), merged to main 2026-12-08 as squash `5b2a3900`; released in npm 0.24.0).

**Phases completed:** 7 phases, 74 plans

**Key accomplishments:**
- PROJECT.md now records the five D-NBC decisions behind `/claude:plugin reset` (upstream divergence with Claude Code 2.1.337 evidence, the RST-04 `--keep-data` answer, the NFR-5 amendment, rebuild-as-declared, and fail-closed removal order), and the NFR-5 constraint names `reset` beside `apply`.
- `sweepScope` removes every artifact the current build writes for one scope under its `retries: 0` lock: config and MCP markers are validated before the first deletion, marked MCP entries, recorded workflows, and marked agents go first, the extension root is cleared except the lock, `git-neutral`, and `data/_shared`, and `state.json` goes last so a stopped sweep runs again.
- `/claude:plugin reset` and `--keep-data`: one `Reset` cascade, then `/reload`; a bare reset sweeps every scope, project first, then rebuilds the user scope before the project scope (amended after the runtime UAT).
- A new `config-written` outcome kind renders the reset's written `claude-plugins.json` as `● claude-plugins.json [project] (added)`, counted as one success in the `Reset` tally, sorted by name among the marketplace blocks, and carrying no MCP config notice.
- `reset` now reads `state.json` with its own tolerant reader, writes the missing `claude-plugins.json` from an earlier release's records before its first removal, and removes the marked `mcp.json` entries, the former-directory workflow envelopes, and the pre-0.10 agent files.
- Five cucumber scenarios prove, through the real extension, that `reset` removes the `mcp.json` entries and pre-0.10 agent files that only earlier releases wrote, and writes the missing `claude-plugins.json` from a 0.4.3 or 0.19.2 record before it rebuilds.
- The harness rewrites a record as release 0.23.0 wrote it and plants the former saved workflows directory as releases 0.20.0 to 0.21.0 left it. `reset-upgrade.feature` shows that one reset writes the missing config from a 0.23.0 record, removes the former-directory workflows, and turns a 0.23.0 scope with every kind of leftover into what the fresh install gave, while the user's own files keep their bytes.
- `loadState` now raises a typed `StateGenerationError` with a closed `found` value and a message that names `/claude:plugin reset`; `otherGenerationScopes` finds the scopes of another generation and the agent grants step uses it to leave such a scope's files alone; `STATE_SCHEMA_VERSION` is the one source of the current generation in the reader, reset's tolerant reader, the harness writer, and the five shared seeds.
- A load now warns once for each scope whose `state.json` is of another generation, before any other row and project first, and then leaves that scope alone on every path (autoapply off or on, trusted or not, after an aborted apply step, in a pi-subagents child). The other scope loads as before, the plugin PATH refresh adds no second warning, and the staged skills and prompts of the skipped scope stay offered.
- Every `/claude:plugin` command except reset, help, and reload now checks both scopes before its handler runs and, when either scope is of another generation, emits one `state-generation-refused` error per such scope, project first, as the command's outcome and changes nothing; both LLM tools return the same text as an `isError` result.
- The plugin and marketplace orchestrator test suites, about 100 files, now build and expect state with `STATE_SCHEMA_VERSION` and complete records, so they pass under the strict reader that reads one generation with no migration.
- `loadState` reads only `schemaVersion` 4 and writes nothing. `persistence/migrate.ts`, the `persistMigration` option, the background save with its console warning, its rule-pack rule, and the tests and scenarios of the conversion are gone in the same commit.
- Thirteen new scenarios pin the whole text a user and a model read for a scope that an earlier release left: one load warning with the release's schema version (1, 1, 2, 3), the same skip under autoapply and an rpc reload, the warning and the refusal in Pi's terminal, the refusal through the list tool, and schema version 4 after a fresh install or a reset. Each one fails on the tree just before the generation flip.
- `uninstall`, `disable`, `prune`, `update`, and `reinstall` now write a plugin's MCP servers to `mcp-adapter.json` alone, and two `@mcp` scenarios prove that an uninstall and an update keep a release 0.19.2 `mcp.json` byte for byte under both MCP implementations.

---

## system-git System Git (Shipped: 2026-12-01)

**Branch:** `features/system-git` (PR #342, merged to main 2026-12-01 as squash `87c4f0a3`; released in npm 0.24.0).

**Phases completed:** 8 phases, 104 plans, 274 tasks

**Key accomplishments:**
- The unit fixture repositories, the git contract fixtures, and the warm mirror seed now run the system `git` binary through `hermeticGitEnvironment` with a scratch HOME per call, deterministic commit dates read from the history, and a shared checkout handle for every later fixture site.
- Every CI job that runs a test suite prints `git --version` before its tests (SG-HRN-04). The e2e scripts set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` themselves, and a comment records why the e2e upstream checkout keeps the shell's environment.
- The clone-cache and list suites build and inspect their fixture repositories with system git through the shared checkout handle, and the cucumber `readGitClones` reads each scope clone's origin URL and HEAD with `git --git-dir=<clone>/.git` instead of parsing `.git` files by hand.
- The six install, info, and update suites now init, commit, tag, and read their fixture marketplaces and mirrors through the plan 01-01 system-git checkout handle. isomorphic-git stays only in `update-flow.test.ts` (the `http` transport mock and its types) and `update-preflight.test.ts` (`git.Errors.HttpError`).
- The three integration fixture suites now build their marketplace checkouts with system git through the checkout handle and no longer import isomorphic-git, and every forked IPC child of the integration suite starts with `ipcChildEnvironment`, a five-key environment that keeps the runner's `PI_CM_TEST_HOME`.
- System git now trusts the HTTPS git-host stand-in through `GIT_SSL_CAINFO` alone and fetches a commit by SHA over protocols v2 and v0; a per-repository `refuse-sha-want` arm makes that fetch fail with git's own error; and every cucumber Pi gets the run's certificate for system git and a `PATH` the run states.
- A stub `ssh`, run by a generated `exec` wrapper around the absolute Node path, now serves git's SSH transport from the HTTPS git host's repositories root and answers Claude Code 2.1.330's probe and `ssh -G` with scripted per-host arms; every cucumber Pi starts with it first on PATH, and the run resets and checks it like the git host.
- The hermetic test now plants every git- and ssh-steering variable SG-HRN-04 names, asserts the exact key set of every environment builder the suites use under it, and runs a real HTTPS clone and a real SSH clone while the runner holds the cloud sandbox's kind of rewrite, ignore file, repository pointer, and ssh overrides.
- `platform/process-run.ts` is the one spawn-injected launcher, moved out of the package manager. It adds stdin input followed by end-of-file with EPIPE swallowed, a head or tail capture per stream, `windowsHide`, and a Windows PATH lookup with the caller's own extensions and accept predicate. The package manager runs on it with no behavior change except `windowsHide: false`, which is Node's default.
- `GitCommandError` with a closed 22-kind `GitFailure` union, mapped kind by kind to the closed reason set in `classifyGitFailure`, plus a new `git missing` reason that a failed `marketplace add` shows with upstream's requirement text on its cause line.
- `platform/git-process.ts` starts every git process: an absolute git found on absolute PATH entries only, the D-SG-05 `-c` pairs and environment, the neutral directory with its ceiling, typed `GitCommandError` failures, and Node's spawn binding. `git credential` runs through it, so the user's askpass programs and the enclosing repository's credential helper no longer run.
- `classifyGitExit` reads a failed git command's kind from its exit code and its C-locale stderr through an ordered 23-row table. `platform/git-process.ts` rejects every disallowed exit with that kind, debug-logs `git version` once after a `git-too-old` failure, refuses the macOS xcrun shim before any spawn, and drops a found git that stopped working.
- `platform/git.ts` now looks up system git before each clone, fetch, and remote listing. With no usable git, a git-source `marketplace add` or plugin install fails with `{git missing}` and the cause line `Git is required to install marketplaces.`, and sends no request. Path-source and hosted marketplaces keep working. Cucumber scenarios pin each case, and also pin that a credential lookup runs neither the user's askpass program nor the project's own credential helper.
- `platform/git-process.ts` now keeps marketplace data out of git's option parser with a per-subcommand operand table (E7), runs local reads on upstream's network-free lane (`GIT_ALLOW_PROTOCOL=/`, D-SG-02) that a user's `always` config cannot defeat, and turns a user's `GIT_ALLOW_PROTOCOL` into `-c` bans so it can no longer re-allow `ext`. Real git shows that no hook, fsmonitor program, template, repository pointer, or project rewrite makes the module run code or act elsewhere.
- A network-lane `clone`, `fetch`, or `ls-remote` now reads the user's `core.sshCommand` and `ssh.variant` once from the neutral directory. It then runs the user's own ssh with `-o BatchMode=yes -o StrictHostKeyChecking=yes` (`-batch` for plink and putty), after a `cd` to the neutral directory. A repository's own `core.sshCommand` therefore never runs. Real git against the ssh and https stand-ins shows that a password, passphrase, or host-key prompt never appears, and that a timeout leaves no live process.
- The codebase map now names `platform/git-process.ts` as the one git spawn site, with five chokepoint exemptions, 18 network seams, and 54 fallow-ignore markers. PROJECT.md records what this phase delivered for D-SG-01 to D-SG-07. The manual macOS and Windows check is deferred to the pull request.
- `GitRequest.config` carries Pi-owned `-c` pairs after the hardening (proven with a real-git `insteadOf` rewrite), `for-each-ref` joins the closed verb set, and an https-auth failure now says `no-credential` or `rejected` while the v0 SHA refusal reads as `commit-missing`.
- The source parser now refuses a sha that is not a full 40- or 64-hex commit and any ref that starts with `-`, with Claude Code 2.1.330's `eLo` wording. So an abbreviated pin no longer installs unpinned, and a ref such as `--upload-pack=<cmd>` never reaches git.
- `GitOps.checkout`, `resolveRef`, and `listRemotes` run on system git through `NODE_GIT_PROCESS`; a copy of an `isomorphic-git` clone drops `core.symlinks`/`core.ignorecase`/`core.filemode` before `checkout -f`, so its symlinks check out as links; absent refs answer `undefined`; `fetchCommit` implements the depth-1 SHA fetch with the `--unshallow` fallback; and every request takes its limit from `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`.
- `platform/git.ts` sends every system-git remote request through `runRemote` (network lane, D-SG-13 limit, abort signal, `url.<base>/.insteadOf=https://github.com/`, GHB-01 cause). `resolveRemoteRef` and `listRemoteTags` now run `ls-remote`. A missing credential under a Device Flow host signs in once and retries through a removed 0600 one-shot helper. The Device Flow cucumber profile sends git through the CONNECT proxy.
- `GitOps.clone` now runs system git as `clone --depth 1 --no-recurse-submodules [--no-checkout] [--branch=<ref>] [--single-branch]` through `runRemote`. A pinned plugin reaches its commit through Claude Code's ladder: a no-checkout clone, the SHA fetch, the unshallow rung, the checkout, and a `HEAD` check. Every clone table and clone cause chain in `features/marketplace` and `features/plugin` shows the system-git rows. The Device Flow routing tables show one `CONNECT github.com:443` row per git process.
- `marketplace update` of a github or url marketplace now runs Claude Code's model. It checks freshness with `ls-remote`, or compares a full-SHA ref with `HEAD`. A stale checkout is cloned again into `sources-staging/<uuid>`, marked, and swapped in through `sources-backup/<name>`. An interrupted swap is recovered first. A checkout that cannot be moved aside is kept with a warning. With `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE` set, an unreachable remote keeps the checkout too. The swap carries each installed plugin's `node_modules` from the old checkout into the new one, so an update never strips an installed plugin of its packages.
- A constrained path-source dependency from a github or url marketplace now reads its release tags with `ls-remote --tags` of the marketplace's wire URL, through the host's auth bundle, and its tag copy fetches the tag's commit with `fetch --depth 1 origin <oid>` before the checkout. A directory marketplace reads its own repository with one local `for-each-ref` and fetches nothing. The isomorphic-git tag readers `listTags` and `resolveTagOid` are gone, and the offline import proof is inverted to `marketplace-tag-probe-remote.test.ts`.
- A warm plugin mirror and `plugin update`'s marketplace sync now refresh the way `marketplace update` does. An `ls-remote` of the source's ref decides. A current checkout is left as it is. A stale one is cloned again into `sources-staging/` and swapped in through `plugin-clones-backup/<key>` or `sources-backup/<name>`. A mirror is never kept on failure: a mirror that cannot be moved aside fails the plugin's row as `permission denied`. The PUP-2 sync keeps its marketplace under `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE`, or when the checkout is in use, and says why in the debug log. The D-14 wrappers `refreshGitHubClone` and `refreshUrlClone` are gone.
- Three upstream behaviors now have cucumber scenarios that fail without them. A non-tip pin installs from a protocol v0 git host through `fetch --unshallow`. `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE` keeps an unreachable url marketplace's checkout, and the checkout still installs. `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS=1000` stops a held clone as `network unreachable`, and the retry adds the marketplace. Each variable reaches only the Pi of the scenario that sets it.
- `marketplace add` now refuses a github or url ref that looks like a commit id with capital letters before any lock, disk, or git access, as Claude Code's `wCn` does. The add fails as `{unsupported source}` and shows the refusal as its cause line. A lower-case commit id still reaches git and fails as `{source missing}` until SG-PIN-01. Four new scenarios prove through a real Pi that `marketplace update` follows a moved default branch and a moved tag, recovers from an interrupted swap, and keeps a usable checkout when the host drops the update.
- The Device Flow bundle types now live in `platform/git-credential.ts`. No orchestrator test builds the isomorphic-git callbacks or names a D-14 GitOps member. BLOCK F and BLOCK C name only the seams the tree still has.
- The `GitOps` fake now has `recordedCalls`, which reports only the members a command called. The tests that listed every member, D-14 ones included, use it or spread the fake's port instead. Two orchestrator tests fabricate the git host's refusal as the `GitCommandError` system git gives, so neither imports `isomorphic-git`. The four edge "network door" proofs trap `NODE_GIT_PROCESS.run`, the door every default git process starts through, instead of counting `https.request`, which a git child process never calls.
- Seven cucumber scenarios pin what an upgraded user sees. A marketplace clone or plugin mirror with isomorphic-git's `core.symlinks=false` settings loads unchanged. It is re-cloned when stale and left alone when current. Every copy of it writes a committed link as a link. A link out of a git marketplace is still refused. `plugin update` keeps an unreachable marketplace when `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE` is set.
- GitOps runs on system git only: the D-14 fetch, ref update, and branch read, the HTTP redirect client, `platform/git-auth-callbacks.ts`, `TooManyRedirectsError`, and the `isomorphic-git` dependency are deleted, and the rule pack bans `isomorphic-git` in every extension file.
- `classifyGitFailure` now has one rung per live producer (`GitCommandError`, `PinnedCommitMissingError`, `StoredCredentialRejectedError`, `HostedManifestHttpError`). The old library's `HttpError`, `UserCanceledError`, `NotFoundError`, and errno rungs are deleted, `CrossOriginChallengeError` is deleted, and no extension comment says `isomorphic`.
- The six codebase pages that agents load now describe system git as the one transport (no `isomorphic-git`, the 19 network seams, `clone-swap.ts`, the timeout and one-shot credential modules, the backup directories, and the three variables), and PROJECT.md records what Phase 3 built for D-SG-01 and D-SG-09 to D-SG-16.
- Claude Code's git address validator ported to `domain/git-url.ts` and wired into every git address the parser reads, so scp, http, ssh, git+ssh, ssh+git, and host-less file sources parse and clone over the user's ssh, `git://` and `ext::` are refused at parse, and the add command line keeps refusing the URL-scheme ssh forms with upstream's text.
- A closed `clone` note (via-ssh, via-https, ssh-not-configured, URL, retries) on marketplace blocks and plugin rows, rendered as Claude Code's `Cloning via ...` lines and carried in the JSON wire schema; an `ssh-auth` detail that tells a publickey refusal from git's catch-all line; and `GitHubTransportsFailedError`, which keeps both attempts and classifies by the last.
- Claude Code's `Ort` fold ported as `gitHubAddressOf` in `shared/github-base-url.ts`. Every GitHub spelling, scp and ssh forms included, now reaches the base under `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` through its own insteadOf pair. Every identity comparison treats those spellings as one lower-cased `owner/repo`, and `canonicalCloneUrl`, `pluginCloneKey`, and `pluginMirrorKey` are unchanged.
- `marketplace add owner/repo` now runs Claude Code's `ssh -T` probe of github.com from the one git spawn site and clones over SSH first only when the probe reads `configured`; any other answer clones over HTTPS first, and `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` or the GitHub base override give one HTTPS attempt with no probe. Every `node --test` run gets a refusing `ssh` first on PATH, so no test can run the machine's ssh.
- A `marketplace add owner/repo` whose first transport fails now removes its staging directory and clones over the other one, as Claude Code does after any error. When both fail, the add reports one error that names both attempts, with the last attempt's reason. The ssh stand-in now refuses what a real ssh refuses, the Device Flow scenarios state the user's denied ssh, and two scenarios pin `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` and `CLAUDE_CODE_REMOTE`.
- `/claude:plugin install` of a github `owner/repo` plugin now picks its clone transport as Claude Code's shell install does: a user ssh choice (`GIT_SSH_COMMAND` or `GIT_SSH` present, empty included, or `core.sshCommand`), a git-config rewrite of the ssh URL, a probe that does not answer `not-configured`, or an `ssh -G` that is not a direct hop keeps the clone on ssh only; only when every check passes does it go https first and retry over ssh once. One install command probes once across its cascade, and a clone that fails over both reports one error with both messages.
- A constrained dependency whose source is a github `owner/repo` now lists its release tags from `git@github.com:<owner>/<repo>.git`, as Claude Code's `zmt` does, with no probe; a path-source dependency of a github marketplace lists the marketplace's tags the same way. `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` or the base override keeps both reads on one https listing. As D-SG-20 was amended on 2026-11-25, a github-source dependency whose ssh listing fails lists once more over https, so a user with no ssh key still pins the tag; a path-source dependency keeps the TAGS-02 current copy.
- A `marketplace add` that clones a GitHub repository now names its transport in the final notification, as Claude Code's progress lines do: `Cloning via SSH: <url>`, `Cloning via HTTPS: <url>`, or `SSH not configured, cloning via HTTPS: <url>`, plus one `<T1> clone failed, retrying with <T2>: <url>` line for each retry. JSON carries the same note as `clone.note`, `clone.url`, and `clone.retries`. A failed add keeps the lines of the attempts it made. An scp- or https-spelled GitHub url source gets the note of its own scheme. Every marketplace and bootstrap scenario that adds a GitHub marketplace states the note.
- `marketplace update`, the autoupdate pass, and `plugin update`'s marketplace sync now refresh a GitHub `owner/repo` marketplace over the transports its declared source plans, in the marketplace probe's order: the freshness `ls-remote` tries SSH first only when the user's ssh authenticates, and asks again over HTTPS when that fails; a stale checkout probes again and re-clones over the same order, emptying staging between attempts. The checkout's recorded origin no longer picks the URL, so a marketplace added over HTTPS moves to SSH once the user's ssh authenticates. A warm plugin mirror refreshes over its caller's transport plan.
- On Windows, a github `owner/repo` plugin install now clones over SSH first with no probe. When git reports a typed key failure (`ssh-auth` with detail `publickey`, `ssh-host-key-unknown`, or `ssh-host-key-changed`) and Claude Code's Windows checks pass, it retries over HTTPS and then over SSH. The checks are: no user ssh choice, no rewrite of the ssh URL, and `ssh -G` through `git ls-remote` with Pi's own wrapper showing a direct hop. Any other failure or a failing check throws the SSH error unchanged.
- `plugin update`, `reinstall`, the dependency moves an update makes, the autoupdate run, and the converge entry now clone a github `owner/repo` plugin the way an install does (D-SG-19): each command makes one transport context beside its `authMemo`, so the whole command probes once. A user with no ssh key updates over https first, and a user whose ssh authenticates updates over ssh. The Pi-only `ls-remote` steps (the mirror freshness check and the pin's ref resolution) walk the same attempts as the clone that follows (OQ-4).
- `plugin fetch`, `plugin info --fetch`, and `plugin enable` now clone a github `owner/repo` plugin the way an install does (OQ-7, and D-SG-19 as the maintainer extended it on 2026-11-25). Each command makes one transport context beside its `authMemo`, so the command probes once. The enable cascade gives the root and every re-enabled member the same context. A user with no ssh key fetches, runs `info --fetch`, and re-enables over https first. No clone path keeps the SSH-only no-context arm. Every clone-cache entry point now requires a `transport`, and the single-`networkUrl` branch and the `networkUrl` argument are gone.
- A `marketplace update` that re-clones a GitHub marketplace now names the transport under the marketplace's block, as the add does since 04-08: `Cloning via SSH: <url>`, `Cloning via HTTPS: <url>`, or `SSH not configured, cloning via HTTPS: <url>`, with one `<T1> clone failed, retrying with <T2>: <url>` line per retry, and `clone.note`, `clone.url`, `clone.retries` in JSON. A current refresh clones nothing and shows no note. The background autoupdate pass shows the same block in its debug log. Every marketplace scenario whose refresh re-clones a GitHub marketplace states the note.
- `/claude:plugin install` now names the transport of every GitHub clone it runs under the row of the plugin that cloned: `Cloning via SSH: <url>`, `Cloning via HTTPS: <url>`, or `SSH not configured, cloning via HTTPS: <url>`, with one `<T1> clone failed, retrying with <T2>: <url>` line per retry, and `clone.note`, `clone.url`, `clone.retries` in JSON. Dependency members carry their own note, a failed install keeps the note of each attempt beside its cause, an install that cloned nothing shows none, and a marketplace the install adds to the project scope (D-MF-04) shows its add's note under its block. Every install scenario that clones a GitHub plugin states the note.
- `/claude:plugin update` and `/claude:plugin reinstall` now name the transport of every GitHub clone they run, under the row of the plugin that cloned (`Cloning via SSH: <url>`, `Cloning via HTTPS: <url>`, or `SSH not configured, cloning via HTTPS: <url>`, plus one retry line per retry, and `clone.note`/`clone.url`/`clone.retries` in JSON). A moved dependency's row names its own clone. The PUP-2 marketplace sync that re-clones a GitHub marketplace names that clone on the marketplace's block, and a failed sync names the clone it tried. A current sync and a warm clone name nothing.
- `/claude:plugin fetch`, `/claude:plugin info --fetch`, and `/claude:plugin enable` now name the transport of every GitHub clone they run, on the row of the plugin that cloned: `Cloning via SSH: <url>`, `Cloning via HTTPS: <url>`, or `SSH not configured, cloning via HTTPS: <url>`, plus one retry line per retry, and `clone.note`/`clone.url`/`clone.retries` in JSON. The plugin-info row gains the `clone` member for this. An enable's re-enabled dependencies name their own clones. A plugin fetched or read in both scopes names each scope's clone under that scope's row only. A warm or current clone, a kept clone, and a bare info name nothing. With 04-15, D-SG-22 now holds for every update-family and fetch verb.
- `/claude:plugin apply` (and a load with autoapply on) and `/claude:plugin import` now make one plugin transport context per run. Every install, missing-dependency install, enable, and catalog move of the run clones over it, so a config or Claude Code settings file that names several GitHub plugins probes the user's ssh once (D-SG-18, D-SG-19). The cascades name the transport of every GitHub clone on the block or row that cloned: `Cloning via SSH: <url>`, `Cloning via HTTPS: <url>`, or `SSH not configured, cloning via HTTPS: <url>`, plus one retry line per retry (D-SG-22). Marketplace adds keep the marketplace path's rule and probe on every GitHub clone; the added or failed block names the add's clone.
- NFR-5 in PROJECT.md and AGENTS.md now names the network steps this phase added. These are the `ssh -T` probe of github.com (TCP 22, 3 seconds at most), the retry over the other transport, the local `ssh -G` and `ls-remote --get-url` reads, the SSH tag reads, and the HTTPS retry of a failed SSH tag listing for a github-source dependency. Each of D-SG-17 to D-SG-24 names the plans that landed it. The codebase maps describe the transport modules and the ssh launches. The user docs cover `CLAUDE_CODE_PLUGIN_PREFER_HTTPS`, `CLAUDE_CODE_REMOTE`, the clone transport lines, and the scp marketplace address.
- `via-http` ("Cloning via HTTP") for a GitHub address written with http:// in both clone plans through one shared rule, a clone member on four more row types, and an optional `<plugin>@<marketplace>` label on a clone note, all redacted and schema-checked.
- A standalone `/claude:plugin install` now names every GitHub clone it runs: the DFEN-04 disabled row carries its own note, a refused dependency plan or failed move names the requesting plugin's clone on its `{dependency failed}` row, and a D-MF-04 add of another marketplace gets a bare block with its add's note after the install's block.
- Every update and reinstall row that follows a GitHub clone now names it, whatever its status (skipped, partially-upgradable, manual recovery), and a bulk update that changed nothing still shows the sync's marketplace re-clone and each re-cloned plugin's up-to-date row under `Plugin update: nothing to update`.
- `marketplace update` with autoupdate on, and the background autoupdate pass that runs the same seam and composer, now name the transport of every GitHub clone a cascade plugin update runs: each target clones over its own `withOwnCloneNotes` view of the command's transport context (one probe per run, no note shared across targets or scopes), the outcome carries that note, and the marketplace row copies it (WINDOWS #134, D-SG-22).
- An apply (or a load with autoapply on) that installs a GitHub plugin whose entry declares `defaultEnabled: false` now names the clone under its `(disabled) {installs disabled}` row. An apply or import install whose GitHub dependency could not finish its rollback names the dependency's own clone on the dependency's `(failed) {rollback partial}` row, while the requested plugin's row keeps its own note. A bootstrap whose add of the official marketplace fails after the clone names the clone on the failed block, as `marketplace add` of the same source does (D-SG-22; WINDOWS #130 apply half, #138, #127).
- A failed enable now names every GitHub clone whose failure it reports: a failing re-enabled dependency's clone note rides the root plugin's failed row, labelled `ghp@gits: ...` (`clone.plugin` in JSON), and an enable that fails at its save after re-cloning names that clone on its brace-less failed row. The enable failure shape is otherwise unchanged.
- The D-SG-22 clone note gap reads closed in every record: WINDOWS #127 and #130 to #138 are fixed through gsd-tools, the verification gap is closed by 04-19 and 04-21 to 04-25, the PROJECT.md D-SG-22 row names every shipped path, the unreachable fetch `remote` row, and the two unit-only paths, and the output catalog lists every block and row that can carry a clone line.
- Eleven cucumber pins and one architecture scan prove today's credential surface before Device Flow goes: token variables reach no request, a stored `x-access-token` credential serves add, update, and install with no prompt and survives a failure that never sent it, and an autoapply reload asks for nothing.
- `marketplace add`, `marketplace update`, and the install's target-scope add no longer take `credentialOps`, `deviceFlowHttp`, or a sign-in memo: every bundle they build carries `DEFAULT_CREDENTIAL_OPS`, Device Flow still signs in through the production builders, and no scenario changed.
- `plugin fetch` and `plugin info --fetch` no longer take `credentialOps`, `deviceFlowHttp`, or a sign-in memo: both build their clone bundles from `DEFAULT_CREDENTIAL_OPS`, Device Flow still signs in through the production builders, the fetch sweep's loop reason now names the scope state lock, and no scenario changed.
- `plugin update` with its marketplace sync, `plugin reinstall`, the dependency moves, and the update constraint gate no longer take `credentialOps`, `deviceFlowHttp`, or a sign-in memo: every bundle they build carries `DEFAULT_CREDENTIAL_OPS`, the autoupdate cascade still gets a stored-credential bundle and the gate still defers without a notification context, and no scenario changed.
- `plugin install`, its dependency cascade, the missing-dependency install, the install clone probe, and both tag probes no longer take `credentialOps`, `deviceFlowHttp`, or a sign-in memo: the install ledger and the cascade pass `DEFAULT_CREDENTIAL_OPS`, auth-host re-exports only `CredentialOps`, and no scenario changed.
- Every host now gets a stored-credential bundle, so a private GitHub or GitLab clone with no stored credential fails as `authentication required` after both transports with no device code and no sign-in request; the Device Flow engine, provider registry, prompt helper, sign-in stand-in, feature file, and their gates and tests are deleted, and six scenarios that fail on PLAN_BASE pin the new behavior.
- The `device-flow-prompt` kind is gone from the notification closed sets, the wire union, the regenerated `schema/claude-plugin.schema.json` (now 24 kinds, schemaVersion still 1), and the JSON output guide and output catalog. The guide now states that removing a kind no command emits keeps the same version.
- `GitAuthBundle` has only the stored-credential arm, `runWithAuthBundle` runs each request once and maps only a refused credential at the bundle's own host to `StoredCredentialRejectedError`, and `platform/git-one-shot-credential.ts` is deleted with its test. No extension code can hand git a token of its own.
- Every clone, listing, and fetch binds its bundle with `authBundleFor(cloneUrl, kind)`, and no verb builds an auth context for it. The four builders, `buildUpdateAuth`, and the cascade's `probeAuth` are deleted. The marketplace tag probe takes `withHostBundle`, and the update constraint gate takes `notification`. No host binding or network decision changed.
- `GitAuthBundle` is `{ readonly host: string }`, declared in `platform/git.ts`. `platform/git-credential.ts` is deleted with its test, the credential-ops contract, the fake, and the fake's test. `authBundleFor` returns `{ host }`, and auth-host composes no credential surface. `GIT_PROCESS_IMPORTERS` holds `platform/git.ts` alone, auth-host is out of `NETWORK_SEAMS`, and a refused credential at the bundle's host still fails as `StoredCredentialRejectedError`.
- The Device Flow print-mode refusal error and the `stopsTheClone` branch that read it are deleted, so a GitHub clone stops early only for a missing git or an abort. `GitSubcommand` has no `credential` member and `GitRequest` has no `input` field, so `tsc` refuses any code that would run `git credential` or write to git's stdin. The git process tests prove the same properties on `version --build-options` and on loopback https listings.
- The Device Flow harness directory is now `features/lib/github-redirect/`. Its rule has one target: every https request for `github.com` goes to the run's git host, `/login/` paths included. The cucumber skill describes that harness. No comment, test title, or sample string under `extensions/` or `test/` describes the removed sign-in or cites the retired retry decision.
- PROJECT.md records D-SG-27 (Device Flow removed, with the OQ1 to OQ5 answers), D-SG-28 (no runtime notice, old tokens keep working), and D-SG-29 (GitLab expiry documented only), with dated pointers on every changed rule. The codebase map matches the tree. Both READMEs gain a Git authentication section with manual removal commands, and CHANGELOG gains the Unreleased entry.
- Every git failure is now safe to show before anything shows it: redactCredentials masks URL query tokens, `%40` userinfo, Basic values, and 42 provider token shapes; git's stderr is redacted in Claude Code's `rRe` order when the error is built; the error carries its remote; a redacted cause chain keeps git links typed; and child-output compaction lives in one shared leaf.
- Every failed git command now writes one `[git]` debug line, `git <operation> failed (<kind>, exit code <code or none>)`, and every debug line from all call sites goes through `redactShownText`, so the debug log names the failed command but shows no credential and no absolute path. A scenario proves it end to end for a URL that carries a password and a query token.
- A refused stored credential is now a `GitCommandError` whose message is the typed line `git <op> failed: https-auth, exit code N`, so it reads exactly like a missing credential or a bare 401/403. The D-1-02 `git credential approve` recipe is gone from the code, the tests, and every pin, and D-SG-26 still prefers a refused credential by class.
- Every `GitCommandError` link of a cause chain now renders as its typed line, then the remedy that Claude Code 2.1.332 gives its class in Pi's plain wording, then `git printed: <output>` with git's redacted stderr compacted to one line and cut to its last 500 characters. The plugin both-transports text ends with `Then run the command again.`, and every marketplace and plugin pin shows the new chain.
- A single-attempt `marketplace add` that fails on any git command now shows a failed child row whose cause line holds the typed line, the remedy of its class, and git's redacted output. The timeout add says to raise `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`. The remedy leaf has an AUTH-09 scan of its interpolations, and a planted-credential row reads a git failure's output back with no secret.
- A plugin install, update, reinstall, or autoupdate row that fails on git now keeps its cause for every reason, `authentication required` included, so the row shows the typed line, the remedy, and `git printed:`. An install whose own marketplace add fails carries the add's chain, and the cascade wrapper rows take their onward chain from the new `redactOnwardChain`, so a dependency's or the requesting plugin's clone failure shows the remedy and git's output too.
- `apply` and `import` rows that fail on a git command now show the same typed line, remedy, and `git printed:` output as the direct command. That covers `apply`'s install, enable, marketplace add, and catalog move rows, and `import`'s plugin rows (the authentication row included, amending IMP-09) and its marketplace add rows. The new `hasGitFailure` and `redactedGitFailure` helpers choose the cause, and every path in it is cut.
- The ssh stand-in can now answer with a changed host key, and a scenario Pi can run a git that fails and prints nothing. Eleven new scenarios pin the remedy of every class on `marketplace add`, `marketplace update`, or a git-source plugin install. The secret-bearing URL add shows no secret in json mode and prints nothing in print mode.
- The output catalog's eight git failure states now render from system git `GitCommandError` fixtures (typed line, class remedy, `git printed:`), and the style guide and JSON doc describe a git failure's three cause entries and their redaction.
- An `enable` that re-clones a git-source plugin and fails now reads the reason `install` reads for the same git failure, on the direct row and on `apply`'s enable row. `narrowEnableFailure` asks install's plugin-clone classifier (`classifyGitHostFailure`) first, so a 404 reads `{source missing}`, a dropped connection `{network unreachable}`, a 503 `{network error}`, a credential challenge or a both-transports failure ending in ssh-auth `{authentication required}`, and a missing git `{git missing}`. No reason token is new.
- Two scenarios now prove the last surfaces of success criterion 2. A TUI background autoupdate pass that the git host refuses writes `{authentication required}`, the https-auth remedy for another host, and git's `could not read Username` answer to the debug log, and the session shows no notice. A url-source plugin clone refused as a 404, a dropped connection, or a credential challenge reads the same reason and the same cause chain in `install` and in `apply`. No source change was needed.
- PROJECT.md now holds D-SG-31 to D-SG-35, with their amendments to D-79-03, D-SG-26, and D-PL7-01 and the Settled-by pointers in D-SG-07, D-SG-13, D-SG-15, and D-SG-22. The CHANGELOG and both READMEs tell users about the new git failure messages, and the codebase docs describe the remedy leaf, the shared output leaf, the widened redaction, and the redacted debug log with its `[git]` line.
- System git can now clone a marketplace's whole history with no checkout and check out a commit-id `ref` the way Claude Code's SHA path does: pin refs, a branch-or-tag containment check, a detached HEAD, and a `read-tree` that lazy-fetches on the network lane only. A filter-honoring test git host exercises that lazy fetch as GitHub does.
- `marketplace add` of a url or github source whose ref is a full lower-case commit id now takes Claude Code's commit-pinned path inside each transport attempt, and ends at that commit. A commit no branch or tag holds fails as `{source missing}`. An id git refuses fails as `{unsupported source}`. Each refusal shows its reworded sentence on the row's cause line, and the shared classifier gives every surface the same reason.
- Pi's git surface now runs the submodule commands Claude Code runs, on Pi's hardened lanes: a recursive shallow clone, a no-network fill of a copied git directory's module stores with a depth-1 network fallback, the selected fill (`all` or a literal path list), the two index reads the commit check needs, and the GitHub base pairs for submodule URLs.
- The D-SG-10 re-clone and swap now makes its staging clone through a caller-given clone shape, so `marketplace update`, the autoupdate pass, and `plugin update`'s PUP-2 sync re-clone a commit-pinned marketplace at its commit; a reserved official name pinned to a commit is refused with Claude Code's own sentence on add and on refresh.
- A `url` or `github` plugin whose repository has submodules, nested ones included, now installs with them: the per-commit copy fills its submodules in staging from the module stores its `.git` copy holds, falls back to the depth-1 network fill only after a `protocol-refused` local run, and is promoted under its own `<url12>-<sha12>-submodules` key. `git-subdir` and commit-pinned plugins keep upstream's submodule-free tree.
- A `github` or `url` plugin mirror is now a recursive, shallow clone, on its cold clone, on the D-SG-10 re-clone and swap, and on `fetch` and `info --fetch`. The per-commit copy that 07-05 fills finds every submodule commit in its copied module stores, so an install from a warm mirror sends only the freshness check. A mirror an earlier version made still works through 07-05's network fallback.
- Claude Code's submodule commit check (`o9e`), always on, now runs on every plugin per-commit copy after its submodule fill and on every recursive plugin mirror clone, cold or D-SG-10 re-clone, before anything is promoted. It also checks that each populated submodule path stays inside the clone (NFR-10). A refused clone is removed with its staging directory and fails as `{source missing}` for a commit mismatch or `{unreadable}` for anything else, with the reworded D-SG-33 messages.
- `readSubmodulePaths` (`config --blob=HEAD:.gitmodules --no-includes -z --get-regexp`) and `grepCached` (`grep --cached -q -a -i -F -e <p>... -- :(literal,icase)<file>...` with every pathspec variable 0 and a 10-second cap) on system git, with a grep-only `patterns` field, carried on the orchestrators' `GitOps` port, its fake, and the shared contract.
- Every submodule URL is now held to git's own protocol rules, as Claude Code holds it. The network lane no longer passes a user's `GIT_ALLOW_PROTOCOL` to git. It removes the variable and adds `-c protocol.<name>.allow=never` for each of https, http, ssh, and file that the list leaves out, as upstream's `nn` does. So a `file://` URL, a path on disk, or an `ext::` command in `.gitmodules` is refused whatever the user's list says. A refused transport (`protocol-refused`) now reads `{unsupported source}` on every surface.
- A marketplace clone now picks its submodules exactly as Claude Code does in two more layouts (D-SG-39). When the marketplace is itself one plugin, it gets every submodule or none. A tracked link that points into a submodule selects that submodule.
- The D-SG-09 tag copy of a marketplace now checks a commit-pinned marketplace's tag out with lazy fetch and the host's bundle, and runs the D-SG-39 marketplace submodule step, so a constrained dependency installs from a release tag of either kind of marketplace
- The output catalog now has seven new failure states: four under `marketplace add` (a commit no branch or tag holds, a commit id git refuses, a reserved name at a commit id, a submodule URL git refuses) and three under `install` (a submodule URL git refuses, a submodule off its recorded commit, submodules the check cannot confirm). Each block is what `notify()` renders from a fixture whose cause is the product's own error, and the catalog contract compares every one byte for byte.
- The phase is now on record. NFR-5, in both copies, says where plugin submodules, marketplace submodules, and commit-pinned marketplaces reach the network. Rows D-SG-36 to D-SG-40 record each locked decision with its implementing files and scenarios, and seven older rows say in place how this phase changes them. The CHANGELOG and both READMEs tell users about submodules and commit pins, and the codebase docs describe the new modules and the 19 network seams.
- SG-CLS-01 proven on the tree with raw command output, two code-tree comments rewritten for system git (no code line changed), and three competitive analyses marked as v0.13.0 snapshots with a note that the extension now runs system git, SSH, and submodules.
- Six edge-test network trap comments, two marketplace update titles, and two marketplace add titles now describe the system-git transport, with no code line changed.
- Both READMEs now require git on the PATH for git sources, explain how a GitHub source picks SSH or HTTPS, and list the eight git variables, and the CHANGELOG entry leads with the system git and the end of the bundled `isomorphic-git`.
- Seven codebase docs checked against the system git tree: ssh settings and git version note in STACK.md, the 18 milestone modules and the git harness in STRUCTURE.md, a system git section in TESTING.md, and every count, version, and stale reference in the other four docs corrected and dated 2026-11-30.
- NFR-5 now carries the D-SG-02 network-free lane and D-SG-27's clause and reads identically in PROJECT.md and AGENTS.md, NFR-10 is restated with D-SG-03, every amendment the D-SG rows make is cited from both sides, D-21 points to its reversal, and Current Milestone lists what remains before the merge.

---

## integration-rescope Integration Test Rescope (Shipped: 2026-11-23)

**Branch:** `claude/stoic-shannon-la9q7o` (PR #332, merged to main 2026-11-24 as squash `22040546`; released in npm 0.24.0). Phase 6.1 was inserted on 2026-11-22 by user decision, to fix the `/reload` parity gap that the Phase 6 scenarios found.

**Phases completed:** 9 phases, 26 plans, 43 tasks

**Key accomplishments:**
- A real pi-subagents child of an ordinary agent with an empty body now runs as an `@mcp` cucumber scenario under both profiles, six deliberate breaks proved the real-child scenarios guard the child's hook identity, and `test/integration/pi-subagents-child-identity.test.ts` is deleted with the docs citing scenarios instead.
- Eight cucumber scenarios replace the seven cases of `plugin-layer-consistency.test.ts`: apply's layer gaps (project local, base, user local, legacy `--local` layer), the `demo@` source mismatch, the dangling reference beside an installing plugin, and pending/apply before the first-run migration. Each one failed under a deliberate break, and then the integration file was deleted.
- Two cucumber scenarios in `features/plugin/list.feature` now guard the CMC-21 / D-13-17 orphan fold of the unfiltered list. Breaks B6, B6b, and B7 fail them on assertions, and `test/integration/fold-adoption.test.ts` is deleted.
- Three new `marketplace autoupdate` scenarios (two D-09, one CFG-03) and red proofs for the existing LAYER-02 and D-07 scenarios replace all six cases of `marketplace-layer-autoupdate.test.ts`, which is deleted.
- Six url-source scenarios replace the redeclare integration test and the user-visible half of seed-mirrors, and `seedSameRepoPluginMirrors` now seeds a same-repo git-subdir plugin whose url ends in `.git`, keyed by the plugin's own url.
- Twelve prune scenarios (28 new rows) and three prune Givens replace 23 cases of `standalone-prune`; 26 of 27 deliberate breaks failed their scenarios on an assertion, K2 survives as accepted, and the integration file keeps only its two ITSCOPE-01 call-absence carriers.
- Nine `@mcp` scenarios and three Outline rows now cover the home-path refusal, the tool-rule warning, the variable and credential handling, and the option references under both MCP profiles. Each one failed under its deliberate breaks (M1 to M10). The three integration files they replace are deleted.
- The profile Pi's release now treats an ESRCH zombie as a stopped hook, and the stand-in log reader drops a half-written line. Four untagged hook scenarios (SS1, LC1, LC2, AC1) replace the user-visible integration cases. Every replaced case failed its scenario under a deliberate break first. Two of the three integration files are deleted, and the third keeps only its ITSCOPE-01 case.
- A one-shot print-mode Pi driver that shares its runner with the json driver, four routed Device Flow scenarios (rejected-credential eviction, the new sign-in, the print-mode add refusal, the silent print-mode apply), red-proofed under seven breaks, and `auth-e2e` cut from 7 cases to its one fault-injection case.
- A SessionStart hook's additionalContext now goes into the Pi session as a hidden `triggerTurn: false` message as soon as the hooks finish, so a `/reload` before the first prompt keeps it, as Claude Code 2.1.330 does; the SessionStart buffer and HOOK-E2E-04 are gone.
- The eight in-memory fixed points of `reconcile-plan-convergence` now run as unit cases of the planner's pair (`plan.test.ts` 63 -> 71 tests, `plan.ts` at 100% direct coverage); the migration and D-09-16 cases were deleted as covered after breaks B1 to B3 turned their covering unit cases red, and the integration file is gone.
- Four integration cases that a scenario or a unit case already covers are gone, each after a reverted break failed its cover: the single-process D-13 first load, the child-stage ownership case, the workflow install case, and the whole lifecycle cascade file; three trimmed files carry ITSCOPE-01 headers and the output catalog names the storage scenario.
- Twenty integration files now name their ITSCOPE-01 class and what cucumber does not cover; both standalone-prune cases compare the whole recorded git-call object, and the openUi cache claim in docs/mcp-compatibility.md says it was read in the two peers' source.
- The hooks doc now says that pi-subagents 0.88.1 puts a fork's boundary in its task message, that this was read in its source (`registerSubagentPromptBoundary`), and that no step reads the prompt. `npm run check` passed on the combined tree at `b9c0a04`: both cucumber profiles were green and every pair had 100% direct coverage.

**Closeout:** Audit `tech_debt`, no blockers: 22/22 requirements, 9/9 phases passed, 4/4 integration points, 3/3 flows. The combined tree passes `npm run check` at `b9c0a04` (exit 0, adapter 2285/2285, builtin 260/260, 376 direct-coverage records). Closed as `override_closeout`: seven phase reports (01 to 06.1) read `stale` only because later phases edited files they cover (Phase 8 headers and doc claims, harness changes in phases 6, 6.1, and 7). That gate ran after all those edits, so no verifier was re-run. Known verification overrides: 7 newly acknowledged (stale only), 18 carried forward; the open-artifact audit was clear. The Phase 6.1 review loop ran four fix passes, one over the cap, because a pass 2 fix caused a regression that pass 3 found. Nyquist validation is draft for all nine phases. For the PR: the three Phase 6.1 CHANGELOG lines in STATE.md, the version bump offer, and the accepted fallow `weakened-tests` finding on `standalone-prune`. Left in BACKLOG: DIRGITTAG-01, HOOKLATESS-01 (a parity question for the user), and HOOKASYNCRESUME-01. [Roadmap](milestones/integration-rescope-ROADMAP.md), [requirements](milestones/integration-rescope-REQUIREMENTS.md), [audit](milestones/integration-rescope-MILESTONE-AUDIT.md), and [phase records](milestones/integration-rescope-phases/).

---

## parity-gaps Claude Code Parity Gaps and Defects (Shipped: 2026-11-17)

**Branch:** `features/gaps` (PR #324, merged to main 2026-11-17 as squash `1b33c7eb`; released in npm 0.24.0). Phases 7 and 8 ran on `features/gaps-agents` and phases 9 and 10 on `features/gaps-mcp`, and both merged back.

**Phases completed:** 11 phases, 102 plans, 105 tasks

**Delivered:** Plugin hooks, agents, workflows, MCP servers, skills, and commands now behave more like Claude Code, against Claude Code 2.1.322 as the reference. The companion floors rise to pi-subagents 0.87.0 and pi-mcp-adapter 7.0.1 in 7.x; `--map-model` writes a bare model ID, a server with no `timeout` gets Claude Code's idle window, and long MCP tool names work under the adapter. Hooks on file tools get and return Claude-shaped tool input, matchers take lists and regular expressions, and a blocking `Stop` hook continues the same run up to eight times. Missing scripts no longer block, failures show their stderr and `stopReason`, context over 10,000 characters goes to a file, and a plain `async` hook has no timeout. Hooks receive `tool_use_id`, `duration_ms`, `mcp_server`, `effort`, and `resume` or `fork` at `SessionStart`, and `UserPromptExpansion` hooks run before a typed command or skill. A bridged agent runs in the launch mode pi-subagents chooses, and a subagent child runs no main-session hooks. Agent frontmatter is read as YAML, `Agent` and `Task` grants let an agent delegate, `model: inherit` runs on the session's model, and `tools` and `disallowedTools` both restrict. A root-source marketplace entry installs only its listed skills, sibling skill links resolve, a plugin starts its own workflow by name, and install notes a workflow agent that loses its tool restriction or is missing. Under the adapter a stdio server stays running and user-written entry fields survive updates. `userConfig` defaults reach hooks, MCP servers, and content, user-scope skills and commands get `${CLAUDE_PROJECT_DIR}`, and a plugin `bin` joins `PATH` only when it exists and the project is trusted. Typed commands and skills attach `@file` mentions, commands answer to their Claude Code names, alias suggestions show descriptions, and a new skills and commands compatibility page compares both with Claude Code. The suite reaches 2100 adapter-profile and 204 builtin-profile scenarios.

**Closeout:** Audit `tech_debt`, no blockers: 42/42 requirements, 10/11 phases passed and current, 9/9 integration seams, 6/6 flows; the combined tree passes `npm run check` at `421863f6` (exit 0, 2100/2100 and 204/204, 376 direct-coverage records). Closed as `override_closeout`: Phase 5 is `human_needed` on one item, A9, because the start-failure notice of `features/hook/failures.feature:157` has run on Node 22 and 26 but never on Node 24; it closes with the PR's CI `behavioral` job. Known verification overrides: 2 newly acknowledged (Phase 5 and the dormant SEED-261107-kax), 17 carried forward from earlier closes; see STATE.md Deferred Items. The manual runtime UAT was skipped by the user's choice: the cucumber suite, which drives a real Pi process with the real companion extensions and a scripted model, stands in for it. Every D-PG Key Decisions row is locked after the maintainer review of 2026-11-16. Nyquist validation is compliant for phases 2 to 11 and partial for Phase 1. Still open: AGTLONGNAME-01 (pi-subagents names a granted adapter tool over 64 characters without the cut) and PG1-TIMING-01 (Phase 1 focused-feedback timing sign-off), and SEED-261107-kax stays dormant pending upstream open-gsd/gsd-core#4649. Left in BACKLOG: the entries the milestone added, among them HOOKRESULT-01, MCPSAMPLING-01, MCPOPENUI-01, PITRUSTPATHS-01, STOPMODECHECK-01, SIBLINGPREFIX-01, and MENTIONDIR-01. [Roadmap](milestones/parity-gaps-ROADMAP.md), [requirements](milestones/parity-gaps-REQUIREMENTS.md), [audit](milestones/parity-gaps-MILESTONE-AUDIT.md), [handoff](milestones/parity-gaps-HANDOFF.json), [PRD](../docs/prd/parity-gaps-prd.md), and [phase records](milestones/parity-gaps-phases/).

<details>
<summary>Generated phase accomplishments</summary>

**Key accomplishments:**
- Raised the companion peer floors, ran the suites on pi-subagents 0.88.0 and pi-mcp-adapter 7.0.1, and staged bare Claude model IDs.
- Pinned the developer launcher and MCP canary to the verified companions and corrected records to distinguish peer floors from suite versions.
- Adapter tool names now use pi-mcp-adapter 7.0.1's 64-character fit rule, with a listing proof and an 11-case conformance test against the installed adapter.
- Built-in MCP now registers plugin servers with Claude Code's 30-minute stdio and 5-minute remote idle defaults, while preserving a usable declared timeout.
- Agent per-tool excludes now use the adapter's registered name; a hermetic conformance test measures pi-subagents 0.88.0's separate long-grant name gap.
- Staged MCP adapter entries now receive Claude Code's idle windows while a value the user wrote survives every restage.
- Hooks now match and receive a shortened adapter tool's full Claude Code name after an exact hash-fit check, on successful and failed calls.
- Successful adapter results now give PostToolUse hooks a shortened tool's full Claude Code name, while cut-shaped direct tools keep their hooks.
- Whole-file lifecycle checks protect user-written adapter timeouts and extension-owned defaults; one-off slow calls completed under both MCP implementations.
- The MCP and hook compatibility pages now describe the verified companion floors, timeout defaults, and shortened tool-name behavior.
- Recorded the fourteen companion and MCP decisions, corrected shipped-fix status, and added one release note for installed agents and servers.
- Installed command hooks now receive Claude-shaped native tool inputs and can safely replace one Pi Read, Write, or shell call; unsupported rewrites retain the complete original call.
- Exact Glob and Grep hook inputs now drive accepted search rewrites, while successful, failed, and background hooks share translated tool input.
- Each native Pi edit batch now runs Claude-shaped hooks for every pair before one execution, with whole-batch decision precedence and target checks.
- Every edit pair hook now receives its own executed input with the one actual native result or error, while the model receives one final outcome.
- Read, Edit, and Write hook results now expose available Claude fields, and accepted replacements clear the model and downstream Pi result carriers.
- Glob, Grep, Bash, and PowerShell hooks now receive available result facts, and validated search and shell replacements reach Pi without stale output.
- MCP hooks now select the modern output field before the MCP-only legacy alias, preserve native result envelopes, and replace result data without leaking original content.
- Installed hooks now apply exact tool lists and whole-pattern JavaScript regexes consistently across plugin info, dispatch, and reload; prompt and Stop hooks ignore matcher text.
- Stop hooks now continue eight times, override the ninth blocking outcome, and regain a fresh budget after each native model tool call or reload.
- The implemented tool, matcher and Stop contracts are documented with scenario-linked limits, and the combined tree passed its final local gate.
- Child async journals now isolate process ownership, the router admits only tool hooks in child sessions, and before-run callbacks capture a session-bound companion identity.
- Exact warning generation translation and implementation-less grant migration now retain provenance and user edits.
- PreToolUse hook stdin now carries the actual child agent type and Pi session ID through synchronous and both background execution lanes.
- Fresh MCP agents now explain that their tools require a pi-subagents background child while retaining each implementation's exact readiness warning.
- Child tool result hooks now carry the child's identity, and installed-plugin and real-process tests prove a child runs no main-session hooks and never disturbs parent or sibling hooks.
- Every child tool hook lane, a tagged stand-in child, and the installed pi-subagents' own detached and concurrent children now prove that a child's tool hooks carry its actual agent type and session id, while it runs no main-session hook.
- A bridged agent now carries `async: true` only when its source asks for the background or it runs plugin MCP tools; every other agent leaves its launch mode to pi-subagents and the user's configuration.
- An ordinary agent file that an earlier release wrote with `async: false` survives a load and loses the line only through update or reinstall. A real ordinary pi-subagents child now runs detached under the companion's default with its own tool-hook identity. The two compatibility pages state the measured child-hook and launch-mode contract.
- A `SessionStart` hook now receives `resume` when Pi starts with `--continue` or `--session <file>` and `fork` when Pi starts with `--fork <file>`, decided from `ctx.sessionManager` alone; the cucumber harness can start the profile Pi with a saved session and restart it in each of those modes.

</details>

---

## behavioral-gaps Behavioral Coverage Gaps (Shipped: 2026-11-08)

**Branch:** `features/behavioral-gaps` (PR #310, merged to main 2026-11-10 as squash `cfa62684`; released in npm 0.24.0). Phase 1 built the shared harness; fifteen stream phases then ran in parallel child sessions on local phase branches and merged back.

**Phases completed:** 16 phases, 36 plans, 34 tasks

**Delivered:** Behavioral scenarios now cover the plugin hook events and commands the earlier suites left out, and writing them fixed the gaps they found. Async and `asyncRewake` hooks run in the background and wake the model on exit 2. `StopFailure`, `PostToolUseFailure`, `PostCompact`, and `SessionEnd` hooks get Claude Code's payloads, matchers, and limits, with `SessionEnd` capped at 1.5 seconds. The first-load config rebuild keeps disabled plugins disabled and leaves cascade-only dependencies undeclared. The two model-facing tools take a `scope`, report an unknown marketplace as a failed tool result, and return disabled plugins under `unavailable`. The browse picker counts available and installed plugins. New scenarios also pin the state and config migrations, the legacy MCP move, GitHub Device Flow sign-in against loopback stand-ins, `prune`, `bootstrap`, the marketplace state lock, and a pi-subagents background child's load. The suite reaches 1779 adapter-profile and 153 builtin-profile scenarios.

**Closeout:** Audit `tech_debt`, no blockers: 34/34 requirements, 16/16 phases, 11/11 integration checks, 16/16 phase flows. Closed as `override_closeout`: phases 1, 4, and 6 read `stale` because later merges changed files they verified (Phase 1 by the flake fix, phases 4 and 6 by later hooks phases); the combined tree passes `npm run check` (exit 0, 1779/1779 and 153/153). Known verification overrides: 3 newly acknowledged, 0 carried forward. The adapter-profile order flakes came from Pi's per-process project-trust cache in the shared worker Pi and were fixed by `d04a5106` ([debug record](debug/resolved/adapter-profile-parallel-flakes.md)). Nyquist validation is compliant for phases 1, 5, 6, 7, 13, and 15, draft for 2, 3, 4, 8, 9, 10, 11, 12, and 16, and missing for 14. Left in BACKLOG: the 25 entries the milestone added, among them ASYNCNEWSESSION-01, AMIGTRUST-01, and WORKERHOMEDIR-01. Still open: the unknown writer to the real `~/.pi` during `npm run check` (P1-DC-53) and the CI timing check against the 15-minute behavioral job timeouts. [Roadmap](milestones/behavioral-gaps-ROADMAP.md), [requirements](milestones/behavioral-gaps-REQUIREMENTS.md), [audit](milestones/behavioral-gaps-MILESTONE-AUDIT.md), [dubious choices](DUBIOUS-CHOICES.md) (awaiting the user's review), [handoff](milestones/behavioral-gaps-HANDOFF.md), and [phase records](milestones/behavioral-gaps-phases/).

<details>
<summary>Generated phase accomplishments</summary>

**Key accomplishments:**
- The cucumber layout rules now hold a Behavioral gaps section that freezes the shared files and reserves each stream's feature file and verb module. The planning files now state the D-BG-04 profile rule and the D-BG-16 local-branch rule. PROJECT.md records D-BG-01 to D-BG-16 as pending decisions, and the two dubious-choices logs exist as empty skeletons.
- The frozen harness files now give the stream phases every Pi launch option they need: a profile Pi that starts as a pi-subagents background child, a profile Pi without the GitHub base override, a crash of Pi's own process with a restart after it, a json mode, a one-shot launch in the run's sandbox, and exported payload validation. Two seeds prove the process stand-ins: a background child's load leaves a declared plugin pending, and a marketplace remove completes past a state lock that a dead process left.
- The scripted model can now end a call in a chosen provider error or a `length` stop, and can report its own call's context tokens through a stream wrapper, so Pi runs StopFailure and its own threshold compaction. A Pi argument-validation projector lets a seed state a refused tool call without Pi's wording.
- Fixture writers rebuild a scope's `state.json` as releases 0.4.3, 0.6.0, and 0.19.2 persisted it (per-release allow-lists from each tag's schema), or with schema version 4, and rebuild a release 0.19.2 `mcp.json`. Six seeds in three new stream files show the old records load, the newer one is refused unchanged, the first load writes a missing config, and the legacy MCP entries move.
- The hooks table can now declare async rewake hooks whose scripts wait for a release. A script that outlives its event writes a pid file and logs its start and its exit code. New steps send a prompt past such a hook, release it, crash and restart Pi, and check the summary the user sees, the message the model gets, and that no hook process remains. Five seeds in `features/hook/async.feature` pass. Writing them found a product gap: the next start of Pi does not stop the hook processes that a dead Pi left in the project scope.
- Pi now signs in through GitHub's real Device Flow path in a scenario. A harness Pi extension sends Pi's `github.com` requests to two loopback stand-ins and refuses every other host: the sign-in requests go to a Device Flow server that answers from a poll script, and the git requests go to the run's git host. The product is unchanged. Two seeds prove a sign-in on `marketplace add`, and a terminal session that keeps its GitHub requests on this machine.
- The streams can now run one `/claude:plugin` command in a one-shot Pi in json mode and read its payloads with the rpc `Then` steps, run a command in a real terminal and compare the extension's notice read from the current screen, and drive the browse picker there: list a screen's rows, choose a row by its label, and cancel. A screen model replays what pi-tui writes, so a redrawn row reads as its last value. Five seeds prove the drivers.
- Phase 1 is closed out. The roadmap's frozen list now names everything Phase 1 left frozen. The cucumber skill documents every new stand-in and lists each stream's seed steps. The child-session brief exists, with its facts measured on this machine. `npm run check` (in its parts) and `npm run test:modules` pass at f01507cd. The three CI legs fit their 15-minute timeouts with room to spare. Fifteen local phase branches point at 6c04eb67, and nothing is pushed.
- The first-load config rebuild now writes what the user's own commands wrote, so a disabled plugin stays disabled, a cascade-only dependency stays undeclared, and `pending` shows nothing to apply in both scopes.
- Four scenarios pin that no later load, and no `/reload` in the terminal, rewrites the config the first load wrote, and that an invalid base or local config is reported with today's row and kept byte for byte while the installed plugin keeps loading.
- Four new `@mcp` scenarios and one new Given pin the load-time move of a plugin's release 0.19.2 `mcp.json` entries: the user's own servers stay, a second load is a no-op, the moved server runs under its new name, and the project scope moves its own file. No product code changed.
- A GitHub Device Flow sign-in on `marketplace add` is pinned from the prompt row to the one credential git's store helper keeps (https, github.com, x-access-token, stand-in-access-token), `marketplace update` is pinned to reuse it with no sign-in, and a denied or expired sign-in is pinned as the bare `authentication required` row that leaves no record, checkout, clone, config, or credential. Each scenario fails without its behavior.
- `prune.feature` now pins the scope a bare prune sweeps, one preview per scope, and how a disabled plugin's dependencies are kept or pruned, and nine red proofs show that every new and relied-on prune scenario fails without its behavior.
- `plugin/bootstrap.feature` now covers three things. Bootstrap refuses `--scope` and any argument, and a refusal changes nothing. The refused and lock-held outcomes are the same over RPC, in json mode, and in the terminal. A first bootstrap under another process's user-scope lock fails as lock held and records nothing. There is no product change.
- A held state lock now provably blocks `marketplace autoupdate` and `noautoupdate` without changing anything, and a lock a dead process left provably blocks none of the five marketplace verbs. Each stale scenario is a twin of a live-holder scenario.
- Four scenarios pin that a pi-subagents background child changes nothing installed, yet still loads the installed plugins' skills, slash commands, and hooks; each fails under a recorded mutation.

</details>

---

## mcp-builtin MCP Built-in (Shipped: 2026-11-05)

**Branch:** `features/mcp-builtin` (also pushed as `claude/lucid-pasteur-df51ms`; PR [#303](https://github.com/acolomba/pi-claude-marketplace/pull/303), merged to main 2026-11-07 as squash `450c417e`, released as npm 0.23.0). Closed autonomously, then reviewed with the user on 2026-11-06.

**Phases completed:** 6 phases, 55 plans, 133 tasks

**Delivered:** A plugin's MCP servers run through pi-mcp-adapter when it is loaded and through Pi's built-in MCP when it is not, with Pi 1.5.0 as the floor and no action needed from the user on a switch. Install records every declared server in its Claude shape before plugin-variable substitution (D-MB-04); verdicts, the partial state, `--partial` consent, and the `{requires mcp}`, `{requires pi-mcp-adapter}`, and `{requires builtin mcp}` markers are read against the active implementation (D-MB-07). Built-in servers are registered at each start and `/reload` as `plugin_<plugin>_<server>`, project servers only in a trusted project, with their state in `info`. Generated agents' grants and plugin hooks' tool names follow the active implementation. The extension never edits Pi settings (D-MB-01). Every MCP scenario runs under an `adapter` and a `builtin` cucumber profile (1603 and 133 scenarios at the close).

**Closeout:** Audit `tech_debt`, no blockers: 31/31 requirements, 6/6 phases, 9/9 integration seams, 8/8 flows; every phase re-verified on the combined tree. Closed 2026-11-05 with a Phase 2 verification override (`human_needed`, 5/7). The user's review on 2026-11-06 settled every High entry and Pending Key Decisions row in the [dubious-choices log](milestones/mcp-builtin-DUBIOUS-CHOICES.md), and quick batch 261106-m01 then fixed W1, P6-SEC-02, MS-05, P3-DC-111, IN-02, IN-04, IN-08, and the BLT-04 name-collision status, and added the built-in `/reload` scenario. 02-UAT is 2/2 passed and Phase 2 re-verified `passed` (7/7), so no override remains. Phase 2's Nyquist validation stays partial on one gap: no scenario switches the implementation with `/reload` (MSEL-02). Left in BACKLOG: COMPLIMPL-01, STAMPTYPE-01, GRANTRUNARG-01, STAMPREQ-01, EDGEDEPSCASES-01, PENDAPPLY-01, CONTAINCATCH-01, BLTREPEAT-01, SUBCHILDVAR-01, the narrowed BLTOWNER-01, and DENYPIN-01. The Pi 1.5.0 RPC double `session_start` fix waits on `acolomba/pi` branch `fix/rpc-double-session-start` for the user to report upstream. [Roadmap](milestones/mcp-builtin-ROADMAP.md), [requirements](milestones/mcp-builtin-REQUIREMENTS.md), [audit](milestones/mcp-builtin-MILESTONE-AUDIT.md), and [phase records](milestones/mcp-builtin-phases/).

<details>
<summary>Generated phase accomplishments</summary>

**Key accomplishments:**
- The extension now requires Pi 1.5.0 (peer `>=1.5.0`, dev trio pinned at 1.5.0). Both locks are regenerated and verified against registry integrity, the floor tests and the e2e floor fixture prove 1.5.0, and every suite passes with no product code change.
- Thirteen D-MB decision rows (seven user decisions locked, six parity defaults pending review) in PROJECT.md, plus the dual-profile cucumber contract (adapter and builtin profiles, four implementation tags, nine frozen MCP step texts, restart and stand-in rules, CI profile axis, and the mcp-builtin file ownership) in the cucumber skill.
- Adapter and built-in MCP profiles built on one shared Claude-shape check, with Pi 1.5.0's 64-character tool-name rule (sha256 cut) for built-in, `plugin_<plugin>_<server>` names, and the full `effectiveMcpCompatibility` decision table
- Six append-only closed-set entries (reasons `requires mcp` and `requires builtin mcp`, MCP server statuses `overridden by mcp.json` and `project not trusted`, companions `mcp` and `builtin mcp`) enrolled in the types, the wire maps, the reason partition, the lock tests, the wire schema, and the JSON docs in one commit, with no emitter changed
- `SoftDepStatus.mcpImplementation` names the run's MCP implementation (adapter, then Pi's `builtin:mcp` `/mcp`, then none) from the snapshot's single `getCommands()` read, while `piMcpAdapterLoaded` stays as its derived adapter view so no output changes.
- `session_start` now opens one load run and runs the built-in registration seed, then the agent grants seed, each in its own try/catch; every load runs the registration resync seed after `loadReconcile`; and an architecture test runs the real factory against a recording Pi to ban inventory reads before `session_start` (MSEL-01).
- Adapter and builtin cucumber profiles, a get_commands start probe that checks every profile Pi against its launch, four Pi restart steps plus a settings-off step, and `--no-mcp` in the RPC driver, each proven by an `@own-implementation` seed scenario.
- Every install record now keeps each declared, non-malformed MCP server as `{ name, config }` in D-CF6-01 merge order, before substitution, written by install, enable, import, update, reinstall, and the disabled-plugin update, with an optional bundle flag and a reserved neutral-basis field.
- The run's shared Pi now loads pi-mcp-adapter with a seeded `mcp-onboarding.json` under the adapter profile and keeps Pi's built-in MCP under the builtin profile, and it is probed with `get_commands` at start and after every reset. The adapter-specific MCP features carry `@adapter-only` with a requirement ID, `companion-missing.feature` runs `@builtin-only`, the D-CF6-10 agent scenarios moved to `agent-grants.feature`, and the 9 marker scenarios moved to `verdict-markers.feature` as tag pairs. Both profiles pass the whole suite.
- A harness Pi extension registers named stub servers with Pi 1.5.0's built-in MCP at `session_start` (deferred, stepping aside for a folded-name registration or `mcp.json` server), and five frozen steps plus two seeds let one scenario run under both cucumber profiles without naming pi-mcp-adapter.
- info now reads MCP server status through a `{ adapter, builtin }` reader pair, picked by the run's active MCP implementation and handed to `withMcpServerStatus` as an `McpStatusLookup` with project trust and cwd; the built-in reader is a no-read seed, so every output stays byte-identical.
- `recordedMcpServers` reads a record's `mcpServerConfigs` as stored, or re-resolves a pre-field record read-only through `createLegacyServersReader` (cached `marketplace.json` + `resolveStrict` pinned to `record.resolvedSource`), and answers `unreadable` on any reader failure.
- `check:features` now enforces the four MCP implementation-tag rules over every pickle, 25 both-profile MCP scenarios carry `@mcp`, the harness probe classifies through the extension's own `softDepStatus`, and CI runs adapter lifecycle, adapter components, and builtin all through `test:cucumber:profile`, with a shard test that checks every feature file per profile.
- The combined Phase 1 tree at f3ab832 passes `npm run check` with both cucumber profiles (1558 adapter and 39 builtin scenarios), the whole `test:modules`, and the pinned e2e suite, with the catalog unchanged; the parent gets a DUAL-03 CI checklist, and the child sessions get 01-FROZEN.md with every frozen path and the ten interfaces as built.
- Pi's built-in MCP now serves recorded plugin MCP servers: a field table derived from the adapter table, an encoder port in the shared walk, an idempotent sync over Pi's registry, and the filled session and resync steps, proven by `listing.feature` under both cucumber profiles.
- `configuration.feature` and `invocation.feature` now run under both profiles: ten built-in twins show what a plugin's server receives from Pi's built-in MCP (launch variables, headers, an unset header kept as `${NAME}`, env values with `$` and a leading `!` unchanged, the plugin directories, and the calls the model makes through `tool_search`), and the three adapter installs that warn now assert their `variables-missing` notice (IN-02).
- A harness probe reads the configs Pi's built-in MCP holds for each plugin server (timeout in seconds, deferred or direct exposure, Claude Code's OAuth fields, the plugin description, no Pi-only field), an alwaysLoad server is called on the first model call, every expansion case resolves through Pi 1.5.0's own resolver and validator, and sources.feature runs under both profiles.
- `/claude:plugin info` now shows each plugin MCP server's state under Pi's built-in MCP: the reader infers it from Pi's registry and tool list at lookup time, a synchronous read of Pi's `mcp.json` names reports overrides, and the stamp runs project trust, `mcp.json` override, and project override before the reader, proven by seven builtin-only scenarios, one of them through Pi's terminal `/mcp` manager.
- Under Pi's built-in MCP, a project-scope plugin server registers and answers only while Pi trusts the project, with no approval step, and a plugin installed in both scopes resolves to the project record only while trusted. `project-scope.feature` is lifted into adapter scenarios and built-in twins, and `builtin-trust.feature` adds the two-scope cases.
- `lifecycle.feature` loses its file-level `@adapter-only`: the eight adapter scenarios keep every step, and seven built-in twins show that enable, disable, uninstall, and update change a plugin's servers in the next session, that a published change reaches no session without an update, and that an autoapply install is registered in its own load. The new-session scenario runs under the adapter only, because of a Pi 1.5.0 RPC defect.
- A new `implementation-switch.feature` proves, end to end, that one installed plugin's server follows whichever MCP implementation Pi loads after each restart with no plugin command, that an install under Pi's built-in MCP leaves adapter entries the adapter serves later, and that a record from before recorded servers needs no reinstall.
- `docs/mcp-compatibility.md` now shows Pi's built-in MCP beside Claude Code and pi-mcp-adapter in five tables and seven new subsections, each built-in statement citing a `features/mcp-server/` scenario or a Pi 1.5.0 `dist/` file; the merged phase passes the whole gate in parts, and this SUMMARY holds every parent line of the phase.
- The resolver's verdict and every new install record are now implementation-neutral (`compatibilityBasis: "neutral"`), and `list` (installed rows, not-installed rows, `--partial`, the LLM list tool, browse) computes each plugin's state for `run.softDeps.mcpImplementation` at read time through `resolutionFor` and the new offline `readRecordMcpVerdict`, so one sse plugin lists as installed under pi-mcp-adapter and partially installed under Pi's built-in MCP with no reinstall.
- Every MCP soft-dependency emit site now carries an `McpDependency { kind: "mcp"; runEvery }` (or `false`) computed from the plugin's declared servers or its record's recorded servers by the new pure `mcpDependencyOf` / `recordMcpDependency`, and the `Dependency` union carries that object in place of the `"mcp"` literal, while the marker rule stays `requires pi-mcp-adapter` so the catalog keeps 324 states and 54652 bytes.
- `info` now lists each MCP server as written or left out for the MCP implementation Pi runs, with that implementation's feature token (`(unsupported sse)` under Pi's built-in MCP, `(unsupported bareElicitationCapability)` under pi-mcp-adapter), its status rows follow the effective record verdict with no reinstall, and `fetch` rows follow the same implementation.
- The MCP soft-dependency marker now names an implementation: `mcpDependencyMarker` reads the run's active implementation and the row's `McpDependency.runEvery` through one rule table and returns `requires mcp`, `requires pi-mcp-adapter`, `requires builtin mcp`, or nothing. Severity follows the same function. Partially-installed list rows carry the marker beside `{unsupported mcp}`. The no-implementation scenarios prove MREC-05 and show that the user's Pi settings stay unchanged.
- The install ledger now asks for `--partial` against a view each caller names (`InstallLedgerOptions.consentView`, required): a user-run install, its cascade members, and fresh import and apply installs ask against the MCP implementation Pi runs, while enable, the enable and re-enable cascade members, and promotion pass `"none"` and never ask because of a switch. The ledger summary reads the run's active view, so an sse install with `--partial` under Pi's built-in MCP reports `partially-installed {unsupported mcp, requires pi-mcp-adapter}` while its record keeps the neutral verdict.
- `update` (and every caller of the shared update runner) now asks for `--partial` against the view of the MCP implementation the run uses, reports its partial rows and `newlyDegraded` in that view, and every update-path record write stores the neutral verdict with `compatibilityBasis: "neutral"`, so an sse version needs `--partial` under Pi's built-in MCP and updates freely under pi-mcp-adapter.
- Apply's convergence now reads the record and its catalog candidate under the run's active MCP implementation. It holds a move for consent only when the candidate drops a kind the record does not already drop, and it passes `partial` from the record's effective view, so a switch of implementation alone never holds a move. `pending` previews `(will partially install)` in the active view. The load's AMIG-01 move still stages pi-mcp-adapter's subset and names the adapter's feature, and it writes the neutral verdict with `compatibilityBasis: "neutral"`.
- Plugin info's `requires:` line now names the MCP implementation that runs every server: `mcp`, `pi-mcp-adapter`, or `builtin mcp`, tagged `(missing)` exactly when the row's D-MB-07 marker would show. Both come from one name table in `soft-dep.ts`. Every info row builder carries the MCP dependency of the servers it composed to the block, so a ws-only plugin gets no MCP entry and a record-only row reads its recorded servers.
- `convertAgent` renders a generated agent's MCP grants, per-tool excludes, and async warning in either MCP implementation's form. pi-subagents 0.84.0's own resolver accepts the built-in selectors. The converted agent exposes its frontmatter block, and an agents-index row can hold both forms without a schemaVersion bump.
- The agents stage now renders each agent in both MCP grant forms. It writes the active implementation's form (adapter for `none`), and stores both forms on the agent's index row when they differ. An empty inactive form under AG-11 is left out instead of failing the staging. Without the new `mcpGrantForms` input, staging writes exactly what it wrote before.
- At `session_start`, the agent grants step swaps each generated agent file whose stored grant form differs from the active MCP implementation's form. It writes through `agents-staging` and a rename, under the scope's state lock, and saves the agents index last. Agents installed before the index stored forms get a textual built-in translation at their first built-in session. Nothing changes with no implementation, in a pi-subagents background child, or in a project Pi does not trust.
- Install (`agentsPhase`) and update (`prepareUpdateAgents`) now stage each agent's MCP grant in the active implementation's form, taken from the run snapshot: `mcp:plugin_demo_stub/echo` under Pi's built-in MCP and `mcp:plugin_demo_stub_/echo` under pi-mcp-adapter or with no implementation. Thirteen new scenarios show what pi-subagents reports for install, update, reinstall, enable, the built-in foreground refusal, a switch, a session with no MCP, an agent an earlier release installed, and a background child.
- The combined Phase 4 tree passes every local gate under both cucumber profiles and the whole unit suite. The one builtin failure is the recorded cross-phase row of Phase 3's `verdict-markers.feature`. No file outside Phase 4's ownership changed. Eleven parent lines hand the parent every change Phase 4 needs in files it may not edit.
- Plugin hooks now match and see a tool of Pi's built-in MCP under Claude Code's name (`mcp__plugin_hook-demo_stub-server__echo`, server segment with `-` kept), from one per-event identity read from `pi.getAllTools()` at dispatch time, across PreToolUse, PostToolUse, PostToolUseFailure, and `if` fields.
- pi-mcp-adapter's proxy-call rule (D-CF5-12) now applies only while the adapter is the active MCP implementation, read once per bridge generation through the notification snapshot, so under Pi's built-in MCP a tool whose cut name looks like `mcp__<server>` and whose input holds a string `tool` runs its guard hooks; the Phase 1 `@adapter-only` hook scenario is now an `@adapter-only` / `@builtin-only` pair on `hook-demo`/`stub-server`.
- A Pi `mcp.json` stub server with a dashed tool pins the one naming divergence under Pi's built-in MCP (hooks see `mcp__echo-server__echo_text`: server as registered, tool segment folded, Pi gap D-MB-08), an `@mcp` scenario pins the `PreToolUse:<Claude name> says:` notice under both implementations, and `docs/hooks-compatibility.md` states the built-in names, the fold, the cut-name gap, and the proxy rule's scope.
- On commit cd5c7b4, the full Phase 5 gate passes: all of `npm run check`, adapter 1560/1560 (seeds 926750 and 121453), builtin 44/44 (seed 649647), and `npm run test:modules`. On the Phase 1 product code, the five builtin MCP hook scenarios fail and the 23 adapter scenarios pass, as D-P5-12 expects. No file outside Phase 5's ownership changed. Every parent line for Phase 6 is below.
- The implementation-switch scenario now reads `/claude:plugin list` once while no MCP implementation runs and sees `demo@fixtures` `installed` with the single reason `requires mcp`; on d1711fd the same read fails with `requires pi-mcp-adapter`.
- The update swap now stages each agent's MCP grant for the implementation in its required `mcpImplementation` argument. Under Pi's built-in MCP, `/claude:plugin apply` and the marketplace autoupdate cascade now write `mcp:plugin_<p>_<s>/<tool>` at once. Before, they wrote pi-mcp-adapter's form and kept it until the next session. An `@adapter-only`/`@builtin-only` apply scenario pair pins this.
- `/claude:plugin` argument completion now reads the active MCP implementation per lookup, classifies not-installed entries and installed records exactly as `list` does for it, and stamps its plugin-index cache with that implementation (schemaVersion 7), closing P3-DC-22.
- `substituteAndInject` now requires its encoder (no adapter default), the MANF-01 manifest read agreement gate drives `readBuiltinServerDescription` as a fifth half including the D-PL2-24 link shapes, and Pi's `tool_search` projection moved to `features/lib/upstream/tool-search.ts`.
- `assertStandInsStopped` now polls the stand-in pids every 50 ms for up to 10 s before it fails, so the built-in MCP stub that Pi 1.5.0's double `session_start` leaks (it exits when its stdin closes, just after Pi) no longer fails the check, and "A new session offers the plugin's tool again (BLT-01)" runs `@mcp` under both profiles.
- Both READMEs now describe Pi's built-in MCP beside pi-mcp-adapter (turn-on step, both-loaded rule, seven adapter extras plus one built-in extra, the three `requires` markers, built-in names), the hooks doc gives Pi's exact 55-character-plus-hash cut, and the MCP doc gains built-in agent grants and D-MB-14..29 citations.
- The output catalog and the JSON reference now show the D-MB-07 `mcp` companion in nine byte-locked blocks (54652 to 54553 bytes, 324 states), name the three MCP markers and their rule, and map Pi's built-in MCP states in a second status table. All six closed-set entries are confirmed in use.
- The legacy MCP reader now refuses (`uncontained`), before it reads any file, a record whose plugin root leaves its `plugin-clones/<key>/` entry or marketplace root. It uses the check moved from the registration step, with the record's scope locations threaded through all ten source sites. Its debug line is path-redacted, and `.fallowrc.json` has one entry and no export exemptions.
- `SoftDepStatus` now carries `piSubagentsLoaded`, `mcpImplementation`, and `workflowEngineLoaded` only; the derived `piMcpAdapterLoaded` boolean and its 254 test literal lines are gone, with the probe order unchanged (D-P6-09).
- The CHANGELOG now has the milestone's Unreleased entry (a lead bullet for built-in MCP support and 18 sub-bullets, the Pi 1.5.0 line folded in). BACKLOG gains 17 deferred built-in MCP items, window 112 is fixed, and PROJECT.md records D-MB-14..29, the Phase 3 and Phase 5 decisions, Phase 4's implementation text, and Validated entries for Phases 1 to 5.
- The four codebase maps now state one fallow entry and 45 measured suppressions, map the `orchestrators/mcp/` session steps and all 22 product modules the milestone added, and the cucumber skill names the config probe, the hook MCP tool server, the tool_search projection, and the profile-aware exceptions.
- On a7f73bf, the whole gate passes: every `npm run check` part in CI order (adapter 1168 + 435 = 1603 scenarios, builtin 133), `npm run test:modules`, and both e2e parts. The D-P6-06 files pass per profile, `fallow dupes` reports no clone group, DUAL-04 and MDOC-02 hold, and 06-CI-HANDOFF.md gives the parent the CI checklist. The CI part of criterion 3 stays unverified until the parent's run.
- The milestone's root review log opens with twelve High entries and 36 Pending decisions over a line-for-line copy of the parent's 1642-line working log; 01-FROZEN.md now matches the combined tree; and all 94 parent lines have an outcome with a commit or BACKLOG ID, with one open line (the CI run).

---

</details>

## component-features Component Behavioral Tests (Shipped: 2026-11-03)

**Branch:** `claude/quirky-planck-hhm592` (PR [#295](https://github.com/acolomba/pi-claude-marketplace/pull/295), merged to main 2026-11-03 as squash `bdbb5f23`, released as npm 0.22.0). First closed 2026-11-02, reopened the same day for the user's decisions, closed again 2026-11-03.

**Phases completed:** 8 phases, 65 plans, 137 tasks

**Delivered:** A cucumber harness that runs a real Pi 1.4.0 with a scripted faux model and its three companions, and behavioral tests for every bridged component kind (skills, commands, agents, hooks, MCP servers, workflows) with Claude Code as the reference and no authenticated LLM: 1,539 scenarios. Parity fixes for typed skills and commands, name aliases, a `run_plugin_command` model tool, MCP source merging, hook parity including whole hook output (T-05-33), and the workflow-wins name rule. After the first close, the user-scope provenance ledger was replaced by the locality principle (D-LOC-01): project-scope operations keep their effects in the project, trust comes from Pi alone, project workflows live in `.pi/`, and an untrusted project cannot turn on autoapply (Phase 8). Upstream fixes for Pi and pi-subagents are pushed to the user's forks for review.

**Closeout:** Audit `tech_debt`, no blockers: 62/62 requirements, 8/8 phases, 6/6 integration seams, 5/5 flows; every phase re-verified after the reopen. MCP-07 is an accepted deviation (D-CF6-10); W2 and W4 are guarded non-defects (DC-44); T-05-33 is fixed and T-05-34 accepted under D-LOC-01; MCPBG-01, PIEXPAND-01 and the live probe of D-CF7-05 carry forward. Known verification overrides: Phase 2 criterion 5, Phase 6 SC4, three Phase 3 overrides for the ledger plans D-LOC-01 reversed, and one Phase 4 override for the MCP agents' `async` (user decision A.2). Phase 8 records merged work, so it has no separate validation or security file. Open-artifact audit clear (18 items acknowledged at the first close). [Roadmap](milestones/component-features-ROADMAP.md), [requirements](milestones/component-features-REQUIREMENTS.md), [audit](milestones/component-features-MILESTONE-AUDIT.md), and [phase records](milestones/component-features-phases/).

<details>
<summary>Generated phase accomplishments (the Phase 3 ledger items were later reversed by D-LOC-01)</summary>

**Key accomplishments:**
- Pi 1.4.0 with an exact pi-ai 1.4.0, optional peers pi-mcp-adapter 7.0.0, pi-subagents 0.84.0, and pi-dynamic-workflows 3.15.0 in a three-peer test cache, plus an escape fix that stops adapter 7.x from expanding literal `${NAME:-default}` text into an environment value
- The cucumber skill now carries the component-features ownership table and the profile Pi and scripted-model rules, and PROJECT.md records D-CF1-01 through D-CF1-17 with the D-24 supersession and the per-kind Out of Scope bullet.
- A scenario now starts its own Pi with a file-backed faux model and the three companions from the peer cache, invokes a bridged skill, and compares the whole message Pi sent the model; the reset fails on unused script steps, uncompared turns, and leftover stand-in processes.
- Every profile Pi now loads a registry probe that reports Pi's tools, active tools, and slash commands as one validated custom entry, and the slash-command seed lists a bridged plugin command (`/demo:greet`) through it, compared whole.
- A dependency-free stdio MCP stub now stands in for a plugin's server. Three scenarios cover pi-mcp-adapter's `mcp` proxy at user scope, at project scope (with the separate approval Given that D-CF1-07 requires), and with a `${PI_CM_STUB_TAG:-install-default}` env value that the adapter expands at connect time.
- A foreground pi-subagents run of the bridged agent `demo:reviewer` now has its child's whole system prompt compared, and a trusted and an untrusted project, both holding `.pi/settings.json`, show that only the trusted one runs its project-scope agent.
- A scenario installs a plugin workflow, runs `/demo:hello` through pi-dynamic-workflows 3.15.0 in a profile Pi, waits for the engine's terminal progress entry in Pi's session, and compares the run's final status and its whole text result.
- The behavioral CI job now runs a lifecycle shard and a components shard in parallel at the 15-minute floor, the cucumber rules describe the harness that Phase 1 built, the D-CF1 rows and the CHANGELOG carry the measured results, and `npm run check` passes on the combined Phase 1 tree.
- A registered pass-through input handler for bridged commands (after the skill-alias rewrite), an exact A2e description-fallback port, the D-CF1-05 dropped-field warning, and fallow registrations that keep the six invocation cores clean before they are wired.
- A declared `commands`, `agents`, or `workflows` path now replaces the conventional folder as in Claude Code 2.1.316, `skills` still unions, and install, enable, import, apply, update, and reinstall warn `Default <kind>/ folder is ignored because the manifest sets "<kind>"` when a declaration leaves an existing folder unread.
- A pure port of Claude Code 2.1.316's argument substitution: a hand-written tree-sitter-bash first-command tokenizer that matches all 39 golden vectors and 20,000 fuzzed well-formed quoting inputs, and the full T2e pass chain with variables, the `!` guard, value wrapping, and the 4,000,000-character cap.
- A pure parser and splicer for `` !`cmd` `` and ```` ```! ```` blocks that takes the command runner as a port and fails with Claude Code 2.1.316's texts, plus a fifth sanctioned `node:child_process` module that picks Bash or PowerShell as upstream does and kills the whole process group on timeout or cancel.
- pi-mcp-adapter 7.0.0 now expands a plugin MCP `${NAME:-default}` at connect time, as Claude Code does, except where the adapter's second `$env:`/`{env:` pass or a value-based deny decision would leak. Those defaults keep install-time resolution.
- The e2e peer-floor fixture now runs a real Pi 1.4.0, `platform/pi-api.ts` exports `ThinkingLevel` and `InputSource` for the D-CF1-01 invocation handlers, and every document, script, and canary that states a requirement names Pi 1.4.0, pi-subagents 0.84.0, pi-mcp-adapter 7.0.0 (7.x), and engine 3.15.0 (3.x).
- Description-less skills are listed with Claude Code 2.1.316's `A2e` fallback, and every staged `SKILL.md` now ends its frontmatter with a verified `pi-claude-marketplace` JSON line holding the skill's upstream names and its install-time plugin root and data directory.
- A standalone install now names, per skill, every D-CF1-05 frontmatter field Pi cannot honor (`[review] dropped fields: model, effort`) as a discovery diagnostic, and eight cucumber scenarios pin `disable-model-invocation`, `user-invocable: false`, and frontmatter `name` through Pi's listing, the install result, and the model's system-prompt skill list.
- Skill discovery now resolves name clashes as Claude Code 2.1.316 does: a top-level command keeps a `<plugin>:<name>` that a skill directory of the same plugin also has, and the skill is skipped with an install warning (D-CF2-03). A `skills/` copy of a skill wins over a declared path's copy (D-CF2-04).
- `features/skill/lifecycle.feature` pins SKL-06 for a skill with its own description and body: disable and uninstall remove it from a new session (and after disable `/skill:demo-greet` reaches the model as plain text), enable restores it, and update replaces both the listed description and the body the model receives.
- The `/plugin:skill` aliases are now exactly the names Claude Code 2.1.316 gives a plugin skill, read back from the record install stored in each staged `SKILL.md` (first claim wins, commands keep their names, the elided alias survives only for unrecorded skills), proven over RPC and by completing `/demo:fa` with Tab in a real Pi TUI driven by the scripted model.
- The combined Phase 2 tree passes `npm run check` (1219/1219 cucumber scenarios, seed 239193) and two more random-order cucumber runs (seeds 986925 and 847603). This SUMMARY holds the ready-to-file Pi gap report for the three skill gaps, the twelve D-CF2 decision rows, and every line the parent applies at merge.
- A bridged command with no description is now listed by Claude Code's `A2e` fallback, which install writes into a rebuilt JSON-flow frontmatter. Every staged command also carries the install-time `pluginRoot`/`pluginData` record that the invocation handler reads.
- Installing a command that sets `model`, `effort`, or any other field Pi cannot honor now reports `[<command>] dropped fields: ...` as a declared-component note. Seven scenarios pin that line, the fields Pi honors, `user-invocable: false`, the model's skill list, and the `argument-hint` in Pi's terminal slash menu.
- A typed bridged slash command now reaches the model as Claude Code sends it. The body is filled by the frozen `T2e` core with the typed arguments, the session id, the effort, the project directory, and the plugin root and data from the install-time record. Its `!` commands run after the substitution, and every failure refuses with a usage error and sends nothing to the model.
- A plugin can now name its command files in `commands`, and a marketplace entry's `commands` adds to the `commands/` folder as Claude Code 2.1.316 does. A `plugin.json` declaration still replaces the folder, and `info` of an unavailable plugin agrees with install.
- Six cucumber scenarios now pin that disable, enable, uninstall, and update each change what a new session offers for a bridged command and what the model receives. Each scenario was proven by a temporary negative edit in the product; no product file changed.
- The commands bridge now writes the user's record of project installs: a project-scope commit lists each committed command under its generated name with `{ plugin, sha256 }` (the SHA-256 of the committed file), and a removal forgets the names. A ledger this version cannot update fails a commands-only install and stays unchanged (WR-02). A removal reports it as `could not remove the commands from the project skill ledger: <error>` (WR-04). Plan 03-07 reads these entries at invocation.
- `invokeStagedCommand` now runs a project-scope command only when Pi trusts the project and the user's ledger of project installs lists the command's generated name with `commandFileDigest` of the text it just read. Otherwise it refuses with `The command <typed> was not installed into the project <cwd> on this machine, or its file changed after the install. Reinstall its plugin into this project with <command>, then run /reload to use it.` The `<command>` is `/claude:plugin reinstall <plugin>@<marketplace> --scope project` for the plugin whose project record lists the command in `resources.prompts`. When no record lists it, or the state cannot be read, it is `/claude:plugin reinstall --scope project`.
- A `commands` object map (Claude Code 2.1.316's `IKn` form) now installs: `source` entries become `<plugin>:<key>` commands, `plugin.json` `content` entries become inline commands, and the manifest's description, argument hint, and model reach Pi's listing, terminal menu, and dropped-fields note. Malformed maps make the plugin unavailable, as upstream's install fails.
- The combined Phase 3 tree passes the gate: `npm run check` (reused from `d164a80`, same build inputs), the whole unit suite, two random-order cucumber runs (1451 of 1451 scenarios each, seeds 643615 and 436335), and `fallow dupes`. The six slash-command features hold 76 scenarios.
- `features/agent/lifecycle.feature` checks that every lifecycle verb changes what pi-subagents lists for a bridged agent in a new session. After disable or uninstall, the list reads `Executable agents:\n- (none)`. Enable lists `demo:reviewer` again. Update lists its 1.1.0 description. Disabling `demo` keeps `tools:auditor` listed.
- Session hooks now get Claude Code 2.1.316's values from one mapping site per event: Pi `new` is `clear` on SessionStart and SessionEnd, each compaction runs SessionStart `compact` between PreCompact and PostCompact (with `compact_summary`), fork is SessionEnd `resume` then SessionStart `fork`, a quit is `prompt_input_exit` in the terminal and `other` elsewhere, and Pi `/reload` runs neither event.
- Exec-form hooks get Claude's three path variables in `command` and `args` in both dispatch lanes, `onFailure: "block"` turns a failed command hook into upstream's block, and one hooks table now writes every recording, script, exec-script, and missing hook the later hook plans need.
- Tool hooks now decide as Claude Code 2.1.316 decides: a deny blocks at any exit code with `PreToolUse:<Tool> hook error: <message>`, matching hooks run in parallel once each and fold in routing order, `ask`/`updatedInput`/`continue: false` and the PostToolUse block behave as upstream, and a call through the `mcp` proxy fires its hooks once under the real tool name.
- A manifest `hooks` field that names another file or an inline object, and any marketplace-entry `hooks`, now make the plugin partially available with `unsupported hooks` (the convention `hooks/hooks.json` path does not); an `if` on a tool-less event never runs, as in Claude Code; `once` and `onFailure` are on the handler schema; and `features/hook/configuration.feature` pins `if`, `once`, and unsupported events.
- `features/hook/lifecycle.feature` pins HOOK-09's lifecycle half. In a new session after each verb, the hook recorder shows that disable and uninstall stop a project-scope plugin's PreToolUse hook, enable runs it again, and update runs only the new version's `fresh-guard` hook. No product change was needed.
- A UserPromptSubmit hook's context now reaches the model after the user's unchanged prompt, a SessionStart hook's context is a persisted message the model keeps seeing on later turns, plain stdout counts as context on those two events, and a PostToolUse `updatedToolOutput` now reaches the model.
- A new `hook-notice` notification kind carries what plugin hooks show the user: each `systemMessage` as `<label> says: <text>` on the five events Claude Code shows it on, the blocked-prompt notice, and a block on SessionStart, SessionEnd, or PostCompact as `<label> hook error: <message>`, all through the notify chokepoint and never to the model.
- A tool hook's `additionalContext` now reaches the model after the tool result, also when the call is denied. Stop hooks send every block reason and every context value back in one re-entry, as `Stop hook feedback:` parts in routing order. A Stop hook's `systemMessage` is shown to the user as `Stop says: <text>`.
- `docs/hooks-compatibility.md` and the `hook-events.ts` header now state the tested Phase 5 hook behavior with its decision IDs, the parent has 28 Key Decisions rows and every parent line the phase could not apply, and the combined tree passes `npm run check`, `npm run test:modules`, and `npm run test:cucumber` twice (seeds 616824 and 972519, plus 31696 inside the check).
- A scripted `mcp({ search: "echo" })` activates `mcp__plugin_demo_stub__echo` under pi-mcp-adapter 7.0.0, proved by the per-call tool lists, the stub log, and the registry probe. Wave 2 gets ten shared MCP steps in `listing.steps.ts` and seven fixture writers in `mcp-server-files.ts`.
- A loopback Streamable HTTP stand-in shows that pi-mcp-adapter 7.0.0 sends a plugin's headers on every request, with `${VAR}` expanded at connect time. A Node `--import` preload shows that the stdio stub gets `env`, `args`, `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, and `${VAR:-default}` as Claude Code expands them. No product file changed.
- A plugin's MCP servers are now the ordered union of `.mcp.json` and the declared `mcpServers` (the plugin.json value, or the marketplace entry's when there is no plugin.json), read as a reference, an inline map, or an array of both, with a later same-name server replacing the earlier one in place, as Claude Code 2.1.316 merges them (D-CF6-01).
- The model reaches the plugin's server on both call paths: the `mcp` proxy (the seed) and a direct call to `mcp__plugin_demo_stub__echo` after an activating search. A proxy call to an unknown tool never sends a `tools/call`. MCP-07 is pinned as the pi-subagents 0.84.0 gap (D-CF6-10): a foreground agent granted the plugin tool is refused whole, and a foreground agent without `tools:` gets no MCP tool.
- Without pi-mcp-adapter, an install reports `requires pi-mcp-adapter` and info lists the adapter as missing. A Pi started later with the adapter reaches the server with no reinstall. Project-scope plugin servers start only as the adapter's project trust admits them: both blocked cases are pinned whole through `mcp({})` and `info`, with an empty stub log.
- Eight cucumber scenarios pin MCP-08 on pi-mcp-adapter 7.0.0: disable and uninstall remove the plugin server from a later session, enable restores it, an update replaces it with the new `.mcp.json` (`v2:echo:ping`) while a published change with no update does not leak, and a user's `disabled: true` survives update, disable then enable, and uninstall then install.
- A malformed MCP server or file in `.mcp.json` or a referenced file is now dropped silently and the rest of the plugin installs, as Claude Code 2.1.316's loader does; an inline malformed server or an out-of-root reference still refuses the plugin with `{malformed mcp}` (D-CF6-02, FG-28).
- `docs/mcp-compatibility.md` now rests on pi-mcp-adapter 7.0.0 on Pi 1.4.0: each run-time statement cites a `features/mcp-server/` scenario, a 2026-11-01 run, or the 7.0.0 source. Two rows were re-measured with a scratch RPC session (`MCP_DIRECT_TOOLS`, which changed with adapter 6.0, and `--no-extensions`). The doc gains a Server sources section (D-CF6-01), the file-versus-inline invalid-config rule (D-CF6-02), and a divergence list without the two stale items.
- The combined Phase 6 tree passes the whole gate at `822a1ac` on Node v24.22.1: `npm run check` (1268 scenarios, seed 961879), `npm run test:modules`, and `npm run test:cucumber` twice (seeds 512508 and 920909), all exit 0. `docs/mcp-compatibility.md` now matches the merged resolver. The parent gets eleven D-CF6 decision rows, a drafted pi-subagents gap report, and every line a component phase may not apply.

---

</details>

## plugin-lifecycle Marketplace and Plugin Lifecycle Backlog (Shipped: 2026-10-29)

**Pull request:** #290 (merged to main 2026-10-30 as squash `f2954557`, released in npm 0.21.0)

**Phases completed:** 11 phases, 80 plans, 121 tasks

**Delivered:** Closed the 64-requirement marketplace and plugin lifecycle backlog across warning transport, reconciliation, dependency cascades, resolver pinning, marketplace and import parity, git failure and lock discipline, background autoupdate, package dependencies, lifecycle coverage, and final cleanup. The exact executable tree passes 1,151 Cucumber scenarios, 11,854 steps, 16 hooks, and 309 direct-coverage records.

**Closeout:** Audit `tech_debt`, no blockers: 64/64 requirements, 11/11 phases, 12/12 integration groups, and 10/10 flows. HOSTED-DNS-01 remains accepted under D-PL5-31. [Roadmap](milestones/plugin-lifecycle-ROADMAP.md), [requirements](milestones/plugin-lifecycle-REQUIREMENTS.md), [audit](milestones/plugin-lifecycle-MILESTONE-AUDIT.md), and [phase records](milestones/plugin-lifecycle-phases/).

<details>
<summary>Generated phase accomplishments</summary>

**Key accomplishments:**

- `pending` now counts every planned install as present when it judges catalog moves, and lists moves, then missing-dependency installs, then the enables that wait on them, which is the order the reordered `apply` makes them in.
- `enable` and `update` now read a git-source plugin's dependencies from the `plugin.json` of the commit it installed (its per-commit clone), as Claude Code reads the installed manifest, with the catalog read as the fallback for a copy that is gone or has no manifest.
- `apply` now runs the missing-dependency install (MISS-01) after the catalog moves and the enables that wait on it after that install, so one `apply` makes the rows `pending` lists, in the same order, for both MISSORDER-01 and PENDMOVE-01.
- The installed-copy dependency read now opens a record's copy only under the one clone root that owns the record (`plugin-clones/` when it has `resolvedSha`, the marketplace clone otherwise), and it refuses a manifest reached through a symlink inside the copy.
- `marketplace add` now runs `apply`'s missing-dependency step over its own scope once the marketplace is recorded, installs the missing dependencies the added marketplace offers, and lists each one (or the refusal, as `apply` reports it) under the `(added)` header.
- `bootstrap` now installs, through its add, the missing dependencies that the official marketplace offers, and a `marketplace update` with autoupdate on installs the missing dependencies of that marketplace's plugins after its plugin updates. The phase gate `npm run check` exits 0.
- A catalog version quoted in a `{dependents constrain}` hold cause or a dependency move refusal is now cut to 64 UTF-16 code units plus `…`, through one `truncateForRefusal` helper that mirrors Claude Code's cut.
- An install of a root whose `<plugin>@<marketplace>` id breaks the token rule now gets Claude Code's verdict in Claude Code's order: looked up first, `{not in manifest}` when unlisted, and `{invalid manifest}` with the verbatim invalid-id cause when listed.
- A failed install now prints a cause-less `(failed) {dependency failed}` row for every dependency it would have installed and did not: on a walk failure, a version-constraint failure, and a dependency's own install failure. A dependency already reported by a moved row is not listed twice.
- The Anthropic Directory pin refusal now names every plugin of the install that declared a range on the dependency, in Claude Code's order (`required by "app", "mid"`), and cuts the plugin name, the listed version, the joined ranges, and each requirer to 120 code units with `…`.
- When an installed dependency cannot move into the range the named plugin declares, the refusal now ends with Claude Code's next step, `To look for a version in range, run /claude:plugin update <dependency>.`, for every source kind, including the offline git case.
- D-PL3-06 (no propagation of a dependency's partial availability) and D-PL3-07 (git-source `list` rows keep their upgrade state) are recorded by ID, `docs/dependency-resolution.md` now describes everything the phase shipped, and `npm run check` exits 0 on the combined tree.
- A partially failed `marketplace remove` now drops the deleted hooks from the kept plugin row: remove.ts calls the shared `applyPartialCascadeFold`, which maps all six unstage axes through one `satisfies`-typed table, so a new axis fails the typecheck until it is mapped.
- `classifyGitFailure(error, rule, remoteUrl?)` now classifies every git host failure with a per-operation 404 rule. The three old named classifiers are one-call fixed-rule wrappers over it. `marketplace update` and `lacksStoredCredential` call it directly, and every rendered row and frame stays the same.
- `update` now classifies a failure the same way on the direct path and in the autoupdate and converge cascades. A cascade row carries the cause on its git, errno, and fallback arms. A plugin update's github or url marketplace refresh reports a host HTTP status as `{network error}` with the `<status> on <url>` frame, the same as `marketplace update`.
- `fetch` now reports a git host's HTTP answer the way `marketplace update` does: a 404/410 is `{source missing}`, any other non-auth status is `{network error}` (the 5xx-as-source-missing bug is fixed), and the cause leads with `<status> on <url>`. An unpinned fetch reads its row inside the same scope-lock body as the mirror refresh. Every fetch row that shows a version shows `list`'s version.
- `info --fetch` now reads a git host's HTTP answer the way `fetch` does: a 404/410 names the plugin `{source missing}` and any other non-auth status `{network error}`, where both used to fall through to `{unreadable}`. On an unpinned source, the mirror refresh and the row read, component files included, run in one body under the scope's state lock.
- The first message of a tui or rpc runtime now arms one delayed, unref'd pass that runs `marketplace update`'s refresh and cascade for each autoupdate marketplace, silently and one gate step at a time, while every `/claude:plugin` command waits for at most one background step.
- The suite's RPC Pi harness now carries an optional `PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS` that only the run can set, the hermetic cases prove the four Claude Code opt-out variables and the delay never leak in from the shell, and `docs/env-vars.md` records the background update's opt-outs, delay knob, and per-marketplace default mapping.
- A background update that moved plugins now raises one notice, `Plugin updated: demo · Run /reload to apply` (two names joined with "and", three or more counted), or in json/rpc one load-origin `background-update` entry with `needsReload: true` and one row per updated install; a pass that moved nothing, or whose runtime stopped, stays silent.
- A cucumber Scenario Outline starts its own Pi with no background update delay, sends a plain message, and reads exactly one `background-update` result naming `demo` 1.0.0 -> 1.10.0 for dir, file, url, and github marketplaces; with the `input` listener removed, every row fails at the message step.
- A contained plugin with package.json and a bun.lock, npm-shrinkwrap.json, or package-lock.json now gets Claude Code's frozen, script-free `npm ci` / `bun install` in a sources-staging work dir, as an eighth install-ledger phase between workflows and state. Failures and Claude Code's refusals become discoveryWarnings notes and never block the plugin.
- A loopback npm registry stand-in with deterministic ustar/gzip tarballs drives the real Pi, extension, and npm 11 through three scenarios: a lockfile package lands in the plugin's `node_modules`, a 404 leaves the plugin installed with Claude Code's `Plugin dependency install failed (npm): no output` note, and a session start hook of the installed plugin loads the package.
- A plugin that runs from the user's own folder now gets a note naming the exact `npm ci ...` or `bun install ...` command to run there, and the folder is never written. Every verb that lands an `updated` outcome through `materializeLatestVersion` now installs the new version's packages. A revision move replaces and, on failure, restores an existing node_modules. A same-revision reinstall keeps node_modules and stays offline. A failure adds a note and never fails the update.
- Four new scenarios, one of them a three-row Outline, cover the rest of the package behavior through the real `/claude:plugin` command. A plugin of a dir marketplace installs with the D-PL9-03 note naming `npm ci ...` for its folder `pkp`, and npm gets no request. yarn.lock, pnpm-lock.yaml, and bun.lockb each install with Claude Code's refusal line, word for word. An update to 2.0.0 fetches only `/pkd-dep/-/pkd-dep-2.0.0.tgz` and leaves pkd-dep 2.0.0 alone in node_modules. A reinstall with an empty npm cache makes no request and keeps pkd-dep 1.0.0.
- `npm run check`, run unpiped on the combined tree at `fb0feda0`, exited 0 on its first run: 910 cucumber scenarios passed, and direct coverage merged 293 records. No fix was needed. This SUMMARY holds everything the parent applies at merge: the CHANGELOG line, the D-PL9-01..17 rows with the NFR-5 amendment, the backlog dispositions, 32 uncertain choices, and the residue.
- Lifecycle tests now fail closed on hidden filesystem state, synchronize browse loading by event, and seed every recorded marketplace with loadable manifests.
- A real pseudoterminal now drives Pi's production TUI under the Cucumber sandbox, while complete TUI notices and registered-provider completion sets fail closed when no step compares them.
- Root-ledger, dependency-plan, and mid-walk failures now list every resolved cascade member that did not install, while preserving typed errors and redacting row causes.
- Apply now exposes missing-dependency rollback phases, converges changed marketplace sources through the locked add path, and import repairs the exact local layer that owns a stale source.
- Lifecycle operations now retain typed warnings and index facts, redact failure paths before rendering, classify network failures consistently, and keep package-manager notes with the cascade member that produced them.
- The remaining reachable lifecycle gaps now have complete command-surface assertions, no-op apply is proven byte-stable, and every retained unit-only behavior has an evidence-backed harness limit.
- All 56 lifecycle test and cross-phase source items now map to exact automated evidence, with a clean full-project gate over the final combined Phase 10 tree.
- Unused Git and removal-test seams are gone, while installed versions and pending recorded-version maps are now compile-time requirements.
- Marketplace absence notifications and enabled reverse-dependent checks now use their existing shared rules without changing output bytes or order.
- Lifecycle owner tests now acquire the real state lock through one fixture that preserves lock options, row text, and each caller's release lifetime.
- Unknown-flag rejection now belongs to the plugin handler module, with every exact consumer and focused test migrated without changing diagnostics or parse order.
- Lifecycle docs now match the shipped Phase 1-9 behavior, and the project records every allowed network, fetch, and child-process boundary with its decision ID.
- A 3,879-line install owner is now a 71-line public root backed by typed planning and ledger leaves, with the integrated repository gate green.
- Marketplace add now exposes an explicit unchanged result, and reconcile and import consume that no-op without manufacturing rows.
- The last stale IMP-09 note now labels its owning regression, and both long update-preflight messages meet source style without changing their output.
- The final docs now match the verified Phase 10 behavior, and every settled cleanup section closes with dated evidence while future work stays open.
- Deferred-pin failure injection now belongs to reconcile composition, while production apply requests carry only runtime data and retain the real state restore.
- Plugin update, fetch, info, and reinstall tests now share one release-safe lock fixture for ordinary held-lock setup while retaining explicit specialized lock semantics.
- Six lifecycle feature headers now explain their behavior in two lines while every scenario, tag, step, and example remains byte-identical.
- The 146-KiB install ledger is now four cohesive, directly covered owners while the public planning port and lifecycle transaction behavior remain unchanged.

</details>

---

## lifecycle-coverage -- Plugin Lifecycle Behavioral Tests (Completed: 2026-10-25 on `claude/plugin-lifecycle-coverage-b1d431`; merged to main 2026-10-26 as PR #274, squash `eab57d73`; released in npm 0.21.0)

**Phases completed:** 30 phases (1-30), 76 plans; 104/104 requirements

**Delivered:** a cucumber suite drives every `/claude:plugin` plugin lifecycle
command (`install`, `uninstall`, `enable`, `disable`, `update`, `reinstall`,
`list`, `info`, `pending`, `fetch`, `prune`, `import`, `bootstrap`, `browse`,
`help`, `apply`, `autoapply`) through a real headless Pi. The scenarios it
added found and fixed the parity gaps in reasons, rows and versions. A load
is now read-only and `/claude:plugin apply` makes the changes. 825 scenarios
pass.

**Key accomplishments:**

- Plugin lifecycle coverage: shared steps for installation records, data
  files, a second Pi in another project, and plugins in git repositories on
  the loopback git host as `github`, `url`, or `git-subdir` sources, pinned or
  not.
- One version rule and one runner: `list`, `info`, `install`, `update`,
  `reinstall` and `apply` derive versions the same way, and `update`,
  `reinstall` and `apply` move plugins through one runner with per-commit
  copies under the state lock.
- Parity of reasons and rows: install, import, reconcile, update and
  reinstall name the same failure reasons for the same causes (`{source
  missing}`, `{network error}`, `{not installed}`, ranges joined with `, `),
  and same-version commit moves show both commits.
- A read-only load (APL-D1): a session start or `/reload` prints `pending`'s
  block and changes nothing. `/claude:plugin apply` makes every change,
  including catalog moves, and the startup backfill and `EXTENSION_VERSION`
  are gone (NFR-2 amended, APL-D2).
- `autoapply` (AAP-D1, AAP-D2): a config setting makes a load run `apply`,
  and `/claude:plugin autoapply [on|off]` shows the effective value per file
  or sets it.
- A delisted plugin no longer blocks its scope (DLS-D1): its dependencies are
  read from its installed copy.

**Closeout:** `override_closeout`. Every phase's VERIFICATION.md says
`passed`, but 22 of the 30 archived reports read `stale` under
`verification.status` (measured 2026-10-25). Two causes, both outside the
close-out's doc edits:

- Later phases of this milestone changed source, feature and test files that
  earlier reports cover, as planned. Phases 16, 18 and 25 cover files a later
  phase deleted (`reinstall-clone-probe.ts`, `reconcile/backfill.ts`), and the
  backfill criteria of 18 and 25 are superseded by APL-D1. Only phase 30's
  drift was docs-only (the combined CHANGELOG entry and the `already added`
  reason) until the APPLYTHROW-01 fix changed `reconcile/apply.ts`.
- `milestone.complete` moved the phase folders to
  `milestones/lifecycle-coverage-phases/` without updating `covered_files`, so
  every report that lists a plan or summary under `.planning/phases/` fails
  its digest closed.

The tooling's route for a stale report is a verifier re-run; none was run. The
combined `npm run check` at `1cfe3bb4` exited 0 (825 scenarios, 286
direct-coverage records). Known verification overrides: 22 newly acknowledged
(stale only, causes above), 0 carried forward. Phase 29 passed with one override, the accepted two-apply
case (D-12b, BACKLOG APPLY1-01).

**Tech debt carried:** see `milestones/lifecycle-coverage-MILESTONE-AUDIT.md`
(APPLY1-01, APPLYTHROW-01, phase 29 IN-01..09, T-29-24, UAT-02 manual).

---

## marketplace-features -- Marketplace Behavioral Tests (Completed: 2026-10-21 on `features/cucumber-behavioral-tests`; PR #271, merged 2026-10-22, released in npm 0.21.0)

**Phases completed:** 14 phases (1-10, with 3.1-3.4 inserted), 82 plans, 183 tasks; 97/97 requirements

**Delivered:** a cucumber suite drives every `/claude:plugin marketplace`
lifecycle command (`add`, `remove`/`rm`, `list`/`ls`, `info`, `update`,
`autoupdate`/`noautoupdate`, `help`, and every usage error) through a real
headless Pi, against local stand-ins for all four source kinds: a directory,
a `marketplace.json` path, an https git URL, and GitHub. 433 scenarios run
with no tag excluded, on Node 24 and Node 26.

**Key accomplishments:**

- A payload driver that returns and schema-validates every `claude-plugin`
  entry, run tokens (`{home}`, `{scenario time}`, `{git host}`), kind-neutral
  publishing steps, and a `check:features` gate against unused, undefined, or
  ambiguous steps.
- `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` (D-MF-01): one seam rewrites the
  github.com clone base for clone, origin matching, update, and the auth host;
  unset changes nothing, an invalid value is a typed error.
- A loopback HTTPS git stand-in (`node:https` around `git http-backend`) that
  records requests and can answer 401, 404, 5xx, or drop the connection; Pi
  and fixture git run hermetic, and a hostile git config changes no result.
- Config layers: a scope's base (`claude-plugins.json`) and local
  (`claude-plugins.local.json`) layers are partitioned for every marketplace
  and plugin mutation, merge field by field, and a `--local` declaration no
  longer leaks into the base layer on the first-run migration (FIX-02, D-MF-03).
- A project install that needs a user-scope marketplace adds it to the
  project scope with its own record and clone (D-MF-04); marketplace remove
  and info act per scope, project first (D-MF-05, D-MF-06).
- Product fixes found by scenarios: `update` re-reads a manifest added from
  outside `.claude-plugin/` (C-10), `owner/repo#ref` parses the ref
  (D-MF-07), a 401 on update names `git credential approve` for the host, and
  a rejected stored credential reads `<host> rejected the stored credential`.

**Closeout:** override close. The audit reads `tech_debt` with no blockers:
97/97 requirements, 14/14 phases verified (phases 1-7 and 9 re-verified at
HEAD after later phases made them stale), integration 9/9, flows 5/6 (no
file-kind `list` row). One pending todo acknowledged as deferred
(cucumber-rules trial on another repository). Known verification overrides:
0 newly acknowledged phases; 1 todo newly acknowledged, 17 items carried
forward.

**Carried:** WINDOWS #93, #94, #100-#109; BACKLOG ROWID-01 and SHORTREF-01;
16 open review info items in phases 01 and 06; CI proof of the git host and
the behavioral job's duration are read at PR time (D-08).

**Archive:** [roadmap](milestones/marketplace-features-ROADMAP.md),
[requirements](milestones/marketplace-features-REQUIREMENTS.md),
[audit](milestones/marketplace-features-MILESTONE-AUDIT.md), phase records
under [marketplace-features-phases](milestones/marketplace-features-phases/).

## json-output -- Mode-Keyed Presentation Strategies (Completed: 2026-10-11; merged to main 2026-10-11 as PR #251, squash `0e45ffd9`; released in npm 0.21.0)

**Phases completed:** 9 phases (1-9), 50 plans, 72 tasks; 36/36 requirements

**Delivered:** `/claude:plugin` output now comes from one of two presentation
strategies chosen by Pi's `ctx.mode`. Text serves `tui` and `print` with its
byte form unchanged. JSON serves `json` and `rpc` as versioned, schema-valid
`claude-plugin` session entries delivered through `pi.appendEntry`.

**Key accomplishments:**

- Every presentation decision (severity, summary line, reload hint, tally,
  `{requires ...}` markers, failure detail) is computed once, upstream of the
  renderers. Each command opens one notification run, which is its only
  soft-dependency probe. Per-verb render callbacks became a row-policy map of data.
- Every raw output surface (load warnings, usage errors and help,
  diagnostics, the hook warnings, the Device Flow prompt) is a typed model
  kind, so text is a pure formatter of the model.
- A versioned typebox wire schema covers all 19 payload kinds. It is
  generated, packaged, drift-tested, and validated against all 260 catalog
  examples. Credentials are redacted at every serialization site, including
  names and LLM tool text (PMOD-04).
- JSON and RPC consumers receive every command, load-time, and hook output
  as session entries. Each entry carries its origin, a canonical command
  identity, an invocation ID, and an explicit outcome, and this holds even
  when a command throws.
- Browse and new device-flow logins refuse clearly outside `tui`. A real
  headless Pi run at 0.87.1 and at the 0.86.1 peer floor proves the contract.
  A JSON reference documents every payload kind with working `jq` recipes.
- The text corpus (3,149 records) and `docs/output-catalog.md` stayed
  byte-identical through the whole milestone, apart from the user-approved
  ledgered exceptions and PMOD-04 redaction.

**Closeout:** override close. The re-audit after Phase 9 reads `tech_debt`
with no blockers: 36/36 requirements, 15/15 seams, and 8/8 flows. The
WINDOWS.md ledger reads 0 open. Phase 9 closed the last undecided audit
item, the LLM tool error text that bypassed redaction. Phases 1-7 keep
`passed` reports whose digests read `stale`, because later phases edited the
files those reports cover (decision 08 D-12). Phase 1 stays Nyquist-partial
by decision (08 D-11).
Known verification overrides: 2 newly acknowledged (DEP-07-03-01, carried as
BACKLOG DEPADV-01; DEF-08-04-01, upstream tooling), 17 carried forward from
prior closes (see STATE.md Deferred Items).

**Open user choice:** Pi 0.87.1 ignores the `isError: true` that the LLM
tools return on failure (Phase 9 D-03). Throwing a redacted Error instead
would set Pi's error flag.

**Archive:** `.planning/milestones/json-output-{ROADMAP,REQUIREMENTS,MILESTONE-AUDIT}.md`,
`json-output-phases/`, and `json-output-quick/`.

---

## mcp-4 -- MCP 4 (Completed: 2026-10-10; merged 2026-10-10 as PR #250, squash `94160614`; released as 0.20.0)

**Phases completed:** 8 phases (1-8), 73 plans, 176 tasks; 41/41 requirements.

**Driver:** Pi 1.0 shipped, and pi-mcp-adapter 5 reads plugin servers from its
own `mcp-adapter.json`. The goal was to make Pi 1.0 the baseline and deliver
plugin MCP servers through that file at Claude Code parity: Claude Code tool
names, tool search, variable expansion and live status, without adopting Pi's
built-in MCP. Phase numbering restarted at 1.

**Key accomplishments:**

- Pi 1.0, pi-subagents 0.74.0 and pi-mcp-adapter 5.2.0 (which fixes advisory GHSA-6qxp-vccf-f47h) are the floors. Only pi-mcp-adapter itself satisfies the MCP soft dependency, never Pi's built-in MCP, and the live canaries pass on Pi 1.0.
- Plugin MCP servers are written to the adapter's own `<scopeRoot>/mcp-adapter.json`. The file is read as JSONC the way the adapter reads it, refused rather than replaced when it does not parse, and checked for collisions across the adapter's nine config sources. A user's own per-server choices, such as `/mcp-adapter disable`, survive update, reinstall, disable and uninstall.
- The model sees plugin tools under Claude Code's exact names, `mcp__plugin_<plugin>_<server>__<tool>`, and loads them on demand through tool search. Claude Code's transport, timeout and OAuth fields are translated by a closed table, and a server that needs a feature the adapter cannot honor makes the plugin partially available.
- Variables expand by Claude Code's rules. Path variables and `${VAR:-default}` resolve at install time, plain `${VAR}` is left for the adapter at runtime with its second expansion escaped, and Claude's credential deny-list holds for `url` and `headers`. No environment value is written to disk; unset variables and withheld credentials show as warnings and in `info`.
- One `/reload` moves each installed plugin's old `mcp.json` entries into `mcp-adapter.json`, adding before removing. One notice lists the renames, what they cost the user, and any entry it had to leave in place with its remedy.
- `/claude:plugin info` shows each plugin MCP server's live state as the adapter reports it, or `status unknown`. `docs/mcp-compatibility.md` documents the names, the upgrade costs and 26 divergences, and an operator-run canary proves the whole path on a real Pi 1.0 with adapter 5.2.0.

**Closeout:** verified close. The first audit (2026-10-09) read `tech_debt`
with no blockers: open review findings in every phase, a fallow audit verdict
of `warn`, MCPOVR-01 and MCPROW-01 open in `BACKLOG.md`, and records that no
longer matched the code. Phase 8 cleared it in 21 plans. Every review ledger
now reads `open: 0`, the fallow audit reads `pass` with 0 introduced groups,
and every command reads state records by own key, so plugin and marketplace
names such as `constructor` and `__proto__` behave like any other name. Phases
1-7 were re-verified in scope against the final tree. The re-audit passed:
41/41 requirements, 8/8 phases, 12/12 integration seams, 6/6 flows; Nyquist
compliant on all 8 phases; `threats_open: 0`. One minor item, ROOTKEY-01 (a
misleading cause line for a root plugin name outside the dependency token
alphabet), is carried in `BACKLOG.md`.

**Release state:** PR #250 squash-merged to main on 2026-10-10 (`94160614`)
and shipped as npm 0.20.0 (tag `v0.20.0`, D-07-11). Phases 2 to 5 went out in
one release.

**Archive:** `.planning/milestones/mcp-4-{ROADMAP,REQUIREMENTS,MILESTONE-AUDIT}.md`;
phase and quick-task records are under `.planning/milestones/mcp-4-phases/` and
`.planning/milestones/mcp-4-quick/`.

---

## any-git-host -- Any Git Host (Completed: 2026-09-30; merged to main 2026-09-30 via PR #221; released in npm 0.20.0)

**Phases completed:** 3 phases (1-3), 11 plans, 29 tasks

**Driver:** PR #153 (jstillwa) surfaced three real defects. They were reimplemented
here rather than merged. The PR's two Codex-layout fallbacks
(`.agents/plugins/marketplace.json`, `.codex-plugin/plugin.json`) were left out:
the project keeps parity with Claude Code marketplaces, and Claude Code 2.1.274
reads neither path. PR #153 stays open with a comment explaining what landed.

**Key accomplishments:**

- A private https source on any git host clones with the credential already in the user's git credential helper. No hostname was added to the provider registry: every host without Device Flow takes the stored-credential path, and `github.com` / `gitlab.com` keep their Device Flow unchanged.
- A credential goes only to the host it was looked up for. `onAuth` cancels on a host mismatch, and `platform/git.ts` follows redirects itself, dropping credential headers on any hop that changes scheme, host or port (`simple-get` compared hostnames only).
- A `url` source clones at the URL the user typed, with exactly one network attempt per operation. `.git` is appended only where Claude Code appends it, and the cache identity is unchanged, so no warm clone cold-misses.
- `marketplace add` recovers from its own leftover clone after a crash or state rebuild. A foreign or non-git tree still refuses as `{stale clone}`, an unreadable one as `{permission denied}` or `{unreadable}`, and an unremovable one fails with the leak reported and no state entry.
- The marketplace autoupdate cascade authenticates plugin updates instead of cloning authless on every host (D-3-04).

**Closeout:** verified close. 10/10 requirements; all three phases re-verified
`passed` against the final tree after post-verification review fixes made them
stale; `threats_open: 0` on every phase. The audit first read `tech_debt` with
no blockers, for the open code-review findings in `BACKLOG.md` GHRED-01 (redirect
and auth-callback edges) and GHADD-01 (leftover-recognition cleanups). Quick task
260930-j4y closed both in PR #231, and Phases 2 and 3 were Nyquist-validated
there, so the audit now reads `passed` with all three phases compliant.

**Release state:** the code is on `main` (PR #221, `a0d3aef1`; review fixes in
PR #231). The latest tag, `v0.19.2`, was cut on 2026-09-24 and does not contain
it, so the next release cut from `main` is the first to carry it.

**Archive:** `.planning/milestones/ws-git-hosts-2026-10-01/milestones/any-git-host-{ROADMAP,REQUIREMENTS,MILESTONE-AUDIT}.md`
and `any-git-host-phases/` beside them; the workstream's own records and quick
tasks are in `.planning/milestones/ws-git-hosts-2026-10-01/`.

---

## v1.20 transitive-dependencies (Completed: 2026-09-24; merged to main 2026-10-01 via PR #198; released in npm 0.20.0)

**Delivered:** Dependency-aware install, load, enablement, update, uninstall,
and standalone pruning, with bare manifest support and explicit install
provenance.

**Phases completed:** 12 phases, 55 plans, 94 tasks; 45/45 requirements.

**Key accomplishments:**

- Bare and wrapped plugin manifests use the same precedence; `info` displays
  string and object dependency declarations, including version constraints.
- Install resolves declared dependencies transitively, records whether each
  plugin was requested directly, and rolls back a failed cascade.
- Reload checks missing, disabled, and out-of-range dependencies and installs
  missing ones; enable and disable respect dependent plugins.
- Path-source release tags and git-source tags support constrained installs
  and updates. New dependencies from another marketplace obey the root
  marketplace's allowlist.
- `uninstall --keep-data`, `uninstall --prune`, standalone `prune`, and
  `prune --dry-run` have documented, tested behavior.

**Closeout:** `override_closeout`; audit status `tech_debt`. All 12 phase
verifications passed, 5/5 integration seams and 4/4 user flows were supported,
and all 12 validation and security reports had no blocking gaps. The full
`npm run check` passed in a clean checkout: 7,760 unit tests, 63 integration
tests across 15 files, and 100% aggregate production coverage. The active
worktree's operator-owned `.planning/config.json` formatting change remains
unstaged and prevents its local chained check from reaching later gates.

**Known verification overrides:** 1 newly acknowledged, 17 carried forward
from a prior close (see STATE.md Deferred Items). The new item is a successful
live credential challenge against a private GitHub or GitLab repository in
Phase 3 UAT. The real-wire annotated-tag and 401 paths passed, but no
accessible private repository was supplied for the success path. The
operator deferred that check to later UAT. It passed on 2026-09-30 on the
stored-credential path that #221 opened to every host, and the UAT artifact
is now `complete`.

**Archive:** `.planning/milestones/v1.20-{ROADMAP,REQUIREMENTS,MILESTONE-AUDIT}.md`,
the closeout and upstream-parity handoffs in
`.planning/milestones/v1.20-HANDOFF{,-upstream-dependency-parity}.md`, and phase
records under `.planning/milestones/v1.20-phases/`.

---

## workflows-replay -- Workflow Bridge Replay onto main (Completed: 2026-09-21; merged to main 2026-09-24 via PR #205; released in npm 0.20.0)

**Phases completed:** 9 phases (109-117), 39 plans, 83 tasks

**Driver:** Phases 101-105 shipped the `workflows` bridge on the never-merged
`features/workflows-spike`, and main had since admitted `workflows` as an
*unsupported* kind (PR #154) and deleted the test architecture the spike was
written against (PR #167). A merge would have been re-deriving the wiring while
calling it a merge, so the bridge was replayed phase by phase onto main -- the
36 requirements, phase records and spike evidence carried over, the wiring and
every test rewritten -- and the three gaps the original bridge shipped with were
closed in the same milestone.

**Key accomplishments:**

- `workflows` inverted from `UNSUPPORTED_COMPONENT_KINDS` to both supported tuples, with every closed set, classifier arm, doc and locking test that #154 wrote turned with it; a plugin carrying workflows now resolves `installable`.
- The bridge re-landed against the owner-test convention with no test-only seams: one acorn parse decides a script's fate (command name from `meta.name`, nine non-admission causes, a determinism blocklist), naming is engine-parity gated, the three `$HOME`-derived roots and the `workflowArtifactPath` chokepoint are containment-checked, and prepare/commit/abort staging refuses an occupied target before its first rename and rolls back both ways.
- Every lifecycle verb owns its workflow envelopes: install's sixth ledger phase, cascade unstage across all four removal verbs, reinstall re-materialization, update's two-write inventory that can strand no executable code, enable and disable, the `info` and `list` read surfaces, and one `stale workflow command` reason token stamped by six verbs.
- The host engine became the third soft dependency -- `requires pi-dynamic-workflows` on every marker-bearing row, envelope bytes proven independent of the probe, marker coverage held by a gate rather than a grep -- and `docs/workflows-compatibility.md` writes down the contract of the one bridge that installs executable code.
- The three original gaps closed: an author whose script the engine will refuse learns which of six gates refuses it at install time, and nothing a gate reads can block; a plugin installed before the kind was admitted converges after one reload, exactly once, with `components now supported` saying why; and the degrade-or-die claim was measured against a real engine 3.10.1 -- which refuted the source read (a recoverable `agent()` failure resolves to `null`) -- with every document restated at the grade that holds.

**Closeout:** closed with no accepted debt -- 46/46 requirements, 9/9 phases
verified, threat-verified (`threats_open: 0`) and Nyquist-validated. All twelve
`[workflows-replay]` ledger entries are fixed or waived with named `BACKLOG.md`
carriers (VSTALE-01, WLREC-01, RLHINT-01, PCERR-01, WSTOR-01, WPIN-01). The
close-out itself fixed a held-lock reason token, a saved-directory symlink
asymmetry, and a ledger citation the #202 merge had renumbered out from under
phase 117.

**Release state:** the bridge is on `main` (PR #205, `5c652697`). The `v0.19.2`
tag was cut from a release branch that deliberately excluded it, so no `0.19.x`
release carries workflows. PR #216 merged that release branch back into `main`,
so the next release cut from `main` includes the bridge.

**Archive:** `.planning/milestones/ws-workflows-2026-09-27/milestones/workflows-replay-{ROADMAP,REQUIREMENTS,MILESTONE-AUDIT}.md`

---

## test-backlog -- Test Backlog (Shipped: 2026-09-18; merged to main 2026-09-20 as PR #202; in npm 0.19.0 - internal quality milestone)

**Phases completed:** 8 phases (1-8), 65 plans, 127 tasks

**Driver:** refine-unit-tests left ten authorized backlog and todo items behind:
repairs the tests needed, gates the project did not have, and records that
had gone stale. This milestone took all of them as one handoff, restarted the
phase numbering at 1, and closed each with a measured control rather than a
note. Every phase kept aggregate unit production coverage at exactly 100%.

**Key accomplishments:**

- The direct-coverage negative controls capture their child's stdout and stderr
  separately on Node 26 and reject a launch error, a wrong signal or a missing
  diagnostic instead of any nonzero exit. Three stale records (`E2EIMP-01`,
  `TESTQ-01`, `FLOW-07`) and one superseded one (`COV-01`) were reconciled from
  live evidence, not re-implemented.
- Three Sonar assertion rules run as errors over `tests/`, with exactly nine
  type-only owners exempt from `no-empty-test-file` and five explained
  strict-mock controls; the other 1,083 recommended-rule flags across 354 files
  carry measured dispositions instead of a wholesale preset.
- Agent collisions are settled through real discovery and staging: exact source
  names survive (`reviewer` and `acme-reviewer` stay distinct), update and
  reinstall migrate previously generated names, and the unreachable converter
  guard and its manufactured inputs are gone. All nineteen verbs reject unknown
  flags and surplus positionals before any orchestrator work, `--local` has one
  documented meaning on the three marketplace verbs, and the flag catalog and
  its drift gate cover both command families.
- Fallow runs in production dead-code mode. The 111-finding census drained to
  zero across 28 plans with zero identities added at any step, through
  conceptual ownership (`orchestrators/plugin/operations.ts`,
  `platform/git-auth-callbacks.ts`, `shared/path-containment.ts`) rather than
  helper modules, with exactly two one-line adjacent exceptions and a second
  `--no-production` cycle run so `tests/` and `scripts/` stay gated.
- **A gate for type members nothing reads,** a class typecheck, lint and fallow
  all missed on a planted `EdgeDeps` member. It resolves members by checker
  symbol, credits reads through directed value transfers, refuses unearned
  contract exemptions, and plants the offender into the real declaration to
  prove itself. The live population went 614 to 5; the five survivors are
  recorded decisions by exact coordinate, with no count, threshold or glob
  expressible. `lint:type-members` and its seven-control negative twin are in
  `npm run check` and pre-commit.
- Unit coverage converts to a validated Istanbul map from the same run that
  writes the LCOV: a vendored, licensed one-line repair of `ast-v8-to-istanbul`
  1.0.6 (the release omits a nested callback), exact UTF-16 coordinates with no
  clamping, a bijective AST correspondence check, and a manifest that refuses
  drift, partial workers and stale bundles. `coverage:risk` gates every
  production function at CRAP 30 from that bundle: 1865 functions, maximum
  20.00, none at or above 30. The 21 syntax-model deficits are explained one by
  one and the native 100% never moved.
- The close ran every gate fresh at HEAD as separate processes and recorded it:
  sixteen `check` members exit 0 (1290 s), e2e 14/14, direct all-pairs 239 with
  the two pinned shortfalls matched, 63825/63825 lines, 1890/1890 functions and
  9234/9234 branches recounted from the LCOV, and nothing loosened by diff.

**Closeout:** `override_closeout`. All eight phases read `status: passed` with
full scores (5/5, 4/4, 18/18, 7/7, 10/10, 2/2, 8/8, 7/7) and the milestone
audit found no blockers -- requirements 18/18, phases 8/8, integration 9/9
paths, flows 2/2 -- with status `tech_debt` for recorded comment drift,
info-level review findings, four `draft` validation files and a branch that
has never met CI. The override is on the same two counts as last time: every
phase reads `stale` in `init.manager` because its `covered_files` name
`STATE.md`, `ROADMAP.md` and `REQUIREMENTS.md`, and two artifacts were
acknowledged at close (the Phase 5 and Phase 6 deferred-item records). Known
verification overrides: 2 newly acknowledged, 16 carried forward from a prior
close (see STATE.md Deferred Items).

**Fixed at this close:** the issue-179 quick task reported `unknown` for the
same reason `260907-qqo` did at the last close: a frontmatter list item that
begins with a backtick stops GSD's line parser, so a complete summary reads as
having no status, and the acknowledge writer then replaces the whole
frontmatter with its marker. The summary was restored from git, the scalar
quoted, and the task now reads `complete` with no marker needed. The Phase 6
deferred-item table was converted to bullets with every cell preserved so the
writer could match it, as the last close prescribed.

**Known gaps (accepted):** the Phase 5 comment drift (six comments still name a
`Check` call the code no longer makes), nine info-level Phase 7 review findings,
and the carried-forward `IN-03` risk from refine-unit-tests (NFR-10 containment
on a prose-only injected contract). None is read by a gate.

**Shipped unmerged:** the branch was never pushed; 316 commits sit ahead of
`origin/main` with `origin/main` fully merged in. Every gate was measured
locally; the first CI run is on the pull request.

**Post-close (2026-09-20):** PR #202 is pushed and every check is green. Sonar
read 99.1% new-code coverage on the first run: 21 lines and 9 conditions that
no test executes, all defensive code the late review passes added
(`default: assertNever(...)` arms on switches that already list every union
member, `: String(error)` arms behind a `JSON.parse`-only `try`, a dead
`cause` assignment, two unreachable `else` logs) and then pinned in
`test-coverage-direct.pin.json`. A pin silences only the per-pair direct gate;
no local gate measures whole-suite coverage, and the "whole-suite hits" the
close counted at pinned lines were V8 stamping a lightly executed function's
count on every line in it. `@typescript-eslint/switch-exhaustiveness-check`
(`allowDefaultCaseForExhaustiveSwitch: false`) now guards exhaustiveness in
place of `assertNever`, which is gone with its 27 arms and 27 tripwire tests;
the three surviving pins closed by restructure, a direct TOCTOU test, and
removal of a tautological re-check and three unreachable catches. The pin file
is empty, the unit suite reads 100% lines, branches and functions, and Sonar
reads 100.0% (`cd2ac331`, `fd7d6bdd`). The changelog entry and the notify ADR
amendment landed in `a0015aa3`. The eleventh quick task (`260919-c5m`, merged
from main via PR #201) is archived here as well.

**Archive:** `.planning/milestones/test-backlog-{ROADMAP,REQUIREMENTS,MILESTONE-AUDIT}.md`,
phase directories under `test-backlog-phases/` and the eleven quick tasks under
`test-backlog-quick/`.

---

## refine-unit-tests -- Refine Unit Tests (Shipped: 2026-09-13; merged to main 2026-09-13 as PR #181; in npm 0.19.0 - internal quality milestone)

**Phases completed:** 9 phases (1-9), 213 plans, 412 tasks

**Driver:** v1.19 gave every production module an owner test. This milestone asked
whether those tests prove anything. It deliberately started from an evidence gate
rather than a fix list: Phase 1 revalidated the entire adversarial-review corpus
against the post-v1.19 tree, and later phases were allowed to proceed only on
premises that still reproduced. Several did not, and were closed as positively
stale rather than carried as debt.

**Key accomplishments:**

- The adversarial-review corpus was revalidated in full and routed to terminal
  dispositions: 2437 findings, none left awaiting triage -- 1525 to phases 2-8,
  523 closed evidence-only, 226 deferred to backlog, 163 to operator decision.
  The register was retired with the milestone once its seal was released.
- **Six gates were found reporting success without scanning anything.** Phase 7
  predicted the class and then found them live, including two cases returning
  early on `assert.ok(true, "... not yet authored")` and two loops that skipped
  every candidate with `if (!exists) continue;` -- a rename of
  `platform/git-credential.ts` would have greened the AUTH-09 gate over zero
  inspected bytes. This is the milestone's most transferable finding: a gate
  wants a test that plants the violation, not one that reads the config.
- Direct per-pair coverage replaced share-of-aggregate measurement, and the
  accepted shortfall set shrank from seven to two. The pin compares the whole
  reading string, so it fails on an improvement exactly as on a regression.
- Production defects the refined tests surfaced were fixed rather than pinned,
  and test-only module seams were replaced with injected collaborators, making
  the dependency part of each function's public interface instead of a hole
  punched through the module from a test.
- The window ledger was fully disposed -- open 0 / waived 13 / fixed 18 / total
  31 -- with each waive carrying a measured reason rather than a transcribed one.
  One entry turned out to be the stale artifact itself: the document it faulted
  had been corrected six days before the entry was written.
- SonarCloud reached zero open issues on the pull request, down from 38. Three
  `S107` functions were cut from 10, 8 and 8 parameters to 4 each,
  `@typescript-eslint/max-params` was committed at 7 so the rule is now
  falsifiable locally, and the long-inert `S3863` exclusion was fixed -- its
  `resourceKey` was resolved relative to `sonar.sources`, so the
  repo-root-relative pattern had matched nothing.

**Closeout:** `override_closeout`. All nine phases read `verification_status:
passed` with full scores (10/10, 3/3, 5/5, 4/4, 6/6, 5/5, 7/7, 8/8, 10/10) and the
milestone audit passed with no blockers -- requirements 30/30, phases 9/9,
integration 6/6. The override is on two counts. First, `init.manager` reports
eight of nine phases `stale`, which is a timestamp verdict rather than an outcome
verdict: their `covered_files` include `REQUIREMENTS.md`, `ROADMAP.md` and
`STATE.md`, which every later plan rewrites, so re-verifying re-stales them and
the loop never converges. Second, four open artifacts were acknowledged at close.
Known verification overrides: 4 newly acknowledged, 17 carried forward from a
prior close (see STATE.md Deferred Items). Two of the four were stale rather than
deferred and are recorded as resolved; the other two were promoted to the backlog
as `NEGCTL-01` and `E2EIMP-01` at the operator's direction.

**Fixed at this close:** v1.19's closeout disclosed that one item "could not be
suppressed - phase 25's deferred items live in a markdown table the acknowledge
writer cannot match." That limitation is now closed. The `audit-open` scanner can
READ a table-shaped deferred item but its `acknowledge` writer matches literal
bullet text, so such a row reports open forever. Phase 25's row was converted to
bullets with every cell preserved verbatim, and it acknowledged cleanly.

**Known gaps (accepted):** `IN-01`, `IN-03` and `IN-04` from the Phase 9 code
review stay open by choice. **`IN-03` carries real risk:** NFR-10 path containment
now rests on an injected collaborator honoring a prose-only contract that nothing
type-enforces. `NEGCTL-01` is latent rather than red only because CI pins Node 24.

**Shipped unmerged:** the milestone closed with PR #181 open by operator decision.
All nine checks pass, the SonarCloud quality gate reads `OK`, and the pull request
carries zero open issues of any rule.

**Post-close (2026-09-13):** PR #181 merged to main as squash `553513a5`.

**Archive:** `.planning/milestones/refine-unit-tests-{ROADMAP,REQUIREMENTS,MILESTONE-AUDIT}.md`,
with phase directories under `refine-unit-tests-phases/` and quick tasks under
`refine-unit-tests-quick/`. The close first swept all 43 `.planning/quick/`
directories into that bucket, including 29 that date from June to August. Those
29 were refiled under `v1.19-quick-tasks/`, which is where their dates put them.
`refine-unit-tests-quick/` now holds the 14 done inside this milestone's window.
---

## v1.19 Unit Test Refactor (Shipped: 2026-09-04; merged to main 2026-09-04 as PR #167; in npm 0.18.2 - internal quality milestone)

**Phases completed:** 10 phases (108-117), 220 plans, 317 tasks

**Driver:** Every production TypeScript module should have exactly one mirrored owner test that imports it directly, and each pair should reach complete direct coverage measured in isolation - not as a share of an aggregate run. The milestone started from a 204-module baseline with a HEAD triage of 59 passing, 83 coverage-short, 60 missing and 2 failing. Work moved outward from foundational contracts to the extension entry point, one production source-test pair per executable plan, with no verification-only, foundation-only or migration plans.

**Key accomplishments:**

- **Foundational contracts (Phases 108-110, 54 pairs):** domain, platform, shared and persistence/transaction modules gained owners asserting whole public values rather than shapes - typed errors by class and field, path containment by refusal, atomic writes by resulting bytes. The resolver pair added the `installable: true | false` discriminant while keeping the three-way `state` as secondary detail.
- **Bridges (Phases 111-112, 62 pairs):** the four non-hook component bridges and the whole hook runtime - routing, payloads, process, timers, lifecycle - moved onto direct owner tests with concern-local guarded fakes replacing generic adapter helpers. Hook partitions are pinned as closed sets in source order, so a new event kind cannot be added silently.
- **Orchestration (Phases 113-115, 57 pairs):** helpers, classifiers, planners and message producers, then the state-changing lifecycle workflows, then the multi-operation compositions - import, bootstrap, dependency and reconcile - each proven against exact public outcomes and notification bytes rather than against a summary line.
- **Edge surface and accepted shortfalls (Phase 116, 30 pairs):** the complete command surface kept its grammar, scope, completion, tool and notification behavior under direct owners. Seven modules were measured to fall exactly one branch short and could not be closed without a production rewrite - five compiler-forced by `noUncheckedIndexedAccess`, `Array.prototype.at()` or `useUnknownInCatchVariables`, two structurally unreachable. D-116-01a pins each by identity in its own pair and bans a coverage-exception pragma outright; all seven are filed as ledger entries 15-19, 21 and 22 and stay open by design.
- **Entry pair and repository gates (Phase 117, 12 plans):** `extensions/pi-claude-marketplace/index.ts` gained its mirrored owner at branches 15/15, functions 3/3, lines 161/161; `tests/helpers/` was dissolved entirely into the tiers that own each module; and the corresponding-test gate went from 7 violations to **zero across 204 pairs** - the first clean reading of the milestone. The phase changed no production file at all. It also named barrel-proxy ownership as its own gate verdict, added planting controls for previously uncontrolled coverage verdicts, and retained the 204-row all-pair result as a regenerable artifact (190 complete / 7 accepted shortfalls / 7 type-only).
- **The gates now actually run:** a two-iteration code review found that all five gate scripts were declared in `package.json` and invoked by nothing - the same configured-but-inert failure CONVENTIONS.md records for `import-x/no-cycle`. The three fast ones now run inside `npm run check`, and the two nine-minute sweeps have a documented cadence in `CONTRIBUTING.md` rather than a CI job that would be red every night while the seven shortfalls stand.

**Closeout:** override_closeout - all ten phases complete with `verification_status: passed`, 48/48 requirements satisfied, 5/5 integration seams wired, and all ten phases `nyquist_compliant: true` after four validation files were reconciled or reconstructed at close. Phase 117 carries one accepted operator override: `npm run test:coverage:direct:all` exits 1 on a clean tree because the gate refuses the first accepted D-116-01a shortfall, which is the amended D-117-20 working as designed; SC-4 and SUITE-05 predate that amendment and their literal "passes" clause is recorded as superseded. Final gates on both interpreters: `npm test` 5144 tests / 295 suites / 0 fail on Node v22.22.2 **and** v26.8.1, `test:integration` 31/31, typecheck / lint / fallow all clean. Known verification overrides: 17 newly acknowledged, 0 carried forward from a prior close (see STATE.md Deferred Items). An eighteenth could not be suppressed - phase 25's deferred items live in a markdown table the acknowledge writer cannot match - and is disclosed in STATE.md instead of being silently dropped.

---
## workflows-detection -- Workflow Detection (Shipped: 2026-08-29)

**Phases completed:** 1 phase (106), 4 plans, 8 tasks

**Driver:** Claude plugins can contain workflow components that Pi cannot run. The extension must detect those components, report them truthfully, and preserve the existing partial-install boundary.

**Key accomplishments:**

- Marketplace entries and plugin manifests accept an opaque `workflows` declaration. The strict and loose resolver paths also detect only the literal `<pluginRoot>/workflows/` directory, including the current `claude-security` and `code-modernization` layouts.
- Every workflow signal produces one deduplicated unsupported kind after structural validation. All reason-bearing surfaces use the shared classifier and render the exact `{workflows}` reason with the existing partial status grammar.
- A normal install rejects the plugin without mutation. An install with `--partial` stages only supported components and stores `workflows` in `compatibility.unsupported`.
- Workflow files remain source-only. The install ledger, five-key resource record, two-key reload discovery result, and runtime executor set have no workflow entry.

**Closeout:** `verified_closeout` -- 1/1 phase verified, 6/6 requirements complete, 5/5 integration seams wired, and 4/4 end-to-end flows complete. Nyquist coverage is compliant. Security closed all 9 threats. The terminal UI review scored 24/24. The final `npm run check` passed with 3,649 unit tests, 21 integration assertions, and no failures. The open-artifact audit found no items.

**Archive:** `.planning/milestones/ws-workflows-detection-2026-09-17/milestones/workflows-detection-{ROADMAP,REQUIREMENTS,MILESTONE-AUDIT}.md`

---

## workflows -- Claude workflows Component-Kind Bridge (Completed: 2026-08-16 on `features/workflows-spike`; never merged, superseded by workflows-replay)

**Phases completed:** 5 phases (101-105), 20 plans, 39 tasks

**Driver:** give the `workflows` component kind a real bridge rather than an
unsupported-kind verdict, so a plugin's workflow scripts become runnable Pi
workflow commands.

**Key accomplishments:**

- `workflows` admitted to both resolver tuples on the convention axis as well as the manifest axis, with a required `componentPaths.workflows` member and a `workflows:` line on `/claude:plugin info` under the byte-equality contract.
- A workflow script names its own command: acorn parses the source, `meta.name` is read off the AST, and `generatedWorkflowName` joins it to the plugin under both the RN-2 rules and the host engine's length and trim rules. Every non-admitted shape has its own verdict -- an unreadable name is skipped, a broken or nondeterministic script is refused by file with the real reason, and two scripts claiming one command name fail loudly.
- `cascadeUnstagePlugin` calls six bridges instead of five, so `uninstall`, `disable` and `marketplace remove --cascade` physically remove the workflow envelopes they used to orphan; `update` and `reinstall` gained the matching prepare/commit/abort and re-materialization paths.
- The host workflow engine became the third soft dependency, probed by its distinctive `workflow_control` tool and marked `requires pi-dynamic-workflows` on the install / update / reinstall / enable rows, while the envelopes are still written and the install still succeeds.

**Why it is recorded as unmerged:** main admitted `workflows` as an
*unsupported* kind (PR #154) and replaced the test architecture this branch was
written against (PR #167) before the spike could land. The requirements, phase
records and evidence were carried into `workflows-replay`, which re-landed the
bridge on main with the wiring and every test rewritten.

**Archive:** `.planning/milestones/ws-workflows-2026-09-27/milestones/workflows-{ROADMAP,REQUIREMENTS,MILESTONE-AUDIT}.md`

---

## defaults-enabled — defaultEnabled Manifest Field (Shipped: 2026-08-15)

**Phases completed:** 5 phases (101-105), 23 plans, 47 tasks

**Driver:** BACKLOG.md DFEN-01 — the `defaultEnabled` manifest field had no representation anywhere in the extension, so a plugin author could not ship a plugin that installs disabled. Claude Code honors the field at install and enable time; we honored it nowhere.

**Key accomplishments:**

- **Field and precedence (Phase 101):** `defaultEnabled` is accepted on both declaration sites from one shared schema line, and the "marketplace entry beats `plugin.json` beats `true`" rule is answered by a single module-private helper whose value is threaded by explicit parameter — so a forgotten wiring is a compile error rather than a silent `true` (DFEN-01..03).
- **Install write-through (Phase 102):** installing a plugin that resolves `false` records it disabled AND writes `enabled: false` into that scope's `claude-plugins.json`, materializing nothing. Writing through — rather than resolving the manifest at consume time — is what makes "a later release changing the field does not flip an existing user" fall out for free. A new closed-set token `installs disabled` names the author-declared cause at info severity (DFEN-04/05, OUT-01/04).
- **Nothing re-enables it (Phase 103):** the resulting state is a reconcile fixed point, and `update` / `reinstall` never re-apply the declaration. Scoped as characterization, the phase found three live defects instead: every verb that authors a config declaration on the user's behalf had been aiming its write with the caller's `--local` flag rather than with the declaration's location. They now share one selector (DFEN-06/07).
- **Pre-install visibility (Phase 104):** `list` and `info` say `{installs disabled}` before the install is run, sourced from the cached marketplace entry alone so the claim survives having no clone to read and fires no network call. Where only an unread `plugin.json` declares, both surfaces decline to claim rather than fetch (OUT-02/03/05).
- **The no-op proof and the contract (Phase 105):** a plugin declaring `true`, or declaring nothing, behaves byte-identically to pre-milestone across all six surfaces — proven by running them against the milestone base tree, not by reading. `docs/plugin-enablement.md` now states the shipped three-input precedence rule per surface and owns both divergences the milestone deliberately does not close (DFEN-08, DOC-01/02).

**What the process caught that planning missed:** two code reviews found real defects in work already marked verified. The read surfaces claimed `{installs disabled}` from the marketplace entry alone while `install` also gates on the user's config opinion — false on a reachable state, since a config saying `enabled: true` installs enabled. And the case scoped as `install` parity was actually testing DFEN-05 precedence, leaving one of DFEN-08's six surfaces untested. Both were fixed and mutation-verified.

**Known gaps (accepted):** `docs/plugin-enablement.md` has no automated gate — `docs/output-catalog.md` is the only byte-gated document in the repo. A plugin whose `plugin.json` declares `false` with a silent marketplace entry installs disabled with no prior warning from the read surfaces; that is the documented cost of keeping the read path offline (NFR-5). Full detail in `milestones/defaults-enabled-MILESTONE-AUDIT.md`.

**Quality:** `npm run check` green — 3552 tests pass, 0 fail, 1 pre-existing skip. All 15 requirements satisfied; all 5 phases verified by mutation; 0 cross-phase integration blockers.

## v1.18 Manifest-Independent Installed Plugin Info (Shipped: 2026-08-12, npm 0.14.0)

**Phases completed:** 6 phases (95-100), 29 plans, 64 tasks

**Driver:** An installed plugin should stay visible, inspectable and uninstallable after its entry disappears from a marketplace manifest the extension read successfully. It should also be recognized as disabled when the user disables it, which a partially-installed plugin had silently stopped being. Both are read-surface truths about a record the extension already holds — not new persisted state.

**Key accomplishments:**

- **Manifest-independent inventory (Phase 95):** `list` states `{not in manifest}` on installed and degraded rows whose marketplace no longer declares them, and never states it about a manifest it failed to read. The claim authority is a `ManifestLookup` discriminated value that keeps "read failed" distinguishable from "read fine, entry missing", and the LLM tool surface forwards reasons on all four installed-family arms (INV-01..05, BOUND-03).
- **Record-backed info (Phase 96):** `info` falls through to the installation record when a valid manifest lacks the entry, reconstructing the component inventory locally and reading hooks from a new additive `hookEntries` record key written by install / update / reinstall — the materialized-file read surviving as the legacy fallback. When it cannot read them the `hooks:` line disappears in favor of a closed-set reason, so silence never passes for a verified absence. D-96-02 settles that a cross-scope folded row reads its own record's manifest (INFO-09..12, BOUND-01/02).
- **Disabled-state repair (Phase 97):** four independently-drifting copies of `installable && !enabled` collapsed into one `persistence/state-io.ts` predicate reading only `enabled`, under a whole-tree drift gate that also catches the destructured, bracket-access and `Boolean()`-coercion spellings. The conjunct had become load-bearing in the wrong direction — once a partial install always persisted `installable: false`, the guard excluded exactly one reachable shape and reported no error, so five surfaces took a silently wrong branch. `enable` now re-materializes a partial through the partially-available ledger arm, backfill is a fixed point for disabled records, and the update short-circuit derives its persisted availability discriminant (ENBL-05..09).
- **Lifecycle and contract (Phase 98):** uninstall pinned across all five resource kinds after manifest removal, `(skipped) {not in manifest}` pinned on all three update enumeration targets plus both halves of the autoupdate cascade, and one architecture test now holds every structural clause of the no-expansion promise — four closed sets by enumeration equality, seven glyph code points with an eighth-glyph tripwire, the record's key set, the schema-version union, and the network clause. Catalog, PRD and design doc reconciled against what shipped (LIFE-04..06, COMPAT-01, DOC-08).
- **Post-audit debt closure (Phase 99):** the question "does this manifest declare this plugin" is now asked in one place and answered identically on every rendering surface, with a source walk standing between the tree and a fourth copy. A disabled record repairs its source and availability discriminant when they move under an unchanged version. The coverage residual was re-measured against the tree the milestone actually left rather than the year-old table, and the seven arms the measurement named as reachable now assert what the failure left behind, not that the line ran.
- **Disabled-plugin information retention (Phase 100):** added 2026-08-11 by operator decision rather than opening v1.19. Disable keeps the record's inventory and drops only artifacts, so a disabled plugin keeps describing itself on both surfaces. That retired ENBL-04's empty-resources marker as a disabled signal, which forced the two guards that had read emptiness as intent — hook-routing suppression and the enable-path self-conflict exclusion — onto the explicit `enabled` boolean in the same change. Closed on live human UAT against Pi 0.84.1, 3/3, zero issues (ENBL-18).

**Closeout:** verified_closeout — all six phases complete with `verification_status: passed`; milestone audit passed 32/32 requirements, 6/6 phases, 5/5 integration seams, 3/3 flows, `threats_open: 0`. The eight items the pre-close artifact audit flagged were **resolved rather than acknowledged**: four were scanner-unclassifiable bookkeeping (the debug knowledge base counted as an open session; a UAT reading `passed` instead of the terminal `complete`; two quick-task summaries missing `status:`), two were promoted into `BACKLOG.md` (SEED-001 → the RSTA/FTCH remote-status + fetch-verb set; the coverage todo → COV-01), and the Phase 95 deferred pair was genuinely fixed — upgrading the global `pi-subagents` peer 0.24.3 → 0.47.1 took `npm run test:integration` from 16/18 to 18/18 with no source change, confirming the environment diagnosis. No deferred items carried.

---

## v1.17 env-parity (Shipped: 2026-08-05, npm 0.13.0)

**Phases completed:** 5 phases (90-94), 9 plans, 23 tasks

**Driver:** Installed Claude plugins should see the same environment variables, delivered the same way, as under Claude Code — runtime env injection for session-scoped values, install-time textual substitution for install-stable per-plugin values — across all five component surfaces (skills, commands, agents, hooks, MCP servers). Ground truth verified against the Claude Code v2.1.212 binary and a live session env, not docs alone.

**Key accomplishments:**

- **Session env init (Phase 90):** at `session_start` the extension sets `CLAUDECODE=1`, `CLAUDE_CODE_SESSION_ID=<Pi session id>`, and the pi-only `CLAUDE_SESSION_ID` alias on Pi's live `process.env` (tracking the active session across switch/`/reload`), and appends each installed enabled plugin's `<pluginRoot>/bin` to `PATH` via the `PI_CLAUDE_MARKETPLACE_PATH` env-var ledger — appended not prepended, deduplicated, idempotent, recomputed from install state (PENV-01). Gap-closure riders: `bin` reclassified install-by-default (D-90-06, Claude Code 2.1.212 parity) with the new `{unsupported component}` reason token (D-90-05, REASONS 37→38), and install's reason classifier made arm-aware so a structurally-unavailable plugin renders `{unsupported source}` byte-identically across install/list/info (SURF-01).
- **Hook env parity (Phase 91):** both hook spawn lanes — `prepareEnv` (`bridges/hooks/dispatch-exec.ts`) and its deliberate hand-mirror `prepareAsyncEnv` (`bridges/hooks/async-rewake/registry.ts`) — deliver the three session keys from the snapshotted `transCtx.sessionId` via a shared `claudeSessionEnvFor` producer, joining the existing four `CLAUDE_*` vars, pinned together by a behavioral drift-guard test (HENV-01/02).
- **MCP staging parity (Phase 92):** `stampServers` no longer writes entries verbatim — the new deep-substitution engine (`bridges/mcp/substitute.ts`) replaces `${CLAUDE_PLUGIN_ROOT}`/`${CLAUDE_PLUGIN_DATA}`/(project-scope) `${CLAUDE_PROJECT_DIR}` throughout each server's `command`/`args`/`env` and injects `CLAUDE_PLUGIN_ROOT`/`CLAUDE_PLUGIN_DATA` (+ project-scope `CLAUDE_PROJECT_DIR`) into each stdio server's `env` with declared-keys-win precedence, `__proto__`-hardened via `safeSet` at all four parsed-key sinks; re-derived on every `update`/`reinstall` re-stage so a plugin-root change never leaves stale paths in `mcp.json` (MENV-01..04).
- **Substitution completion (Phase 93):** `substituteClaudeVars` now resolves four variables in one alternation pass — `${CLAUDE_SKILL_DIR}` to the skill's installed dir and project-scope `${CLAUDE_PROJECT_DIR}` to the install cwd, threaded from all three orchestrators into every skills/commands/agents stage input — while user-scope `${CLAUDE_PROJECT_DIR}` passes through untouched as a documented divergence (SUB-01/02).
- **Environment-variable docs (Phase 94):** NEW authoritative `docs/env-vars.md` — the per-variable × per-surface matrix (Claude Code ground truth vs Pi delivery, S/E/—/✗ legend), the two-mechanism model, the six carrier divergences including the verified pi-mcp-adapter `resolveEnv` spread-then-override `process.env`-inheritance finding, and the not-delivered set — with the `docs/hooks-compatibility.md` env table reconciled against it under an explicit authority line (DOC-06/07).

**Closeout:** override_closeout — 6 open artifacts acknowledged and deferred (5 pre-existing items re-acknowledged unchanged from the v1.14/v1.16 closes plus the concluded diagnose-only `async-rewake-lane-inert` debug session; see STATE.md Deferred Items); milestone audit passed 14/14 requirements, 9/9 integration seams, 5/5 E2E flows.

---

## v1.16 stop-hooks (Shipped: 2026-07-31, npm 0.12.0)

**Phases completed:** 3 phases (87-89), 11 plans, 22 tasks

**Driver:** GitHub issue #103 — Claude plugins hooking `Stop` (ralph-wiggum, hookify, and third-party completion-gating hooks) silently never ran under Pi; retires the PAYL-V2-04 + PAYL-V2-06 deferrals from v1.13.

**Key accomplishments:**

- `Stop` and `StopFailure` are promoted into the supported bucket-A set (`BUCKET_A_EVENTS` 8→10) with per-event matcher dispositions — `Stop` takes the `null` no-matcher sentinel (a non-empty matcher is a reported `no-matcher-support` drop, never silent), `StopFailure` the closed 10-value error-type set — and the `@earendil-works/pi-coding-agent` peer floor rises declaratively to `>=0.80.5`. `ralph-wiggum` and `hookify` flip to fully available (first-party 12/13).
- One `agent_settled` subscriber owns both events: it reads the last assistant message cached from `agent_end.messages` under the bridge's epoch hygiene and gates on its `stopReason` — `stop` → Stop, `error`/`length` → StopFailure, `aborted` → neither — firing exactly once per logical completion (after auto-retry/compaction/queued-continuation drain).
- `Stop` delivers the full hook-observable decision-control contract: `{"decision":"block"}` (or exit-2) re-enters via `sendMessage(followUp+triggerTurn)` with the reason model-visible but display-suppressed, `additionalContext`-without-block continues, and aggregate `continue:false` takes precedence; loop protections hold a per-session `stop_hook_active` flag and an 8-consecutive-re-entry override cap shared across both re-entry lanes (D-88-08) with a one-shot warning. Proven end-to-end by a live-Pi canary on 0.80.10 plus 85 targeted mocked tests; the one documented divergence is the non-hook-observable turn-boundary timing shift.
- `StopFailure` rides the same dispatcher observation-only (output and exit code ignored) with an `errorMessage`-only substring classifier into the closed 10-value vocabulary (`length` → `max_output_tokens` deterministic, `unknown` in-vocabulary fallback).
- The hooks documentation is reconciled with shipped behavior: `docs/hooks-compatibility.md` flips both rows to supported (timing-shift subsection, StopFailure matcher row, four-arm partial-partition install-time disposition, milestone-version framing stripped), and `docs/research/claude-hooks-vs-pi-events.md` is corrected in place (`agent_settled` inventory row, `stopReason` contract, issue-103 authority pointers) with the still-accurate historical feasibility analysis preserved.

**Closeout:** override_closeout — 5 pre-existing deferred artifacts re-acknowledged (see STATE.md Deferred Items); milestone audit passed 15/15 requirements, all integration seams wired.

---

## v1.15 frontmatter-compliance (0.11.1, Shipped: 2026-07-27)

**Phases completed:** 1 phases (86), 5 plans, 9 tasks

**Driver:** GitHub issue #101 — a plugin skill/command whose YAML frontmatter Pi could not parse failed the whole install.

**Key accomplishments:**

- A skill or command whose YAML frontmatter cannot be parsed now degrades gracefully instead of failing the install: an unparseable skill is synthesized into a known-good `disable-model-invocation` block (body verbatim, still invocable by name and never auto-invoked) and an unparseable command has its malformed block stripped so Pi falls back to name-from-filename + description-from-first-body-line — the degraded plugin still installs, its row carrying a `{malformed skill}` / `{malformed command}` marker at warning severity (mirroring Claude Code's observable behavior). Lone-CR sources and a body that opens with a second malformed block degrade the same way.
- Both bridges parse source frontmatter with Pi's own `parseFrontmatter` before rewrite (attribution ground truth + degrade trigger) and re-parse the staged bytes as a Pi-acceptability backstop; the ~99% of already-valid components are written byte-for-byte unchanged, and the written skill `name` is verified against the parsed value so a folded or multi-line source scalar can never silently produce a wrong-named skill.
- Generated skill descriptions are augmented for Pi's skill listing: an absent or empty `description` is filled from the first genuine body paragraph, a `when_to_use` field is folded in, and the combined text is capped at 1,536 characters — with path variables (`${CLAUDE_PLUGIN_ROOT}` / `${CLAUDE_PLUGIN_DATA}`) substituted before the value is quoted, so a Windows-style path can no longer break the emitted frontmatter.
- The new failure class is surfaced end to end: the closed `REASONS` catalog gains per-kind `malformed skill` / `malformed command` tokens (35→37, byte-stable), and the reconcile install cascade renders them at warning severity with the per-component parse detail redacted to its basename (WARN-01).

---

## v1.14 mcp-string-refs (Shipped: 2026-07-23)

**Phases completed:** 1 phases, 2 plans, 4 tasks

**Key accomplishments:**

- Strict resolver now accepts a `./`-relative string `mcpServers` reference to a wrapped `.mcp.json` and installs it at byte-for-byte parity with the inline object form, degrading a broken reference to a single `(unavailable)` plugin without ever failing the whole marketplace load.
- A broken `mcpServers` string reference now renders the truthful failure-class `{malformed mcp}` token on the `(unavailable)` row: the resolver's `malformed mcp reference:` notes narrow to `["malformed mcp"]` while the inline `malformed mcpServers` note is untouched and still narrows to `["unsupported source"]`.

---

## agent-skill-preloads Agent Skill Preload Fidelity (0.10.0, Shipped: 2026-07-19)

**Phases completed:** 4 phases (82, 83, 83.1, 84), 13 plans

**Driver:** GitHub issue #86 — generated Pi agents dropped required Claude skill preloads.

**Key accomplishments:**

- A converted Claude plugin agent that declares `skills:` preloads now works self-sufficiently in a fresh Pi subagent session: the block-list `skills:` form parses, plugin-qualified names map, the `Skill` tool converts faithfully, and the child LLM is told which referenced skills are already in its context — while agents the fix does not touch stay byte-identical (AGSK-01..05).
- After the phase-83 live UAT surfaced that Pi's `--no-skills` does not gate extension-contributed skills, AGSK-03/04/05 were amended and Phase 83.1 delivered the corrected behavior (silent `Skill` conversion, unified legend state).
- Every generated agent now emits an agent-local `skillPath` field and moves conversion provenance out of a body comment into frontmatter (#92), completing end-to-end skill availability.

---

## url-source URL Sources & Git-Source Fetch (Shipped: 2026-07-18)

**Phases completed:** 4 phases, 20 plans, 49 tasks (url-source archives), plus the fetch-plugin milestone folded into this entry (phases 79.1, 80, 81 -- recovered from the pre-squash development history and archived under `fetch-plugin-*`); scope is summarized in the accomplishments below. Both milestones shipped together as npm 0.9.0.

**Key accomplishments:**

- Generic https:// sources now parse to a .git-canonical UrlSource, github.com URLs (string + object form) normalize to github kind, owner/repo@ref folds to github+ref, the samePlannedSource url arm is live and ref-aware, and the closed-set gains a truthful `authentication required` REASONS token.
- The three marketplace lifecycle orchestrators now handle `url`-kind sources: `add` clones `source.url` verbatim with no auth via a shared clone-into-guard helper, `classifyAddError` maps a 401/403 HttpError to `authentication required`, `update` re-fetches via the origin remote with atomic-swap parity and no auth, and `remove` deletes the url clone dir so re-add never hits `{stale clone}`.
- `marketplace info` now renders url sources as `url: <url>[#ref]` with `last_updated:` for git-backed kinds (never `path:`), a persisted url record loads correctly, and `import` maps both the flat legacy and nested upstream `extraKnownMarketplaces` shapes.
- Source-addressed `<12hex(sha256(url))>-<sha12>` cache-key helper, the `sha-<12hex>` git-source version convention with its `#<7hex>` list-surface render, the `plugin-clones/` NFR-10 path chokepoint, and the additive-optional `resolvedSha` state field — the dependency roots every later Phase 77 plan consumes.
- The resolver now classifies url / git-subdir / github-object plugin sources as installable by delegating clone-vs-probe to an injected `resolveGitPluginRoot` callback, staying network-free for list/info while anchoring git-subdir containment to the clone root (NFR-7 preserved via a materialized-only result arm).
- `materializePluginClone` clones a git plugin source at its pinned/resolved sha into the source-addressed `plugin-clones/<key>/` cache via staging + atomic rename, deduped by url+sha with an offline warm-cache short-circuit and a concurrent-install-tolerant rename; `resolvePluginPin` canonicalizes the clone url and resolves the pin sha-over-ref (unpinned HEAD via the new `resolveRemoteRef` GitOps primitive).
- `install.ts` now installs a `url` / `git-subdir` / `github`-object plugin end to end: it injects a clone-materializing `resolveGitPluginRoot` callback (Plan 02 seam) that runs the Plan 03 clone-cache seam, captures the resolved 40-hex sha as a side-channel, records `version: sha-<12hex>` (D-77-01) and the full `resolvedSha` (D-77-02), enforces git-subdir clone-root containment, and keeps zero git surface so the `no-orchestrator-network` gate stays green.
- fs-only `garbageCollectPluginClones` that derives live clone keys from surviving git-source state records (derive-not-persist) and deletes unreferenced `plugin-clones/<key>` dirs through the containment chokepoint, with ENOENT no-op and leak-swallow semantics.
- Uninstalled git-source plugins (url / git-subdir / github) now render `(available)` on `list` and `info` via a manifest short-circuit, and installed plugins with a cold clone cache degrade to plain `(upgradable)`/`(installed)` through an fs-only presence probe — all without cloning or touching the network.
- Post-commit `garbageCollectPluginClones(locations)` call in uninstall.ts that reclaims a git-source plugin's cached clone once its last referencer is removed, leaves a shared clone intact while another installed plugin references it, and never fails the user-visible uninstall on a GC leak.
- `update` now detects git-source sha changes (pinned manifest sha + unpinned re-resolved HEAD), materializes the new clone before the 3-phase swap, records the new resolvedSha, GCs the unreferenced old clone post-commit, and fails clean on a vanished repo -- with the version arrow already rendering `v#<7hex> → v#<7hex>`.
- Standalone marketplace remove and plugin uninstall now sweep the declarative config across BOTH claude-plugins.json and claude-plugins.local.json, so an orphaned sibling-layer declaration can no longer persist as a perpetual reconcile dangling-reference.
- The reconcile dangling-reference diagnostic now renders `{dangling reference}` instead of the reused `{source mismatch}` token, naming the real problem — an orphaned plugin declaration whose marketplace is undeclared — on both the marketplace row and the plugin child.
- Extracted list.ts's git-source short-circuit and warm-cache presence probe into a shared fs-only module, wired it into the completion bucketizer, and bumped the plugin-index cache schema — so install completion now offers not-installed git-source plugins as (available) at parity with list.
- Post-commit `garbageCollectPluginClones(locations)` call in `marketplace/remove.ts` that reclaims a git-source plugin's cached clone once the last marketplace referencing it is removed, at parity with the uninstall/update GC placement, without ever failing the user-visible remove and without adding any git surface.
- GitAuthProvider registry (host->descriptor lookup) with the RFC-8628 Device Flow engine parameterized by an optional provider descriptor that defaults to GITHUB_PROVIDER, keeping github.com behavior byte-identical.
- Registry-driven `buildAuthForHost` replaces the two inline `host="github.com"` Device Flow blocks in marketplace add/update, threads optional auth into `resolveRemoteRef`, and delivers the no-provider fail-clean contract -- with the D-79-03 cause line scoped (by user checkpoint decision) to the update path's cause-carrying child row.
- The plugin install / update / reinstall clone paths thread a host-keyed `GitAuthBundle` (from Plan 02's `buildAuthForHost`) through the clone-cache seam: private git-source plugins authenticate on provider hosts, public / no-provider hosts clone authless, no-provider clones fail clean with the bare `authentication required` row, and a command-scope once-per-host memo caps the flow -- all while `install.ts` / `reinstall.ts` stay off the platform-git gate.
- Honest remote status (fetch-plugin milestone): a not-installed git-source plugin with no local clone renders `(remote)` (`◌`) instead of over-claiming `(available)`, and `list --remote` filters that bucket; where a clone is already warm, `list` and `info` resolve components fs-only with no network touch. The disabled glyph moves from `◌` to `◍` to free `◌` for remote.
- New `fetch` verb (fetch-plugin milestone): `fetch <plugin>@<marketplace>` (or `@<marketplace>`, or bare `fetch` for everything) warms git-source clone caches ahead of install, and `info --fetch` fetches-then-resolves in one step. Fetched-but-uninstalled clones stay GC-sweepable and self-heal back to `(remote)`; a per-plugin fetch failure renders a `(failed)` row with an actionable reason and never aborts the sweep, and a corrupt marketplace manifest degrades to a per-marketplace failed block instead of aborting the command.
- Release-review hardening from the five-agent 0.9.0 branch review: fetch failure rows stamp error severity; a declined or expired Device Flow classifies as `authentication required` instead of `source missing`; `info --fetch` surfaces a failed fetch on installed plugins instead of degrading silently; a corrupt mirror clone degrades that one plugin instead of blanking its marketplace's tab completions; manifest shas validate as 40-hex at the parser; and a per-verb CLI flag catalog is the single source of truth for argv parsing and completion surfaces, pinned by an architecture guard.
- Same-repo mirror seeding (quick 260718-v2a/x2o): a git-source plugin whose canonical clone URL is the marketplace's own repository is seeded from the local checkout at `marketplace add` time (git-URL marketplaces via their source record; path marketplaces via an fs-only read of the checkout's origin remote), so it shows installable right after add with zero network; the seeded mirror's origin is the real remote URL, pinned shas seed only when locally reachable, and seeded clones participate in normal GC.

---

## force-install Force Install (Shipped: 2026-07-02)

**Phases completed:** 12 phases, 33 plans, 71 tasks

**Key accomplishments:**

- Replaced the resolver's binary `installable: true | false` union with a three-way `state: installable | unsupported | unavailable` discriminant, splitting the decision into structural-defect vs unsupported-component signals (structural precedence) and adding the `requireForceInstallable` gate, with NFR-7 refined so `pluginRoot` is compile-unreadable on the minimal `unavailable` arm.
- Introduced the single shared render-time helper `narrowUnsupportedKinds` that derives per-kind unsupported markers from the resolver's typed `unsupported[]` component-kind list (lspServers -> lsp, else unsupported source), and routed `list`, `info`, and the `install` error surface through it so a given unsupported plugin renders byte-identical markers across all three surfaces by construction (D-64-02, RSTATE-05), while structural reasons stay on the `narrowResolverNotes` notes path for the `unavailable` arm.
- 1. [Rule 3 - Blocking] Widened `discoverGeneratedNames` param to `MaterializablePlugin`
- 1. [Rule 3 - Blocking] Added the paired output-catalog.md doc annotation for the new catalog state
- 1. [Rule 2 - Missing critical functionality] isReconcilePlanListEmpty must treat immediate-only marketplace actions as non-pending
- Added the force-installed (◉) and force-upgradable (●) realized plugin statuses, the will-force-install render modifier, and threaded both through every assertNever-forced render/projection/glyph/stamp site, landing the closed-set tripwire bumps + catalog rows + byte fixtures in one green lockstep commit.
- Implemented the single shared force-state deriver in `installedRowMessage`: force-installed is read live (read-only) from the persisted `record.compatibility.unsupported` and checked FIRST, then the clean-record upgradable branch splits on a no-network `resolveStrict` of the candidate manifest entry (unsupported -> force-upgradable, else upgradable), so FSTAT-03 auto-return falls out for free with no persisted flag, no migration, and no state write.
- Threaded the derived force signal into the detail and success surfaces: `info` reports `(force-installed)` with the `narrowUnsupportedKinds` dropped-component detail for an installed plugin re-resolving `unsupported`, and the `install --force` / `update --force` SUCCESS cascade row reads `(force-installed)` (info severity, reload-hint via TRANSITION_STATUS_LIST membership) when the live resolved state is `unsupported`, falling back to `(installed)` / `(updated)` for a fully-supported operation (FSTAT-03 -- no lingering force state).
- The reconcile pending surface now stamps a force modifier on the will-install row -- rendering `(will force install)` -- when the planned install candidate resolves `unsupported` via a no-network `resolveStrict`, while structurally asserting that no `will force update` row is ever produced (the plan has no update bucket).
- reinstall is now a pure repair primitive: overwrite of collisions and foreign content is unconditional, and `reinstall --force` errors as an UNKNOWN flag at the handler, usage string, router help, and completion provider.
- `list --unsupported` now selects not-installed plugins that resolve `unsupported` (keyed on an internal resolver-state bucket so the row keeps its `(unavailable)` byte form), `--installed` spans the full installed inventory including the derived force states, and `--unavailable` narrows to structural-unavailable only -- a clean four-way partition with no `--upgradable` filter and no rendered byte change.
- One shared pure per-entry classifier (`plugin-state-classifier.ts`) is now the single source of plugin-state classification for BOTH `list` and the completion bucketizer (D-67-02); the completion plugin-index cache carries the finer 7-status set (schema v2, auto-evicting), the bucketizer emits those statuses with no network access (NFR-5) and no provider-local reclassification, and a parity drift-guard pins the two surfaces together -- list rendering and no-`--force` completion stay byte-identical.
- With `--force` preceding the plugin positional, install completion now offers the force-installable candidates (`available` + `unsupported`) and update completion offers the force-upgrade candidates (`upgradable` + `force-upgradable`) -- `unavailable` excluded in both -- sourced from the finer 67-03 cache statuses via the shared classifier (no provider-local reclassification); without `--force` the candidate sets are byte-identical to today; `--force` is also a flag completion for install/update (not reinstall) and is registered as a boolean flag for positional extraction, fixing the `install --force <TAB>` -> null bug.
- Checked-in EXTENSION_VERSION constant (drift-guarded against package.json) plus an optional lastReconciledExtensionVersion stamp on STATE_SCHEMA, threaded through loadState normalization so the load-time backfill gate has both persisted inputs it needs.
- Reinstall now resolves the installable|unsupported union through requireForceInstallable and persists the real compatibility set, unblocking backfill re-materialization of force-installed plugins.
- Backfill promotions now have a typed `plugin-backfilled` outcome arm whose re-resolved `installable` boolean projects into an `(installed)` row when fully promoted or a `(force-installed)` row when partially re-materialized, folded into the single load-time applied cascade.
- A force-installed plugin's previously-skipped components now re-materialize automatically at load once the extension supports them: applyReconcile gates a cache-only scan on the lastReconciledExtensionVersion stamp, re-materializes each force-installed plugin whose supported set grew via the force-capable reinstall primitive, folds the promotions into the single reconcile cascade, and stamps the running version whenever the gate opened.
- The no-force install failure now points at `--force` exactly on the force-degradable `unsupported` arm via a typed `forceable` discriminant threaded from the resolver throw to the rendered row, while the structural `unavailable` arm stays byte-frozen.
- An otherwise-successful install/update whose declared soft-dep companion is unloaded now stamps warning (SEV-01), and a force-upgradable `no longer installable` decline follows invocation cardinality -- targeted warning, bulk info (SEV-04) -- both as producer-side desired-state stamps on the existing caller-stamped notification model.
- The marketplace autoupdate cascade now TAKES the force path automatically -- a force-upgradable plugin degrades in place and renders `(force-installed) {dropped kinds}` instead of a misleading `(skipped) {no longer installable}` -- and the row severity follows the persisted prior state: warning when it newly degrades a clean plugin, info when re-degrading an already force-installed one.
- The load-time backfill `(force-installed)` reconcile row now carries a factual `{reasons}` brace -- the re-resolved dropped-component kinds threaded onto `PluginBackfilledOutcome` and composed through the SAME shared `narrowUnsupportedKinds` seam install/list/info use -- so a re-materialized-but-still-degraded plugin renders `(force-installed) {lsp}` instead of a bare `(force-installed)`; a backfill with no dropped kinds stays brace-less (byte-identical to today), and the benign promotion stays info.
- Structural no-`--force` install failures now stamp `severity:error` (leading summary line fires) with no `--force` hint, completing the SEV-02 residual deferred by Phase 69; catalog/style-guide reconciled and catalog-UAT GREEN.
- PRD reconciled to the shipped force feature set -- `--force` install/update, the three-way resolver state (installable | unsupported | unavailable), the force-installed/force-upgradable derived tokens and rules, the frozen `--force` hint trailer, and the WR-01 autoupdate companion-warning scoping -- with the dropped-scope force out-of-scope bullet fully excised.
- Dropped the "placeholder" framing
- Converted the hooks supportability gate from reject-all to an accumulating `partitionHooks` that returns the supported `HooksConfig` strict subset plus a `dropped` enumeration at event + matcher-group + handler granularity, with `parseHooksConfig` threading the filtered subset while structural defects stay `{ok:false}`.
- Split `applyHooksConfig`'s single "hooks failed -> dirty -> unavailable" verdict into three outcomes -- structural defect stays `unavailable`, a parseable config with supportability drops routes to `partial.unsupported` + `droppedHooks` (force-degradable `unsupported`), and the kept non-empty subset still materializes -- so partial-hook plugins become force-installable while structural precedence is preserved.
- The `hooks` kind now renders the single aggregate `{unsupported hooks}` list marker through the shared `narrowUnsupportedKinds` helper (closed set stays 32), and `/claude:plugin info` enumerates each dropped handler as `event(matcher) (unsupported)` on the strict reader path, resolving the lenient->strict reader flip for now-resolving partial-hook plugins.
- Locked the byte-exact partial-hook output contract and proved the security-relevant PHOOK-04 strict-subset property: an `install --force` on a partial-hook plugin stages a `hooks.json` with every dropped event / matcher group absent while the supported group survives; without `--force` it blocks at error severity with the `--force` hint (SEV-02), and the `--force` degrade renders at info as `(force-installed) {unsupported hooks}` with no summary line (SEV-01 / D-71-06) -- all with no severity-layer or bridge source change.
- De-collapsed the resolver `unsupported` arm at the list/info render points so a not-installed, force-installable plugin renders a distinct `⊖ (unsupported)` row (new `ICON_UNSUPPORTED` glyph + `PluginUnsupportedMessage` variant), while structural failures keep `⊘ (unavailable)` — closing the D-64-01 deferral with filter buckets untouched.
- Extended the Phase-72 resolver-state-driven render token to the install-failure (⊖ unsupported) and manual update-decline (● force-upgradable) surfaces, repaired the info.ts non-resolvable latent divergence, and replaced the misleading `{no longer installable}` update-decline reason with a list-consistent degrade reason pointing at `--force`.
- Bulk `update` now suppresses per-plugin `(skipped) {up-to-date}` rows, counts realized transitions only (`Plugin update: N updated`), and never goes silent (`Plugin update: nothing to update`) — delivered via an opt-in `tally` envelope override so every other op's summary stays byte-identical.

---

## notification-refactor Notification Subsystem Refactor (Shipped: 2026-06-24)

**Phases completed:** 4 phases, 14 plans

**Key accomplishments:**

- Established the milestone through-line that later SEV work wires onto: the caller owns outcome intent (severity, `needsReload`, status, reasons, cause) while `notify()` is a dumb reducer that owns only presentation and environment (soft-dep probe, formatting, reduction), reading solely `row.severity` (MAX) and `row.needsReload` (OR) with no reasons/status inference (27 requirements, PR #70).
- Made severity caller-stamped with a desired-state tri-state model and removed the content-based `BENIGN_REASONS`/`allBenign`/`cascadeSeverity` ladder; reload hints likewise derive from caller-stamped `row.needsReload`.
- Reshaped command output to desired-state form (leading sentence + tally + always-rendered headers) with catalog and byte fixtures superseded atomically, and proved the open-closed boundary: adding a rendered state touches ≤3 central files with 0 `notify.ts` edits (concerns extracted to `shared/concerns/`).

---

## v1.13 Claude Hook Bridge (Shipped: 2026-06-19)

**Phases completed:** 7 phases, 32 plans, 52 tasks

**Key accomplishments:**

- 1. [Rule 3 - Blocking] Updated 13 pre-existing test fixtures + 3 production call sites for the widened schema
- 1. [Rule 2 - Missing critical functionality] Removed unused `SupportedKind` alias then re-introduced as exported type alongside `SUPPORTED_COMPONENT_KINDS`
- 1. [Rule 3 - Blocking] Exported `UNSUPPORTED_COMPONENT_KINDS` from `domain/resolver.ts`
- 1. [Rule 3 - Blocking] PiToolName derivation: `Exclude<..., string>` evaluates to `never`
- 1. [Rule 1 — Lint] Unnecessary escape character in `SAFE_MATCHER_CHARS` regex
- OBS-01 debug-output seam re-homed at `shared/debug-log.ts` with a per-file ESLint override; Phase 57 stub and TODO retired; three call sites rewired byte-for-byte.
- Hooks-bridge dispatch core landed -- liveEpoch + parsedConfigCache + routingTable module-state holder, 7-event pi.on factory with the `event.isError` PostToolUse/PostToolUseFailure split, no-op execution stub, and 21 unit tests pinning cache + rebuild + sort + epoch + composite-handler contracts.
- Hooks-bridge dispatch wiring landed: async-factory contract with `await registerHooksBridge` blocks first session event until 7 pi.on registrations complete; per-scope `rebuildRoutingTables` in apply.ts after every reconcile (gated on pristine scopes); install/uninstall maintain the parsed-config cache inside the per-plugin lock; 10 unit tests across 7 architecture blocks pin DISP-01..04 + OBS-01 + D-59-05.
- 8 hand-authored Pi -> Claude payload translators under `bridges/hooks/payloads/`, the `mapPiToClaudeToolName` TOOL-01 reuse helper colocated with the const map, and a `TranslationContext` factory ready for the Plan 60-02 exec body to consume.
- `dispatchHookExec` body filled with the real spawn body + per-event payload translation + HOOK-05 env vars + EXEC-02 timer escalation + EXEC-03 stderr sole-sink; ships `HookExecResult` + `parseHookStdout` + `installTimerLadder` as siblings; architecture whitelist widened to 2 entries.
- The dispatch chain is end-to-end live: a Pi event fires -> matcher narrows -> dispatchHookExec runs with the real spawn body (Plan 60-02) -> the D-60-02 reducer composes outcomes across entries with first-block-wins + left-to-right mutate -> the D-60-03 per-event adapter returns the Pi-shaped value the runtime expects.
- Standalone install / uninstall / reinstall / update of hooks-bearing plugins now updates the hooks-bridge routing table inside the per-plugin lock; phantom project-arm cache entries no longer leak past `hydrateProjectScopeForCwd`'s re-hydrate path; REQUIREMENTS.md HOOK-05 wording matches the chosen `_shared` per-session path scheme.
- Hand-authored glob engine + Bash subcommand parser + upstream-faithful prefix-to-Pi-event-set mapping + IfPredicate fall-open sentinel; parse-time-compile primitives for MATCH-03 with zero new runtime deps.
- parse-time `if`-field compile attached to every RoutingEntry via a side-Map; D-61-02 fail-open everywhere; dispatch consult (Plan 03) is now a single-line insertion against `entry.ifPredicate`.
- Phase 61 closes: `if`-field permission-rule matching ships in full -- AND composition with the group matcher, D-61-02 fail-open on every failure mode, D-61-03 substitute-cwd for path tools, D-61-04 Bash specificity-override + wrapper strip; REQUIREMENTS.md MATCH-03 amended atomically in the first commit.
- Bridge-owned asyncRewake registry: detached=false spawn + ring-buffered stderr/stdout + EXEC-02 timer ladder + captured-epoch zombie defense + exit-code-2 pi.sendMessage injection + PID-table-backed orphan reap on `/reload` — the THIRD and FINAL sanctioned `node:child_process` site in the extension tree, atomically supersedes the 2-element whitelist to 3 in the same commit (D-58-01).
- 1. [Rule 2 -- Missing critical functionality] Composite handler signatures widened beyond the plan's surface
- HookSummaryEntry discriminated union + ClaudeHookEvent literal-union + multi-line `hooks:` renderer arm in shared/notify.ts, foundation for plans 63-02..05.
- writeHookConfig + removeHookConfig at bridges/hooks/stage.ts with LIFE-03 subtree symlink walk + NFR-1 atomic write. Flatter verb pair per RESEARCH Open Question 2 -- the single-file artifact does not justify the mcp bridge's 3-verb prepare/commit/abort shape.
- Closed-set `"orphan rewake"` REASONS token + resolver-side detection + catalog/UAT landing -- atomic per D-58-01.
- Wires the hooks bridge into the install / update / reinstall / cascadeUnstagePlugin cascades between agents and mcp per D-63-01, and connects resolver-side `orphanRewake` to `PluginInstalledMessage.reasons` so `(installed) {orphan rewake}` surfaces through the existing v1.4 NotificationMessage cascade. Closes LIFE-01 and LIFE-02.
- Wire `info <plugin>` to surface a multi-line `hooks:` block by extending `composeResolvedComponents` to re-parse `<pluginRoot>/hooks/hooks.json` and project entries to the `HookSummaryEntry[]` carrier defined in Plan 63-01. Closes SURF-01.
- First-time-reader hook-support doc (docs/hooks.md, 257 lines, 9 sections, 8 supported events, 6 worked examples) plus README ## Hook support section linking to it, plus architecture-lint test pinning jargon prohibition, 8-event coverage, two cross-refs, and worked-example presence.
- Single architecture-lint test pinning SURF-03 / SURF-04 NON-additions + HOOK-04 prior completion via 5 grep-by-readFile invariants — zero source edits, v1.13 milestone close-out ready.
- 1. [Rule 3 - Blocking] ESLint cognitive-complexity ceiling required helper extraction
- Two-arm `parseHooksConfig` unwraps the upstream PLUGIN-format wrapper `{description?, hooks: {...}}` per Claude Code `plugin-dev/skills/hook-development/SKILL.md`, closing the wire-contract bug that flipped every wrapper-shipping plugin (hookify and siblings) to `(unavailable) {unsupported hooks}` before the install cascade could reach the hooks-bridge slot.
- New arm in `narrowResolverReasons` mirrors the four `hooks.json`-prefix families already recognised by `narrowResolverNotes`, closing the cross-surface REASONS asymmetry (SURF-01) so the install cascade and info/list probe surfaces emit the SAME `(unavailable) {unsupported hooks}` token for the SAME on-disk hooks-config failure -- pinned structurally by a new cross-surface parity test.
- Closed the cosmetic UAT gap 3 (Hooks bullet in README `## Features` list) and recorded the binding runtime UAT against the pi-uat sandbox -- the wrapper-format fix (63-09) and cross-surface classifier parity (63-10) land correctly at runtime; the residual `(unavailable) {unsupported hooks}` trip on hookify is the honest v1.13 bucket-A supportability gate (Stop-event admission deferred to v1.14+ per 63-09 Option A), not a defect.

---

## v1.12 Marketplace and Plugin Config Files (Shipped: 2026-06-11)

**Phases completed:** 6 phases, 15 plans, 24 tasks

**Key accomplishments:**

- Declarative per-scope config files: `claude-plugins.json` + entry-level-override `claude-plugins.local.json`, typebox-validated with a discriminated absent/invalid/valid load seam — a 0-byte or corrupt file can never read as "uninstall everything" (CFG-01..03).
- Lossless first-run migration: upgrading installs generate the config from existing state.json with nothing uninstalled; atomic, idempotent, and convergence-proven (MIG-01..02).
- Pure 7-bucket reconcile planner + read-only `/claude:plugin preview` showing exactly what the next load will do, with six new closed-set `will *` tokens landed in atomic catalog lockstep (DIFF-01..02).
- Offline enable/disable: `disable` keeps the config entry + version pin while removing artifacts; `enable` re-materializes from the cached clone with zero network; a new `(disabled)` token renders distinctly from soft-degraded `unavailable` (ENBL-01..04).
- Automatic load-time reconciliation on every Pi startup/`/reload`: per-entry network soft-fail, one structured cascade (never a `/reload` hint), byte-stable fixed point, two-process race safe (RECON-01..06).
- Config write-back on every mutating command with `--local` targeting, batched import/bootstrap patches, SPLIT-01 cast sites fully rewired to merged-config truth, and the CFG-04 README workflow docs (WB-01..04).

**Quality:** 146 commits, 187 files, +40,241/−964 lines; `npm run check` GREEN at close (1804 unit + 10 integration, +289 vs v1.11). 5 review criticals and 30+ warnings found and fixed across phases. Known deferred items at close: 1 (see STATE.md Deferred Items) plus register items in `milestones/v1.12-MILESTONE-AUDIT.md` (zero-component/disabled-marker ambiguity, Nyquist back-fill, CFGV2 backlog).

---

## v1.11 Notification Summary-Line Grammar (Shipped: 2026-06-08)

**Phases completed:** 1 phases, 1 plans, 3 tasks

**Key accomplishments:**

- Every error/warning notification now carries a non-empty summary first line with the detail rendered as its own block, emitted through ONE shared `emitWithSummary` seam so the standalone-vs-cascade divergence that caused the v1.10 glued-label defect cannot recur.

---

## v1.10 Error Attribution & Message-Type Consistency (Shipped: 2026-06-08)

**Phases completed:** 4 phases, 10 plans, 28 tasks

**Key accomplishments:**

- A dedicated `marketplace-not-added` variant + `ContentReason` exclusion + per-status `MarketplaceNotificationMessage` union + a single `isInfoKind`/`assertNever` guard make the v1.10 attribution foot-guns unrepresentable -- with ZERO rendered-byte changes for any v1.0-v1.9 command.
- install/uninstall now converge on info's model: a missing or wrong-scope marketplace renders standalone `(failed) {not added}` on the marketplace subject (not `{not in manifest}` on a plugin row, not silent), backed by a new discriminated cross-scope resolver and truthful cascade-failure reasons.
- Reinstall's marketplace-existence/scope precondition now emits one standalone `(failed) {not added}` consistently across the explicit-scope-plugin, explicit-scope-marketplace, and bare forms (ATTR-03), with a truthful `unreadable` cascade last-resort (ATTR-09) and the `[requestedScope]` cross-scope bracket (SCOPE-01).
- update's missing-marketplace precondition re-attributed to the canonical standalone `(failed) {not added}` for both the `<plugin>@<mp>` and `@<mp>` forms, eliminating the raw `MarketplaceNotFoundError`/`Error` -> `{not found}` misattribution while preserving the cascade never-throw contract -- closing ATTR-02 and the update half of SCOPE-01.
- The D-48-A `MpFailed.reasons?` type+renderer foundation, the typed `InvalidMarketplaceManifestError`, and ATTR-07 `marketplace add` precondition attribution land atomically in one GREEN state -- the marketplace subject can now render its own closed-set reason, and all five `add` precondition failures route through `notify` as `(failed) {<reason>}` rows instead of raw throws.
- autoupdate/noautoupdate (S1+S2) and marketplace remove (S3+S4) of a missing marketplace now converge on the standalone `(failed) {not added}` variant -- no reason-less row, no `{not found}`, no raw `MarketplaceNotFoundError` escaping the orchestrator -- with the StateLockHeldError `{lock held}` path preserved.
- A path-source malformed/schema-invalid `marketplace.json` during `marketplace update` now renders `(failed) {invalid manifest}` -- never the lying `{network unreachable}` -- via the typed `InvalidMarketplaceManifestError` branch in `reasonsFromCascadeError` (recognized before the `?? ["network unreachable"]` default), with zero network on the path-source failure path (NFR-5); the github no-errno catch-all is preserved and the three bare-`(failed)` byte forms are regression-locked. Final phase gate `npm run check` exits 0 (1502 tests).
- `marketplace update <missing-mp>` now converges on the canonical standalone `(failed) {not added}` variant (explicit-scope `⊘ <name> [scope] (failed) {not added}` + bracketless bare form) instead of raw-throwing MarketplaceNotFoundError -- closing the last residual Class-C gap so SC#1 is literally true.
- `narrowProbeError` now maps a schema-invalid `InvalidMarketplaceManifestError` to `{invalid manifest}` on the read-only `marketplace info` / `plugin info` / `list` surfaces -- parity with the `marketplace add` write path -- while preserving `{unparseable}` for malformed JSON, with the new read-surface byte form catalog-documented and fixture-locked.
- A dedicated cross-op byte-identity matrix test that proves every converged op (info / install / uninstall / reinstall / plugin-update / marketplace-remove / autoupdate / the newly-converged marketplace-update) emits the byte-identical `⊘ <name> [scope?] (failed) {not added}` row, plus a catalog-uat inverse-walk orphan gate and the milestone GREEN-gate evidence (npm run check exit 0, 1510 tests).

---

## v1.9 Manifest In-Memory Cache (Shipped: 2026-06-07)

**Phases completed:** 1 phases, 2 plans, 3 tasks

**Key accomplishments:**

- 1. [Rule 3 - Blocking] Split CACHE-01 into 2 tests to satisfy the 7-block acceptance criterion
- `createManifestCache(loader)` stat-keyed memoization wired behind the `loadMarketplaceManifest` seam -- by-reference success hits, same-instance negative re-throw, stat-fail fall-through -- turning Plan 45-01's Wave 0 suite GREEN with byte-identical output and zero call-site churn.

---

## v1.8 Plugin and Marketplace Info Commands (Shipped: 2026-06-04)

**Phases completed:** 3 phases, 5 plans, 10 tasks

**Key accomplishments:**

- `/claude:plugin marketplace info` and `/claude:plugin info` show detailed information about a given marketplace or plugin.
- Type-model and render-seam foundations: `MarketplaceInfoMessage` / `PluginInfoMessage` variants, a `wrapDescription` helper, and a new `not added` reason landed in one atomic commit.
- Per-scope rendering end-to-end, tab-completion plumbing, the install-cascade form, plugin description wrap at column 66, a components "not resolved" marker, plus catalog states and UAT entries.

---

## v1.7 Transaction Resilience Hardening (Shipped: 2026-06-02)

**Phases completed:** 5 phases, 5 plans, 9 tasks

**Key accomplishments:**

- Closed TR-02 by restructuring runPhases catch block so the failing phase's own undo runs FIRST (separate call site, via new invokeFailingPhaseUndo helper) BEFORE the reverse-walk over executed[]; PathContainmentError still re-throws (PI-14); failing-phase RollbackPartial prepends to reverse-walk partials (AS-4 newest-first); Phase<C>.undo JSDoc amended in place to document the tolerate-partial-do-throw contract.

---

## v1.6 GitHub Private Marketplace Authentication (0.3.0, Shipped: 2026-06-01)

**Phases completed:** 7 phases, 11 plans, 25 tasks

**Key accomplishments:**

- Device Flow (RFC 8628) authentication for private GitHub marketplaces: on first access Pi shows a one-time code and verification URL via `ctx.ui.notify`; the user authorizes from any browser, and subsequent add/update reuse the stored token silently.
- Credentials stored in the OS keychain via `git credential approve`; no token ever appears in `state.json`, error messages, or UI output. Stale tokens are auto-evicted via `git credential reject` and Device Flow re-triggered on auth failure.
- New `platform/git-credential.ts` (`CredentialOps`) and `domain/github-auth.ts` (Device Flow state machine with an injectable HTTP seam); the `GitOps` interface is threaded through `shared.ts`. No new npm runtime dependencies.

---

## v1.5 Notification Output Polish (0.2.0, Shipped: 2026-05-31)

**Phases completed:** 3 phases, 10 plans, 25 tasks

**Key accomplishments:**

- Benign no-ops (already up-to-date, idempotent autoupdate flips) now render as dim info text instead of yellow `Warning:` output.
- The autoupdate surface uses `<autoupdate>` / `<no autoupdate>` marker tokens; `marketplace update` with no manifest change renders `(skipped) {up-to-date}`.
- Dropped the noise `<last-updated <iso>>` token from `marketplace list` and corrected the github-source autoupdate catalog prose.
- `notify()` now prepends a summary line so the host `Error:`/`Warning:` label introduces the cascade body; the colorless-cascade variant (UXG-03) was deferred-with-finding (the host couples label and color to a single arg).

---

## v1.4.1 Post-ship UAT Patches (0.2.0, Shipped: 2026-05-31)

**Phases completed:** 5 phases, 8 plans, 23 tasks

**Key accomplishments:**

- Reload-hint discipline: the `/reload to pick up changes` hint now fires only when a Pi-visible resource actually changed (no spurious hints on read-only or no-op operations).
- Version display: hash-version plugins render as `v#<7hex>` (git short SHA) instead of `vhash-<12hex>`; a plugin.json-declared version now takes precedence over the content hash.
- Grammar consistency: unsupported-LSP plugin rows render `{lsp}` instead of `{lspServers}`.
- Runtime publish and verification: v0.2.0 source-loads into a Pi runtime via `scripts/pi.sh`; the G-MIL-03 indent gap was refuted by byte evidence, and G-MIL-07 tab-completion was deferred-with-finding (host-side pi-tui `@`-precedence).

---

## v1.4 Structured Notification Messages (0.2.0, Shipped: 2026-05-31)

**Phases completed:** 9 phases, 43 plans, 106 tasks

**Key accomplishments:**

- Replaced V1's ad-hoc per-orchestrator output with a single structured `notify(ctx, pi, message: NotificationMessage)` entry point: every command renders a consistent marketplace-header + indented-plugin-rows format with status tokens, cause-chain trailers, and per-row soft-dependency markers.
- Migrated the marketplace, plugin, and edge-handler orchestrator families off the V1 `notifyError` wrappers across three migration waves, then deleted the V1 composer fan-out and narrowed the lint glob to zero V1 callers.
- Lifted the v2 grammar into `docs/output-catalog.md` as the binding user contract, enforced by a byte-equality catalog-UAT runner; closed-set authority (statuses, reasons, markers) moved to `as const` tuples in `shared/notify.ts`.

---

## v1.3 Consistent Messaging

**Status:** Complete
**Shipped:** 2026-05-25
**Phases:** 5 (12, 13, 14, 14.1, 14.2)
**Plans:** 27
**Timeline:** 2026-05-21 → 2026-05-24 (~3 days)
**Commits:** 223 (37 `feat(`)
**Files changed:** 180 (+15,030 / -1,917)
**Requirements:** 38/38 CMC requirements satisfied
**Tests:** 1249/1249 green

**Delivered:** Every user-visible `ctx.ui.notify` callsite (and the single sanctioned `console.warn`) brought into conformance with `docs/messaging-style-guide.md` v1.0 and the per-command catalog in `docs/output-catalog.md`. The v1.3 user-contract is now structurally enforced by a 34-rule ESLint drift-guard plugin and a byte-equality catalog UAT runner.

**Key accomplishments:**

- **Closed-set grammar primitives** (`STATUS_TOKENS`, `REASONS`, `MARKERS`, `PATTERN_CLASSES`) under `shared/grammar/` with YAML-frontmatter set-equality drift test reading `docs/messaging-style-guide.md` as the binding contract (Phase 12).
- **Wave 1 presentation composers** (`compact-line`, `cascade-summary`, `manual-recovery`, `rollback-partial`, `cause-chain`, `reload-hint`, `sort`) under `presentation/` consumed by every user-visible orchestrator; per-scope rendering, orphan-fold, per-row soft-dep markers via `PluginCascadeRow.declaresAgents/Mcp`, 2-arm severity dispatch (Phase 13).
- **ES-5 atomic supersession** (`c4d87d4`): single commit deletes 5 legacy markers, retires the snapshot byte-equality assertion, rewrites PRD §6.12 ES-5 to a pointer, rolls back temporary ESLint marker-restriction blocks (CMC-35, D-30).
- **Per-command catalog conformance** enforced by `tests/architecture/catalog-uat.test.ts` byte-equality runner against `docs/output-catalog.md`; static audit `no-legacy-markers.test.ts` prevents re-introduction.
- **34-rule ESLint drift-guard plugin** (16 meta-assertion + 18 full-impl) under `tests/lint-rules/` wired into `eslint.config.js` with per-rule scoping; 4-way registry parity test ties style-guide body ↔ rule files ↔ ESLint wiring ↔ plugin module (Phase 14, CMC-38).
- **CMC-13 import-path closure** (Phase 14.1): widened `InstallPluginOutcome.installed` with REQUIRED `declaresAgents`/`declaresMcp` predicates, propagated through import orchestrator and cascade-row build.
- **CR-01 cross-scope ordering fix + MSG-GR-3 active two-axis AST rule** (Phase 14.2): 3 user-first `scopeOrder` helpers deleted, routed through canonical `compareByNameThenScope`; MSG-GR-3 promoted from no-op to active rule; retroactive `/gsd:secure-phase` + `/gsd:validate-phase` for Phases 12 and 14.1.

**Known deferred items at close:** 7 (see STATE.md Deferred Items -- completed quick tasks with stale-format SUMMARY frontmatter; no follow-up work).

---

## Completed Milestones

### v1.0: successor architecture

**Status:** Complete
**Completed:** 2026-05-11

Shipped the PRD-derived successor architecture for `pi-claude-marketplace`: `/claude:plugin` command surface, marketplace lifecycle, plugin `install` / `uninstall` / `update`, top-level `list`, skills/commands/agents/MCP bridges, tab completion, real Pi wiring, live/runtime e2e coverage, and cross-process state locking.

### v1.1: Reinstall Command

**Status:** Complete
**Completed:** 2026-05-14

Added the `reinstall` command (Phases 8-9) replacing installed plugins without leaving them absent if reinstall fails. Syntax and scoping are analogous to `update`; each plugin replacement is atomic; cached manifests and recorded versions are reused with no network sync; plugin data directories are deleted only after successful replacement.

### v1.2: Claude Settings Import

**Status:** Complete
**Completed:** 2026-05-20

Added `/claude:plugin import [--scope user|project]` (Phases 10-11). Claude settings discovery + base/override merge per scope; enabled-plugin extraction; official `claude-plugins-official` built-in mapping plus `extraKnownMarketplaces` directory/GitHub source mapping; idempotent orchestration with unavailable-plugin warning aggregation and reused marketplace/plugin atomic semantics.
