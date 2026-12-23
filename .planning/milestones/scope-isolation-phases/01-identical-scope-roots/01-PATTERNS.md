# Phase 1: Identical Scope Roots - Pattern Map

**Mapped:** 2026-12-18
**Files analyzed:** 27 (5 new source, 5 new test/harness, 17 modified groups)
**Analogs found:** 26 / 27 (all paths below verified `git ls-files`-tracked; `E/` = `extensions/pi-claude-marketplace/`)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `E/platform/directory-identity.ts` (NEW) | utility (fs primitive) | file-I/O read | `E/shared/file-identity.ts` (bigint stat identity), `E/platform/workflow-home.ts` | role-match |
| `E/persistence/scope-roots.ts` (NEW) | service | transform | `E/orchestrators/state-generation.ts` (locationsFor per scope) | role-match |
| `E/orchestrators/scope-roots.ts` (NEW, thin probe) | service/probe | request-response | `E/orchestrators/state-generation.ts` | exact |
| `E/edge/scope-roots-gate.ts` (NEW) | middleware (gate) | request-response | `E/edge/state-generation-gate.ts` | exact |
| `E/edge/register.ts`, `E/edge/router.ts` | route wiring | request-response | self (GEN-03 wiring, register.ts:227-242) | exact |
| `E/edge/handlers/plugin/{list,info,search,pending,autoapply}.ts`, `.../marketplace/{list,info}.ts` | controller | request-response | self | exact |
| `E/edge/handlers/tools.ts` | controller | request-response | `stateGenerationRefusal` (tools.ts:165-191) | exact |
| `E/orchestrators/edge-deps.ts` | service | CRUD read | self `makeLocationsResolver` | exact |
| `E/orchestrators/reconcile/load.ts` | service | event-driven | `warnOtherGenerations`/`without`/`NO_MCP_LOAD_STEP` (load.ts:124-151, 290-312) | exact |
| `E/orchestrators/mcp/{agent-grants-step,builtin-registration-step}.ts`, `reconcile/option-withhold.ts`, `marketplace/background-pass.ts` | service | event-driven/batch | `isSubagentChild` early-skip (load.ts:298-305) | role-match |
| `E/orchestrators/reset/sweep.ts` | service | CRUD under lock | `readLegacyMcp` failed-row refusal inside `sweepLocked` (sweep.ts:139-190) | exact |
| `E/bridges/hooks/event-router.ts`, `E/index.ts` | provider/entry | event-driven | existing `projectTrusted` params | exact |
| `E/shared/notification-{types,resolve,grammar,json,wire,dispatch}.ts` + docs/schema | model/renderer | transform | `state-generation-refused` / `-skipped` arms | exact |
| `test/platform/directory-identity.test.ts` (NEW) | test | file-I/O | `test/platform/workflow-home.test.ts` (mkdtemp), `test/shared/file-identity.test.ts` (table cases) | role-match |
| `test/persistence/scope-roots.test.ts`, `test/orchestrators/scope-roots.test.ts` (NEW) | test | — | `test/orchestrators/state-generation.test.ts` | role-match |
| `test/edge/scope-roots-gate.test.ts` (NEW) | test | — | `test/edge/state-generation-gate.test.ts` | exact |
| `features/plugin/shared-scope-roots.feature` (NEW) | behavioral test | — | `features/plugin/state-generation-refusal.feature` | exact |
| `features/lib/pi-rpc.ts` `resolveRpcSandbox` + `features/support/world.ts` | harness | file-I/O | self (pi-rpc.ts:240-286) | exact |
| New step(s): link project `.pi` to agent dir; start Pi with aliased agent dir | step defs | — | `features/step_definitions/scope-state.steps.ts:91-124` (symlink Given at :98-113) | role-match |
| `test/architecture/pi-rpc-sandbox.test.ts` (NEW) | architecture test | — | none (no existing test of `resolveRpcSandbox`) | none |
| `.planning/PROJECT.md` D-SI-01 row, `AGENTS.md` NFR-2 line | docs | — | D-NBC-07 amendment precedent | exact |

## Pattern Assignments

### `E/edge/scope-roots-gate.ts` (copy of `E/edge/state-generation-gate.ts`, 61 lines)

Imports (lines 10-18) — edge imports the probe from `orchestrators/`, never `persistence/` (BLOCK C):
```ts
import { otherGenerationScopes } from "../orchestrators/state-generation.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { notifyStateGenerationRefused } from "../shared/notification-dispatch.ts";

import type { OtherGeneration } from "../orchestrators/state-generation.ts";
import type { ExtensionCommandContext } from "../platform/pi-api.ts";
import type { NotificationRun } from "../shared/notification-run.ts";
import type { CommandId, SelectedCommandRoute } from "./router.ts";
```
Exempt set + core (lines 22-61):
```ts
const EXEMPT_COMMAND_IDS: ReadonlySet<CommandId> = new Set<CommandId>([
  "plugin reset", "plugin help", "marketplace help", "plugin reload",
]);
export async function runThroughStateGenerationGate(
  route, ctx, run, dispatch: () => Promise<void>,
  probe: typeof otherGenerationScopes = otherGenerationScopes,
): Promise<void> {
  if (!("handler" in route) || EXEMPT_COMMAND_IDS.has(route.commandId)) { return dispatch(); }
  let others: readonly OtherGeneration[];
  try { others = await probe(ctx.cwd); }
  catch (error: unknown) {
    hookDebugLog(`state generation check skipped: ${errorMessage(error)}`, "state");
    return dispatch();          // <-- DIVERGE: new gate refuses writing routes on throw (fail closed)
  }
  if (others.length === 0) { return dispatch(); }
  for (const other of others) { notifyStateGenerationRefused(ctx, run, other); }  // no dispatch
}
```
Differences to apply: `plugin reset` is NOT exempt; exempt set is only help/help/reload; add a read-only table (`plugin list/search/pending`, `marketplace list/info`, plus `plugin info` without `--fetch` and `plugin autoapply` without positional — use `tokenizeArgs` from `edge/args.ts`); `dispatch` takes a view (`{ readScope: "user" }`). Keep table-driven to stay under cognitive 15.

### `test/edge/scope-roots-gate.test.ts` (copy of `test/edge/state-generation-gate.test.ts`)

Header + imports (lines 1-23); strong-mock dispatch/probe (lines 60-77):
```ts
import { mock, verify, when } from "strong-mock";
import { runWithNothingLoaded } from "../shared/notification-run-seeds.ts";
import { createNotificationBoundary } from "./notification-boundary.ts";
function handlerRoute(commandId: CommandId): SelectedCommandRoute {
  return { commandId, handler: () => Promise.resolve(), args: "" };
}
function createDispatch(calls: number) {
  const dispatch = mock<() => Promise<void>>({ exactParams: true, name: "dispatch" });
  if (calls > 0) { when(() => dispatch()).thenResolve(undefined).times(calls); }
  return dispatch;
}
```
Per-command loop shape (lines 80-130): `for (const commandId of GATED_COMMAND_IDS) test(\`GEN-03: ...\`, ...)` with `createNotificationBoundary(0, { value: CWD, reads: 1 })`, `when(() => probe(CWD)).thenResolve([]).times(1)`, arrange/act/assert comments, `verify(dispatch); verify(probe); verifyBoundary();`. Lines 25-58 list every `CommandId` — reuse to build GATED / READ_ONLY / EXEMPT lists; titles cite ISO-03 / D-SI-01. Add cases: `info --fetch` refuses, `autoapply on` refuses, throwing probe refuses a writing route.

### `E/orchestrators/scope-roots.ts` + `E/persistence/scope-roots.ts` (analog `E/orchestrators/state-generation.ts`)

Module doc + injectable read option (lines 1-37):
```ts
import { locationsFor } from "../persistence/locations.ts";
export interface OtherGenerationOptions {
  readonly scopes?: readonly Scope[];
  readonly read?: (extensionRoot: string) => Promise<unknown>;   // DI seam, no test-only globals
}
export async function otherGenerationScopes(cwd: string, options = {}) { ... locationsFor(scope, cwd) ... }
```
Relation = `locationsFor("user", cwd).scopeRoot` vs `locationsFor("project", cwd).scopeRoot` passed to `directoryIdentity`; take the identity function as an optional defaulted parameter, as `read` is here. Also reuse `otherGenerationScopes(cwd, { scopes: ["user"] })` when not distinct (Pitfall 2).

### `E/platform/directory-identity.ts` (analog `E/shared/file-identity.ts`)

File-header style (`// shared/file-identity.ts` then a plain-English why paragraph), exported interfaces of `bigint` fields (lines 11-17), small pure functions. Algorithm is in RESEARCH Code Example 1. No analog does a realpath ancestor walk; `bridges/mcp/collision-ancestors.ts` `pathIdentity` is the anti-pattern (falls back to lexical).

### `test/platform/directory-identity.test.ts` (analogs `test/platform/workflow-home.test.ts`, `test/shared/file-identity.test.ts`)

Real temp dir (workflow-home.test.ts:1-7, 27):
```ts
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
const home = await mkdtemp(path.join(tmpdir(), `workflow-home-${label}-`));
// cleanup registered via t.after before mutation
```
Table-driven cases (file-identity.test.ts:26-50): `for (const { ..., expected } of [ {...}, ... ]) test(...)` with `// arrange / // act / // assert`. Pass paths explicitly; never touch `PI_CODING_AGENT_DIR` here (Pitfall 9). Skip EACCES case when uid 0.

### `E/edge/register.ts` (self, lines 227-242)

Wrap outside the GEN-03 call:
```ts
(run) => runThroughScopeRootsGate(route, ctx, run, (view) =>
  runThroughStateGenerationGate(route, ctx, run, () =>
    routeClaudePlugin(route, handlers, ctx, run, view)))
```
Optional 4th `SubcommandHandler` param in `edge/router.ts:41-45`.

### `E/edge/handlers/tools.ts` (self, `stateGenerationRefusal`, lines 165-191)

```ts
async function stateGenerationRefusal(cwd, probe): Promise<ListToolResult | undefined> {
  let others; try { others = await probe(cwd); }
  catch (error) { hookDebugLog(`state generation check skipped: ${errorMessage(error)}`, "state"); return undefined; }
  if (others.length === 0) { return undefined; }
  return { content: textContent(others.map((o) => stateGenerationRefusalText(o)).join("\n")),
           isError: true, details: { marketplaces: [] } };
}
```
For shared roots: not an error result; read with `scope: "user"` and prepend the warning text line (exported text builder from grammar, like `stateGenerationRefusalText` grammar.ts:1502). Leave `details` shape unchanged.

### `E/orchestrators/reconcile/load.ts` (self)

`without` + `warnOtherGenerations` (lines ~124-148) and the child branch (lines 298-305):
```ts
function without(scopes, skipped) { return scopes.filter((s) => !skipped.includes(s)); }
async function warnOtherGenerations(reader, opts) {
  const others = await otherGenerationScopes(opts.cwd, { read: reader.loadState });
  for (const other of others) {
    try { notifyStateGenerationSkipped(opts.ctx, opts.run, other); }
    catch (notifyErr) { hookDebugLog(`state-generation notify failed: ${errorMessage(notifyErr)}`, "env"); }
  }
  return others.map(({ scope }) => scope);
}
const NO_MCP_LOAD_STEP: McpLoadStep = () => Promise.resolve();
...
if (isSubagentChild(env)) {
  await readOnlyPass(reader, without(SCOPES, skipped), { ...opts, mcpLoadStep: NO_MCP_LOAD_STEP });
  return;
}
```
New branch is a copy of the child branch with scopes `["user"]`, preceded by one try/catch-wrapped shared-roots warning; the generation probe gets `scopes: ["user"]`. The same "skip writer" shape (early return when not distinct) applies to `agent-grants-step.ts`, `option-withhold.ts` factory step, `background-pass.ts` (around :446-450). Elsewhere, feed `projectTrusted && relation.kind === "distinct"` into existing trust params (RESEARCH Pattern 3 table).

### `E/orchestrators/reset/sweep.ts`

Recheck inside the locked body before `writeConfigFromRecords`; on non-distinct push one failed row and return `undefined`, the same path `readLegacyMcp` uses (sweep.ts:139-190). Also before `sweepWithoutRoot` (:119-137). `cwd` comes from `resetScopes` `opts.cwd` (reset.ts:414-436).

### Notification kinds (analog: `state-generation-refused` / `state-generation-skipped`)

| File | Anchor to copy |
|---|---|
| `E/shared/notification-types.ts` | `StateGenerationRefusedSurface` :1734-1736 in `RawSurface` :1743-1752; `StateGenerationSkippedSurface` :1610 in `LoadSurface` :1637-1641 (warning is emitted by both commands and load: model it like `DiagnosticSurface`) |
| `E/shared/notification-resolve.ts` | `RAW_SURFACE_SEVERITY` :657 `"error"`, :664 `"warning"`; pass-through arm :760-761 |
| `E/shared/notification-grammar.ts` | `stateGenerationRefusalText` :1502, arms :1554-1561; remedy helper pattern `shared/state-generation-remedy.ts` |
| `E/shared/notification-json.ts` | :244-245 |
| `E/shared/notification-wire.ts` | :873, :888 — append after `state-generation-refused` to keep `anyOf[n]` indices |
| `E/shared/notification-dispatch.ts` | `isRawOutcome` :129 (true) / :135 (false); helpers :285-291 (`emitLoadSurface`) and :368-374 (`emitPresentation(ctx, run, resolveRawSurface({...}))`) |
| docs/schema/catalog | `schema/claude-plugin.schema.json` (`npm run schema:generate`), `docs/json-output.md`, `docs/output-catalog.md`, `test/architecture/catalog-uat/*` (fixture template `fixtures/state-generation.ts`), `json-output-docs.test.ts`, `wire-schema.test.ts`, six `test/shared/notification-*.test.ts` |

Full file list: `.planning/milestones/new-backwards-compatibility-phases/03-generation-stamp/03-02-SUMMARY.md`. Land each kind end to end in one task; a kind before its consumer gets a `.fallowrc.json` `ignoreExports` entry, never a source marker.

### `features/plugin/shared-scope-roots.feature` (analog `features/plugin/state-generation-refusal.feature`)

```gherkin
Feature: Plugin state generation refusal

  <prose: rule + ID>

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario Outline: The command "<command>" refuses while ... and changes nothing (GEN-03)
    Given the files of the project scope are remembered
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin <command>"
    Then the command reports these results:
      | kind                     | severity | needs reload | scope   | found                  |
      | state-generation-refused | error    | false        | project | {newer schema version} |
    Then the files of the project scope are unchanged
    Then the config and installation record bytes of the user scope are unchanged

    Examples:
      | command |
      | install demo@fixtures --scope project | uninstall ... | update | ... | marketplace remove fixtures |
```
Byte-check steps: `features/step_definitions/scope-state.steps.ts:91-96, 115-123` (`the files of the {word} scope are remembered / unchanged`); `config.steps.ts:187-201`. Symlink Given template: scope-state.steps.ts:98-113 (`onRelease` cleanup, `symlink`, `lstat(...).isSymbolicLink()` assert). Add `reset`, `reset --scope user`, `info demo@fixtures --fetch`, `autoapply on`; read-only commands get a separate outline expecting the warning row then the result. Read the `cucumber` skill (`.agents/skills/cucumber/SKILL.md`, `rules/layout.md`, `rules/world-and-stand-ins.md`) for step-module placement and trust pitfalls (RESEARCH Pitfall 5).

### `features/lib/pi-rpc.ts` `resolveRpcSandbox` (self, lines 240-286)

```ts
function isInside(resolved, root) { return resolved === root || resolved.startsWith(`${root}${path.sep}`); }
async function resolveLocation(location) {
  try { return await realpath(location); }
  catch (error) { throw new Error(`runRpcSession: sandbox location ${location} does not exist`, { cause: error }); }
}
export async function resolveRpcSandbox(sandbox: RpcSandbox): Promise<RpcSandbox> {
  const repoRoot = await realpath(REPO_ROOT); const tmpRoot = await realpath(tmpdir());
  const resolve = async (location) => { const resolved = await resolveLocation(location);
    if (isInside(resolved, repoRoot)) throw ...; if (!resolved.startsWith(`${tmpRoot}${path.sep}`)) throw ...; return resolved; };
  return { home: await resolve(sandbox.home), agentDir: await resolve(sandbox.agentDir), cwd: await resolve(sandbox.cwd) };
}
```
Change only `agentDir`: validate the realpath of its nearest existing ancestor (for a dangling link, of the link's parent) against both checks, and pass the spelling through when asked. Keep `home`/`cwd` resolution. Callers: `startRpcPi` (:437-455), `features/lib/pi-tui.ts:236`, `features/lib/pi-one-shot.ts:74`, `test/e2e/rpc-session.ts`. `world.scopeRoot("user")` (world.ts:515-530) must follow a scenario Pi's agent dir; precedent `usePiWith` (world.ts:1493-1497), `startSessionInAnotherProject` (world.ts:868-880).

## Shared Patterns

- **Output:** only via `shared/notification-dispatch.ts` helpers; notify calls in load paths wrapped in try/catch + `hookDebugLog(..., "env")` (load.ts warnOtherGenerations).
- **Probe failure logging:** `hookDebugLog(\`... check skipped: ${errorMessage(error)}\`, "state")`.
- **DI:** defaulted last parameter for probes/identity fns (`probe: typeof x = x`), strong-mock in tests; no module globals.
- **Comments/titles:** cite D-SI-01, ISO-0x, GEN-03; no phase/plan refs.
- **Complexity:** table-driven classification, small functions (cognitive 15 under both ESLint and fallow).
- **Layering:** edge -> orchestrators probe -> persistence relation -> platform primitive; new orchestrator stays outside `NETWORK_SEAMS`.

## No Analog Found

| File | Reason |
|---|---|
| `test/architecture/pi-rpc-sandbox.test.ts` | No test of `resolveRpcSandbox` exists; follow the cucumber skill's rule that harness tests live in `test/architecture/`, with `mkdtemp` trees as in `test/platform/workflow-home.test.ts` |
| Realpath ancestor walk inside `directory-identity.ts` | No existing walk; use the RESEARCH Pattern 1 algorithm |

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{edge,orchestrators,shared,platform}`, `test/{edge,platform,shared}`, `features/{plugin,lib,step_definitions}`
**Files scanned:** ~20
**Pattern extraction date:** 2026-12-18
