# Phase 1: Identical Scope Roots - Research

**Researched:** 2026-12-18
**Domain:** Filesystem identity of the two scope roots, an edge command gate, load-time and background write suppression, read-path de-duplication, cucumber harness aliasing
**Confidence:** HIGH for the code inventory and the Node fs behavior (read and probed this session); MEDIUM for the harness plan and for Pi/companion discovery behavior outside this extension's control.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Upstream evidence record (identical roots)
- Question: what Claude Code does when the project `.claude` and the user config directory are one directory (cwd = home, `CLAUDE_CONFIG_DIR=<cwd>/.claude`, or a symlink alias). Behavior: nothing. The one settings file loads as both user and project settings, `plugin list` shows a user-only install as project-enabled too, `install --scope project` adds a second record, and `uninstall --scope project` deletes the shared `enabledPlugins` key, which disables the user install everywhere. No warning, no refusal, except that project-scope writes through a symlinked project `.claude` fail with `SymlinkWriteRefusedError`. Its trust dialog is the only home special case ("This is your home directory, so trust lasts for this run only and is not saved."). Evidence: sandboxed probes and docs against Claude Code 2.1.352 (commit 123a529f), 2026-12-18; full record in `01-UPSTREAM.md`. Confidence: high for behavior, low for how it compares paths. Unresolved: whether `CLAUDE.md` loads twice at home.
- Pi constraint: Pi itself has no alias policy either; `SettingsManager.create` loads `<agentDir>/settings.json` as global and `<cwd>/.pi/settings.json` as project, the same file twice when they coincide. Unlike upstream, this extension keeps one record store per root, so copying upstream keeps the reproduced data loss (a project uninstall deletes the only user installation).
- Divergence: any protection diverges from upstream. Licensed by this milestone's requirements ISO-01 to ISO-05, recorded as a new Key Decisions row (D-SI-01) in `.planning/PROJECT.md` during this phase. Of the options, refusal is closer to upstream's one guard (the symlink write refusal) than picking an owner, which has no upstream precedent.

#### Ownership policy
- While the two roots are the same directory, every `/claude:plugin` command that can write either scope refuses before any write, for both scopes, with one refusal that names the shared folder and the way out: point `PI_CODING_AGENT_DIR` at a folder outside this project's `.pi`, or start Pi from another folder, then retry. The refusal is an edge gate modeled on the GEN-03 state-generation gate (`edge/state-generation-gate.ts`) and writes nothing. — **Reversibility:** costly — it defines a user-visible refusal kind (wire/JSON payload, catalog, cucumber scenarios) and a decision row; picking an owner instead would rework the gate, the load and reset.
- The extension does not pick an owner for the shared store (no "the store belongs to the user scope" mode). The records in a shared `state.json` cannot tell which label installed them, so assigning them to one scope would give project data user-wide reach or the reverse.
- When identity cannot be established (a dangling link, a permission error, a link loop on either root or a missing-leaf ancestor), the extension treats the roots as possibly shared and refuses the same way, with wording that says it could not tell. Fail closed. — **Reversibility:** costly — same refusal contract.
- Commands that only read run and are not refused: `list`, `info` (without `--fetch`), `search`, `pending`, `help`, `reload`, `marketplace list`, `marketplace info`, and `autoapply` with no value. Every other command is gated, `browse` included (it can install). The alias gate runs before the generation gate, so a shared store of another generation reports the overlap first.

#### What the user sees
- `list`, `info`, `search`, `pending`, tab completion and the LLM tools read the shared store once and show its installations under the user scope, never twice. Each such command also reports one warning that the project folder and the user folder are the same, with the same way out as the refusal.
- The refusal is an error; the read-only notice is a warning. Wording follows the existing grammar rules (`Error:`/`Warning:` lead into a summary, subject first). Exact text is the planner's, within those rules.

#### Load, apply and background work
- At load (`resources_discover`), with the roots shared or uncertain, the extension reads the store once as the user scope and skips the project scope with one warning (the GEN-02 pattern), under either trust decision. Resources, hooks routing, `PATH`, MCP registrations and agents come from that one read, so nothing loads twice.
- While shared or uncertain, the load writes nothing to the store: no autoapply step, no MCP option hold-back write, no agent grants rewrite at `session_start`, and the background autoupdate pass does not run. The read-only pass still reports pending changes. — **Reversibility:** costly — changes when autoapply and autoupdate run for a user who sets this up; reversing it means re-auditing every load-time writer.

#### Reset and recovery
- `reset`, scoped or unscoped, refuses while the roots are shared or uncertain, like every other write, and changes nothing; the refusal gives the same way out. After the user separates the roots, a retry of the command or of `reset` runs normally (ISO-05). The extension never moves records between scopes. Old-generation state in a shared store gets the overlap refusal first.

#### Decided autonomously
- [Detection] Q: 'How are the two roots compared?' → Selected: 'Resolve each root with realpath; for a missing leaf, walk up to the nearest existing ancestor (lstat tells a dangling link from an absent component), resolve it and append the missing components; when both exist, also compare dev and ino from stat with bigint. Never a prefix test, so the nested default roots at home stay distinct.' — internal function, replaceable behind one interface.
- [Detection] Q: 'Where and when does the check run?' → Selected: 'An async read-only check, outside the synchronous locationsFor, computed once per command, load and background pass from the real event cwd, and checked again just before a destructive step that holds a lock.' — call sites are few and local.
- [Detection] Q: 'Does the lock change?' → Selected: 'No. Keep proper-lockfile with realpath false and the current lock path; the gate, not the lock, carries the protection.' — nothing changes.
- [Tests] Q: 'How is it tested?' → Selected: 'Cucumber scenarios that fail without the change: agent directory equal to the project .pi, a symlink to it, a symlinked parent before .pi exists, a dangling link; each checks config, records, artifacts and plugin data bytes before and after, a skills-only plugin included; distinct-roots controls at home with two installations of the same plugin. Unit tests for the identity function. The harness passes the agent directory unresolved for the symlink cases, since resolveRpcSandbox resolves realpaths today.' — test-only.

### Claude's Discretion
- Message wording within the grammar rules, the notification kind names, the module placement of the identity check (`platform/` or `persistence/`), and how the gate and the load share one identity result.

### Deferred Ideas (OUT OF SCOPE)
- Adopting Claude Code's last-record rule for deleting plugin data on uninstall (a separate parity item).
- The shared saved workflow directory at home: Phase 2.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ISO-01 | A user can recognize when the agent directory and project `.pi` refer to the same store. A single installation never appears as two independent installations. | Identity algorithm (Pattern 1); read-path inventory and the "force `scope: user`" fix (Pattern 4); warning kind enrollment (Pattern 6) |
| ISO-02 | Direct paths and symlink aliases receive the same protection, including a symlinked parent before the final directory exists. | Missing-leaf ancestor walk with the probed error codes (Pattern 1, Code Example 1); harness change to keep the agent-dir spelling (Pattern 7) |
| ISO-03 | A scoped plugin or marketplace operation cannot change or delete another scope's configuration, installation, artifacts or plugin data through an alias. | Edge gate inventory of every command route and the read-only predicate (Pattern 2); recheck under the reset lock (Pattern 5) |
| ISO-04 | Loading Pi, applying configuration and running automatic updates cannot process one store twice or bypass scope protections under either project trust decision. | Load/session/background writer inventory and the "project participates" boolean (Pattern 3) |
| ISO-05 | Scoped and unscoped reset protect existing records and files when ownership is ambiguous. The user receives actionable recovery guidance and can retry safely. | Reset is not exempt from the new gate; recheck inside `sweepScope`; NFR-2 amendment pitfall (Pitfall 1) |
| ISO-06 | With distinct roots, users can list and manage two installations of the same plugin independently. This includes plugins without workflows at home. | Identity never uses a prefix test; nested home roots stay distinct (Pitfall 3); distinct-roots control scenarios (Validation Architecture) |
</phase_requirements>

## Project Constraints (from CLAUDE.md / AGENTS.md)

The project instruction file is `AGENTS.md` (`.planning/config.json` `claude_md_path`). Directives that bind this phase:

- **Upstream parity:** Claude Code's behavior is the default; a divergence needs a recorded decision with an ID. This phase's divergence is D-SI-01 (CONTEXT). The row must be added to `.planning/PROJECT.md` Key Decisions. When a decision amends a constraint in `PROJECT.md`, add its ID to the constraint and put the detail in the decision row (see Pitfall 1: D-SI-01 amends the Recovery model, NFR-2).
- **File operations atomic (NFR-1); recovery by apply/reload with no Pi restart (NFR-2); every operation retry-safe (NFR-3).**
- **Network policy (NFR-5):** new modules under `orchestrators/` and `domain/` are linted by ESLint BLOCK F (default-deny git surface). The identity check names no git surface, so it stays outside `NETWORK_SEAMS`.
- **Containment (NFR-10):** writes only under the listed roots; keep `assertPathInside` and the lock unchanged (CONTEXT: lock does not change).
- **Quality bar (NFR-6):** `npm run check` green — typecheck, ESLint (`--max-warnings 0`, `sonarjs/cognitive-complexity: 15`), fallow (dead code, `maxCognitive 15`, `maxCyclomatic 20`, dupes, boundaries, rule pack), Prettier, source/test pairing, unit, integration, cucumber (both profiles), 100% direct coverage per source-test pair.
- **Output channel (IL-2):** all user-visible output through `shared/notification-dispatch.ts`; no `console.*` except the debug log; no direct `ctx.ui.notify`.
- **Scope model (SC-1):** exactly two scopes; no third scope, no owner-picking (CONTEXT).
- **Behavioral tests:** a user-visible change to `/claude:plugin` ships with a cucumber scenario under `features/` that fails without the change.
- **Git:** do not commit to `main`; Conventional Commits per `.agents/skills/committing/SKILL.md`; no `--no-verify`.
- **Comments and test titles** cite durable IDs (D-SI-01, ISO-0x, GEN-03), never phase/plan numbers.
- **GSD records:** every plan `SUMMARY.md` includes `## Threat Flags`.
- **Fallow:** before deleting an "unused" export, load the `fallow` skill. A kind landed before its consumer uses a per-file `ignoreExports` entry, never a source marker (precedent: GEN kinds, `03-02-SUMMARY.md`).

## Summary

The phase needs three pieces of new code and a set of small edits. The new code is (1) a pure, read-only **directory identity primitive** that resolves a path through `realpath`, walks up from a missing leaf to the nearest existing ancestor, and classifies every failure as "uncertain"; (2) a **scope-roots relation** for a given cwd (`distinct` / `shared` / `uncertain`) built from `locationsFor("user", cwd).scopeRoot` and `locationsFor("project", cwd).scopeRoot`; and (3) an **edge gate** that wraps the existing GEN-03 gate in `edge/register.ts`, refusing every writing route and warning on every read-only route when the relation is not `distinct`. Two notification kinds (one error outcome, one warning) are enrolled end to end following the GEN-02/GEN-03 precedent.

The edits are the places that already gate the project scope on Pi's trust answer. Nearly every load-time and session-time project read takes a `projectTrusted` boolean today. Passing `projectTrusted && relation.kind === "distinct"` to those sites makes the project scope drop out without new branches: hooks hydration, MCP server refresh, built-in MCP registration, PATH recompute, option variables, resource discovery, and the agent grants step. The writers that also touch the user scope while shared must be skipped outright: the factory-time option hold-back (`withholdUserOptionServersAtStartup`), the load's autoapply and MCP load step, the agent grants step, and the background autoupdate pass. Read commands get one change each: when the relation is not `distinct`, they read with `scope: "user"`. `loadPluginListPayload` already emits user-only blocks without the orphan fold when `scope` is `"user"`.

The biggest risks are not in the gate. They are (a) the recovery remedy requires a Pi restart, which contradicts the NFR-2 Recovery-model constraint unless D-SI-01 amends it; (b) the cucumber harness realpaths the agent directory and refuses a missing one, so the symlink, symlinked-parent and dangling cases cannot be expressed until `resolveRpcSandbox` validates by the nearest existing ancestor and passes the spelling through; and (c) a shared-Pi scenario that points `<cwd>/.pi` at the agent directory exposes Pi's own `settings.json` as a project trust-requiring resource, which leaves the shared Pi distrusting the project.

**Primary recommendation:** Put the identity primitive in `platform/directory-identity.ts` (Phase 2 reuses it for the saved-workflow directories), the scope relation in `persistence/scope-roots.ts`, and a thin probe in `orchestrators/scope-roots.ts` for the edge. Compute the relation once per command in a new `edge/scope-roots-gate.ts` that runs before `runThroughStateGenerationGate`. Pass the result to read handlers as a new optional fourth `SubcommandHandler` argument. Compute it once per `resources_discover`, `session_start`, factory load and background pass, and feed `projectTrusted && distinct` into the existing trust parameters.

## Architectural Responsibility Map

The tiers here are the extension's layers (it is a Pi extension, not a web app).

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Directory identity (realpath, ancestor walk, dev/ino) | `platform/` (fs boundary) | — | Pure fs probe, no Pi or scope knowledge; reusable by Phase 2 for `workflowsSavedDir`; every zone may import `platform/` |
| Scope-roots relation for a cwd | `persistence/` | `platform/` | Composes `locationsFor` (persistence) with the primitive; `bridges-hooks`, `orchestrators`, `transaction` and `entry` may import persistence |
| Command refusal / read warning | `edge/` | `orchestrators/` (probe wrapper), `shared/` (notify) | Mirrors `edge/state-generation-gate.ts`; edge may not import persistence (ESLint BLOCK C), so it goes through an `orchestrators/` probe as GEN-03 does |
| Read-only scope selection (list, info, search, pending, marketplace list/info, autoapply bare) | `edge/` handlers | `orchestrators/` read flows | Handlers already pass `scope` into the orchestrators; forcing `"user"` there is a one-line change per handler |
| Load / session / factory write suppression | `entry` (`index.ts`) | `orchestrators/reconcile/load.ts`, `bridges/hooks` | `index.ts` holds every load-time call site and its `projectTrusted` constant |
| Background autoupdate suppression | `orchestrators/marketplace/background-pass.ts` | — | The pass reads `ctx.cwd` and chooses scopes there |
| Reset recheck under lock | `orchestrators/reset/sweep.ts` | — | The sweep holds the scope lock before its first removal |
| Tool output (LLM tools) | `edge/handlers/tools.ts` | — | Tools bypass the command gate; they call their own probe (as GEN-03 does) |
| Tab completion | `orchestrators/edge-deps.ts` (`makeLocationsResolver`) | `edge/completions/data.ts` | The resolver is the one seam every completion read goes through |
| Harness aliasing | `features/lib/pi-rpc.ts`, `features/support/world.ts` | step modules | `resolveRpcSandbox` is the single place that resolves locations |

## Standard Stack

No new dependency. The phase uses Node built-ins already in use across the codebase.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `node:fs/promises` `realpath`, `lstat`, `stat(p, { bigint: true })` | Node `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0` (local 26.15.1, CI 24) | Identity resolution, dangling-link detection, dev/ino comparison | `[VERIFIED: probe this session, output below]`; already used in `platform/git-process.ts`, `domain/manifest-containment.ts`, `bridges/mcp/collision-ancestors.ts` |
| `node:path` `resolve`, `dirname`, `basename`, `join`, `sep` | same | Lexical normalization and re-appending missing components | Used everywhere |
| `@earendil-works/pi-coding-agent` `getAgentDir()` via `platform/pi-api.ts` | 1.9.1 | The user scope root | `[VERIFIED: node_modules/@earendil-works/pi-coding-agent/dist/config.js:514-523]` reads `PI_CODING_AGENT_DIR` on every call (never cache it) |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `proper-lockfile` | 4.1.2 (unchanged) | The per-scope lock | Unchanged (CONTEXT). The gate runs before `withScopeLock`'s `mkdir` |
| `typebox` | existing | Wire members for the two new kinds | `shared/notification-wire.ts` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Own identity primitive | Pi's `pathsEqual` / `canonicalizePath` (`dist/utils/paths.js`) | Not re-exported through `platform/pi-api.ts`; `canonicalizePath` falls back to the raw path on any error (would make a dangling link look distinct), and `pathsEqual` is lexical. Rejected |
| Own identity primitive | `bridges/mcp/collision-ancestors.ts` `pathIdentity` | Same fallback-to-lexical defect; lives in a bridge zone that nothing else may import. Rejected |
| `proper-lockfile` `realpath: true` | — | CONTEXT locks "lock does not change" |

**Installation:** none.

## Package Legitimacy Audit

No external package is installed by this phase.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
                 ┌──────────── cwd (ctx.cwd / event.cwd / process.cwd()) ───────────┐
                 │                                                                  │
                 ▼                                                                  ▼
   locationsFor("user",cwd).scopeRoot                          locationsFor("project",cwd).scopeRoot
   (= getAgentDir())                                           (= <cwd>/.pi)
                 │                                                                  │
                 └──────────────► directoryIdentity() each ◄────────────────────────┘
                                    │ realpath ok? ─ yes ─► {exists, real, dev, ino}
                                    │ ENOENT ─► walk up: realpath(ancestor) ok ─► {missing, real+tail}
                                    │            ancestor lstat ok but realpath ENOENT ─► uncertain(dangling)
                                    │ EACCES/ELOOP/ENOTDIR/other ─► uncertain(code)
                                    ▼
                        scopeRootsRelation: distinct | shared | uncertain
                                    │
     ┌──────────────────────────────┼───────────────────────────────┬─────────────────────────────┐
     ▼                              ▼                               ▼                             ▼
 /claude:plugin command        resources_discover / factory     session_start               background pass (input)
 edge/scope-roots-gate         index.ts                          index.ts + hooks bridge     background-pass.ts
     │                              │                               │                             │
 read-only route? ─ yes ─►     not distinct:                    not distinct:               not distinct:
  warn + dispatch with          warn once (load kind)            no agent grants rewrite;    return, update nothing
  view → scope "user"           skip autoapply + MCP load step   project not hydrated,
     │ no                       pass projectTrusted&&distinct    no project MCP registration
 not distinct ─► refuse         to hydrate/PATH/options/MCP/
  (error outcome), stop         discover; read pass user only
     │ distinct
     ▼
 runThroughStateGenerationGate (GEN-03) ─► handler ─► orchestrator ─► withScopeLock (mkdir, lock)
                                                                         │
                                                       reset sweep: recheck relation under lock
```

### Recommended Project Structure
```
extensions/pi-claude-marketplace/
├── platform/directory-identity.ts      # NEW: directoryIdentity(path), sameDirectory(a, b) — pure fs, no scope words
├── persistence/scope-roots.ts          # NEW: scopeRootsRelation(cwd) over locationsFor + directoryIdentity
├── orchestrators/scope-roots.ts        # NEW (thin): the probe edge imports, like orchestrators/state-generation.ts
├── edge/scope-roots-gate.ts            # NEW: runThroughScopeRootsGate(route, ctx, run, dispatch, probe)
├── edge/register.ts                    # wrap the GEN-03 gate; pass the view as 4th handler arg
├── edge/router.ts                      # SubcommandHandler gains optional 4th param; routeClaudePlugin passes it
├── edge/handlers/plugin/{list,info,search,pending,autoapply}.ts   # force scope "user" when not distinct
├── edge/handlers/marketplace/{list,info}.ts                       # same
├── edge/handlers/tools.ts              # probe + user-only read + warning line
├── orchestrators/edge-deps.ts          # makeLocationsResolver: project reads empty when not distinct
├── orchestrators/reconcile/load.ts     # warn + skip project; no autoapply/MCP load step when not distinct
├── orchestrators/mcp/agent-grants-step.ts, builtin-registration-step.ts   # project gated on distinct
├── orchestrators/reconcile/option-withhold.ts                     # factory-time step skipped when not distinct
├── orchestrators/marketplace/background-pass.ts                   # returns early when not distinct
├── orchestrators/reset/sweep.ts (or reset.ts)                     # recheck under the lock
├── bridges/hooks/event-router.ts       # bridge's own session_start lazy project hydrate uses distinct-aware trust
├── index.ts                            # compute relation once per event; feed projectTrusted && distinct
└── shared/notification-{types,resolve,grammar,json,wire,dispatch}.ts  # two kinds
```
Test pairs (100% direct coverage each): `test/platform/directory-identity.test.ts`, `test/persistence/scope-roots.test.ts`, `test/orchestrators/scope-roots.test.ts`, `test/edge/scope-roots-gate.test.ts`, plus edits to the existing pair of every touched source.

### Pattern 1: Directory identity with a missing-leaf walk (fail closed)

**What:** Resolve a path to one of `exists {real, dev, ino}`, `missing {canonical}` (nearest existing ancestor's realpath + the missing tail), or `uncertain {code}`.

**Probe evidence** `[VERIFIED: node probe in scratchpad, Node v26.15.1, Linux, this session]` — `q` is a symlink to `p`, `dang` a symlink to a missing target, `la`/`lb` a link loop, `file` a regular file, `locked` mode 000:

```
realpath p/.pi ERR ENOENT          lstat p/.pi ERR ENOENT
realpath q/.pi ERR ENOENT          (symlinked parent, missing leaf)
realpath dang ERR ENOENT           lstat dang OK sym:true        <- dangling link
lstat dang/.pi ERR ENOENT          (walk must reach `dang` and see the link)
realpath loop ERR ELOOP            lstat loop OK sym:true
realpath loop/.pi ERR ELOOP        lstat loop/.pi ERR ELOOP
realpath file/.pi ERR ENOTDIR      lstat file/.pi ERR ENOTDIR
realpath locked/inner ERR EACCES   lstat locked/inner ERR EACCES
stat bigint p  dev 41 ino 159289429
stat bigint q  dev 41 ino 159289429   <- same directory through the link
realpath q/.pi (after mkdir p/.pi) OK .../p/.pi
mkdir -p through a dangling link: ENOENT (target not created)
```

**Algorithm (prescriptive):**
1. `abs = path.resolve(p)` (getAgentDir may return a relative value when the variable is relative; `path.resolve` matches what `locationsFor` writes against).
2. `realpath(abs)`: success → `stat(real, { bigint: true })` → `exists`. Error not `ENOENT` → `uncertain(code)`.
3. On `ENOENT`, loop with `cur = dirname(cur)`, pushing `basename` onto a `tail` array:
   - `realpath(cur)` success → `missing { canonical: path.join(real, ...tail) }`.
   - `realpath(cur)` `ENOENT` → `lstat(cur)`: success means an entry exists that does not resolve (a dangling link) → `uncertain("dangling-link")`; `ENOENT` → keep walking; other → `uncertain(code)`.
   - Also check the leaf itself with `lstat(abs)` before walking: if it exists, it is a dangling link → `uncertain`.
   - `dirname(cur) === cur` (filesystem root missing) → `uncertain`.
   - A valid symlink ancestor (`q`) resolves at the `realpath(cur)` step, so it is never mistaken for a dangling link.
4. Compare two results:
   - either `uncertain` → `uncertain`;
   - both `exists` → `shared` iff `dev === dev && ino === ino` (bigint) or the real strings are equal;
   - both `missing` → `shared` iff the canonical strings are equal (case-folded on `win32`, as Pi's `getPathComparisonKey` does);
   - one `exists`, one `missing` → `distinct`.
   - Never a prefix test.

**When to use:** every relation computation. Phase 2 calls the same primitive on the two `workflowsSavedDir` values.

### Pattern 2: The edge gate, a copy of GEN-03 that runs first

Current wiring `[VERIFIED: edge/register.ts:227-242]`:
```ts
handler: (args, ctx) => {
  requireNotificationMode(ctx.mode);
  const route = selectClaudePluginRoute(args, handlers, ctx);
  return runForeground(() =>
    runCommand(pi, ctx, route.commandId,
      (run) => runThroughStateGenerationGate(route, ctx, run, () =>
        routeClaudePlugin(route, handlers, ctx, run)),
      { createInvocationId, createRecoveryId, openRun: openNotificationRun }),
  ).then(() => reloadWhenRequested(reloadRequests, ctx));
},
```
GEN-03 exemption set `[VERIFIED: edge/state-generation-gate.ts:22-27]`, verbatim:
```ts
const EXEMPT_COMMAND_IDS: ReadonlySet<CommandId> = new Set<CommandId>([
  "plugin reset",
  "plugin help",
  "marketplace help",
  "plugin reload",
]);
```
The gate shape `[VERIFIED: edge/state-generation-gate.ts:35-61]`: a usage-error route (`!("handler" in route)`) or an exempt id dispatches with no probe; a probe that throws dispatches (NFR-2); findings emit one refusal each and **do not dispatch**.

**New gate:** `runThroughScopeRootsGate(route, ctx, run, dispatch, probe = scopeRootsProbe)`, inserted outside the GEN-03 call:
```ts
(run) => runThroughScopeRootsGate(route, ctx, run, (view) =>
  runThroughStateGenerationGate(route, ctx, run, () =>
    routeClaudePlugin(route, handlers, ctx, run, view), /* probe scopes */ ))
```
Classification — the route identities `[VERIFIED: edge/router.ts:255-285]` (quoted values used below appear verbatim there: `"plugin list"`, `"plugin info"`, `"plugin search"`, `"plugin pending"`, `"plugin help"`, `"plugin reload"`, `"plugin autoapply"`, `"marketplace list"`, `"marketplace info"`, `"marketplace help"`, `"plugin reset"`, `"plugin browse"`):

| Route | Gate behavior when not `distinct` |
|-------|-----------------------------------|
| usage-error routes (`"plugin"`, `"marketplace"`, bad args selected by the router) | dispatch, no probe (as GEN-03) |
| `"plugin help"`, `"marketplace help"`, `"plugin reload"` | dispatch, no probe, no warning (reload re-runs the load, which warns) |
| `"plugin list"`, `"plugin search"`, `"plugin pending"`, `"marketplace list"`, `"marketplace info"` | warning, then dispatch with `view = { readScope: "user" }` |
| `"plugin info"` | read-only only when the args hold no `--fetch` token (`edge/handlers/plugin/info.ts:4,20,35-41` — `--fetch` materializes clones under the lock); with `--fetch` → refuse |
| `"plugin autoapply"` | read-only only when the args hold no positional value (`edge/handlers/plugin/autoapply.ts:40-48`: `on`/`off` writes a config file); with a value → refuse |
| everything else, including `"plugin reset"` and `"plugin browse"` (bare `/claude:plugin` selects browse, `router.ts:350-354`) | refuse, do not dispatch |

Use `tokenizeArgs` from `edge/args.ts` (already used by `router.ts:382-385`) for the two argument predicates. A probe that throws should be treated as **uncertain and refuse** for writing routes (fail closed, CONTEXT) — this differs from GEN-03, where a throwing probe dispatches. The identity function itself never throws by design (every fs error maps to `uncertain`), so a throw means a bug; refusing is the safe direction.

When the relation is not `distinct` and a read-only command proceeds, the GEN-03 gate should probe only the user scope (`otherGenerationScopes(cwd, { scopes: ["user"] })` — the option exists, `orchestrators/state-generation.ts:25-37`), otherwise one old-generation shared `state.json` produces two refusals (`project` and `user` with `bothScopes`).

**Passing the result to handlers:** add an optional fourth parameter to `SubcommandHandler` (`edge/router.ts:41-45`). TypeScript accepts the existing three-parameter handlers unchanged, so only the read handlers that use it change. Precedent for per-invocation data owned by `register.ts`: the `reloadRequests` `WeakSet<ExtensionCommandContext>` (`register.ts:178-181`).

### Pattern 3: "Project participates" at load, session and factory

Every load-time project read already takes Pi's trust answer. Compute the relation once from the event's cwd and pass `projectLoads = projectTrusted && relation.kind === "distinct"`:

| Site (verified this session) | Today | Change when not distinct |
|------------------------------|-------|--------------------------|
| `index.ts:123` `withholdUserOptionServersAtStartup(process.cwd(), process.env)` — **writes** user `mcp-adapter.json` under lock | runs | skip (compute relation from `process.cwd()` at factory) |
| `index.ts:225-227` `hydrateProjectScopeForCwd(event.cwd, projectTrusted)` | hydrates project hooks; `reapProjectOrphans` **writes** (sweeps hook output) | pass `projectLoads` — `event-router.ts:1152-1156` records trust and returns before any project read |
| `index.ts:233-241` `loadReconcile({... projectTrusted})` | GEN-02 skip, autoapply, read pass, MCP load step (**writes**) | add a relation option: warn once, read pass for `["user"]` only, no autoapply step, `mcpLoadStep: NO_MCP_LOAD_STEP` (`load.ts:151`) |
| `index.ts:254` `refreshMcpServers(event.cwd, projectTrusted)` | | `projectLoads` (`event-router.ts:1225-1235`) |
| `index.ts:263` `resyncBuiltinRegistrations({ pi, ctx, snapshot })` | reads `ctx.isProjectTrusted()` itself (`builtin-registration-step.ts:404-407`, scopes at `:314`) | needs a trust input; registers Pi in-memory servers (not a store write) but duplicates them when shared |
| `index.ts:270` `recomputePluginPath(event.cwd, projectTrusted)` | | `projectLoads` (`plugin-path.ts:146,158`) |
| `index.ts:284` `optionVariables.applyForLoad(event.cwd, projectTrusted)` | remembered as `lastLoad` and re-applied after every command (`index.ts:408-415`, `plugin-options.ts:119-120`) | `projectLoads` |
| `index.ts:319-322` `aggregateDiscoveredResources(user, ctx.isProjectTrusted() ? project : undefined)` | | `projectLoads ? project : undefined` |
| `index.ts:352-367` `session_start` → `materializeMcpSession` → `agentGrantsStep` — **writes** agent files under `withExistingScopeLock` for user and (trusted) project (`agent-grants-step.ts:87-104`) | | skip the whole step when not distinct (CONTEXT: "no agent grants rewrite at `session_start`"); built-in registration step: project gated on distinct |
| `bridges/hooks/event-router.ts:1686-1695` — the bridge's own `session_start` lazy hydrate with `ctx.isProjectTrusted()` | | needs `projectLoads`; inject a function through `RegisterHooksBridgeOptions` (`index.ts:211-214`), as `resolveTypedExpansion` is injected, or call `persistence/scope-roots.ts` directly (bridges-hooks may import persistence) |
| `bridges/hooks/event-router.ts:1636-1652` factory `hydrateCacheFromDisk` + `reapOrphans` + `sweepHookOutput` (cwd = `homedir()`) | **writes** (PID-table unlink, hook-output sweep) for the user scope | see Open Question 2 |
| `orchestrators/marketplace/background-pass.ts:446-450` scopes from `ctx.isProjectTrusted()` | **writes** (marketplace + plugin updates, missing-dependency installs) | return early when not distinct |

Event-time readers that also consult the project scope with `ctx.isProjectTrusted()` and write nothing: `edge/skill-aliases.ts:104,201,237`, `edge/command-invocation.ts:64`, `edge/command-tool.ts:118,135`, `edge/skill-read.ts:69`, `orchestrators/typed-expansion.ts:106` (through `skill-alias-state.ts:273`, roots `[getAgentDir(), ...(projectTrusted ? [path.join(cwd, ".pi")] : [])]`). With shared roots these read the same records under both labels. They are outside the CONTEXT list (which names resources, hooks routing, PATH, MCP registrations and agents), so they are Open Question 1.

### Pattern 4: Read paths read once as `user`

Every read command already maps `scope === undefined` to both scopes and `scope` to one. The verified sites:

| Command | Scope selection (verified) | Smallest change |
|---------|----------------------------|-----------------|
| `list`, `search`, LLM plugin tool | `orchestrators/plugin/list-flow.ts:822-918`: always reads **both** states, folds a project clone into the user block only when `opts.scope === undefined` (`:805-814`), then filters blocks by `emitScope === opts.scope` | pass `scope: "user"`: user blocks only, no fold, no project rows |
| `info` | `orchestrators/plugin/info.ts:3734` | pass `scope: "user"` |
| `pending` | `orchestrators/reconcile/pending.ts:680` | pass `scope: "user"` |
| `marketplace list`, LLM marketplace tool | `orchestrators/marketplace/list.ts:77` (`loadMarketplaceListEntries`) | pass `scope: "user"` |
| `marketplace info` (and plugin info's fan-out) | `orchestrators/scope-fanout.ts:60` | pass `scope: "user"` |
| `autoapply` (bare) | `edge/handlers/plugin/autoapply.ts:57` → `autoapply-setting.ts:100` reads four config files; when shared, user and project files are the same two files | pass user only, or the scope filter `user` |
| tab completion | `orchestrators/edge-deps.ts:178-250` `makeLocationsResolver(cwd, impl)`: `loadStateForScope(scope)` and `pluginRows(scope, ...)`; `edge/completions/data.ts:287,406,455` loop both scopes | memoize one relation promise per resolver (it is built per lookup, `register.ts:253-263`) and answer the project scope as empty when not distinct |

`--scope project` on a read command while shared: recommend reading the store once as `user` regardless of the flag (the warning explains why). This is a wording-level choice the CONTEXT leaves to the planner; see Assumption A3.

**Status-cache writes on reads.** `list`, `search`, the plugin browser and the plugin list tool write `<extensionRoot>/cache/plugins/<marketplace>.json` through `writeCacheJson` (`shared/completion-cache.ts:230`), a rebuildable, check-value-keyed cache (D-PS-13, D-PS-14). Reading once as `user` writes it once, under the user scope. Recommendation: allow it. It is not configuration, records, artifacts or plugin data (ISO-03's list), every reader validates it against the current file identities, and refusing it would change `list` behavior beyond the CONTEXT decision. Record this in the plan's threat model. The load writes no status cache (`load.ts` only forwards the cache to the apply step).

### Pattern 5: Recheck under the lock before destructive work

- **Reset:** `sweepScope` takes the scope lock and runs `sweepLocked` (`orchestrators/reset/sweep.ts:139-190`), whose first write is `writeConfigFromRecords` and whose removals follow. Recheck the relation inside the locked body before the first write; a non-distinct result pushes one failed row and returns `undefined` (the existing refusal path, as `readLegacyMcp` does). `sweepWithoutRoot` (`:119-137`) runs unlocked marker-checked removals; recheck before them too. The relation needs `cwd`: `resetScopes` receives `opts.cwd` (`reset.ts:414-436`).
- **Every other writer:** the gate runs before any handler, so before `withScopeLock`'s `mkdir(locations.extensionRoot, { recursive: true })` (`transaction/with-state-guard.ts:112-118`). A recheck inside `withScopeLock` itself is not possible today: `ScopedLocations` for the user scope carries no cwd, so the project root cannot be derived there. Record the residual TOCTOU window in the threat model, as `shared/path-containment.ts:98-102` documents its own.
- **Background pass:** check once at pass start from `ctx.cwd`; the pass already yields to commands between steps.

### Pattern 6: Notification kind enrollment (the GEN-02/GEN-03 template)

`[VERIFIED: .planning/milestones/new-backwards-compatibility-phases/03-generation-stamp/03-02-SUMMARY.md]` plus grep of the current tree. A new raw kind touches:

| File | What |
|------|------|
| `shared/notification-types.ts` | Surface interface; add to `RawSurface` (`:1743-1752`) — command outcome kinds sit directly in it like `StateGenerationRefusedSurface` (`:1734-1736`); load-origin kinds join `LoadSurface` (`:1637-1641`); a kind emitted from both a command and the load belongs to no fixed-origin group, like `DiagnosticSurface` |
| `shared/notification-resolve.ts` | `RAW_SURFACE_SEVERITY` (`:652-667`, `as const satisfies Record<RawSurface["kind"], Severity>` — a missing kind fails typecheck); pass-through arm in `resolveRawSurface` (`:760-761` pattern) |
| `shared/notification-grammar.ts` | text arm (`:1554-1561` pattern) and an exported text builder if tools need it (`stateGenerationRefusalText`, `:1502`) |
| `shared/notification-json.ts` | projection arm (`:244-245`) |
| `shared/notification-wire.ts` | typebox member (`:873`, `:888` pattern). Append after `state-generation-refused` so index-pinned `anyOf[n]` tests keep their positions (03-02 deviation 1) |
| `shared/notification-dispatch.ts` | `isRawOutcome` arm (`:120-141`): refusal `true`, warning `false`; a `notify…` helper (`:285-291`, `:368-374` pattern) |
| `schema/claude-plugin.schema.json` | regenerate with `npm run schema:generate` |
| `docs/json-output.md` | the `outcome` kind lists (`:39`, `:88`), "seventeen kinds" (`:105`), "twenty-six kind sections" (`:183`), a `#### <kind>` section with `<!-- fields: kind:... -->` |
| `docs/output-catalog.md` | a `## <kind>` section (pattern at `:4874`, `:4910`) |
| `test/architecture/catalog-uat/catalog-parser.ts:22` | heading regex lists the raw-kind section names |
| `test/architecture/catalog-uat/catalog-contract.test.ts:43-44`, `catalog-wire.test.ts` (`PRESENTED.length` 376 at `:545`; per-kind samples `:138-267`; switch `:342-357`; kind list `:539-540`), `json-output-docs.test.ts:282,455`, `wire-schema.test.ts:112-113` | closed sets and counts |
| `test/architecture/catalog-uat/fixtures/state-generation.ts` | fixture template for a new fixtures file |
| `test/shared/notification-{types,resolve,grammar,json,wire,dispatch}.test.ts` | the six owner tests |

Proposed kinds (names are the planner's discretion): `scope-roots-refused` (error, command outcome) with closed fields such as `relation: "shared" | "unknown"`, and `scope-roots-shared` (warning, not an outcome) emitted by read commands before their outcome and by the load. Command runs accept non-outcome entries before the outcome (`notification-dispatch.ts:638-673`; `diagnostic` is used that way by `import`). If the refusal names the folder, keep the path as a closed field rendered by the grammar arm; `redactAbsolutePaths` applies only to cause chains and debug lines (`shared/redact-absolute-paths.ts`).

The LLM tools do not go through the command gate. Copy `stateGenerationRefusal` (`edge/handlers/tools.ts:169-191`): when not distinct, read with `scope: "user"` and prepend the warning text line to `content`; leave `details` (`toWireMarketplaces`) unchanged so the wire schema does not move.

### Pattern 7: Harness support for aliased agent directories

`resolveRpcSandbox` `[VERIFIED: features/lib/pi-rpc.ts:242-286]` realpaths `home`, `agentDir` and `cwd`, throws when a location does not exist, refuses locations inside the repository, and requires them under `realpath(tmpdir())`. The child receives the resolved paths (`rpcChildEnvironment`, `:313-321`, `PI_CODING_AGENT_DIR: sandbox.agentDir`). So today a symlink alias reaches Pi as its target, and a missing or dangling agent directory cannot start a Pi at all. Callers: `startRpcPi` (`:437-455`), `features/lib/pi-tui.ts:236`, `features/lib/pi-one-shot.ts:74`.

Required change: validate the agent directory by the realpath of its nearest existing ancestor (and, for a dangling link, of the link's own parent), keep the tmp-root and repository checks on that resolved value, and pass the **spelling** through when the scenario asks for it (for example an `agentDirSpelling: "as-given"` field, or a separate unresolved `agentDir` for the alias Pi only). Keep resolving `home` and `cwd`. This is a safety-relevant harness file: the check exists so no child reaches the real `~/.pi`.

Scenario setups (the world already has the building blocks):
- **Symlink alias of the project `.pi` (no restart):** install with the run's Pi (`agentDir` A, `cwd` C), then a new Given replaces `C/.pi` with a link to A. Commands read `ctx.cwd` per command, so the next command sees the alias. `When the user reloads pi` covers the load. Steps `the files of the {word} scope are remembered / unchanged` (`features/step_definitions/scope-state.steps.ts:91-124`) snapshot every entry under the scope root (directories, link texts, base64 bytes) — config, records, artifacts and plugin data in one check.
- **Agent directory equal to `<C>/.pi` (direct):** a world method that starts a scenario Pi with `{ ...sandbox, agentDir: <C>/.pi }` (precedent: `workingSubdirectory` in `startProfilePi`, and `usePiWith`, `world.ts:1493-1497`). Seed the user-only install with a Pi whose agent directory is `<C>/.pi` but whose cwd is another project (`startSessionInAnotherProject`, `world.ts:868-880`, is the template), because after the change the aliased Pi refuses the install.
- **Symlinked parent before `.pi` exists:** agent directory `<L>/.pi` with `L → C` and no `C/.pi`; requires the harness change.
- **Dangling link:** agent directory is a link to a missing target; requires the harness change. Probe shows `mkdir -p` through a dangling link fails with `ENOENT`, so Pi's own startup writes to the agent dir (if any) fail there — the scenario must confirm Pi starts (Assumption A5).
- `world.scopeRoot("user")` returns `sandbox.agentDir` (`world.ts:515-530`); a scenario Pi with another agent dir needs `scopeRoot` to follow it, or the byte steps compare the wrong folder.

### Anti-Patterns to Avoid
- **Prefix or `startsWith` comparison:** at home `~/.pi` contains `~/.pi/agent`; a prefix test refuses every normal home user (ISO-06).
- **`canonicalizePath`-style fallback to the raw path on error:** turns a dangling link into "distinct" and defeats fail-closed.
- **Calling the identity check inside `locationsFor`:** it is synchronous with hundreds of callers (CONTEXT) and must stay so.
- **Gating with `withScopeLock`'s `mkdir` already done:** the gate must run before the handler; `mkdir` would create the shared extension root.
- **Treating "uncertain" as "distinct" because the probe threw:** GEN-03 dispatches on a throwing probe; this gate must not for writing routes.
- **De-duplicating rows by plugin id in the renderer:** hides genuine two-scope installs with distinct roots (FEATURES.md, ISO-06). De-duplicate by reading one scope, not by filtering rows.
- **Only filtering display:** PITFALLS.md reproduced that a project uninstall deletes the only user copy; display fixes leave that loss.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| A second refusal pathway | A new output channel or direct `ctx.ui.notify` | `notification-dispatch.ts` helpers, raw-kind pipeline | IL-2 and the fallow `notify-chokepoint` rule |
| Per-command plumbing | Module-global "current relation" state | The handler's fourth argument / explicit options | CONVENTIONS: dependency injection over test-only seams; no module-level business state |
| Lock semantics | `realpath: true` or a cross-scope lock | Existing `proper-lockfile` config | CONTEXT locks "lock does not change"; the lock already serializes aliases (STACK.md probe) |
| Path containment | New containment checks | `assertPathInside` stays as is | NFR-10 chokepoint |
| Generation probe for the shared case | A second probe | `otherGenerationScopes(cwd, { scopes: ["user"] })` | Already supports a scope list |

**Key insight:** the codebase already models "the project scope does not participate" as `projectTrusted === false` at almost every load-time site. Reusing that boolean is less code and less risk than adding a parallel "shared" branch to each site.

## Common Pitfalls

### Pitfall 1: The remedy needs a Pi restart, which NFR-2 forbids
**What goes wrong:** the CONTEXT remedy ("point `PI_CODING_AGENT_DIR` elsewhere, or start Pi from another folder") requires a new Pi process. The Recovery model constraint says "No fix may require a Pi process restart; `/claude:plugin apply`, then `/reload`, must suffice (NFR-2, amended by APL-D2 and D-NBC-07)" `[VERIFIED: .planning/PROJECT.md:2142]`.
**How to avoid:** record D-SI-01 as amending NFR-2, add the ID to that constraint, and update the same line in `AGENTS.md`, as D-NBC-07 did (`PROJECT.md:2839`). Removing a project `.pi` link and running `/reload` needs no restart, but the environment-variable case does.
**Warning signs:** a plan with no PROJECT.md / AGENTS.md edit.

### Pitfall 2: The generation gate reports one shared store twice
**What goes wrong:** with the roots shared and an old `state.json`, `otherGenerationScopes` reports `project` and `user` (`bothScopes`) for one file.
**How to avoid:** a gated command never reaches GEN-03 (overlap refusal first). For read-only commands and the load, probe only `["user"]` when not distinct.

### Pitfall 3: Nested default roots at home
**What goes wrong:** `~/.pi` (project at home) contains `~/.pi/agent` (user). A containment or prefix test calls them shared.
**How to avoid:** compare canonical identity only. Include the home control scenario with two installs of the same plugin (ISO-06). Note the workflow directory still coincides at home: Phase 2, not here.

### Pitfall 4: Session-time writers run before `resources_discover`
**What goes wrong:** Pi emits `session_start` before `resources_discover` (`index.ts:184-200` comment). The agent grants rewrite and the hooks bridge's lazy project hydrate run there, before any load-time relation exists.
**How to avoid:** compute the relation in each `session_start` handler from `ctx.cwd` (or share one promise per event), and at factory time from `process.cwd()` for `withholdUserOptionServersAtStartup`.

### Pitfall 5: The shared Pi distrusts a project whose `.pi` is the agent directory
**What goes wrong:** the agent directory holds Pi's own `settings.json` and other files. Once `<C>/.pi` links to it, the project "holds a trust-requiring resource"; a shared-Pi session start records distrust until Pi exits (cucumber rule, `world-and-stand-ins.md` line 69), and `PiProcess` replaces such a Pi at the next `Before()`.
**How to avoid:** use a profile Pi (trusted via `<agent dir>/trust.json`, or the untrusted-profile Given) for load and trust scenarios; use the shared Pi only for command-only scenarios that do not start a new session after linking.

### Pitfall 6: `--fetch` and `autoapply on|off` hide inside read-only commands
**What goes wrong:** classifying by `commandId` alone lets `info --fetch` (clone writes under the lock, `info.ts:2560-2588`) and `autoapply on` (config write, `autoapply-setting.ts:194-195`) through.
**How to avoid:** the argument predicates in Pattern 2, with gate unit tests for both forms.

### Pitfall 7: Closed-set notification gates fail on a partial enrollment
**What goes wrong:** `RAW_SURFACE_SEVERITY`'s `satisfies` fails typecheck; `catalog-wire.test.ts` pins `PRESENTED.length` 376; docs tests count "seventeen kinds" and "twenty-six kind sections"; the wire `anyOf` indices are pinned.
**How to avoid:** land each kind end to end in one task (03-02 did both kinds in two tasks of one plan). If a kind lands before its consumer, add a per-file `ignoreExports` entry in `.fallowrc.json` and remove it when the consumer lands.

### Pitfall 8: Complexity ceilings
**What goes wrong:** the identity walk and the gate classification invite nested conditionals; `sonarjs/cognitive-complexity: 15`, `sonarjs/no-nested-conditional`, fallow `maxCognitive 15` are both enforced and disagree on scores.
**How to avoid:** split into small functions (classify error → result; walk step; compare); table-driven route classification.

### Pitfall 9: Tests that touch the real `~/.pi`
**What goes wrong:** `getAgentDir()` reads `PI_CODING_AGENT_DIR` on every call. A unit test that forgets to relocate it reads or writes the developer's store (memory: "Subagent tests must use hermetic home").
**How to avoid:** unit tests run under `scripts/isolated-pi-home.mjs` (all npm scripts import it); identity tests build their trees under `mkdtemp` and pass paths explicitly rather than relying on env.

### Pitfall 10: Removal-root overlap that is not identity
**What goes wrong:** identity covers `scopeRoot === scopeRoot`. A user root placed *inside* the project extension root (for example `PI_CODING_AGENT_DIR=<cwd>/.pi/pi-claude-marketplace/x`) is "distinct", but a project reset's `clearExtensionRoot` removes it.
**How to avoid:** out of the CONTEXT decision set (identity only, never prefix). Surface it as Open Question 3; do not add a containment test silently.

## Code Examples

### 1. Identity primitive (sketch; names are the planner's)
```ts
// platform/directory-identity.ts -- sketch. Uses only node:fs/promises and node:path.
import { lstat, realpath, stat } from "node:fs/promises";
import path from "node:path";

export type DirectoryIdentity =
  | { readonly kind: "exists"; readonly real: string; readonly dev: bigint; readonly ino: bigint }
  | { readonly kind: "missing"; readonly canonical: string }
  | { readonly kind: "uncertain"; readonly code: string };

function codeOf(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
    ? error.code
    : "unknown";
}

export async function directoryIdentity(target: string): Promise<DirectoryIdentity> {
  const abs = path.resolve(target);
  try {
    const real = await realpath(abs);
    const { dev, ino } = await stat(real, { bigint: true });
    return { kind: "exists", real, dev, ino };
  } catch (error: unknown) {
    return codeOf(error) === "ENOENT" ? missingLeaf(abs) : { kind: "uncertain", code: codeOf(error) };
  }
}
// missingLeaf: lstat(abs) ok -> uncertain("dangling-link"); else walk dirname() upward:
//   realpath(cur) ok -> missing(join(real, ...tail)); ENOENT -> lstat(cur) ok -> uncertain("dangling-link")
//   ENOENT -> continue; other -> uncertain(code); root reached -> uncertain("ENOENT").
```
Error codes in the sketch (`ENOENT`, and the `uncertain` codes `EACCES`, `ELOOP`, `ENOTDIR`) are those observed in the probe output quoted under Pattern 1.

### 2. Gate placement (from the verified wiring)
```ts
// edge/register.ts -- inside the existing handler; the GEN-03 call is unchanged.
(run) =>
  runThroughScopeRootsGate(route, ctx, run, (view) =>
    runThroughStateGenerationGate(route, ctx, run, () =>
      routeClaudePlugin(route, handlers, ctx, run, view),
    ),
  ),
```

### 3. Load: skip project the GEN-02 way
```ts
// orchestrators/reconcile/load.ts -- shape only, copying warnOtherGenerations / without / NO_MCP_LOAD_STEP (load.ts:124-151, 298-309)
if (opts.scopeRoots.kind !== "distinct") {
  notifyScopeRootsShared(opts.ctx, opts.run, opts.scopeRoots);   // one warning, before other rows
  await readOnlyPass(reader, without(["user"], skippedForGeneration), { ...opts, mcpLoadStep: NO_MCP_LOAD_STEP });
  return;                                                          // no autoapply step
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Read commands read both scopes and fold project clones into the user block | Unchanged for distinct roots; shared roots read `user` only | This phase | ISO-01 |
| GEN-03: one edge gate, throwing probe dispatches | Two gates; the new one fails closed | This phase | ISO-03 |
| Upstream Claude Code 2.1.352: no detection; a project uninstall at home disables the user install everywhere | This extension refuses (D-SI-01) | — | Divergence licensed by ISO-01..05 |

**Deprecated/outdated:** none.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The status-cache write by `list`/`search`/tools under the shared store is acceptable (not "installation state") | Pattern 4 | If the operator wants zero writes while shared, the list flow needs a "no cache" path (it already passes no cache for local-folder marketplaces, D-PS-15) |
| A2 | A throwing identity probe should refuse writing routes (fail closed), unlike GEN-03 | Pattern 2 | If the operator prefers GEN-03 symmetry, a bug in the probe could let a write through |
| A3 | `--scope project` on a read command while shared reads the store once as `user` | Pattern 4 | Alternative: show nothing for `--scope project`; changes the warning wording and scenarios |
| A4 | On macOS (case-insensitive APFS by default) the missing-tail comparison should also be case-folded | Pattern 1 | Without it, `<cwd>/.PI` vs `<cwd>/.pi` aliases before creation would read distinct. Not probed (Linux only) |
| A5 | Pi starts with `PI_CODING_AGENT_DIR` pointing at a dangling link or a missing `<L>/.pi` | Pattern 7 | If Pi fails to start, the dangling-link scenario becomes a unit/integration test of the gate instead |
| A6 | pi-subagents and pi-mcp-adapter discover `<agentDir>/agents`, `<agentDir>/mcp-adapter.json` and `<cwd>/.pi/...` on their own, so with shared roots they may list the same files twice regardless of this extension | Open Question 4 | The "nothing loads twice" claim holds only for what this extension contributes |
| A7 | The case-insensitivity handling on Windows mirrors Pi's `getPathComparisonKey` (`dist/utils/paths.js`) | Pattern 1 | Low; Windows is not in CI |

## Open Questions

1. **Event-time project readers (skill aliases, command invocation/tool, skill read fill, typed expansion).**
   - What we know: they read the project scope when `ctx.isProjectTrusted()`, write nothing, and with shared roots see the same records twice (sites listed under Pattern 3).
   - What's unclear: whether CONTEXT's "nothing loads twice" covers them.
   - Recommendation: include them, passing the same distinct-aware trust; the plugin-names cache key (`skill-alias-state.ts:420-421`, `${trusted}\0${cwd}`) should key on the effective value.
2. **Factory-time hooks maintenance writes on the shared store.** `registerHooksBridge` hydrates and runs `reapOrphans` + `sweepHookOutput` for the user scope at factory time (`event-router.ts:1636-1652`). These delete expired hook output and dead PID-table rows.
   - Recommendation: keep them for the user label (they maintain runtime files this process owns, not records), and skip the project-label repetition. Confirm with the operator if "the load writes nothing to the store" is meant literally.
3. **Overlap that is not identity (Pitfall 10).** Recommendation: list as a follow-up in BACKLOG; do not extend this phase.
4. **Companions' own discovery (A6).** Out of extension control; document in the warning text or README only if the operator wants it.
5. **Path in the refusal text.** CONTEXT says the refusal names the shared folder. Decide whether the text shows the absolute path, a `~`-shortened path, or "this project's `.pi` folder"; the JSON payload can carry the path as a closed field either way.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | everything | ✓ | v26.15.1 (local); CI Node 24 | — |
| `fs.stat` `{ bigint: true }`, `realpath`, `lstat` | identity | ✓ | Node core, all supported majors | — |
| Pi (`@earendil-works/pi-coding-agent`) | cucumber | ✓ | 1.9.1 | — |
| Symlink creation in tmp | cucumber/unit | ✓ (Linux) | — | Windows needs developer mode; CI is Linux |

**Missing dependencies with no fallback:** none.
**Missing dependencies with fallback:** none.

## Validation Architecture

`workflow.nyquist_validation` is `true` in `.planning/config.json`.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, integration) + `@cucumber/cucumber` (behavioral, `adapter` and `builtin` profiles) |
| Config file | `package.json` scripts; `cucumber.json`; `scripts/isolated-pi-home.mjs` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| One pair's coverage | `npm run test:coverage:direct -- <source-or-test-path>` |
| One scenario | `npx cucumber-js --profile adapter --name '<scenario title>'` (then `--profile builtin`) |
| Feature paths | `npm run test:cucumber:profile -- --profile adapter features/plugin/<file>.feature` |
| Static | `npm run check:static` (typecheck, lint, fallow, prettier, pairing, `check:features`) |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ISO-01 | identity: exists/exists same dev+ino; missing/missing same canonical; nested home roots distinct; case-fold on win32 | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/platform/directory-identity.test.ts` | ❌ Wave 0 |
| ISO-01 | relation from cwd and agent dir (direct, link, linked parent, dangling) | unit | `... --test test/persistence/scope-roots.test.ts` | ❌ Wave 0 |
| ISO-01 | `list`, `info`, `search`, `pending`, `marketplace list/info` show a user-only install once under `user` + one warning | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/shared-scope-roots.feature` | ❌ Wave 0 |
| ISO-01 | LLM tools read once + warning line | unit (+ cucumber via `model-tools.feature` pattern if cheap) | `... --test test/edge/handlers/tools.test.ts` | ✅ (extend) |
| ISO-01 | completion offers names from one read | unit | `... --test test/orchestrators/edge-deps.test.ts` | ✅ (extend) |
| ISO-02 | symlink alias, symlinked parent before `.pi`, dangling link → refusal; files unchanged | cucumber | same feature file | ❌ Wave 0 |
| ISO-02 | harness keeps the spelling, still refuses locations outside tmp | architecture test of a `features/lib/` harness module (cucumber skill: harness tests live in `test/architecture/`) | `... --test test/architecture/pi-rpc-sandbox.test.ts` | ❌ Wave 0 (no test of `resolveRpcSandbox` exists; only `test/e2e/rpc-session.ts` imports it) |
| ISO-03 | every writing route refuses (Scenario Outline over the command list of `state-generation-refusal.feature`), `the files of the user scope are unchanged`, skills-only plugin included; `info --fetch` and `autoapply on` refuse | cucumber | same feature file | ❌ Wave 0 |
| ISO-03 | gate classification table, argument predicates, throwing probe refuses, read view passed | unit | `... --test test/edge/scope-roots-gate.test.ts` | ❌ Wave 0 |
| ISO-04 | load warns once, skips project, no autoapply (autoapply on), files unchanged — trusted and untrusted profile Pi | cucumber | `features/plugin/shared-scope-roots.feature` (or a `load`-titled feature) | ❌ Wave 0 |
| ISO-04 | `loadReconcile` with a non-distinct relation: one warning, user-only read pass, `NO_MCP_LOAD_STEP`, no apply call | unit | `... --test test/orchestrators/reconcile/load.test.ts` | ✅ (extend) |
| ISO-04 | background pass returns before any update when not distinct | unit (Internal class: a write that must not happen) | `... --test test/orchestrators/marketplace/background-pass.test.ts` | ✅ (extend) |
| ISO-04 | agent grants step and factory option hold-back skip when not distinct | unit | `... --test test/orchestrators/mcp/agent-grants-step.test.ts`, `test/orchestrators/reconcile/option-withhold.test.ts` | ✅ (extend) |
| ISO-05 | scoped and unscoped `reset` refuse while shared, change nothing; after unlinking `.pi`, `reset`/retry runs | cucumber | same feature file | ❌ Wave 0 |
| ISO-05 | sweep recheck under the lock refuses with one row | unit | `... --test test/orchestrators/reset/sweep.test.ts` | ✅ (extend) |
| ISO-05 | old-generation shared store: overlap refusal first, no generation refusal | cucumber | same feature file | ❌ Wave 0 |
| ISO-06 | distinct roots at home (cwd = HOME, agent dir default): two installs of a skills-only plugin listed, updated, removed independently | cucumber | same feature file (`workingSubdirectory`/home-cwd Pi) | ❌ Wave 0 |
| all | notification kinds end to end | unit + architecture | `... --test test/shared/notification-*.test.ts test/architecture/catalog-uat/*.test.ts test/architecture/json-output-docs.test.ts test/architecture/wire-schema.test.ts` | ✅ (extend) |

Every scenario must fail on the current tree. The reproduced loss to pin (CONTEXT specifics): user-only install, then `uninstall --scope project` with the roots shared, deletes the only copy even for a skills-only plugin.

### Sampling Rate
- **Per task commit:** the pre-commit hook runs `npm run check:commit` (static + unpaired + direct coverage of staged pairs). While editing: the owner test and `npm run test:coverage:direct -- <path>`; for a feature file, both profiles on that file.
- **Per wave merge:** `npm run check` on the combined tree (GSD post-merge gate; local-verification skill).
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `test/platform/directory-identity.test.ts` — real temp trees (`mkdtemp`), links, loops, mode-000 dir (skip the EACCES case when running as root)
- [ ] `test/persistence/scope-roots.test.ts`
- [ ] `test/orchestrators/scope-roots.test.ts`
- [ ] `test/edge/scope-roots-gate.test.ts` (strong-mock style of `test/edge/state-generation-gate.test.ts`)
- [ ] `test/architecture/pi-rpc-sandbox.test.ts` — the harness's tmp-root and repository refusals still hold for an unresolved agent-dir spelling
- [ ] Harness: `resolveRpcSandbox` spelling pass-through (callers `startRpcPi`, `pi-tui.ts:236`, `pi-one-shot.ts:74`, `test/e2e/rpc-session.ts`) + world method for a scenario Pi with another agent directory + `scopeRoot` following it
- [ ] Steps: link the project `.pi` to the agent directory; start Pi with the agent directory spelled `<project>/.pi`, a linked parent, or a dangling link (step modules per the cucumber layout rules; scope steps go in the scope/settings foundation modules)
- [ ] `features/plugin/shared-scope-roots.feature` (title `Feature: Plugin shared scope roots`; file name = title in kebab case without the function word)

## Security Domain

`security_enforcement` is absent from `.planning/config.json`, so it is enabled.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | yes (scope ownership is the access boundary between project and user data) | Edge gate + load/background suppression; fail closed on uncertain identity |
| V5 Input Validation | yes (paths from env and cwd) | `path.resolve` + `realpath`; no string-prefix logic; `assertPathInside` unchanged |
| V6 Cryptography | no | — |
| V12 Files and Resources | yes | Symlink-aware identity; existing `SymlinkRefusedError` containment; atomic writes unchanged |

### Known Threat Patterns for this phase

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Project command mutates the user store through an alias (reproduced data loss) | Tampering | Edge gate refuses before any write; recheck in reset under lock |
| Untrusted project content gains user-wide reach via a shared store | Elevation of privilege | No owner selection; load reads the store as user only and writes nothing; project scope skipped under either trust decision |
| Dangling link becomes live after the first project write (agent dir links to a not-yet-created `<cwd>/.pi`) | Tampering | Dangling link = uncertain = refuse |
| TOCTOU between gate and write (link swapped mid-command) | Tampering | Accepted residual, documented; recheck under the reset lock; threat model same as `path-containment.ts` |
| Refusal text leaks absolute paths in shared transcripts | Information disclosure | Low; user's own terminal. Planner chooses path form (Open Question 5) |
| Harness child reaches the real `~/.pi` after the spelling change | Tampering (test env) | Keep tmp-root and repository checks on the resolved nearest ancestor |

## Sources

### Primary (HIGH confidence)
- Codebase, read this session: `edge/register.ts`, `edge/router.ts`, `edge/state-generation-gate.ts`, `orchestrators/state-generation.ts`, `orchestrators/reconcile/load.ts`, `transaction/with-state-guard.ts`, `persistence/locations.ts`, `shared/path-containment.ts`, `shared/file-identity.ts`, `platform/workflow-home.ts`, `bridges/mcp/collision-ancestors.ts`, `index.ts`, `orchestrators/scope-fanout.ts`, `orchestrators/plugin/list-flow.ts` (scope parts), `orchestrators/mcp/agent-grants-step.ts`, `orchestrators/reconcile/option-withhold.ts`, `orchestrators/reset/reset.ts`, `orchestrators/reset/sweep.ts`, `orchestrators/marketplace/background-pass.ts`, `bridges/hooks/event-router.ts` (hydration), `edge/handlers/tools.ts`, `shared/notification-types.ts`, `shared/notification-dispatch.ts`, `shared/notification-resolve.ts:652-667`, `shared/types.ts:16-19`, `features/lib/pi-rpc.ts`, `features/support/world.ts`, `features/step_definitions/scope-state.steps.ts`, `features/plugin/state-generation-refusal.feature`, `.fallowrc.json` boundaries, `eslint.config.js` BLOCK C.
- Node fs probe (scratchpad), Node v26.15.1 Linux — output quoted under Pattern 1.
- Pi 1.9.1 installed: `dist/config.js:505-530` (`getAgentDir`), `dist/utils/paths.js:1-53` (`canonicalizePath`, `getPathComparisonKey`).
- Milestone research: `.planning/research/{SUMMARY,STACK,FEATURES,ARCHITECTURE,PITFALLS}.md`; `01-UPSTREAM.md` via CONTEXT.
- Precedent: `.planning/milestones/new-backwards-compatibility-phases/03-generation-stamp/03-02-SUMMARY.md`.
- Skills: `.agents/skills/cucumber/SKILL.md` + `rules/world-and-stand-ins.md`, `rules/layout.md`; `.agents/skills/local-verification/SKILL.md` + `rules/commands.md`.

### Secondary (MEDIUM confidence)
- Node fs docs for `realpath` and bigint `stat` (cited in `.planning/research/STACK.md`).

### Tertiary (LOW confidence)
- Companion discovery behavior (A6) — not probed.

No external research providers were queried: the phase installs no package and its upstream evidence is already recorded in `01-UPSTREAM.md`.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — Node built-ins, probed.
- Architecture: HIGH for the call-site inventory (read with line numbers); MEDIUM for the event-time readers' intended treatment (Open Question 1).
- Pitfalls: HIGH for NFR-2, closed-set gates, harness realpath; MEDIUM for the trust-related harness pitfall (rule text, not reproduced).

**Research date:** 2026-12-18
**Valid until:** 2027-01-17 (stable codebase area; re-verify line numbers after any merge from `main`)
