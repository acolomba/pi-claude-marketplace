# pi-claude-marketplace

## Guidelines

### General

Before modifying a function, trace its callers.

A fully specified edit to a few files needs no GSD command: branch, edit, commit.

### Git

- Do not commit to the `main` branch.
- Branch names: `main`, `features/*`, `releases/*`, and `agent-*` for temporary agent worktree branches. New feature branches use `features/<name>`.
- In a Claude Code cloud session, you may push to origin a `features/<name>` branch other than the session's designated branch when concurrent cloud sessions work on it, so that each session can get the others' work. Push only the branches that this work needs, and never push `main`.
- Commit as `.agents/skills/committing/SKILL.md` describes: its message format also applies to PR titles. Do not skip the hooks with `--no-verify`.
- Do not rebase or rewrite history. Update branches by merging.
- When writing PR descriptions, use the `simple-english` skill in Plain mode and the `humanizer` skill, if available.
- Always use `--squash` when merging PRs (`gh pr merge --squash`). The repository does not allow merge commits or rebase merges.
- Before merging a PR, SonarCloud must report zero new issues on it. A passed quality gate is not enough: fix or resolve every new issue first.
- Before merging a PR that ships a GSD milestone, audit and close the milestone (`/gsd-audit-milestone`, then `/gsd-complete-milestone`) on the PR branch, so the archive lands in the same squash.

### GSD records

- Prefix each `gsd-tools windows append --description` with the milestone, such as `[workflows-replay]`. Phase numbers can repeat across milestones. Do not put the milestone in `--phase` or hand-edit `.planning/WINDOWS.md`.
- When a decision amends a constraint in `.planning/PROJECT.md`, add its ID to the constraint and put the detail in the decision row.
- When `/gsd-quick` or `/gsd-quick-batch` spawns `gsd-planner`, pass `effort: "high"` on the Agent call. Phase planning keeps the planner's `max` effort from `.planning/config.json`.
- Include `## Threat Flags` in every plan `SUMMARY.md`, even when the answer is "None":

```markdown
## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
```

### Build verification

Read `.agents/skills/local-verification/SKILL.md` when planning or running checks. The `build_inputs` paths in `.github/workflows/ci.yml` define which files count as build inputs. When a staged file is a build input, the pre-commit hook runs `npm run check:commit`. It runs the static checks, the unit tests that have no source pair, and direct coverage for the staged source-test pairs. It runs all pairs when the commit stages shared test support, the test tooling, or a dependency file. A passing hook cannot satisfy a GSD gate.

While you develop, run the focused scenarios of a change, not the whole behavioral suite. GSD's post-merge gates run `npm run check:merge` on the combined tree. It is `npm run check` without the behavioral suite. A merge does not run the hook. So a quick task that commits a build input runs `npm run check:merge` in the main checkout after its worktree is merged, before the task finishes.

The full check runs at fixed checkpoints: `npm run check` at the end of each GSD phase and for every release, and pull request CI before a merge. CI runs what `npm run check` runs, plus the e2e tests and ESLint with an empty cache. At final PR handoff, require `npm run check:merge` only if the full PR diff against its base changes a build input. A gate can reuse a passing result for the same inputs, as the skill defines. This project policy governs the TypeScript and GSD skill instructions.

### Behavioral tests

A change to `/claude:plugin` behavior that a user can see ships with a cucumber scenario under `features/` that fails without the change. Unit tests and direct coverage do not replace it. The `cucumber` skill says how to write the scenario.

### Versioning

Before creating a PR, offer to bump the version in `package.json` and `sonar-project.properties` and update `package-lock.json`. Concisely record changes in `CHANGELOG.md`

<!-- GSD:project-start source:PROJECT.md -->

## Project

`pi-claude-marketplace` is a Pi extension that gives Pi users access to Claude plugin marketplaces through a `/claude:plugin` command surface intentionally aligned with Claude Code's upstream `/plugin`. It translates Claude plugin artifacts (skills, commands, agents, hooks, MCP servers, workflows) into the equivalent Pi-native artifacts (Pi skills, Pi prompt templates, pi-subagents agents, staged Pi hook registrations, pi-mcp-adapter MCP entries or Pi built-in MCP registrations, saved workflow-engine scripts) and manages their lifecycle (install, update, uninstall, reinstall, reset, marketplace add/remove/list, import).

**Core Value:** A Pi user can run `/claude:plugin install <plugin>@<marketplace>` and, after `/reload`, have every supported Claude plugin component appear as a working Pi-native artifact -- atomically, recoverably, and with soft-dependency degradation that never blocks the install.

### Constraints

- **Upstream parity:** Claude Code's behavior is the default for every user-visible decision, because this extension installs real Claude plugins and anything it does differently is something a user already learned upstream and must unlearn. Exactly two things license a divergence: a recorded project decision carried here with an ID (SC-1, for instance), or a Pi capability gap that makes parity unavailable. Neither "upstream looks wrong" nor "our way is simpler" qualifies -- those go to the user as a question. Research the upstream contract with `.agents/skills/claude-code-compat-research`.
- **Runtime:** Node `^22.22.2 || ^24.15.0 || >=26.0.0` (NFR-4)
- **Tech stack:** TypeScript strict; the resolver MUST expose discriminated `installable: true | false` so consumers cannot read `pluginRoot` from a non-installable plugin (NFR-7)
- **Pi API:** `@earendil-works/pi-coding-agent` peer dependency, pinned to `>=1.11.0` (dev `^1.11.0`, D-PFL-01, D-PFL-02), which meets the NFR-11 floor-pinning SHOULD
- **File operations:** All disk mutations atomic (tmp + rename or atomic JSON write) -- NFR-1
- **Recovery model:** No fix may require a Pi process restart; `/claude:plugin apply`, then `/reload`, must suffice (NFR-2, amended by APL-D2, D-NBC-07, and D-SI-01). A scope that another generation of the extension wrote needs `/claude:plugin reset`, then `/reload` (D-NBC-07). When this project's `.pi` folder is also the Pi agent folder, the way out is to point `PI_CODING_AGENT_DIR` at a folder outside it or to start Pi from another folder, which needs a Pi restart (D-SI-01). All operations must be safe to retry -- idempotent or fail-clean (NFR-3)
- **Network policy (NFR-5):** `list`, `search` (D-PS-03), `info` without `--fetch`, `uninstall`, `marketplace remove`, and a load without `autoapply` MUST NOT touch the network. A git command that needs no network runs on git's network-free lane (D-SG-02). Every other use of the network needs a decision row under Key Decisions in `.planning/PROJECT.md`, and the row holds the detail. The allowed uses are: a clone or refresh of a git marketplace and the download of a hosted catalog, in `marketplace add` and `update` and in the commands that run their code (D-MF-04, D-PL5-08, D-PL5-20, D-PL8-01, AAP-D1, D-NBC-03); a clone of a git-source plugin on a cache miss only; a tag read for a dependency that carries a version constraint, even when a cached copy exists (D-03-03, D-SG-09, D-SG-20); submodule fetches and a commit-pinned marketplace (D-SG-36, D-SG-39, D-SG-40); the plugin's own package manager (D-PL9-10); a plugin with an `npm`, `archive`, or `command` source, once its phase ships it (D-CPL-04); and, for a GitHub source, the `ssh -T git@github.com` probe (TCP 22, 3 seconds at most) and a retry over the other transport (D-SG-18, D-SG-21, D-SG-24). Plugin materialization may download HTTPS MCP bundles under D-CPL21-01. A matching installed HTTP hook can send a session event under D-RG11-01. A matching installed prompt hook can request a model verdict under D-RG12-01. A matching installed agent hook can delegate a foreground check under D-RG13-01. A matching installed MCP tool hook can call a tool of a connected MCP server through pi-mcp-adapter under D-RG14-01 and D-RG14-05. A load can connect each enabled MCP server that is registered in memory, through pi-mcp-adapter and in a project only when Pi trusts it, under D-PO5-03. At session start or reload an enabled plugin server may run its header helper under D-CPL21-05. Enabled plugins can run session monitors under D-CPL23-01. An approved channel can connect through pi-mcp-adapter and start a turn under D-CPL23-02. git runs non-interactively with what the machine holds (D-SG-27, D-PL8-12). Before you change code that can start a git, ssh, fetch, or package-manager process, read the rows of the decisions named here.
- **Containment (NFR-10, re-anchored by url-source, amended by D-SG-03, D-NBC-08, D-SI-02, D-PO4-01, D-PO-05, and D-CPL5-09):** Refuse to write outside these roots: `<scopeRoot>/pi-claude-marketplace/`, `<scopeRoot>/agents/`, `<scopeRoot>/mcp-adapter.json`, `<scopeRoot>/mcp.json` (only `reset` writes it, to remove the entries an earlier release marked, D-NBC-08), the config files `<scopeRoot>/claude-plugins.json` and `<scopeRoot>/claude-plugins.local.json` (`reset` writes `claude-plugins.json` when it is missing, RST-06, and in both files it changes or removes the key of a plugin that its marketplace renamed or removed, D-CPL5-09), the user scope's `claude-plugins.secrets.json` (only a save of plugin options writes it, and no uninstall changes it, D-PO4-01, D-PO-05), and the scope's workflow directory: for the user scope, the engine's user `saved/` directory and the `.pi-claude-marketplace-staging/` directory beside it; for a project, `<scopeRoot>/workflows/` (D-LOC-01), where a project placement is refused while its `saved/` folder is, or may be, the user's saved folder (D-SI-02). Plugin roots must resolve inside their **owning clone root** (marketplace clone for `path` sources, `plugin-clones/<key>/` for git sources). The one removal outside these roots: for a project scope, `reset` removes the envelopes an earlier release recorded in the engine's former `projects/<key>/saved/` directory (RST-05). Files that the user's own git and ssh setup writes, such as a credential helper's store (for example `~/.git-credentials`) or an ssh `known_hosts` update, are outside this rule, as in Claude Code (D-SG-03)
- **Quality bar:** `npm run check` must stay green -- typecheck + ESLint + `fallow` (dead code, health, duplication) + Prettier + source/test pairing + unit tests + integration tests + 100% direct coverage for every source-test pair (NFR-6)
- **Output channel:** Use exactly one mode-selected transport: `tui`/`print` use `ctx.ui.notify(message, severity)`; `json`/`rpc` use the JSON strategy through `pi.appendEntry`. Direct `process.stdout`/`process.stderr` writes remain forbidden in command/bridge code (IL-2, PROJECT.md D8). One exception: the program `print-option.ts`, which pi-mcp-adapter starts, prints the text of one field with `writeSync` (D-PO5-02). No `console.*` call except the env-gated `console.error` of `shared/debug-log.ts` (OBS-01)
- **No telemetry V1:** No metrics, no event sink, no analytics endpoint (IL-4)
- **English only V1:** No message catalog, no locale negotiation (IL-1)
- **Scope model:** Exactly two scopes -- `user` (`~/.pi/agent/`) and `project` (`<cwd>/.pi/`). Claude Code's `local` scope is not introduced (SC-1). Two roots that reach one folder, directly, through a link, or through a linked parent, are one store: it is read once as the user scope, and every command that writes either scope is refused until they are apart (D-SI-01). The two scopes' saved workflow folders can be one folder while the roots stay apart, as when Pi starts in the home folder: then a project command that would place a workflow there is refused, and neither scope replaces or removes a workflow the other scope's records claim (D-SI-02). Marketplace records and plugin install records are scoped independently per D-29 / CMP-1..8.

<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->

## Technology Stack

@.planning/codebase/STACK.md

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

@.planning/codebase/CONVENTIONS.md

<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

@.planning/codebase/ARCHITECTURE.md

<!-- GSD:architecture-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:

- `/gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.

<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Generated by GSD on 2026-05-14T01:19:44Z. This section is managed by `generate-claude-profile` -- do not edit manually. Full profile: `.pi/gsd/USER-PROFILE.md`

### Quick Reference

- **Communication Style (terse-direct, HIGH):** Respond directly and efficiently, leading with the answer or action before adding any optional context.
- **Decision Speed (deliberate-informed, HIGH):** Present concise trade-offs and a clear recommendation, then wait for or invite a decision when the choice has meaningful consequences.
- **Explanation Depth (detailed, HIGH):** Explain the reasoning and mechanics behind changes, but keep the explanation tightly focused on the specific question.
- **Debugging Approach (hypothesis-driven, MEDIUM):** Treat debugging as a reasoning session: state the suspected root cause, validate or refute the developer's hypothesis, and show why the fix changes the failure mode.
- **UX Philosophy (backend-focused, MEDIUM):** Prioritize correct behavior, clear data flow, and maintainable implementation; keep UI work simple and functional unless the developer asks for polish.
- **Vendor Philosophy (pragmatic-fast, MEDIUM):** Choose practical, working dependencies and integration paths first, and call out risks or alternatives only when they affect correctness, maintenance, or compatibility.
- **Frustration Triggers (instruction-adherence, LOW):** Follow the stated requirement precisely, avoid unnecessary deviations, and explicitly verify that proposed changes satisfy the user's intended constraint.
- **Learning Style (guided, HIGH):** Guide the developer through unfamiliar concepts with concise explanations and concrete examples tied directly to the current code or tool.

<!-- GSD:profile-end -->

<!-- CODEGRAPH_START -->

## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_explore` answers most code questions in one call -- the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `npx --no codegraph explore "<symbol names or question>"` prints the same output.

If there is no `.codegraph/` directory, skip CodeGraph entirely -- indexing is the user's decision.

<!-- CODEGRAPH_END -->

## Fallow

Before you delete an "unused" export, file, or dependency, or consolidate duplicated code, load the `fallow` skill and run the command its task map gives.

<!-- GSD:skills-start source:skills/ -->

## Project Skills

The project's skills are in `.agents/skills/`. Your skill listing already shows each one with its description, so this file does not repeat them. When a task matches a description, load that skill before you start.

Four skills run only when the user names them, so the listing can leave them out: `analyze-dependency-releases`, `babysit-pr`, `merge-dependabot-prs`, and `show-me`.

<!-- GSD:skills-end -->
