---
last_mapped_commit: 5960d1c02ed242faa6accd4c1ff5da8c84f2accd
last_mapped_at: 2026-10-05
---
# Technology Stack

**Analysis Date:** 2026-12-07

## Languages

**Primary:**
- TypeScript (strict mode) - all extension source (`extensions/pi-claude-marketplace/`) and tests (`test/`)

**Secondary:**
- YAML - agent and skill frontmatter. `bridges/agents/frontmatter.ts` reads agent frontmatter as YAML through Pi's `parseFrontmatter` (re-exported by `platform/pi-api.ts`), and on a failed parse retries once after the shared line-based repair in `shared/frontmatter-repair.ts` (D-PG7-01); it still emits the generated agent frontmatter line by line. `bridges/skills/frontmatter-degrade.ts` stays line-based (no nested mappings). Plugin and marketplace manifests are JSON and go through `JSON.parse`
- Markdown - documentation, agent/skill/command definitions consumed as plugin artifacts

## Runtime

**Environment:**
- Node.js `^22.22.2 || ^24.15.0 || >=26.0.0` declared in `package.json` `engines`; CI pins and runs the pipeline on Node 24 only (`.github/workflows/ci.yml`, D-01: single-Node-version matrix, justified there by `write-file-atomic@^8`'s `^22.22.2 || ^24.15.0 || >=26.0.0` engine floor and native TS-strip support)
- ESM-only (`"type": "module"` in `package.json`)
- HTTP hooks use Node's `http.Agent` and `https.Agent` with `proxyEnv` and Node's certificate trust at startup. Only `platform/http-hook-request.ts` has a `no-network-modules` exemption for `node:http`, `node:https` and `node:dns`. The adapter pins direct connections to checked addresses and preserves the original TLS name (D-RG11-03, D-RG11-05). The unchanged `fetch-chokepoint` rule reserves `fetch` for hosted catalogs in `platform/hosted-manifest-fetch.ts`.
- `tsconfig.json` targets `ES2022`, `module`/`moduleResolution: NodeNext`, `noEmit: true` (type-checking only; no build/transpile step -- Node's native TS stripping runs `.ts` files directly)

**Package Manager:**
- npm (lockfile: `package-lock.json`, present and committed; CI uses `npm ci`)

## Frameworks

**Core:**
- No web/app framework -- this is a Pi extension (library-style), not a server or SPA
- `@earendil-works/pi-coding-agent` (peer dep `>=1.9.1`, also a dev dep) - the Pi extension host API (`ctx.ui.notify`, `resources_discover`, `session_start`, tool registration)
- `@earendil-works/pi-tui` (peer dep `*`, also a dev dep) - Pi terminal UI primitives
- `@earendil-works/pi-ai` (exact dev dep) - the faux model provider that the cucumber harness loads
- `pi-subagents` (optional peer dep `>=0.89.2`, D-CPR-01) - soft-dependency companion extension for agent artifact rendering; degrades gracefully when absent; a background child is detected by the `PI_SUBAGENT_CHILD=1` variable its runner sets (`platform/subagent-child.ts`, D-MB-12), and there the load and the agent grants step change no installation state; a `context: fork` skill or command runs on a runtime agent that the extension registers for each fork on pi-subagents' event bus, a waiting fork as a structured delegation whose child loads `fork-child.ts`, and a background fork as an RPC `spawn` with `extensionBindings` (D-RG6-02 to D-RG6-04); the integration tests install the declared floor, which `test/integration/optional-peer-suite-versions.json` also names (D-PG1-02), into `node_modules/.cache/optional-peers` through `scripts/install-test-peers.mjs`
- `pi-mcp-adapter` (optional peer dep `>=7.0.1`, with no upper bound, D-CPR-02) - soft-dependency companion extension that serves MCP servers; never a dependency, devDependency, or lockfile package (PIFL-03); the integration tests install its declared floor into `node_modules/.cache/optional-peers` through `scripts/install-test-peers.mjs`
- `@quintinshaw/pi-dynamic-workflows` (optional peer dep `>=3.15.0`, with no upper bound, D-CPR-02, `pi.extensions` entry `extensions/workflow.ts`) - soft-dependency workflow engine that runs saved workflow scripts; never a dependency, devDependency, or lockfile package; `scripts/install-test-peers.mjs` installs its declared floor into `node_modules/.cache/optional-peers`

**Testing:**
- `node:test` (Node's built-in test runner) - suites under `test/{architecture,bridges,domain,edge,orchestrators,persistence,platform,shared,transaction}/**/*.test.ts` plus `test/index.test.ts` (`npm test`; `npm run test:modules` is the same minus `architecture`; `npm run test:unpaired` runs `test/architecture/**` plus `test/{domain,platform}/**/*-fake.test.ts`, the tests with no source pair), plus a separate `test/integration/**/*.test.ts` suite (`npm run test:integration`, which first runs `scripts/install-test-peers.mjs`) and `test/e2e/**/*.test.ts` (`npm run test:e2e`, pinned ref; `npm run test:e2e:canary-marketplace` runs against floating `main`)
- Real temporary directories (`mkdtemp`, plus a `withHermeticHome` helper) for filesystem isolation -- no in-memory filesystem layer is used
- Coverage via `node --test --experimental-test-coverage` with `lcov` reporters. `npm run test:coverage:direct:all` runs each source-test pair alone and merges each pair's record for its own source into `coverage/direct.lcov`, the only report SonarCloud reads (`sonar.javascript.lcov.reportPaths=coverage/direct.lcov` in `sonar-project.properties`). `npm run test:coverage` also writes the partial-surface `coverage/integration.lcov` and `coverage/e2e.lcov`, which stay out of Sonar

**Build/Dev:**
- No bundler/build step -- TypeScript is type-checked only (`tsc --noEmit`); Node runs `.ts` sources natively
- `eslint` with flat config (`eslint.config.js`; `npm run lint` passes `--max-warnings 0` and covers `extensions test features scripts eslint.config.js`), including the architecture-boundary rules (BLOCK C), the NFR-5 git-surface rules (BLOCK F), whose zones include the reset boundary: only `orchestrators/reset/` may import `orchestrators/reset/legacy/` (RMV-07, D-NBC-13). The output and import bans live in the fallow rule pack
- `prettier` for formatting (`npm run format` / `format:check`)
- `fallow` (exact pin) - whole-graph static analysis (`.fallowrc.json`). `npm run fallow` first fails on any rule-pack `WARN` that `fallow rule-pack test` prints, then chains its subcommands, each `--fail-on-issues --format human`:
  - `fallow dead-code` (entries `extensions/pi-claude-marketplace/index.ts` and `extensions/pi-claude-marketplace/fork-child.ts`, the two `entry` modules of `.fallowrc.json`, which has no `ignoreExports` key), scoped to production reachability by `production.deadCode`
  - `fallow dead-code --no-production --circular-deps --re-export-cycles`, which carries the two cycle classes across `test/` and `scripts/`
  - `fallow health` (`maxCyclomatic: 20`, `maxCognitive: 15`, plus `maxCrap: 0`, which switches CRAP OFF -- see the CRAP note in TESTING.md before touching it)
  - `.fallowrc.json` also loads `rulePacks: ["rule-packs/architecture.json"]` (rules: `no-stdio`, `no-console`, `debug-log-console-error-only`, `notify-chokepoint`, `pi-peer-chokepoint`, `isomorphic-git-chokepoint`, `proper-lockfile-chokepoint`, `write-file-atomic-chokepoint`, `child-process-chokepoint`, `no-network-modules`, `fetch-chokepoint`) enforcing output and import chokepoints
  - `fallow dupes` (it fails on every clone group, so `.fallowrc.json` sets no `duplicates.threshold` and no `duplicates.ignoredClones` entry; reviewed clone groups carry inline `fallow-ignore-next-line code-duplication` markers)
  - `.fallowrc.json`'s `boundaries` block defines the architecture zones (`entry`, `fork-child`, `edge`, `orchestrators`, `bridges-agents`, `bridges-commands`, `bridges-mcp`, `bridges-skills`, `bridges-hooks`, `bridges-workflows`, `domain`, `transaction`, `persistence`, `platform`, `shared`) with an explicit allow-list of legal import edges between zones -- finer-grained than the ESLint `no-restricted-paths` gate and the only mechanism enforcing that cross-bridge imports (e.g. `bridges-agents` -> `bridges-commands`) are forbidden. `rulePacks` loads `rule-packs/architecture.json`, the call and import bans for `extensions/pi-claude-marketplace/**` (stdio, console, direct `ctx.ui.notify`, the Pi peer, `isomorphic-git`, `proper-lockfile`, `write-file-atomic`, network modules, and `fetch`), each limited to its sanctioned files and reported as `policy-violation`. The `isomorphic-git` ban has no sanctioned file (D-SG-01)
  - CI runs a separate `fallow-audit` job (`.github/workflows/lint.yml`) using the vendor action `fallow-rs/fallow` with `command: audit`, `format: github-annotations` -- this gates PRs on newly-introduced findings only, distinct from the full `npm run fallow` gate that `npm run check` runs. The job installs the npm dependencies first, and it fails on a `warn` verdict or a degraded analysis as well as on `fail`
- `pre-commit` framework (`.pre-commit-config.yaml`) runs trufflehog, gitlint, yamllint (with `--strict`, so a warning fails), yamlfmt, mdformat, markdownlint-cli2, zizmor, texthooks (smartquotes/dashes/ligatures/bidi-control fixers), plus the local hooks `prettier` (formats staged files) and `npm-check` (`pass_filenames: false`), which runs `npm run check:commit` when a staged file is a build input. Its `files:` pattern names the same build inputs as the `paths` list in `ci.yml`, which the `pull_request` trigger reuses through a YAML anchor, so a docs-only commit skips it

## Key Dependencies

**Critical:**
- System git (not an npm package) - the one git transport. Every git operation in `extensions/pi-claude-marketplace/platform/git.ts`, the functions that `DEFAULT_GIT_OPS` binds to the `GitOps` interface (clone, the SHA fetch, checkout, ref reads, `ls-remote`) runs the user's own `git` from PATH through `platform/git-process.ts`, with no fallback (D-SG-01, SG-TRN-01). A clone has one of three shapes. A plugin mirror of a `github` or `url` source is `--depth 1 --recurse-submodules --shallow-submodules`, its per-commit copy fills its submodules from the mirror's module stores with no network, and only a copy whose stores lack a commit runs `submodule update --init --recursive --depth 1` (D-SG-36); a `git-subdir` mirror and a commit-pinned plugin keep `--no-recurse-submodules` (C5). A marketplace clone is `--depth 1 --no-recurse-submodules`, then the D-SG-39 step fetches only the submodules that hold its plugin files, with `submodule update --init --recursive --depth 1 -- <paths>`. A marketplace pinned to a commit id clones its whole history with `--no-checkout --no-recurse-submodules --origin origin` and `--filter=blob:none` when the URL accepts it, fetches its branches and tags into `refs/marketplace-pin/*`, checks that one holds the commit, and writes the tree with `read-tree -u --reset HEAD`, which fetches files on demand, before the D-SG-39 step (D-SG-40). The commit check of D-SG-36 runs after every submodule fill. `-c submodule.recurse=false` stays on every command. A missing git fails as `{git missing}`. `isomorphic-git` is not a dependency, and the rule pack bans it in every extension file. The same module starts the user's own `ssh` (looked up in the absolute PATH entries only) for two fixed launches: the `ssh -T git@github.com` probe of a GitHub clone (TCP 22, 3 seconds) and the `ssh -G git@github.com` settings read of a plugin clone (SG-SSH-02, D-SG-18). A missing ssh starts nothing, and the probe then reads as not configured
- `typebox` (also a peer dep `*`) - runtime schema validation and discriminated-union modeling (e.g. `installable: true | false`). Pi's extension loader aliases `typebox` to its own pinned copy (1.3.27), so the extension runs on that version for users, and our `typebox` devDependency floor reaches only our own tests and type checks
- `write-file-atomic` - atomic JSON writes for `state.json`, `mcp-adapter.json`, and `agents-index.json` (`atomicWriteJson`), plus the `mcp.json` that only reset rewrites, to remove the entries an earlier release marked (RST-05), and atomic text writes for saved hook output (`atomicWriteText`), both in `shared/atomic-json.ts`
- `proper-lockfile` - cross-process file locking for `withStateGuard` concurrent-write detection

**Infrastructure:**
- `@types/proper-lockfile`, `@types/write-file-atomic` - type definitions (dev only)

## Configuration

**Environment:**
- No `.env` files present; no runtime environment-variable-based secrets detected in the extension itself
- `PI_CODING_AGENT_DIR` - honored to relocate the Pi user-scope agent directory (defaults to `~/.pi/agent/`)
- `TEST_CONCURRENCY` - optional env var controlling `node --test` concurrency in npm scripts
- `PI_CM_E2E_REF` - set to `pinned` (default `test:e2e`) or `main` (`test:e2e:canary-marketplace`) to select which upstream ref the e2e suite exercises
- `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` - the time limit of each git command, read again for every command by `platform/git-timeout.ts`: trimmed decimal digits above 0, capped at 2147483647, else 120000 ms (D-SG-13). The timeout remedy of a failed git command names it and the limit in seconds (D-SG-33)
- `PI_CLAUDE_MARKETPLACE_DEBUG` - when `1`, `shared/debug-log.ts` writes the debug log to stderr through its one `console.error`, every line redacted (OBS-01, D-SG-35), with one `[git]` line per failed git run (D-SG-33). The remedy of a git failure that printed nothing names it
- `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` - the JSON list of the tool limits of the open run (`orchestrators/run-settings/child-limits.ts`). The main Pi sets it while a skill's or command's `disallowed-tools` limits are open, and removes it at the end of the run, at the next run's start, and at every `session_start`; only a pi-subagents background child (`PI_SUBAGENT_CHILD=1`) reads it, once, in the factory, and a child that cannot read it (over 65,536 bytes, not JSON, or not a list of strings) refuses every tool call (D-RG5-07, D-RG5-04). When the run's rules are too large to write, the main Pi removes it and refuses every `Agent` call that starts a child while the run lasts
- `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS` - read once at load by `idleNotificationDelayMs` (`bridges/hooks/idle-notification.ts`): whole milliseconds from 1 to 2147483647 replace the 60-second delay of the `idle_prompt` notification, and any other value, an empty value included, gives 60000. `/reload` keeps Pi's environment, so a new value needs a new Pi (D-RG9-04)
- HTTP hooks read `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY` and their lowercase forms. Node reads `NODE_EXTRA_CA_CERTS` at startup. See [HTTP hook headers](../../docs/env-vars.md#http-hook-headers) for the separate variable lists that govern header values.
- `PI_SUBAGENT_EXTENSION_BINDINGS` - pi-subagents sets it in a background child to the `extensionBindings` of the launch. A fork's child (`PI_SUBAGENT_CHILD=1`) reads the namespace `pi-claude-marketplace/1`, `{claudeAgent, skill, rules}`, once, in the factory, and adds the rules to those of `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`; a binding that cannot be read refuses every tool call (`orchestrators/fork/fork-launch.ts`, D-RG6-04)
- `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE` - when `1`, `true`, `yes`, or `on`, a marketplace update whose freshness `ls-remote` cannot reach the remote keeps the checkout with a warning instead of failing; `marketplace update` and `plugin update`'s marketplace sync (PUP-2) read it, and a plugin mirror is never kept (D-SG-15)
- `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` - when set, each git request to an `https://github.com/` URL carries `-c url.<base>/.insteadOf=https://github.com/`, built by `shared/github-base-url.ts`, and each SSH spelling of a GitHub address (`git@github.com:`, `ssh://git@github.com/`, and the others) gets its own pair to the base; a base that holds `=` is refused; the recorded origin stays canonical (D-SG-16, D-SG-21, keeps D-MF-01). While it is set, a GitHub clone runs no ssh probe and no SSH attempt
- `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` - when `1`, `true`, `yes`, or `on` (`shared/upstream-flag.ts`, the reader D-SG-15's variable shares), a GitHub `owner/repo` source, a git-subdir `owner/repo` shorthand, and every GitHub tag read go over HTTPS, with no ssh probe and no SSH attempt; a url source spelled with an ssh address still clones, and lists its tags, as written (D-SG-24). The `test:e2e`, `test:e2e:canary-marketplace`, and `test:coverage:e2e` scripts set it to `1`, so the shell's value never reaches the e2e process. Claude Code's `CLAUDE_CODE_REMOTE`, which has the same effect there, is not read: Pi has no Claude Code remote-session git proxy (capability gap, D-SG-24)
- `GIT_ALLOW_PROTOCOL` - the user's list of the protocols git may use. The network lane of `platform/git-process.ts` removes it from git's environment and adds `-c protocol.<name>.allow=never` for each of `https`, `http`, `ssh`, and `file` that the list leaves out, as Claude Code does; an empty list bans all four, and the local lane keeps its own `GIT_ALLOW_PROTOCOL=/` (D-SG-38, D-SG-02)
- `GIT_SSH_COMMAND`, `GIT_SSH`, and `core.sshCommand` - the user's own ssh settings, read by `userSshOverride` in `platform/git.ts` (the first check of a plugin's GitHub clone plan, D-SG-18). With `GIT_SSH_COMMAND` or `GIT_SSH` in the environment Pi started with (an empty value counts), or `core.sshCommand` in the user's git config, a plugin's GitHub `owner/repo` clone skips the ssh probe and clones over SSH only. A failed config read counts as no setting. The extension never sets them for the user: git uses the chosen command for its own ssh, and the network lane builds its own `GIT_SSH_COMMAND` from that command, with batch-mode options, run from the neutral directory (D-SG-05, SG-PRC-02)
- `GIT_TERMINAL_PROMPT=0`, an empty `GIT_ASKPASS`, `GCM_INTERACTIVE=never`, and `credential.interactive=false` - set by `platform/git-process.ts` on every git command it starts, so git never prompts and asks only the user's own credential helpers (D-SG-05, D-SG-27)

**Build:**
- `tsconfig.json` - strict TypeScript compiler options (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `noUnusedLocals`, etc.), includes `extensions/**/*.ts` and `test/**/*.ts`
- `eslint.config.js` - flat ESLint config with `typescript-eslint`, `@stylistic/eslint-plugin`, `eslint-plugin-import-x`, `eslint-plugin-sonarjs` and `globals`, plus project-specific architecture-boundary rules
- `.fallowrc.json` - fallow zone/boundary/health/dupes configuration (see Build/Dev above)
- `.prettierrc.json` / `.prettierignore` - formatting config
- `sonar-project.properties` - SonarCloud project settings (`sonar.projectKey=acolomba_pi-claude-marketplace`, `sonar.organization=acolomba`), coverage report paths, and a documented `sonar.cpd.exclusions` list for deliberately-parallel-structure files (agents/commands bridge `stage.ts`, `orchestrators/plugin/shared.ts`, several `*.messaging.ts` files)

## Platform Requirements

**Development:**
- Node `^22.22.2 || ^24.15.0 || >=26.0.0` (engines range); CI runs on Node 24, and the local hooks of `.pre-commit-config.yaml` run on the Node on your `PATH`
- npm for dependency install
- `pre-commit` (Python-based framework) for the git hook pipeline

**Production:**
- Distributed as an npm package (`pi-claude-marketplace`) consumed as a Pi extension via `pi.extensions` in `package.json`, pointing at `./extensions/pi-claude-marketplace/index.ts`. The package also ships `extensions/pi-claude-marketplace/fork-child.ts`, which `pi.extensions` does not name: pi-subagents loads it by its absolute path in a fork's child (D-RG6-04)
- Runs inside a host Pi agent process (`@earendil-works/pi-coding-agent`) -- no standalone server or deployment target of its own
- Git sources need the user's system git on `PATH`; the extension bundles no git. The code has no version probe and no version floor: a missing git fails as `{git missing}`, and an unknown-option failure or exit 129 maps to the `git-too-old` kind (D-SG-06). The README documents git 2.25 or later. The newest option a command passes is `--end-of-options`, which needs git 2.24: it stands before the operands of `clone`, `fetch`, `ls-remote`, `config`, `tag`, `update-ref`, `for-each-ref`, and `read-tree`, and every other option is older. The newer hardening settings (`safe.bareRepository`, `init.defaultRefFormat`, `credential.interactive`, `GIT_NO_LAZY_FETCH`) are ignored by an older git (D-SG-06, D-CLS-07)
- Published to npm via GitHub Actions on `v*` tags (`.github/workflows/publish.yml`, which calls `ci.yml` as a reusable workflow via `workflow_call` before publishing, `id-token: write` for npm provenance)

## Check Output

Local `npm run check` output is quiet (`scripts/test-reporter.mjs` is the `node:test` reporter; fallow runs with `--quiet`). With `CI` set, every check prints at info level. `npm run check` = `check:static` + `test:unpaired` + `test:integration` + `test:cucumber` (the cucumber suite under the `adapter` profile, then the `builtin` profile, after `scripts/install-test-peers.mjs`) + `test:coverage:direct:all`; `check:commit` = `check:static` + `test:unpaired` + `test:coverage:direct:commit` (staged source-test pairs only). There is no whole-suite unit coverage run.

## CI Workflows

The workflow files in `.github/workflows/`:
- `ci.yml` - `workflow_call` (invoked by `publish.yml`), plus `push`/`pull_request` on `main` (one YAML-anchored `paths: &build_inputs` list of build inputs, reused for `pull_request` via `*build_inputs`, and named by the `npm-check` hook), plus `workflow_dispatch`. Jobs: `static` (`npm run check:static`, then `npm run test:unpaired`), `integration` (`npm run test:integration`), `behavioral` (`npm run test:cucumber:profile` in the matrix legs adapter lifecycle (`features/marketplace features/plugin`), adapter components (the component directories), and builtin all (`features`), with `fail-fast: false`; DUAL-03), `direct-coverage` (`npm run test:coverage:direct:all` on every event, uploads `coverage/direct.lcov`), `e2e-tests` (pinned ref), `sonarcloud` (calls `sonarcloud.yml` after `direct-coverage`), and `package` (`npm pack --dry-run`, after `static`, `integration`, `behavioral`, `e2e-tests`, and `direct-coverage`). The timeout of each `behavioral` leg is at least 1.5 times the leg's run on a hosted runner and never below 15 minutes (D-CF1-16). The `sonarcloud` job in `ci.yml` is a `uses:` call with no timeout of its own. All run on Node 24. There is deliberately no `push` trigger on `features/**` branches
- `lint.yml` - `push` and `pull_request` on `main` + `workflow_dispatch`. Jobs: `pre-commit` (runs the full `.pre-commit-config.yaml` pipeline via `pre-commit/action`, skipping `prettier` and `npm-check`) and `fallow-audit` (pull requests only; the vendor `fallow-rs/fallow` action, `command: audit`, `format: github-annotations`, `fetch-depth: 0`, after `npm ci --ignore-scripts`; a later step fails the job on a `warn` verdict or a degraded analysis) -- separate from and additional to the `npm run fallow` gate embedded in `npm run check`
- `sonarcloud.yml` - reusable workflow that `ci.yml` calls after `direct-coverage`; skipped for Dependabot and fork PRs (no secrets access), and `ci.yml` also skips the call for release tags; downloads `coverage/direct.lcov` from the same run, then runs `SonarSource/sonarqube-scan-action`
- `canary-marketplace.yml` - a daily `schedule` + `workflow_dispatch`; runs `npm run test:e2e:canary-marketplace` (`PI_CM_E2E_REF=main`) against floating upstream `main`
- `canary-pi.yml` - a weekly `schedule` + `workflow_dispatch`, plus `pull_request` on `main` for changes to the workflow file or to `scripts/install-test-peers.mjs`. One `canary` job with a `fail-fast: false` matrix of five legs on Node 24: the type check with the integration tests, the three behavioral shards of `ci.yml`, and the pinned e2e tests. After `npm ci --ignore-scripts`, each leg installs the newest `@earendil-works/pi-coding-agent`, `@earendil-works/pi-tui`, and `@earendil-works/pi-ai` with `npm install --no-save --ignore-scripts`, then runs `node scripts/install-test-peers.mjs --latest`, which writes the newest release of each companion to `test/integration/optional-peer-suite-versions.json` in the job's checkout and installs it. It floats Pi and the companions and keeps the marketplace pinned, and `canary-marketplace.yml` does the reverse. It runs no ESLint, fallow, or Prettier check, no `test:unpaired`, and no direct coverage. A red run is a signal only: it gates no pull request and no release, and `publish.yml` does not call it
- `publish.yml` - `push` on `v*` tags only; calls `ci.yml` via `workflow_call`, then publishes to npm with `--provenance` on success

---

*Stack analysis: 2026-12-07*
