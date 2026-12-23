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
- Include `## Threat Flags` in every plan `SUMMARY.md`, even when the answer is "None":

```markdown
## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
```

### Build verification

Read `.agents/skills/local-verification/SKILL.md` when planning or running checks. The `build_inputs` paths in `.github/workflows/ci.yml` define which files count as build inputs. When a staged file is a build input, the pre-commit hook runs `npm run check:commit`. It runs the static checks, the unit tests that have no source pair, and direct coverage for the staged source-test pairs. It runs all pairs when the commit stages shared test support, the test tooling, or a dependency file. A passing hook cannot satisfy a GSD gate.

At final PR handoff, require `npm run check` only if the full PR diff against its base changes a build input. Every release requires the full check, regardless of which files changed.

GSD's post-merge wave, phase, and merge gates run `npm run check` on the combined tree. It runs what pull request CI runs, except the e2e tests and ESLint with an empty cache. A merge does not run the hook. So a quick task that commits a build input runs `npm run check` in the main checkout after its worktree is merged, before the task finishes. A gate can reuse a passing result for the same inputs, as the skill defines. This project policy governs the TypeScript and GSD skill instructions.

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
- **Pi API:** `@earendil-works/pi-coding-agent` peer dependency, pinned to `>=1.9.1` (dev `^1.9.1`, D-PFL-01), which meets the NFR-11 floor-pinning SHOULD
- **File operations:** All disk mutations atomic (tmp + rename or atomic JSON write) -- NFR-1
- **Recovery model:** No fix may require a Pi process restart; `/claude:plugin apply`, then `/reload`, must suffice (NFR-2, amended by APL-D2, D-NBC-07, and D-SI-01). A scope that another generation of the extension wrote needs `/claude:plugin reset`, then `/reload` (D-NBC-07). When this project's `.pi` folder is also the Pi agent folder, the way out is to point `PI_CODING_AGENT_DIR` at a folder outside it or to start Pi from another folder, which needs a Pi restart (D-SI-01). All operations must be safe to retry -- idempotent or fail-clean (NFR-3)
- **Network policy (NFR-5):** `list`, `search` (D-PS-03), `info` without `--fetch`, `uninstall`, `marketplace remove`, and a load without `autoapply` MUST NOT touch the network. A git command that needs no network runs on git's network-free lane (D-SG-02). Every other use of the network needs a decision row under Key Decisions in `.planning/PROJECT.md`, and the row holds the detail. The allowed uses are: a clone or refresh of a git marketplace and the download of a hosted catalog, in `marketplace add` and `update` and in the commands that run their code (D-MF-04, D-PL5-08, D-PL5-20, D-PL8-01, AAP-D1, D-NBC-03); a clone of a git-source plugin on a cache miss only; a tag read for a dependency that carries a version constraint, even when a cached copy exists (D-03-03, D-SG-09, D-SG-20); submodule fetches and a commit-pinned marketplace (D-SG-36, D-SG-39, D-SG-40); the plugin's own package manager (D-PL9-10); and, for a GitHub source, the `ssh -T git@github.com` probe (TCP 22, 3 seconds at most) and a retry over the other transport (D-SG-18, D-SG-21, D-SG-24). A matching installed HTTP hook can send a session event under D-RG11-01. A matching installed prompt hook can request a model verdict under D-RG12-01. A matching installed agent hook can delegate a foreground check under D-RG13-01. A matching installed MCP tool hook can call a tool of a connected MCP server through pi-mcp-adapter under D-RG14-01 and D-RG14-05. git runs non-interactively with what the machine holds (D-SG-27, D-PL8-12). Before you change code that can start a git, ssh, fetch, or package-manager process, read the rows of the decisions named here.
- **Containment (NFR-10, re-anchored by url-source, amended by D-SG-03, D-NBC-08, and D-SI-02):** Refuse to write outside these roots: `<scopeRoot>/pi-claude-marketplace/`, `<scopeRoot>/agents/`, `<scopeRoot>/mcp-adapter.json`, `<scopeRoot>/mcp.json` (only `reset` writes it, to remove the entries an earlier release marked, D-NBC-08), the config files `<scopeRoot>/claude-plugins.json` and `<scopeRoot>/claude-plugins.local.json` (`reset` writes `claude-plugins.json` only when it is missing, RST-06), and the scope's workflow directory: for the user scope, the engine's user `saved/` directory and the `.pi-claude-marketplace-staging/` directory beside it; for a project, `<scopeRoot>/workflows/` (D-LOC-01), where a project placement is refused while its `saved/` folder is, or may be, the user's saved folder (D-SI-02). Plugin roots must resolve inside their **owning clone root** (marketplace clone for `path` sources, `plugin-clones/<key>/` for git sources). The one removal outside these roots: for a project scope, `reset` removes the envelopes an earlier release recorded in the engine's former `projects/<key>/saved/` directory (RST-05). Files that the user's own git and ssh setup writes, such as a credential helper's store (for example `~/.git-credentials`) or an ssh `known_hosts` update, are outside this rule, as in Claude Code (D-SG-03)
- **Quality bar:** `npm run check` must stay green -- typecheck + ESLint + `fallow` (dead code, health, duplication) + Prettier + source/test pairing + unit tests + integration tests + 100% direct coverage for every source-test pair (NFR-6)
- **Output channel:** Use exactly one mode-selected transport: `tui`/`print` use `ctx.ui.notify(message, severity)`; `json`/`rpc` use the JSON strategy through `pi.appendEntry`. Direct `process.stdout`/`process.stderr` writes remain forbidden in command/bridge code (IL-2, PROJECT.md D8). No `console.*` call except the env-gated `console.error` of `shared/debug-log.ts` (OBS-01)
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

| Skill                       | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Path                                                  |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| fallow                      | Codebase intelligence for TypeScript and JavaScript. Static analysis reports changed-code risk, cleanup opportunities, duplication, circular dependencies, complexity hotspots, architecture boundaries, design-system drift, feature flags, and opt-in security candidates. Opt-in mutation testing reports the code changes that no test detects. Optional local similar-code discovery finds functions that may implement the same intent despite different syntax. Runtime coverage can merge production execution data. Use when asked to audit PR risk, find unused code or dependencies, compare semantically similar functions, detect duplicates, inspect architecture boundaries, merge runtime coverage, improve or check the tests of a change, auto-fix supported issues, or run fallow.                                                                                                    | `.claude/skills/fallow/SKILL.md`                      |
| fallow-setup                | Set up or modernize code-quality tooling for JavaScript and TypeScript projects. Use when creating a project, adding code-health or CI quality checks, making a repository agent-ready, or consolidating dead-code, duplication, architecture, dependency, and changed-code analysis. Do not use for formatting-only, lint-rule-only, or TypeScript type-error tasks. Do not use to run an analysis of a project that is already set up; use the fallow skill for that.                                                                                                                                                                                                                                                                                                                                                                                                                                  | `.claude/skills/fallow-setup/SKILL.md`                |
| babysit-pr                  | After a PR is opened (e.g. by /gsd-ship), drive it to a clean state -- pass the project's review skills and the pr-review-toolkit review, then get the SonarQube PR quality gate green, and, when the branch ships a GSD milestone, close that milestone last so the planning records describe the final head -- with the heavy work delegated to subagents. Invoke manually; not automatic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `.agents/skills/babysit-pr/SKILL.md`                  |
| changelog                   | How to write CHANGELOG.md entries in this project -- one reader-facing bullet per pull request, its shape, wording, credits, and references. Use when adding or changing an entry in CHANGELOG.md.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `.agents/skills/changelog/SKILL.md`                   |
| claude-code-compat-research | Research Claude Code plugin-system behavior before discussing pi-claude-marketplace choices, then anchor recommendations and CONTEXT.md decisions to verified upstream evidence.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `.agents/skills/claude-code-compat-research/SKILL.md` |
| claude-tui-alignment        | Compare the Pi plugin browser (`/claude:plugin browse` and its views) with Claude Code's real `/plugin` interface, and refine ours to match where Pi's own behavior allows. Drives both programs in disposable tmux sessions, reads their screens, takes pictures, maps every command to a UI route, and has the result reviewed. Use it when the user asks to align, compare, review, redesign, or polish the plugin TUI, asks how Claude Code's `/plugin` screen looks or behaves, or wants the TUI rechecked after a Claude Code release, even when they only say "the browser" or "the picker". For a question about a non-interactive `claude plugin` command, use claude-code-compat-research.                                                                                                                                                                                                     | `.agents/skills/claude-tui-alignment/SKILL.md`        |
| committing                  | How to commit in this repository -- message format, focused checks while editing, pre-commit fixers, the commit hook's npm checks, and what to do when the hook fails. Apply before every commit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `.agents/skills/committing/SKILL.md`                  |
| cucumber                    | Rules for the cucumber behavioral tests under features/ -- which files exist and how they are named, how feature files and step definitions are written, the per-scenario world, stand-ins for external services, and how to review the suite. Use when planning or changing user-visible command behavior, and when planning, writing, changing, or reviewing behavioral tests or any file under features/.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `.agents/skills/cucumber/SKILL.md`                    |
| analyze-dependency-releases | Read the changelogs, release notes, and commits of Pi and the companion extensions between our declared floor and their latest release, and report what can break us visibly or silently, which fixes warrant a floor bump or let us drop a workaround, which features unblock backlog work, and which compatibility docs went stale, then asks which follow-ups to backlog and which to queue as /gsd-fast, /gsd-quick, or /new-gsd-milestone work by size. Invoke manually; not automatic.                                                                                                                                                                                                                                                                                                                                                                                                             | `.agents/skills/analyze-dependency-releases/SKILL.md` |
| merge-dependabot-prs        | Drive every open Dependabot PR to main, one at a time -- sync from main via GitHub, wait for its checks (fixing failures until green), squash-merge, wait for CI on main, then move to the next PR. Invoke manually; not automatic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `.agents/skills/merge-dependabot-prs/SKILL.md`        |
| humanizer                   | \| Rewrite AI-sounding text so it reads like the writer without changing what it says. Use when editing or reviewing prose for AI tells: not-X-but-Y contrasts, one-line closers, staged openers, forced triads, dashes everywhere, inflated claims, sales language, stock AI words, bold labels, or filler.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `.agents/skills/humanizer/SKILL.md`                   |
| local-verification          | Select and schedule this repository's build checks when planning, implementing, debugging, or verifying changes through GSD.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `.agents/skills/local-verification/SKILL.md`          |
| new-gsd-milestone           | Start a new GSD milestone labeled with a kebab-case name instead of a version number, with phase numbering restarted at 1, via GSD's /gsd-new-milestone command. Use whenever the user asks to start, open, or begin a new milestone in this repo, asks to run /gsd-new-milestone, or invokes `/new-gsd-milestone <name>` -- even if they don't mention naming or phase numbers, because this project never uses versioned milestones or continued phase numbering.                                                                                                                                                                                                                                                                                                                                                                                                                                      | `.agents/skills/new-gsd-milestone/SKILL.md`           |
| new-workspace               | Create a ready-to-use git worktree for the current repository at `~/src/<repo>-<name>` on a new branch `features/<name>`, branched from a freshly fetched origin/main, then run the repo's scripts/init/init.sh in it so dependencies, skills, and agent tooling are installed. Use when the user asks to create a new workspace, worktree, or feature-branch environment for the current repo, or invokes `/new-workspace <name>`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `.agents/skills/new-workspace/SKILL.md`               |
| readme                      | How to change README.md and its localized copies (README.\*.md) in this project -- the writing pass every passage gets and the rule that keeps translations in sync. Use when adding or changing text in README.md or any README.\*.md.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `.agents/skills/readme/SKILL.md`                      |
| show-me                     | Help the user understand the current topic visually with concise diagrams, code-shape sketches, and focused HTML artifacts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `.agents/skills/show-me/SKILL.md`                     |
| simple-english              | \| Write or rewrite text in plain, layman-readable English in the spirit of ASD-STE100 Simplified Technical English: short sentences, active voice, simple tenses, one word one meaning, condition before command, every technical term defined at first use, no AI slop. Default mode is Plain. Strict mode applies full STE vocabulary compliance when the user names STE, ASD-STE100, or compliance. Use for documentation, READMEs, runbooks, procedures, error messages, release notes, incident reports, API guides, and explanations for readers outside the field. Also use when the user says "STE", "Simplified Technical English", "ASD-STE100", "plain English", "layman's terms", "explain it simply", "no jargon", "de-slop", "make this readable", "write for non-native readers", or asks for docs that translate well. The same rules govern the reply: answer first, prose by default. | `.agents/skills/simple-english/SKILL.md`              |
| tui-design                  | Design, build, refactor, or review terminal interfaces--full-screen TUIs, interactive prompts, and command-line tools. Use for terminal-app layout and UX, CLI behavior, ncurses-style tools, dashboards, REPLs, fzf-like pickers, and libraries such as Bubble Tea, Ratatui, Textual, or Ink, including requests that name a known TUI such as lazygit, k9s, btop, helix, or yazi instead of saying "TUI." Do not use for browser or web UI, native GUI, editor or font configuration, or backend and shell work that has no terminal interface.                                                                                                                                                                                                                                                                                                                                                        | `.agents/skills/tui-design/SKILL.md`                  |
| typescript-style            | TypeScript style for this project -- the Google Style Guide rules the toolchain does not enforce, the comment and test-title policy, and how to review against them. Use when writing, changing, or reviewing any .ts file.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `.agents/skills/typescript-style/SKILL.md`            |
| typescript-unit-tests       | Unit test rules for this TypeScript project -- which test modules exist, how source is shaped for them, how cases, doubles, and boundaries are written, and how to review them. Use when planning, writing, changing, or reviewing extensions/pi-claude-marketplace/**/\*.ts or test/**/\*.ts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `.agents/skills/typescript-unit-tests/SKILL.md`       |

<!-- GSD:skills-end -->
