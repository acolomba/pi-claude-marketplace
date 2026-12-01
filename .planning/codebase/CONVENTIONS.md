---
last_mapped_commit: 5960d1c02ed242faa6accd4c1ff5da8c84f2accd
last_mapped_at: 2026-10-05
---
# Coding Conventions

**Analysis Date:** 2026-11-30

## Naming Patterns

**Files:**

- `kebab-case.ts` throughout (`atomic-json.ts`, `git-failure-classifiers.ts`, `notify-context.ts`)
- Suffix conventions signal role: `*-fake.ts` (reusable concern-owned test doubles, such as `test/platform/git-ops-fake.ts`), `*.test.ts` (tests), `errors.ts` / `errors-bridges.ts` (typed error classes grouped by layer)

**Functions:**

- `camelCase`, verb-first (`atomicWriteJson`, `resolveStrict`, `loadMarketplaceManifestUncached`)
- Local configurable doubles use production-role factory names (`createGitOps`, `createHostedManifestFetch`); reusable concern-owned abstractions retain explicit `create*Fake` names (`createGitOpsFake`, `createRemovalOpsFake`)
- Classifier/predicate functions use `is*`/`classify*`/`looksLike*` naming

**Variables:**

- `camelCase`; `SCREAMING_SNAKE_CASE` for module-level constants (`GITHUB_HOST`)

**Types:**

- `PascalCase` for interfaces, types, classes (`GitAuthBundle`, `GitOps`, `RemovalOpsFake`)
- Error classes always suffixed `Error` and always `extends Error` (see Error Handling below)

## Code Style

**Formatting:**

- Prettier config `.prettierrc.json` at repo root
  - `printWidth: 100`, `tabWidth: 2`, `trailingComma: "all"`, `useTabs: false`
- Run via `npm run format` / `npm run format:check`

**Linting:**

- ESLint 10 flat config: `eslint.config.js` at repo root (`npm run lint` runs `eslint extensions test features scripts eslint.config.js --max-warnings 0` with a content cache, so any warning fails it)
- Extends `tseslint.configs.strictTypeChecked` + `stylisticTypeChecked` (full type-aware strict linting)
- Plugins: `@stylistic`, `import-x`, `sonarjs`
- Key rules:
  - `no-console: "warn"` (console output is discouraged; see IL-2/IL-3 in project constraints), and off for `extensions/pi-claude-marketplace/**`, where the fallow rule pack bans console calls
  - `@typescript-eslint/no-unused-vars`: error, with `^_` ignore pattern for args/vars/caught errors
  - `@typescript-eslint/explicit-module-boundary-types: "error"` — all exported functions must declare return types
  - `@typescript-eslint/array-type: "off"` and `restrict-template-expressions: "off"` — deliberately not enforced (either `T[]` or `Array<T>` is fine; numeric template interpolation is fine)
  - `sonarjs/cognitive-complexity: ["error", 15]` in the production block of `eslint.config.js` — turned `"off"` only for a narrow set of blocks
  - `sonarjs/no-identical-functions`, `no-inverted-boolean-check`, `no-nested-conditional`, `no-nested-template-literals`: all error
  - `curly: ["error", "all"]` — braces always required
  - `@stylistic/padding-line-between-statements`: blank line required after every block-like statement
  - `prefer-object-has-own: "error"`
  - `no-await-in-loop: "error"` on `extensions/pi-claude-marketplace/**` as the local S9382; every site carries a `// eslint-disable-next-line no-await-in-loop -- <reason>` naming the constraint that forces sequence
  - `@typescript-eslint/unbound-method` stays on in tests. Where a strong-mock expectation records a call through the method reference, the line carries a reasoned `// eslint-disable-next-line @typescript-eslint/unbound-method -- <reason>`: the built-in registration tests hold three (one in `test/orchestrators/mcp/builtin-registration-step.test.ts`, two in `test/bridges/mcp/builtin-registration.test.ts`), which follow the strong-mock precedent of `test/orchestrators/marketplace/info.test.ts`
- **Sonar rules have separate production and test policies.** The production block spreads `sonarjs.configs.recommended.rules` over `extensions/pi-claude-marketplace/**/*.ts`, then reasserts the cognitive-complexity ceiling of 15. Spread the rules rather than extending the preset: the preset redeclares the plugin and has no file scope. Tests additionally enable `assertions-in-tests`, `no-empty-test-file`, and `no-trivial-assertions` at error. Ten exact type-only owners are exempt only from `no-empty-test-file`; their compiler proofs remain required. Twelve explained call-site exceptions (an `eslint-disable-next-line sonarjs/assertions-in-tests` with a reason: two in `test/shared/notify-context.test.ts`, ten in `test/orchestrators/plugin/staging-diagnostics.test.ts`) preserve strict-mock verification that Sonar cannot follow. The [measured test policy](../milestones/test-backlog-phases/02-sonar-rules-for-tests/02-SONAR-POLICY.md) records all remaining cluster dispositions as measured when it was written; the full recommended preset is not enabled for tests.
- **Extension-scoped output discipline** lives in the fallow rule pack (`rule-packs/architecture.json`, see the Fallow section): `no-stdio`, `no-console` with its two companion rules, and `notify-chokepoint` (IL-2/IL-3). Inside the extension, ESLint sets `no-restricted-syntax` and `no-restricted-imports` only in BLOCK F, the NFR-5 rule.
- Ignored paths: `.claude/`, `.opencode/`, `.pi/`, `.planning/`, `build/`, `coverage/`, `dist/`, `node_modules/`, `tmp/`, `test/live-uat/` (standalone `.mjs` UAT drivers excluded from typed tree)

**Fallow (whole-graph static analysis) — a second, independent complexity/duplication/dead-code gate:**

- `.fallowrc.json` at repo root; `production: { deadCode: true, health: false, dupes: false }`. Its `entry` list names one module, the extension entry point `extensions/pi-claude-marketplace/index.ts`, and it has no `ignoreExports` key.
- **Frozen exports a later phase consumes.** When a module or an export is frozen (no later phase may edit its file) but only a later phase consumes it, `.fallowrc.json` makes the module an `entry` and lists the export by name in a per-file `ignoreExports` entry (`{ "file": ..., "exports": [...] }`). Never put a `fallow-ignore` source marker in a frozen file: once the consumer lands, fallow reports the marker as stale, and the consumer's phase cannot remove it. fallow never reports an `ignoreExports` name as stale, so the phase that lands the consumers removes the entry. For mcp-builtin, the last frozen-module entries and exemptions were removed once the combined tree consumed their exports, and none remain: an export that still had no consumer lost its `export` keyword instead of keeping an exemption (D-P6-08, D-P6-21).
- `npm run fallow` first runs `fallow rule-pack test` and fails on a rule-pack `WARN` (see the `rulePacks` bullet), then runs four sub-gates in sequence, each `--fail-on-issues`: `fallow dead-code`, `fallow dead-code --no-production --circular-deps --re-export-cycles`, `fallow health`, `fallow dupes`. The second dead-code run exists because `production.deadCode` scopes the first one to the production entry graph, which leaves a cycle under `test/` or `scripts/` reported by nothing; it stays filtered to the two cycle classes because a bare `--no-production` run also re-reads the production-mode suppressions as stale
- `npm run check` is `check:static` (`typecheck`, `lint`, `lint:workflows`, `fallow`, `format:check`, `test:corresponding`, and `check:features`, run in parallel by `scripts/run-parallel.mjs`), then `test:unpaired`, `test:integration`, `test:cucumber` (the cucumber suite under the `adapter` profile, then the `builtin` profile), and `test:coverage:direct:all` — **fallow is a mandatory member of the check chain, not an optional extra.** Always mention it when describing "the gate." The pre-commit hook runs `check:commit`: `check:static`, `test:unpaired`, and direct coverage for the staged pairs only.
- `health` thresholds: `maxCyclomatic: 20`, `maxCognitive: 15`, `maxCrap: 0`. **`maxCrap: 0` means CRAP is OFF, not maximally strict** -- delete the line and fallow falls back to its own default of 30, scores CRAP from a `static_estimated` coverage model, and reports 950 findings on a clean tree (measured on fallow 3.27.0). It must stay. **This is a second, independently-computed cognitive-complexity ceiling layered on top of ESLint's `sonarjs/cognitive-complexity: 15`** — the two tools use different algorithms and do not agree on a given function's score. A function can pass one and fail the other; both gates must be satisfied. Currently there are **zero** `health.thresholdOverrides` entries in `.fallowrc.json` — no function has an approved exception.
- `boundaries.zones` (14 zones: entry, edge, orchestrators, bridges-agents, bridges-commands, bridges-mcp, bridges-skills, bridges-hooks, bridges-workflows, domain, transaction, persistence, platform, shared) is a **finer-grained** architecture-boundary gate than ESLint's `import-x/no-restricted-paths` (which only distinguishes the coarser `bridges` as one zone). It is the only mechanism that forbids one bridge kind from importing a sibling bridge kind (e.g. `bridges-skills` importing `bridges-agents`).
- `rulePacks` loads `rule-packs/architecture.json`. Its rules cover `extensions/pi-claude-marketplace/**` only and report as `policy-violation`, an error, in the first `fallow dead-code` run: `no-stdio` (IL-2, no exemption); `no-console` (IL-2), which leaves out `persistence/migrate.ts` and `shared/debug-log.ts`, whose companion rules `migrate-console-warn-only` (IL-3) and `debug-log-console-error-only` (OBS-01) ban every other console method there; `notify-chokepoint` (IL-2, all but `shared/notification-dispatch.ts`); `pi-peer-chokepoint` (NFR-11, all but `platform/pi-api.ts`); `isomorphic-git-chokepoint` (D-SG-01 / SG-TRN-01, no exemption: every git operation runs system git); `child-process-chokepoint` (D-SG-01 / D-PL9-11 / D-CF1-02, all but `platform/git-process.ts`, `bridges/hooks/dispatch-exec.ts`, `bridges/hooks/async-rewake/registry.ts`, `platform/package-manager.ts`, and `platform/prompt-shell.ts`); `proper-lockfile-chokepoint` (D-06, all but `transaction/with-state-guard.ts`); `write-file-atomic-chokepoint` (NFR-1, all but `shared/atomic-json.ts`, whose `atomicWriteJson` and `atomicWriteText` are the atomic writers, and two rollback paths that restore saved bytes: `bridges/mcp/stage.ts`, `orchestrators/plugin/prune-rollback.ts`); `no-network-modules` (IL-4 / NFR-5, no exemption); and `fetch-chokepoint` (IL-4 / NFR-5, `fetch` and `globalThis.fetch`, all but `platform/hosted-manifest-fetch.ts`, D-PL5-07, D-SG-27). Measured on fallow 3.27.0: `banned-import` sees static imports, re-exports, and `import("x").T` type references, but not a dynamic `import()`. `banned-call` sees call sites only, follows import aliases, and reports one finding per callee per file. A rule whose `files` globs match no analyzed file only logs a `WARN` and passes, so `npm run fallow` first runs `fallow rule-pack test` and fails on any `WARN` line that names a rule pack. That check reads fallow's message text: after a fallow upgrade, point one companion rule at a missing file and confirm that `npm run fallow` fails.
- No `duplicates.threshold`: since fallow 3.32, `fallow dupes --fail-on-issues` fails on every clone group, so a percentage limit adds nothing. `.fallowrc.json` has no `duplicates.ignoredClones` entry either, because every reviewed clone group on this branch has a mid-expression fingerprint and carries an inline marker instead (see Suppressions). **An `ignoredClones` key is the group's report fingerprint plus its instance count, `dup:<fingerprint>:<count>`. Fallow hashes each clone fragment as a standalone file, so a fragment that starts or ends mid-expression yields no tokens; all such groups share one hash, and fallow tells them apart with a `dup:<16 hex>-rN` handle numbered per report, which `fallow dupes` and `fallow audit` number differently for the same group. A `-rN` or `-NN` handle is never a key, because it matches a different group in the other report. A reviewed group of this kind gets an inline marker instead (see Suppressions).**
- Suppressions: exactly **54** `fallow-ignore` markers exist repo-wide as of this analysis (verify with `rg -n "fallow-ignore" extensions features test scripts`). The submodule and commit-pin work (D-SG-36 to D-SG-40) added none and removed none: each temporary `ignoreExports` entry it needed was removed by the change that landed the export's consumer. Six are `fallow-ignore-file unused-file`: five on the standalone operator-run drivers `test/live-uat/{manifest-absence-canary,workflow-storage-canary,workflow-agent-failure-canary,openai-stub-server,mcp-adapter-canary}.mjs`, and one on the standalone gate script `scripts/check-phase10-coverage.mjs`. Seventeen are `unused-export`. Twelve sit on default exports that a loader reads by name: `extensions/pi-claude-marketplace/index.ts`, loaded via `pi.extensions`, and the eleven harness Pi extensions that Pi's `--extension` loader reads, `features/lib/{pi-registry-probe/extension,pi-launch-environment,builtin-mcp-stand-in/extension,mcp-builtin-config-probe/extension,unreadable-namespace-tool,github-redirect/extension,hook-case-tools,hook-result-observer,run-start-probe,boundary-continuer,boundary-refuser}.ts`. The thirteenth sits on `terminalScreen` in `features/lib/pi-tui.ts`, which only its unit test in `test/architecture/pi-tui-screen.test.ts` calls. Three sit in `platform/git-process.ts`, on `createGitProcess`, `NODE_GIT_HOST`, and `NODE_GIT_SPAWN`: only `NODE_GIT_PROCESS` in the same module and the module test use them. The last sits on `CleanupLeakError` in `shared/errors.ts`: `appendLeakToError` builds it and `withoutCleanupLeaks` reads it in the same module, and only tests narrow on it with `instanceof`. When a production module imports one of these names, fallow reports its marker as stale, and the marker must be removed. A frozen export that only a later phase consumes takes an `ignoreExports` entry instead (see the bullet above). Five are `private-type-leak`: one in `domain/resolver-types.ts`, and two each in `orchestrators/plugin/install-flow-planning.ts` and `orchestrators/plugin/install-flow-dependency-ledger.ts`, on the structural ports their composition root adapts. One is `unused-type`: `bridges/hooks/async-rewake/registry.ts`, a published compatibility type. Twenty-five are `fallow-ignore-next-line code-duplication`, each above a reviewed clone group: the agents and commands commit-and-rollback shape (two markers, both in `bridges/agents/stage.ts`); the commands and skills bridge pair (two markers in `bridges/commands/stage.ts`, two in `bridges/skills/stage.ts`, and one in `bridges/skills/unstage.ts`); the Bash and PowerShell substitution scanners; the star and globstar matchers in `if-field/glob.ts`; the async-rewake and synchronous dispatch stdin guards (marked in `async-rewake/registry.ts` only); the two-scope completion walks (`edge/completions/data.ts`); the shared argument prologues of the `install`, `bootstrap`, and `marketplace autoupdate` handlers; the hooks hydration in `orchestrators/plugin/enable-disable.ts`; the CLI prologue that `scripts/check-workflow-install-scripts.mjs` shares with the blueprint-owned `scripts/check-corresponding-tests.mjs`; and, under `test/`, the catalog fixtures and the two integration child processes. A group whose copies sit in two files may carry a marker in each. None of these groups has a stable `ignoredClones` key. Such a marker hides every clone instance whose span contains the next line, and fallow never reports a `code-duplication` marker as stale, so when a marked span changes, delete its marker, run `npx fallow dupes`, and restore the marker only above a line the reviewed group still spans. No complexity finding is suppressed. Every marker carries a `--` justification.
- The Lint workflow's `fallow-audit` job gates pull requests on newly introduced findings only. It installs the npm dependencies first, and it fails on a `warn` verdict (a clone group the change adds) or a degraded analysis as well as on `fail`. It is distinct from the full `npm run fallow` gate.
- **A gate's run over the real tree is its only committed proof.** Do not commit negative controls or planted-violation tests for a gate; `npm run check` is the only full verdict. The D-v1.0-01-11 ledger-import rule and the NFR-5 network-free rule are ESLint rules that report at the offending line: BLOCK C in `eslint.config.js` carries the layer and ledger zones (`PLUGIN_LEDGERS`, `MARKETPLACE_LEDGERS`), and BLOCK F carries the default-deny network-free rules over every `orchestrators/` and `domain/` module outside `NETWORK_SEAMS`.

## Import Organization

**Order (enforced by `import-x/order`):**

1. `builtin` (node:*)
2. `external` (npm packages)
3. `internal`
4. `parent`
5. `sibling`
6. `index`
7. `object`
8. `type` (type-only imports last)

- `newlines-between: "always"` — blank line between each group
- `alphabetize: { order: "asc", caseInsensitive: true }` within each group
- Type-only imports (`import type { ... }`) are grouped separately and placed last — see `test/shared/atomic-json.test.ts` and `test/platform/git-ops-fake.ts` for the pattern:
  ```ts
  import assert from "node:assert/strict";
  import test from "node:test";

  import { atomicWriteJson } from "../../extensions/pi-claude-marketplace/shared/atomic-json.ts";
  ```
- Test files import production modules with explicit `.ts` extensions (ESM-native resolution, no build step for tests)
- Reusable test fakes use **type-only** imports when they need only production contracts, which avoids pulling production modules into pure support files (see `test/platform/git-ops-fake.ts`)

**Path Aliases:**

- None detected — imports use relative paths (`../../extensions/pi-claude-marketplace/...`)

## Error Handling

**Pattern: typed error classes, one per failure mode**

All domain errors live in `extensions/pi-claude-marketplace/shared/errors.ts` (bridge-specific errors in `errors-bridges.ts`, path errors in `path-safety.ts`). Every error:

- `extends Error`
- Sets `this.name = "<ClassName>"` in the constructor (so `error.name` matches the class name even after minification/transpilation)
- Carries typed, readonly public fields for structured data callers need (never encode structured data only in the message string)
- Has a doc comment citing the requirement/decision ID it implements (e.g. `MA-6`, `D-48-A`, `ATTR-07`)

Example (`extensions/pi-claude-marketplace/shared/errors.ts`, `StaleSourceCloneError`):

```ts
export class StaleSourceCloneError extends Error {
  readonly absPath: string;
  readonly mpName?: string;
  constructor(absPath: string, mpName?: string) {
    super(`stale source clone at ${absPath}`);
    this.name = "StaleSourceCloneError";
    this.absPath = absPath;
    if (mpName !== undefined) {
      this.mpName = mpName;
    }
  }
}
```

Errors that wrap an underlying cause pass `{ cause }` through the `Error` constructor's second argument rather than swallowing or re-stringifying it (`MarketplaceUpdateError`, `extensions/pi-claude-marketplace/shared/errors.ts`).

**Discrimination:** callers narrow on `instanceof`, never on message substring matching or `error.name` string comparison (per the `InvalidMarketplaceManifestError` doc comment in `extensions/pi-claude-marketplace/shared/errors.ts`, which explicitly replaced legacy `SyntaxError`/substring-matched failures with a typed class).

**Optional fields:** constructors accept `opts?: { cause?: unknown; retryHint?: string }`-shaped option bags for errors with more than 2 optional fields, rather than long positional parameter lists.

## Logging

**Framework:** No logging library. Inside the extension, the fallow rule `architecture/no-console` bans every `console.*` call except two: the `console.warn` for a load-time legacy-migration save failure in `persistence/migrate.ts` (IL-3) and the env-gated `console.error` in `shared/debug-log.ts` (OBS-01). Companion rules hold each of those files to its one method. `hookDebugLog` redacts every line it writes through `redactShownText` (D-SG-35), so a call site may pass a URL, a path, or git's output without redacting it first, and each failed git run adds one `[git]` line naming the git subcommand, its kind, and its exit code (D-SG-33). Elsewhere, `no-console` is `"warn"` for `scripts/` and `eslint.config.js` (tests turn it off), and a warning fails `npm run lint`.

**User-visible output:** All output goes through `ctx.ui.notify(message, severity)` inside `extensions/pi-claude-marketplace/shared/notification-dispatch.ts` — the sole sanctioned call site — fed by `notification-types.ts`, `notification-grammar.ts`, `notification-summary.ts`, `notify-context.ts`, and `notify-reasons.ts`. Direct `process.stdout`/`process.stderr` calls are forbidden inside `extensions/pi-claude-marketplace/**` by one gate, the fallow rule `architecture/no-stdio`, which has no exemption. A direct `ctx.ui.notify` call outside `shared/notification-dispatch.ts` trips `architecture/notify-chokepoint`.

## Comments

**When to Comment:**

- Non-obvious "why", not "what" — see `.agents/skills/typescript-style/rules/comments.md`
- Comments and test titles cite durable spec IDs (`D-NN`, `NFR-N`, `PRL-NN`, `MA-N`, `ATTR-NN`, etc.) as traceability anchors, not GSD process artifacts (no `Phase NN`, `Plan NN`, `Wave N`, `Pitfall N` references — these rot as planning docs are archived)
- File-level or class-level JSDoc-style block comments explain rationale, cross-references to sibling files, and behavior contracts (see `test/platform/git-ops-fake.ts`, and `extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts` describing why the module exists where it does and the import invariant that keeps a cycle from reforming)

**JSDoc/TSDoc:**

- Used selectively above exported classes/functions with non-obvious behavior; not required on every export
- Format: `/** ... */` block above the declaration, often citing the implementing requirement ID inline

## Function Design

**Size:** Bounded by **two independently-computed complexity gates**: ESLint's `sonarjs/cognitive-complexity: 15` and fallow's `health.maxCognitive: 15` / `health.maxCyclomatic: 20`. The two tools disagree on a given function's cognitive-complexity score (different algorithms), so a function must pass both independently — do not treat a green ESLint run as proof fallow will also be green, or vice versa. Keep functions small and flat; avoid nested conditionals (`sonarjs/no-nested-conditional` is also an ESLint error).

**Parameters:** Prefer explicit positional parameters for 1-3 required values; switch to an `opts` object for anything with optional/named fields (see `MarketplaceUpdateError` constructor above).

**Return Values:** All exported functions must have explicit return type annotations (`@typescript-eslint/explicit-module-boundary-types: "error"`).

**Dependency injection over test-only seams:** when a function needs to be testable against a side-effecting dependency (subprocess spawn, git ops, file removal), pass that dependency in as a parameter — making it part of the function's public interface — rather than exposing a `_setXForTest`-style module-global seam that reaches inside the module from a test. If testing a unit is hard without such a seam, treat that difficulty as a signal the dependency wants to be an explicit collaborator (its own module/interface), not a reason to punch a test-only hole in the production module. `extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts` is the worked example of extracting shared state into its own leaf module specifically so the modules that need it can take it as an explicit import rather than reaching into a hub module's internals; the same principle applies to role-named local factories such as `createGitOps` and reusable concern-owned abstractions such as `createGitOpsFake`, which are passed as constructor or function arguments and never patched onto a shared global. The hooks bridge does the same with its tool view: `compositeHandlerFor` and `toolResultCompositeHandler` (`bridges/hooks/dispatch.ts`) take a defaulted last parameter `tools: HookToolView = createHookToolView(pi)`, next to the defaulted `executor`, and creating the view reads nothing, so a test passes its own view and production reads `pi.getAllTools()` only when an event dispatches (P5-DC-19).

## Module Design

**Directory layers** under `extensions/pi-claude-marketplace/`: `domain/`, `orchestrators/`, `bridges/`, `edge/`, `platform/`, `persistence/`, `transaction/`, `shared/` (see ARCHITECTURE.md/STRUCTURE.md for layering rules).

**Exports:** Named exports only observed — no default exports in sampled files.

**Barrel Files:** Barrels exist per bridge kind (`bridges/<kind>/index.ts`, all six) and at `orchestrators/import/index.ts`. The aggregate `bridges/index.ts`, the `orchestrators/{marketplace,plugin}/` barrels, and the layer-level barrels (`domain/`, `edge/`, `orchestrators/`, `persistence/`, `transaction/`) were all removed as unreachable from the extension entry point. Barrels are not universally used across every directory (check per-directory before assuming one exists).

---

_Convention analysis: 2026-11-30_
