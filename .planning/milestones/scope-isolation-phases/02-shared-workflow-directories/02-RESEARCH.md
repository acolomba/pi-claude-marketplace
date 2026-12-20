# Phase 2: Shared Workflow Directories - Research

**Researched:** 2026-12-18
**Domain:** Cross-scope ownership of files in one shared folder (the workflow engine's saved directory), Node filesystem publish without replace, the notification vocabulary, and the cucumber harness for a Pi at home with `PI_CODING_AGENT_DIR` unset
**Confidence:** HIGH for the code paths and the filesystem behavior; MEDIUM for the notification split and the update policy for doubly claimed names (both are open choices)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Parity and license
- Claude Code 2.1.352 loads plugin workflows in place from the plugin root (namespaced `/<plugin>:<name>`), so upstream has no cross-scope file collision and a project-enabled plugin's workflow never becomes global. This extension must copy workflows into the engine's saved directories because the engine has no plugin-root source (Pi capability gap). The protections below restore upstream's visible behavior by a different mechanism. Record this as decision D-SI-02 in `.planning/PROJECT.md` Key Decisions, and add D-SI-02 to every constraint it amends (Containment NFR-10 / D-LOC-01 wording if the gate changes what a project install may place; Scope model). — **Reversibility:** costly — decision row and constraint wording are the project's published record.

#### Policy for a shared saved directory
- A project-scope operation that would place a workflow into a shared saved directory is refused before any write: project install, enable, update, reinstall, apply and autoapply of a plugin that has workflows. The refusal changes nothing (NFR-3) and the other components are not installed partially (no "install and warn"). — **Reversibility:** costly — fixes which wire kinds and scenarios exist.
- The gate is per operation, not per command: a plugin without workflows still installs, updates and removes at project scope at home (ISO-06), and user-scope operations are not restricted beyond the ownership rules below.
- "Shared" is decided by folder identity, reusing Phase 1's `directoryIdentity`/`sameDirectory` with the missing-leaf walk on the two saved directories (`saved/` may not exist yet). Uncertain identity fails closed like shared (D-SI-01 precedent). The relation is probed once per command, load or background pass and checked again under the state lock right before the first workflow write.

#### Ownership of a name in a shared saved directory
- Proof of ownership is this scope's recorded name AND no claim on the same name in the other scope's `state.json` (read-only cross-scope read, no schema change, no generation bump). — **Reversibility:** costly — decides which bytes survive on existing machines.
- A name both scopes claim (older records) is never unlinked or displaced by either scope. Uninstall and reset of the removing scope drop its own claim, leave the file and the other record intact, and report the workflow as kept because the other scope claims it. Update replaces the file only when this scope is the sole claimant. Rollback removes only what this commit placed.
- Re-enabling a disabled plugin whose workflow name the other scope placed during the disabled period refuses the whole enable with no change, naming the workflow and the scope that holds it (same shape as the WISO-02 install refusal; no partial enable). — **Reversibility:** costly — user-visible lifecycle outcome.
- A fresh install whose workflow name is occupied keeps today's whole-install refusal, in both scopes and with `--partial` (`--partial` never permits overwriting a foreign name). The raw `WorkflowTargetOccupiedError` text with an absolute path is replaced by a typed row that names the workflow and which scope (or "not installed by this extension") holds it.
- With distinct saved directories none of these cross-scope checks apply; each scope keeps its independent lifecycle and the engine keeps its discovery order (WISO-06).

#### What the user sees and how they recover
- New notification kinds follow the `scope-roots-refused` / `scope-roots-shared` template (error for a refusal, warning for a notice; subject-first rows; a summary after `Error:`/`Warning:`).
- Reported in: the refusal row; a load warning only when a project record already has workflows placed in the shared directory; and `info` of an affected plugin.
- Way out offered: install the plugin at user scope (`--scope user`), or run Pi from the project's own folder. The message does not recommend `PI_CODING_AGENT_DIR`, because setting it moves where the workflow engine looks for user workflows and hides existing ones.
- Project workflows that earlier releases already placed in `~/.pi/workflows/saved` stay where they are (no silent migration); the load warning says they are visible in every project and how to fix it (uninstall at project scope, reinstall at user scope).
- Messages name folders in words ("this project's `.pi/workflows` folder", "your user workflow folder"), never absolute paths.

#### Decided autonomously
- [Concurrency] Q: 'How is the race closed where both scopes pass the existence check and rename replaces the file?' → Selected: 'Publish without replacing: link(staged, target) or copyFile with COPYFILE_EXCL, failing on EEXIST; no cross-scope lock' — inside the bridge, behind one function.
- [Concurrency] Q: 'Does update displace-then-place still work when shared?' → Selected: 'Yes, after filtering out foreign or doubly claimed names before displacePreviousTargets' — internal filtering.
- [Placement] Q: 'Where is the shared/distinct answer computed?' → Selected: 'A workflowDirsRelation(cwd) next to persistence/scope-roots.ts, passed through install/enable/update/reset contexts; locationsFor stays synchronous; reset rechecks under the lock like recheckScopeRoots' — internal module layout.
- [Tests] Q: 'Test strategy?' → Selected: 'Cucumber scenarios that fail without the change at home with the variable unset, both install orders with --partial, update, rollback, uninstall, reset, seeded double claims, bytes and both records asserted after each step, discovery from another project, distinct-directory controls; unit tests for the relation' — test-only.

### Claude's Discretion
- Exact notification kind names and the split between kinds, following Phase 1's naming.
- Whether the load warning and the `info` line share one kind.

### Deferred Ideas (OUT OF SCOPE)
- Redirecting project workflows at home into the engine's own `projects/<key>/saved` source (collides with reset's RST-05 legacy remover; key hashes the cwd string).
- A plugin-root source in the engine (BACKLOG WFLOCAL-01 tracks the engine dropping the legacy in-project source).
- Protecting hand-saved (non-plugin) workflows beyond today's occupancy refusal.
- Two marketplaces publishing plugins with one name (the `<plugin>:` prefix collides within one scope too).
- Engine releases before 3.15.0.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| WISO-01 | A new project installation at home cannot silently publish a workflow to other projects, even when its generated name is unique. | `workflowDirsRelation(cwd)` (Pattern 1); the placement gate in `runInstallLedgerBody` after `discoverGeneratedNames` and in `assertNamesFree` (Pattern 3); the recheck under the lock (Pattern 3, step 4); the reason `workflow folder shared` (Pattern 6) |
| WISO-02 | Installing a workflow with an occupied name in either scope preserves the existing file and ownership, including with `--partial`. | The no-replace publish `link` with EEXIST (Pattern 4, verified on this machine); `WorkflowTargetOccupiedError` becomes a typed error with no path and a holder (Pattern 5); the reason `workflow name taken` |
| WISO-03 | Re-enabling a disabled plugin cannot replace or claim a workflow installed by the other scope during the disabled period. | The enable runs `runInstallLedger`, whose workflows phase displaces the record's names (`previousWorkflowNames`). Filtering those names by the other scope's claims (Pattern 2) sends them to the occupancy check, which refuses the whole enable (Pattern 3) |
| WISO-04 | Update, rollback, uninstall and reset preserve the other scope's workflow bytes and installation record, including when older records claim the same name. | The `keep` set for `unstagePluginWorkflows` (Pattern 2); the filtered `previousWorkflowNames` in `prepareUpdateHandles`; rollback through `unlink` of what this commit linked (Pitfall 1); the reset ordering (Pitfall 4) |
| WISO-05 | Users can identify a shared workflow destination and recover safely without losing existing installations or silently changing the engine's search paths. | The load warning in `reconcile/load.ts` (Pattern 7); the `info` note (Pattern 7); message text that names folders in words and gives `--scope user` or "start Pi from the project's own folder", never `PI_CODING_AGENT_DIR` (Pattern 6) |
| WISO-06 | With distinct destinations, same-name user and project workflows retain independent lifecycles and the engine's usual discovery order. | Every cross-scope check runs only when the relation is not `distinct` (Pattern 1); the distinct-directory control scenarios (Validation Architecture) |
</phase_requirements>

## Project Constraints (from CLAUDE.md / AGENTS.md)

- **Upstream parity:** Claude Code is the default for each visible decision. A divergence needs a recorded decision ID or a Pi capability gap. Here the capability gap is that the engine has no plugin-root source. D-SI-02 records it.
- **Constraint amendments:** when a decision amends a constraint in `.planning/PROJECT.md`, add its ID to the constraint and put the detail in the decision row. Mirror the constraint text in `AGENTS.md` (the Phase 1 D-SI-01 precedent, 01-08).
- **NFR-1:** every disk change is atomic (tmp + rename or atomic JSON write).
- **NFR-2 / NFR-3:** no fix needs a Pi restart. Every operation can be retried, and is idempotent or fails clean.
- **NFR-5:** this phase adds no network use. Nothing new may join `NETWORK_SEAMS`.
- **NFR-10 containment:** writes stay in the listed roots. For workflows these are the user saved directory plus `.pi-claude-marketplace-staging/`, and the project's `<scopeRoot>/workflows/` (D-LOC-01).
- **IL-2:** all output goes through `shared/notification-dispatch.ts`. No `console.*` and no `process.stdout`/`process.stderr`.
- **Typed errors:** one class per failure mode, `extends Error`, `this.name` set, readonly structured fields, and callers narrow with `instanceof` only.
- **Complexity:** ESLint `sonarjs/cognitive-complexity` 15 and fallow `maxCognitive` 15 / `maxCyclomatic` 20 both apply. There are no overrides.
- **Boundaries:** edge → orchestrators → {bridges, domain, transaction, persistence} → {platform, shared}. Fallow zones forbid edge→persistence type imports (01-02 lesson). Only `orchestrators/reset/` may import `orchestrators/reset/legacy/` (RMV-07).
- **Rule pack:** `write-file-atomic` is allowed only in `shared/atomic-json.ts` and two rollback files. `fs.link`, `fs.copyFile`, and `fs.unlink` are not banned [VERIFIED: rule-pack list in ARCHITECTURE.md "Rule-pack chokepoints"].
- **Behavioral tests:** a visible change to `/claude:plugin` ships with a cucumber scenario under `features/` that fails without the change.
- **Hermetic home:** every test that touches the user scope runs under `withHermeticHome`, a temp `PI_CODING_AGENT_DIR`, or `scripts/isolated-pi-home.mjs`. No test reads or writes the real `~/.pi/agent` or `~/.pi/workflows`.
- **Comments:** cite durable IDs (D-SI-02, WISO-0n). Never cite phase or plan numbers.
- **Fail closed on corrupt data** (the maintainer's standing rule): refuse with `{unreadable}`. Do not skip and carry on.
- **Git:** no commit to `main`. Commits follow `.agents/skills/committing/SKILL.md` and never use `--no-verify`. Do not edit `CHANGELOG.md` before the PR.
- **README:** a change to README.md is mirrored in README.es.md (readme skill).

## Summary

At home with `PI_CODING_AGENT_DIR` unset or empty, `workflowHomeDir()` returns `~/.pi/workflows`. The user saved directory is then `~/.pi/workflows/saved`, and the project saved directory `<cwd>/.pi/workflows/saved` is the same path. The scope roots (`~/.pi/agent` and `~/.pi`) stay distinct, so Phase 1's gate does not fire. Every placement and removal in the workflows bridge goes by recorded name. The bridge's "is it mine" test is "does my own record name it" (`displacePreviousTargets`, `unstagePluginWorkflows`). So with one folder, each scope can displace, overwrite, or unlink the other's file.

The fix has three parts.

1. **One relation.** A never-throwing `workflowDirsRelation(cwd)` beside `persistence/scope-roots.ts` compares the two `workflowsSavedDir` identities. It reuses `directoryIdentity`/`sameDirectory`, which already handle a missing `saved/`.
2. **One claims read.** `otherScopeWorkflowClaims` loads the other scope's `state.json` without its lock. Saves are atomic renames, so an unlocked read sees a whole file. It returns every recorded workflow name of every record, enabled or disabled.
3. **Three hooks into existing chokepoints.**
   - The placement gate: `runInstallLedgerBody` for install, cascade members, enable, apply, autoapply, and reset's rebuild, and `assertNamesFree` for update, reinstall, converge, and move judges.
   - The name filter: the `previousWorkflowNames` passed to the bridge drop every name the other scope claims, so displacement never moves another scope's file.
   - The removal filter: `unstagePluginWorkflows` gains a `keep` set, so uninstall, disable, and reset never unlink a doubly claimed name.

The bridge's publish changes from `rename` to `link(staged, target)`. The link fails with `EEXIST` on an occupied target, which closes the race between the occupancy check and the publish. **One verified pitfall:** `rename(target, staged)` between two hard links of one file does nothing, so the commit's rollback must become `unlink(target)` after an identity check.

The policy has a useful consequence. Only the user scope ever places into a shared folder, because project placement there is refused. So the only cross-lock writer pair this release can produce is a user placement against a project removal. The claims check and the no-replace publish make that pair safe in both orders (Architecture, "Why no cross-scope lock is needed"). The residual race is with a Pi that runs an earlier release, and the no-replace publish closes the half of it that this release controls.

**Primary recommendation:** build `workflowDirsRelation` + `otherScopeWorkflowClaims` first, with unit tests. Then add the bridge's `keep`, its link publish, and its typed occupancy error with unit tests. Then wire the placement and removal chokepoints. Then add the reasons, the load warning, and the info note. Then write the cucumber scenarios on a new "Pi at home with the variable unset" harness option. Last, record D-SI-02 and update the docs.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Saved-directory relation (`distinct`/`shared`/`uncertain`) | persistence (`persistence/workflow-dirs.ts`, new) | platform (`directory-identity.ts`) | Same tier and shape as `scopeRootsRelation`. It needs `locationsFor` (persistence) and identity (platform) |
| Other scope's claimed workflow names | orchestrators (`orchestrators/workflow-claims.ts`, new) | persistence (`loadState`), reset/legacy (`readEarlierState`, reset only) | It composes a state read with a policy (fail closed). Only reset may use the tolerant reader (RMV-07) |
| Placement gate (WISO-01) and occupied-name refusal (WISO-02/03) | orchestrators (`install-outcome.ts`, `update-swap.ts`) | bridges/workflows (commit's occupancy + publish) | The orchestrators own scope, cwd, and the lock. The bridge owns the bytes |
| No-replace publish and rollback | bridges/workflows (`stage.ts`, or a `publish.ts` leaf) | — | The CONTEXT says "inside the bridge, behind one function" |
| Kept-on-removal | bridges/workflows (`unstage.ts` `keep`) | orchestrators (`marketplace/shared.ts cascadeUnstagePlugin`, `reset/sweep-removals.ts`) | The bridge filters. The orchestrators supply the claims |
| Refusal rows, load warning, info note | shared (notification vocabulary) | orchestrators (load.ts, info.ts, install.messaging.ts) | IL-2 chokepoint. Orchestrators stamp the reasons |
| Harness: Pi at home with the variable unset | features/lib (`pi-rpc.ts`) + features/support (`world.ts`) | test/architecture (`pi-rpc-sandbox.test.ts`) | The harness must make the case reachable without touching the real home |

## Standard Stack

No new packages. Everything uses Node built-ins and existing project modules.

### Core
| Module | Version | Purpose | Why Standard |
|--------|---------|---------|--------------|
| `node:fs/promises` `link`, `unlink`, `lstat` | Node v26.15.1 here; engines `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0` | Publish without replace and rollback | POSIX `link(2)` fails with `EEXIST` on an existing target [VERIFIED: local probe, output below] |
| `platform/directory-identity.ts` | in-repo | Folder identity with the missing-leaf walk | Phase 1 already proves it (ISO-01..03) |
| `persistence/state-io.ts` `loadState` | in-repo, `STATE_SCHEMA_VERSION` 4 | Read the other scope's records | The one current-generation reader (GEN-01) |
| `orchestrators/reset/legacy/earlier-state.ts` `readEarlierState` | in-repo | Reset's tolerant read of the other scope | Reset must work across generations (RST-06). Only reset may import it (RMV-07) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `link(staged, target)` | `copyFile(staged, target, COPYFILE_EXCL)` | A copy is not tmp+rename. The engine can read a half-written envelope (NFR-1, WBRG-04). `link` is one directory-entry operation, so it is atomic. Keep `copyFile` out |
| `link` | `open(target, "wx")` then write | Same half-written window as the copy |
| No cross-scope lock | Take the other scope's state lock | `proper-lockfile` is `retries: 0` and not re-entrant. Two locks bring lock-order deadlocks and `lock held` refusals against unrelated work. Not needed (see Architecture) |
| `workflowDirsRelation` in persistence | A `cwd`-aware field on `ScopedLocations` | `locationsFor` is synchronous and has hundreds of callers (CONTEXT, locked) |

**Installation:** none.

## Package Legitimacy Audit

No external packages are installed in this phase.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```text
 /claude:plugin <verb> ... (or load / background pass)
        │
        ▼
 edge gates (Phase 1: scope-roots, generation)  ── roots shared ──► refuse (D-SI-01)
        │ roots distinct
        ▼
 orchestrator entry (install / enable / update / reinstall / apply / reset / uninstall)
        │  dirs = await workflowDirsRelation(cwd)        [probe once]
        │
        ├── placement? ──► plugin has workflows?
        │                    │ no  ──► unchanged path (ISO-06)
        │                    │ yes ─► scope=project AND dirs≠distinct ──► refuse {workflow folder shared}  (WISO-01)
        │                    │        scope=user AND dirs≠distinct:
        │                    │           claims = otherScopeWorkflowClaims(cwd,"project")  [unreadable ► refuse {unreadable}]
        │                    │           previousNames −= claims                       (WISO-03/04)
        │                    ▼
        │            take own state lock ──► recheck dirs (project: refuse if not distinct)
        │                    ▼
        │            bridge prepare ─► displace(previousNames) ─► occupancy check ─► link(staged,target)
        │                                                             │ EEXIST / occupied
        │                                                             ▼
        │                                               WorkflowNameTakenError{workflow, holder}
        │                                               ──► failed row {workflow name taken} (WISO-02)
        │
        └── removal? ──► dirs≠distinct ──► claims = other scope's names [unreadable ► keep every name]
                             ▼
                     unstagePluginWorkflows({ previousWorkflowNames, keep: claims })
                             ▼
                     unlink the rest; report kept names ──► row {workflow kept} (WISO-04)

 load (resources_discover): dirs≠distinct AND roots distinct AND project record has workflows
        ──► one warning `workflow-folder-shared` (WISO-05)
 info <plugin>: project record with workflows AND dirs≠distinct ──► note line (WISO-05)
```

### Recommended Project Structure (new and changed files)

```text
extensions/pi-claude-marketplace/
├── persistence/workflow-dirs.ts          # NEW: workflowDirsRelation(cwd, identify?) — never throws
├── orchestrators/workflow-claims.ts       # NEW: otherScopeWorkflowClaims(cwd, scope) + placement/removal policy helpers
├── bridges/workflows/stage.ts             # publish via link; rollback via unlink; typed occupancy error
├── bridges/workflows/publish.ts           # NEW (optional leaf): publishWithoutReplace(from, to, link = fs.link)
├── bridges/workflows/unstage.ts           # `keep` set; result gains keptNames
├── bridges/workflows/types.ts             # UnstageWorkflowsInput.keep?, UnstageWorkflowsResult.keptNames
├── shared/errors-bridges.ts               # WorkflowTargetOccupiedError -> carries name + holder, no path in message
├── shared/errors.ts                       # WorkflowFolderSharedError (WISO-01), WorkflowDirsChangedError (recheck)
├── orchestrators/plugin/install-outcome.ts   # gate after discoverGeneratedNames; filtered previous names; recheck
├── orchestrators/plugin/update-swap.ts       # gate in assertNamesFree (add cwd); filtered previous names; recheck in markUpdateInProgress
├── orchestrators/marketplace/shared.ts       # cascadeUnstagePlugin optional `workflowKeep`
├── orchestrators/reset/sweep.ts / sweep-removals.ts  # claims via readEarlierState; keep set; recheck under lock
├── orchestrators/reconcile/load.ts           # option `workflowDirs`; warning
├── orchestrators/plugin/info.ts              # note on an affected installed row
└── index.ts                                  # compute the relation per resources_discover; pass to load
```

### Pattern 1: The saved-directory relation

**What:** a copy of the `scopeRootsRelation` shape that compares `workflowsSavedDir` instead of `scopeRoot`.
**Source of truth** [VERIFIED: extensions/pi-claude-marketplace/persistence/scope-roots.ts:25-28, 50-63]:

```ts
export type ScopeRootsRelation =
  | { readonly kind: "distinct" }
  | { readonly kind: "shared" }
  | { readonly kind: "uncertain"; readonly reason: string };
...
export async function scopeRootsRelation(
  cwd: string,
  identify: (dir: string) => Promise<DirectoryIdentity> = directoryIdentity,
): Promise<ScopeRootsRelation> {
  try {
    const [user, project] = await Promise.all([
      identify(path.resolve(locationsFor("user", cwd).scopeRoot)),
      identify(path.resolve(locationsFor("project", cwd).scopeRoot)),
    ]);
```

`sameDirectory` returns `"same"` for two missing folders with one canonical path [VERIFIED: extensions/pi-claude-marketplace/platform/directory-identity.ts:97-114, `if (a.kind === "missing" && b.kind === "missing") { return a.canonical === b.canonical ? "same" : "different"; }`]. At home with `saved/` not yet made, both paths are missing and canonical-equal, so the answer is `shared`. A project `.pi/workflows` linked into the user workflow home resolves through the missing-leaf walk to the same canonical path.

Recommended code. The type can be the same union; give it its own name, so a caller cannot pass one relation where the other is wanted:

```ts
// persistence/workflow-dirs.ts  (shape follows scope-roots.ts; names are recommendations)
export type WorkflowDirsRelation =
  | { readonly kind: "distinct" }
  | { readonly kind: "shared" }
  | { readonly kind: "uncertain"; readonly reason: string };

export async function workflowDirsRelation(
  cwd: string,
  identify: (dir: string) => Promise<DirectoryIdentity> = directoryIdentity,
): Promise<WorkflowDirsRelation> {
  try {
    const [user, project] = await Promise.all([
      identify(path.resolve(locationsFor("user", cwd).workflowsSavedDir)),
      identify(path.resolve(locationsFor("project", cwd).workflowsSavedDir)),
    ]);
    return relationOf(user, project);   // same arms as scope-roots.ts
  } catch (error: unknown) {
    return { kind: "uncertain", reason: errorMessage(error) };
  }
}
```

`relationOf` is a near-copy of the private function in `scope-roots.ts`. To avoid a fallow `dupes` clone group, export one generic `relationOf(user, project, label)` from one of the two modules, or move it into `directory-identity.ts` as `relationOfIdentities`. Do not keep two copies.

**When it is computed:** once per command at the orchestrator entry (from `opts.cwd`), once per `resources_discover` in `index.ts` beside `loadScopeRoots` (line 102), and once per background pass. It is never kept between runs.

### Pattern 2: The other scope's claims (read-only, no lock)

**What:** a reader that returns the set of workflow names that any record of the other scope names, plus a policy result for an unreadable file.

```ts
// orchestrators/workflow-claims.ts  (recommended)
export type WorkflowClaims =
  | { readonly kind: "read"; readonly names: ReadonlySet<string> }
  | { readonly kind: "unreadable"; readonly reason: string };

export async function otherScopeWorkflowClaims(cwd: string, scope: Scope): Promise<WorkflowClaims> {
  const other = locationsFor(scope === "user" ? "project" : "user", cwd);
  try {
    const state = await loadState(other.extensionRoot);   // ENOENT -> empty default
    return { kind: "read", names: new Set(allRecordedWorkflowNames(state)) };
  } catch (error: unknown) {
    return { kind: "unreadable", reason: errorMessage(error) };
  }
}
```

- **Every record counts, enabled or disabled.** Disabled records keep `resources.workflows` (ENBL-18, CONTEXT "Established Patterns").
- **No lock on the other scope.** `saveState` writes through `atomicWriteJson` (write-file-atomic: tmp + rename), so an unlocked read sees the old file or the new one, never a mix [VERIFIED: state-io.ts `saveState` uses `atomicWriteJson`, read this session].
- **Generation.** Outside reset, the GEN-03 edge gate refuses every command while either scope is of another generation, so `loadState` meets only the current generation or a missing file. Inside reset, the other scope may be of another generation, so reset reads it with `readEarlierState` (the reset boundary allows it).
- **Trust.** Read the other scope's state whether or not Pi trusts the project. Trust is about running a repository's content. Ownership of a file in a folder is a fact about the folder (research PITFALLS: "Trust settings cannot establish directory ownership"). Phase 1's shared-roots warning also ignores trust.
- **Unreadable data.** The project rule is "fail closed on corrupt data", and the two directions fail closed differently:
  - **Placement** (install, enable, update, reinstall at user scope with a shared folder): refuse the plugin with `{unreadable}`. Nothing is placed.
  - **Removal** (uninstall, disable, reset): keep every name of the plugin in the shared folder, drop this scope's claim, and report the names as kept. Do not refuse. Refusing removal would make `reset`, the recovery command, unusable while the other scope's file is corrupt. Keeping bytes is the safe side of WISO-04. This choice is **[ASSUMED]**. It needs maintainer confirmation (Assumptions A1).

### Pattern 3: Placement chokepoints (where to inject without making `locationsFor` async)

The relation and the claims are both async and both take `cwd`. Every placement chokepoint already has `scope` and `cwd` in hand.

| Chokepoint | File:line (read this session) | Operations it covers | What to add |
|---|---|---|---|
| `runInstallLedgerBody`, after `generatedNames = await discoverGeneratedNames(plugin, installable)` (~1193) and beside `assertNoCrossPluginConflicts` (~1207) | `orchestrators/plugin/install-outcome.ts:1173+` | install, every cascade member (`install-cascade.ts`), enable (`enable-disable.ts` → `transaction.runInstallLedger`, ~459), apply, autoapply, and reset's rebuild (through apply's step code) | If `generatedNames.workflows.length > 0` and `scope === "project"` and the relation is not `distinct`: throw `WorkflowFolderSharedError`. This runs before the first bridge phase, so nothing is written (NFR-3). If `scope === "user"` and not distinct: read claims (unreadable → throw) and keep them on `installCtx` for the workflows phase |
| `previewInstall` | `install-outcome.ts:971-1006` | install previews that planners and dependency moves use | The same check, so a cascade plan reports the refusal before it starts |
| `workflowsPhase` `previousWorkflowNames` | `install-outcome.ts:1537-1590` | enable (re-materialize of a kept record), `allowExistingRecord` installs | Pass `previous.filter((n) => !claims.has(n))`. A name the other scope claims then reaches `assertTargetsUnoccupied` and refuses the whole enable (WISO-03) |
| `assertNamesFree` / `assertUpdateNamesFree` | `orchestrators/plugin/update-swap.ts:1491, 1511` | update, reinstall and converge (`materialize-latest.ts:143,215`), dependency moves (`dependency-move.ts:208`), update settlement (`install-flow-planning.ts:382`) | Add `cwd` to the `Pick<...>` (`ThreePhaseArgsBase` already holds it, 223-297). Same rule as the install gate |
| `prepareUpdateHandles` workflows prepare | `update-swap.ts:450-461` (`previousWorkflowNames: record.resources.workflows`) | update, reinstall, converge | Filter by claims before prepare. The filtered name then shows as `unownedNames`, and the commit's occupancy check refuses the update. See Open Question 1 |

**The recheck under the lock (CONTEXT: "checked again under the state lock right before the first workflow write"):**
- Install/enable: `runInstallLedgerBody` already runs inside the scope's lock (`withLockedStateTransaction` in `install-flow-ledger.ts`, or the enable branch's lock). Probe once at the entry for the early refusal. Probe again as the first statement of `workflowsPhase.do`, before `prepareStageWorkflows`. Skills, commands, agents, and hooks commit before workflows, so a refusal there unwinds through the ledger's `undo` (TR-02). The earlier probe makes this a rare path. An alternative is to move the recheck to the start of `runInstallLedgerBody`, which is also under the lock. That is simpler, and a lock is held from then on, so prefer it: probe at the entry and at the top of `runInstallLedgerBody`, and skip the in-phase probe.
- Update: phase 3a (`commitUpdatePhase3a`, ~1275) runs **outside** the state lock, between the intent-mark lock (`markUpdateInProgress`, ~747) and the finalize lock (`finalizeUpdateRecord`, ~1068). Put the recheck inside `markUpdateInProgress`'s guarded body, the last lock before the workflow commit. Throw a typed `WorkflowDirsChangedError` (a copy of `ScopeRootsChangedError`'s role), which the update's failure path turns into a failed row.
- Reset: rechecked under the lock like `recheckScopeRoots` (`orchestrators/reset/sweep.ts:223-228`). Reset only removes, so the recheck there decides which names to keep, and it does not refuse.

**Error shapes:**
```ts
// shared/errors.ts (recommended)
export class WorkflowFolderSharedError extends Error {   // WISO-01
  readonly plugin: string;
  readonly relation: "shared" | "uncertain";
  constructor(plugin: string, relation: "shared" | "uncertain") {
    super(
      relation === "shared"
        ? "this project's .pi/workflows folder is your user workflow folder, so its workflows would show in every project"
        : "this extension cannot tell whether this project's .pi/workflows folder is your user workflow folder",
    );
    this.name = "WorkflowFolderSharedError";
    this.plugin = plugin;
    this.relation = relation;
  }
}
```
The message names folders in words and contains no path (CONTEXT).

### Pattern 4: Publish without replace (bridge)

**What:** replace `await rename(pair.from, pair.to)` [VERIFIED: bridges/workflows/stage.ts:445, `await rename(pair.from, pair.to);`] with `await link(pair.from, pair.to)`. On `EEXIST`, throw the typed occupancy error. The staged file keeps a second name in staging until `finishCommit`/the staging sweep removes the staging root. The envelope then has one link again.

Verified on this machine (Linux 7.3.4-200.fc44.x86_64, Node v26.15.1, scratch probe under `/tmp/claude-1000/s/019548235371/scratchpad/linkprobe`) [VERIFIED: local probe output]:
```text
second link: EEXIST
occupied link: EEXIST
theirs kept: theirs
rename between hard links left the target in place
```

**Fallback.** On a filesystem without hard links, `link` fails with `EPERM`, `ENOTSUP`/`EOPNOTSUPP`, `ENOSYS`, or `EMLINK`. Fall back to today's `pathExists` + `rename`. The check-then-rename race stays only on such filesystems. `EXDEV` cannot reach the fallback in practice. Staging sits on the saved directory's filesystem by design (WPTH-05, `locations.ts:276-282`), and `rename` would fail with `EXDEV` there today anyway. Map `EXDEV` to today's failure, not to the fallback. The errno list for "no hard links" is **[ASSUMED]** from POSIX/Linux man pages. It was not probed on such a filesystem here.

**NFR-1:** `link` creates one directory entry in one system call, and the entry points to a file that is already fully written and closed. The engine sees either no file or the whole envelope. `copyFile(..., COPYFILE_EXCL)` writes through the new name, so a reader can see a partial file. Do not use it. The CONTEXT names it only as an equal alternative, and `link` meets NFR-1 where it does not.

**Shape (DI over a defaulted parameter, the house pattern):**
```ts
// bridges/workflows/publish.ts (recommended leaf)
import { link as fsLink, rename, unlink } from "node:fs/promises";

const NO_HARD_LINKS = new Set(["EPERM", "ENOTSUP", "EOPNOTSUPP", "ENOSYS", "EMLINK"]);

export async function publishWithoutReplace(
  from: string,
  to: string,
  link: (a: string, b: string) => Promise<void> = fsLink,
): Promise<"linked" | "renamed"> {
  try {
    await link(from, to);
    return "linked";
  } catch (error: unknown) {
    if (isErrnoException(error) && error.code === "EEXIST") throw new WorkflowNameOccupied(to); // mapped by the caller
    if (!(isErrnoException(error) && NO_HARD_LINKS.has(error.code ?? ""))) throw error;
  }
  if (await pathExists(to)) throw new WorkflowNameOccupied(to);
  await rename(from, to);
  return "renamed";
}
```
The commit records how each pair landed (`"linked"` or `"renamed"`), because the rollback differs (Pitfall 1).

**Displacement restore.** `rename(move.to, move.from)` (`stage.ts:473`) puts a previous envelope back. After the claims filter, only this scope's sole-claimed names are displaced, so nothing else can own the target. Keep `rename` there.

### Pattern 5: The typed occupancy error (WISO-02)

Today [VERIFIED: extensions/pi-claude-marketplace/shared/errors-bridges.ts:256-263]:
```ts
export class WorkflowTargetOccupiedError extends Error {
  readonly targetPath: string;
  constructor(targetPath: string) {
    super(`Cannot replace workflow target with non-previous content at ${targetPath}`);
    this.name = "WorkflowTargetOccupiedError";
    this.targetPath = targetPath;
  }
}
```
The bridge does not know who holds a name. Give the error the generated name (the bridge has `pair.name`). Let the orchestrator, which has both scopes' state, resolve the holder:

- this scope's state names it under another plugin → `holder: <this scope>`;
- the other scope's claims name it (only when the folders are shared) → `holder: <other scope>`;
- otherwise → `holder: "unknown"`, rendered as "not installed by this extension".

Recommended: keep the class name (three test files use it), replace `targetPath` with `workflow: string`, add `holder?: Scope | "unknown"` (set by the orchestrator through a re-throw that wraps it, or by a second class `WorkflowNameTakenError` that the orchestrator throws with the holder). The message is `workflow "<name>" is already installed by the <scope> scope` or `workflow "<name>" is a file this extension did not install`. No path.

Tests that name the old field: `test/bridges/workflows/stage.test.ts`, `test/shared/errors-bridges.test.ts`, `test/orchestrators/plugin/install-flow-ledger.test.ts` [VERIFIED: grep this session].

### Pattern 6: Notification design

Refusals here are per plugin, inside cascades (`apply`, an install's dependency closure, `reset`'s rebuild). A whole-command kind such as Phase 1's `scope-roots-refused` cannot express "plugin A refused, plugin B installed". **Use new closed-set `Reason` tokens on the existing failed and success rows.** Use one new raw warning kind only for the load notice.

| Surface | Mechanism | Recommended token / kind | Severity |
|---|---|---|---|
| WISO-01 refusal | failed row reason + cause line from `WorkflowFolderSharedError.message` | `workflow folder shared` | error (failed row) |
| WISO-02/03 refusal | failed row reason + cause line naming the workflow and holder | `workflow name taken` | error (failed row) |
| WISO-04 kept on removal | reason on the `(uninstalled)` / `(disabled)` / reset rows | `workflow kept` | info row, unchanged severity. Check the status-token admission tables: `(uninstalled)` admits up to two tokens today (`docs/output-catalog.md:195`) |
| WISO-05 load notice | raw warning kind | `workflow-folder-shared` | warning |
| WISO-05 info | the row's `notes` free-text field (WR-09), no new kind | — | unchanged |

Discretion answer: **the load warning and the info line do not share a kind.** `info` already has a free-text `notes` channel for "what happens to a file" [VERIFIED: shared/notification-types.ts:1190-1206, `readonly notes?: readonly string[];`, "free-text advisory lines about individual component FILES"]. A kind there would add a wire arm for one sentence.

**Way-out text** (one constant, like `SCOPE_ROOTS_WAY_OUT` in `notification-grammar.ts`): "Install the plugin with `--scope user`, or start Pi from the project's own folder." It never names `PI_CODING_AGENT_DIR`. The load warning adds: "They show in every project. To fix it, uninstall them at project scope and install them at user scope."

**Files a new `Reason` token touches** (from the last token added, `git missing`) [VERIFIED: grep this session]:
- `shared/notification-types.ts` (append at the tail of `Reason`; the order is the catalog contract, OUT-08)
- `shared/notify-reasons.ts` (put it in a topic group; the completeness proof fails otherwise)
- `shared/notification-wire.ts` (reason map, around line 104-164)
- `schema/claude-plugin.schema.json` (regenerate: `npm run schema:generate`)
- `docs/json-output.md` (the `Reason` list at line 1025, and the outcome lists)
- `docs/output-catalog.md` (the row examples)
- `test/architecture/compat-01-no-expansion.test.ts` (membership enumeration, ~322)
- `test/architecture/notify-closed-set-locks.test.ts` (length and membership, ~125)
- `test/shared/notification-types.test.ts`, `test/shared/notify-reasons.test.ts`
- the classifier that maps the error to the reason: `orchestrators/plugin/install.messaging.ts` `runtimeFailureReasons` (~163-172, beside `StateLockHeldError → "lock held"`) and the update, enable, and apply failure classifiers (`update-flow.ts` ~1116/1222, `enable-disable.ts` ~2808, `reconcile/apply-outcomes.ts` ~835/902, `reinstall-record.ts` ~202)

**Files a new raw kind touches** (01-01 template, read this session): `shared/notification-types.ts` (surface type beside `ScopeRootsSharedSurface`, ~1750-1772), `notification-resolve.ts` (~658, ~764), `notification-grammar.ts` (text builder beside `scopeRootsSharedText` ~1519 and `formatRawSurface` ~1559; keep the cyclomatic count under 20 with a guard like Phase 1's `"relation" in surface`), `notification-json.ts` (~247), `notification-wire.ts` (~895-925), `notification-dispatch.ts` (`isRawOutcome` ~120-145, a `notifyWorkflowFolderShared` beside `notifyScopeRootsShared` ~398), `schema/claude-plugin.schema.json`, `docs/json-output.md`, `docs/output-catalog.md`, and the tests `test/shared/notification-*.test.ts`, `test/architecture/catalog-uat/{catalog-wire.test.ts,catalog-parser.ts,catalog-parser.test.ts,catalog-contract.test.ts,fixture-maps.ts}` plus a new fixture `fixtures/workflow-folder.ts`, `test/architecture/json-output-docs.test.ts`, and `test/architecture/wire-schema.test.ts`. Their counts (`PRESENTED.length`, `EXPECTED_SECTION_COUNT`) go up by one. Bridge a frozen export through `.fallowrc.json` `ignoreExports` only if a later plan consumes it (CONVENTIONS).

### Pattern 7: Load warning and info

- **Load:** add `workflowDirs: WorkflowDirsRelation` to `LoadReconcileOptions` (`orchestrators/reconcile/load.ts`, `createLoadReconcile` ~348-367). Compute it in `index.ts` with the scope-roots relation (~329). Warn only when all of these hold:
  - the scope roots are `distinct` (Phase 1's warning takes the shared-roots case);
  - the dirs are not `distinct`;
  - the project `state.json` reads as current and holds a record with a non-empty `resources.workflows`.

  Send the warning once, before the read passes. Wrap it in try/catch with `hookDebugLog`, as `warnScopeRootsShared` does (NFR-2). The load writes nothing new (APL-D1). Read the project state for this check whether or not Pi trusts the project (Pattern 2).
- **Info:** in `orchestrators/plugin/info.ts`, the installed row's notes (`advisoryFields(...)`, ~2004/2270) gain one sentence when the record is a project record with workflows and the dirs are not `distinct`. `info` without `--fetch` must stay network-free (NFR-5). The relation read is local.

### Pattern 8: Removal chokepoints (WISO-04)

| Chokepoint | File:line | Callers | Change |
|---|---|---|---|
| `unstagePluginWorkflows` | `bridges/workflows/unstage.ts:64-128` | all removals | `UnstageWorkflowsInput.keep?: ReadonlySet<string>`. A kept name is not unlinked and is returned in `keptNames` |
| `cascadeUnstagePlugin` workflows slot | `orchestrators/marketplace/shared.ts:524-640` (slot 602-617) | `uninstall.ts:1467`, `enable-disable.ts:981, 1833`, `install-cascade.ts:1379` (undo), `install-flow-ledger.ts:667` (via `composeInstallDisableCascade`), `marketplace/remove.ts:1291`, `prune.ts:215/314`, `operations.ts:84` | Add an optional fifth parameter, `workflowKeep?: ReadonlySet<string>`. The header says "preserve the signature", and an optional trailing parameter keeps every existing call valid. Callers that hold `cwd` compute it. Callers on undo paths (`install-cascade.ts:1379`) pass nothing: they remove only what this run installed |
| install undo | `install-outcome.ts:1591-1625` | install ledger rollback | Already removes only `stagedWorkflowNames` (what `onPlaced` reported). No change beyond Pitfall 1 |
| reset | `orchestrators/reset/sweep-removals.ts:41-57` `removeRecordedWorkflows(locations, names)` | `sweepLocked` (`sweep.ts:205`) | Take a `keep` set computed under the lock from the other scope via `readEarlierState` |
| disable | through `cascadeUnstagePlugin` (`enable-disable.ts:1833`) | `disable` | A disabled record keeps its names (ENBL-18), so a doubly claimed name is kept and the record keeps naming it. Enable then refuses it (WISO-03) |

**Why no cross-scope lock is needed.** Only the user scope places into a shared folder (project placement is refused). Consider a user placement of name X racing a project removal of X:
- If the project's file is still there at the user's `link`, the link fails `EEXIST` → the user install is refused. The project's file is untouched.
- If the project unlinked first, the user's link succeeds, and the project never unlinks again, because its record no longer names X.
- A project retry after a crash between unlink and save (the record still names X, the file is gone, the user placed X): the retry reads the user's claims, sees X, and keeps it.
- The project reads the user claims, sees none, and unlinks X. Could X be the user's file? Only if the user replaced the project's file, and the user can no longer replace (no-replace publish).
- A Pi running an earlier release still renames over files. That is outside this release's control (Assumptions A3).

### Anti-Patterns to Avoid
- **Comparing paths as strings.** `~/.pi/workflows/saved` can be reached through a linked cwd or a linked `.pi`. Use `directoryIdentity`.
- **Making `locationsFor` async or giving it a `relation` field.** It has hundreds of callers. The CONTEXT locks it as synchronous.
- **Taking the other scope's state lock.** It is not re-entrant, it uses `retries: 0`, and it would refuse unrelated work with `lock held`.
- **Trusting `previousWorkflowNames` from the record alone.** That is the WISO-03/04 hole. Always subtract the other scope's claims when the folders are shared.
- **Recommending `PI_CODING_AGENT_DIR`** in any message or README text (WISO-05, the trap in 02-UPSTREAM.md).
- **Absolute paths in rows or causes.** The row bytes would vary by machine and disclose the home (NFR-9).
- **Moving or migrating earlier placements.** The CONTEXT says no silent migration.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| "Are these one folder?" | `realpath` string compare, prefix tests | `directoryIdentity` + `sameDirectory` | Handles a missing leaf, link loops, `ENOTDIR`, and relative paths. Phase 1 verified it |
| Atomic exclusive publish | `open("wx")` + write, `copyFile(EXCL)` | `fs.link` + `EEXIST` | One atomic directory-entry step with no partial file |
| Reading another scope's records | A new JSON parse | `loadState` (current) / `readEarlierState` (reset only) | Schema validation, the generation check (GEN-01), and RMV-07 |
| Way-out text | Ad hoc strings in each orchestrator | One grammar constant beside `SCOPE_ROOTS_WAY_OUT` | One wording across rows, the load warning, info, and docs |
| Fault injection in the commit | A module-global `_setLinkForTest` | A defaulted `link` parameter on `publishWithoutReplace` | CONVENTIONS: DI over test-only seams |

**Key insight:** every protection here is a filter on names plus a publish that cannot overwrite. No new state, schema, lock, or migration is needed. Each extra mechanism adds a way for bytes to be lost on existing machines.

## Runtime State Inventory

Not a rename phase, but the change reads existing state on users' machines, so it is listed:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `state.json` of both scopes. Project records written by earlier releases at home may name workflows in `~/.pi/workflows/saved`, and both scopes may claim one name | No migration (CONTEXT). The code reads them as claims. The load warning tells the user |
| Live service config | None. Verified: the workflow engine keeps no registry beyond its saved folders | none |
| OS-registered state | None | none |
| Secrets/env vars | `PI_CODING_AGENT_DIR` decides the user workflow home (`platform/workflow-home.ts:34-42`) | Code reads only. Messages must not tell the user to set it |
| Build artifacts | None | none |

## Common Pitfalls

### Pitfall 1: Rollback by `rename` after a `link` does nothing
**What goes wrong:** the commit rolls back with `rename(pair.to, pair.from)` [VERIFIED: stage.ts:459]. After `link(from, to)`, both names point to one inode. POSIX says `rename` between two links of one file does nothing and returns success. The placed envelope stays, and the rollback reports success.
**Why it happens:** the rollback was written for `rename`.
**How to avoid:** for a `"linked"` pair, roll back with `unlink(pair.to)` after `lstat(pair.to)` shows the same `dev`/`ino` as the staged file. If it is not the same inode, someone else's file is there now: do not unlink it, and report it in `stillPlaced`. For a `"renamed"` pair (fallback), keep `rename`.
**Warning signs:** a rollback unit test passes, yet the target still exists. Assert the target is absent after the rollback, and also that the staged file stays.

### Pitfall 2: The project gate fires on plugins without workflows
**What goes wrong:** gating the whole project scope at home breaks ISO-06 (Phase 1 scenarios with skills-only plugins at home).
**How to avoid:** gate on `generatedNames.workflows.length > 0` (install) or on the prepared update's workflow names (update). Keep the Phase 1 "skills-only plugin at home" scenario green.

### Pitfall 3: An update fails after the intent mark
**What goes wrong:** a recheck placed inside `commitUpdatePhase3a` runs outside any lock, and it runs after `markUpdateInProgress` has widened `resources.workflows`.
**How to avoid:** recheck at the start of the `markUpdateInProgress` guarded body. Then a refusal happens before the widening.

### Pitfall 4: Unscoped reset and the claims order
**What happens:** reset sweeps the project scope first and deletes its `state.json` last, then sweeps the user scope (`sweep.ts`). The project sweep reads the user claims and keeps the doubly claimed names. The user sweep then reads the project state, which is gone, so it sees no project claims and removes the names it alone claims now. The end state is consistent: both claims are gone and the file is gone. This is correct, but only if each sweep reads the other scope's claims **under its own lock, at its own start**. Do not compute the claims once for both sweeps.
**Then the rebuild:** the user rebuild reinstalls the user's workflows. The project rebuild of a workflow plugin at home is refused under WISO-01, and the reset rows show `{workflow folder shared}`. This is expected. Show it in a scenario so the change is visible.

### Pitfall 5: The harness's "Pi at home" is the trap case, not the shared case
**What goes wrong:** `usePiAtHome()` sets the agent folder to `<home>/.pi/agent` **through the variable** [VERIFIED: features/support/world.ts:1059-1066; `rpcChildEnvironment` always sets `PI_CODING_AGENT_DIR: sandbox.agentDir`, features/lib/pi-rpc.ts:370]. With the variable set, `workflowHomeDir()` returns `<home>/.pi/agent/workflows`, so the saved folders are **distinct**. A scenario written on it passes before and after the change. It cannot fail without the change.
**How to avoid:** add `RpcSandbox.agentDirVariable?: "unset"` (or `omitAgentDirVariable?: true`). `resolveRpcSandbox` (300-336) must copy it into its return value, because today it returns only `home`, `agentDir`, and `cwd`. `rpcChildEnvironment` must then leave out `PI_CODING_AGENT_DIR`. Pi's `getAgentDir()` falls back to `join(homedir(), ".pi", "agent")`, and `homedir()` reads `HOME`, which is the sandbox home in tmp. Add a `test/architecture/pi-rpc-sandbox.test.ts` case for the flag. Add a world method such as `usePiAtHomeWithDefaultAgentFolder()` and a step "pi runs in the home folder with the variable unset". Keep the existing step for the distinct control.

### Pitfall 6: A workflow name and the PI-6 check
`assertNoCrossPluginConflicts` covers skills, commands, and agents only, not workflows [VERIFIED: orchestrators/plugin/shared.ts:1562-1580]. A same-scope collision between two plugins' workflow names is caught only by the bridge's occupancy check. The holder resolution (Pattern 5) must therefore look in this scope's state too, or a same-scope holder would read as "not installed by this extension".

### Pitfall 7: The error message changes break JSON consumers
The cause text of a failed row reaches `json`/`rpc` output. Changing `WorkflowTargetOccupiedError`'s message changes the wire. Update `docs/json-output.md` and the catalog examples in the same plan as the class.

## Code Examples

### Placement gate (install ledger body)
```ts
// orchestrators/plugin/install-outcome.ts, after discoverGeneratedNames (recommended shape)
const workflowPolicy = await workflowPlacementPolicy({
  scope: opts.scope,
  cwd: opts.cwd,
  plugin,
  workflowNames: generatedNames.workflows,
});
// project + shared/uncertain + workflows -> throws WorkflowFolderSharedError (no write yet)
// user + shared/uncertain -> { keep: claims }, unreadable -> throws a typed unreadable error
// distinct or no workflows -> { keep: EMPTY }
```

### Removal with a keep set
```ts
// bridges/workflows/unstage.ts (recommended change inside the loop)
for (const name of input.previousWorkflowNames) {
  if (input.keep?.has(name) === true) {
    kept.push(name);
    continue;
  }
  // existing: workflowArtifactPath(name) -> unlink, ENOENT idempotent, PathContainmentError deferred
}
```

### Commit rollback for a linked pair
```ts
async function unpublish(pair: PlacedPair, stagedIdentity: { dev: bigint; ino: bigint }): Promise<void> {
  if (pair.how === "renamed") {
    await rename(pair.to, pair.from);
    return;
  }
  const now = await lstat(pair.to, { bigint: true });
  if (now.dev !== stagedIdentity.dev || now.ino !== stagedIdentity.ino) {
    throw new Error(`workflow "${pair.name}" changed after this commit placed it`);
  }
  await unlink(pair.to);
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| A record's name is the only claim (WLIF-01) | A record's name, minus the other scope's claims when the folders are shared | This phase (D-SI-02) | Removal and displacement never touch the other scope's files |
| `pathExists` + `rename` publish | `link` + `EEXIST` publish, rename only as a fallback | This phase | Closes the check-then-replace race |
| Raw occupied text with an absolute path | Typed row: workflow name + holder | This phase | Paths stay out of output (NFR-9) |

Upstream: Claude Code 2.1.352 loads plugin workflows in place, so it has no such collision [CITED: 02-UPSTREAM.md; https://code.claude.com/docs/en/workflows.md].

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | On removal, an unreadable other-scope `state.json` keeps every shared-folder name of the plugin and drops this scope's claim, instead of refusing | Pattern 2 | If the maintainer wants a refusal, `reset` cannot recover a scope while the other is corrupt. If the keep is wrong, an orphan file stays in the user folder |
| A2 | An update of a user plugin whose workflow name an older project record also claims is refused whole (`workflow name taken`), not skipped for that one workflow | Pattern 3, Open Question 1 | A skip would be a partial update. A refusal blocks updates until the user uninstalls the project copy |
| A3 | Earlier-release Pi processes stay out of scope. They can still rename over a file | Pattern 8 | Residual loss on mixed-version machines |
| A4 | `EPERM`/`ENOTSUP`/`EOPNOTSUPP`/`ENOSYS`/`EMLINK` mean "this filesystem has no hard links" | Pattern 4 | A wrong set either falls back too often (race returns) or fails installs on such filesystems |
| A5 | Reason tokens (`workflow folder shared`, `workflow name taken`, `workflow kept`) plus one raw kind (`workflow-folder-shared`) is the right split | Pattern 6 | The names are discretion items. A whole-command kind cannot express per-plugin refusals inside cascades |
| A6 | The load warning reads the project `state.json` whether or not Pi trusts the project | Pattern 7 | If trust must gate it, an untrusted home "project" gets no warning about files visible everywhere |
| A7 | The `(uninstalled)` row can admit a third token, or `workflow kept` replaces nothing | Pattern 6 | `docs/output-catalog.md:195` limits that row to two tokens today. The admission tables and the catalog contract test need an update |

## Open Questions

1. **Update with a doubly claimed name: refuse or skip?**
   - What we know: the CONTEXT says "Update replaces the file only when this scope is the sole claimant". After the filter, today's code refuses the whole update at the occupancy check.
   - What's unclear: whether the maintainer wants the update to proceed without that one workflow.
   - Recommendation: refuse (no partial outcomes, matching the install and enable rules). The row names the project scope as holder, and the load warning already says how to clear it.
2. **Does `info` also warn before install (a project-scope preview at home)?**
   - Recommendation: no. The CONTEXT says "`info` of an affected plugin". Limit it to installed project records with workflows in the shared folder. The refusal row covers a new install.
3. **`pending` at home.** `pending.ts` previews apply. Should it show the refusal it predicts?
   - Recommendation: out of scope unless the planner finds it already renders apply's per-plugin failures. The load warning covers visibility.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | everything | ✓ | v26.15.1 | — |
| `@earendil-works/pi-coding-agent` | cucumber Pi children | ✓ | 1.9.1 | — |
| `@quintinshaw/pi-dynamic-workflows` (optional peer, test cache) | discovery scenarios | ✓ | 3.15.0 at `node_modules/.cache/optional-peers` | — |
| A filesystem with hard links (tmp) | link publish tests | ✓ | Linux tmpfs/ext4/btrfs | Fallback path unit-tested with an injected `link` |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, integration) + `@cucumber/cucumber` (profiles `adapter`, `builtin`) |
| Config file | `package.json` scripts; `cucumber.json`; `scripts/isolated-pi-home.mjs` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| WISO-01 | relation: same path, missing `saved/`, linked `.pi`, linked `.pi/workflows`, dangling link → uncertain, distinct with the variable set | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/workflow-dirs.test.ts` | ❌ Wave 0 |
| WISO-01 | project install / enable / update / reinstall / apply of a workflow plugin at home refused, bytes and both records unchanged; skills-only plugin still installs | cucumber | `npm run test:cucumber:profile -- --profile adapter features/workflow/shared-folder.feature` | ❌ Wave 0 |
| WISO-01 | gate in `runInstallLedgerBody` and `assertNamesFree`, recheck under lock | unit | `... --test test/orchestrators/plugin/install-outcome.test.ts test/orchestrators/plugin/update-swap.test.ts` | ✅ extend |
| WISO-02 | occupied name refused in both scopes and orders, with `--partial`; holder named; no path in row | cucumber + unit | feature file; `... --test test/bridges/workflows/stage.test.ts` | ✅ extend / ❌ feature |
| WISO-02 | publish: `EEXIST` keeps "theirs"; fallback on `EPERM`; `EXDEV` fails as today | unit | `... --test test/bridges/workflows/publish.test.ts` | ❌ Wave 0 |
| WISO-03 | user plugin disabled, seeded project record places the name, enable refused whole | cucumber | feature file | ❌ |
| WISO-04 | update / rollback / uninstall / reset with seeded double claims keep the bytes and the other record; rollback after link removes only what it placed | cucumber + unit | feature file; `... --test test/bridges/workflows/unstage.test.ts test/orchestrators/reset/sweep.test.ts test/orchestrators/marketplace/shared.test.ts` | ✅ extend |
| WISO-04 | competing writers: user install vs project uninstall of one name, many rounds, invariant "a user claim means user bytes" | integration | `npm run test:integration -- test/integration/workflow-shared-folder-race.test.ts` (new; pattern of `concurrent-install.test.ts`, forked children, hermetic `HOME`) | ❌ Wave 0 |
| WISO-05 | load warning once when a project record has workflows in the shared folder; none otherwise; info note; text has no path and no `PI_CODING_AGENT_DIR` | cucumber + unit | feature file; `... --test test/orchestrators/reconcile/load.test.ts test/orchestrators/plugin/info.test.ts` | ✅ extend |
| WISO-05 | engine discovery from a second project folder (same `HOME`, variable unset) sees the user workflow and not a refused project workflow | cucumber | feature file, second Pi with another cwd | ❌ |
| WISO-06 | distinct folders (variable set, or Pi started from a project folder): same-name user and project workflows install, update, and uninstall independently; the engine's order holds | cucumber | `features/workflow/storage.feature` extended or the new feature | ✅ extend |
| all | new reasons and kind end to end | unit + architecture | `test/shared/notification-*.test.ts`, `test/architecture/catalog-uat/*.test.ts`, `test/architecture/json-output-docs.test.ts`, `test/architecture/wire-schema.test.ts`, `test/architecture/compat-01-no-expansion.test.ts`, `test/architecture/notify-closed-set-locks.test.ts` | ✅ extend |
| harness | sandbox flag leaves the variable out; still refuses outside tmp | architecture | `... --test test/architecture/pi-rpc-sandbox.test.ts` | ✅ extend |

Every cucumber scenario must fail on the tree before the change. Write each scenario first and run it red. The WISO-03 failure probe in 02-UPSTREAM.md (`return "2"` became `return "1"`) is a good red check.

### Sampling Rate
- **Per task commit:** the pre-commit hook runs `npm run check:commit`. While editing, run the owner test, `npm run test:coverage:direct -- <path>`, and for a feature file `npx cucumber-js --profile adapter --name '<title>'` and the `builtin` profile.
- **Per wave merge:** `npm run check` on the combined tree.
- **Phase gate:** full suite green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `test/persistence/workflow-dirs.test.ts` (relation)
- [ ] `test/orchestrators/workflow-claims.test.ts` (claims read, unreadable, disabled records count)
- [ ] `test/bridges/workflows/publish.test.ts` (link, EEXIST, fallback, rollback by unlink)
- [ ] Harness flag in `features/lib/pi-rpc.ts` + `features/support/world.ts` + its architecture test
- [ ] Seeding steps for a project record that claims a workflow in the shared folder (use `features/lib/installation-record.ts` `rewritePluginRecord` and `features/lib/workflow-files.ts`; an earlier-release writer per the cucumber rules if the record must look as an older release wrote it)
- [ ] `test/integration/workflow-shared-folder-race.test.ts` + child script

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | yes | Scope ownership of files: recorded claims minus the other scope's claims. Project placement in a shared folder refused (D-SI-02) |
| V5 Input Validation | yes | `assertSafeName` + `assertPathInside` in `workflowArtifactPath` (unchanged). The other scope's `state.json` passes through `loadState`'s schema check |
| V6 Cryptography | no | — |
| V12 Files and Resources | yes | No-replace publish (`link`/`EEXIST`). Rollback by inode check. No path in output (NFR-9) |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A project repository installs a workflow that runs in every other project (cross-project exposure) | Elevation of privilege | WISO-01 refusal before any write |
| Check-then-rename race overwrites another scope's or the user's file | Tampering | `link` fails with `EEXIST`. No replace |
| A link at `.pi/workflows` makes the folders one | Tampering | Identity, not strings. Uncertain counts as shared |
| A corrupt or hostile other-scope `state.json` makes this scope delete files | Tampering / DoS | Unreadable → refuse placement, keep on removal. The schema check in `loadState` |
| Absolute paths in output | Information disclosure | Folder names in words. Rows carry no path |
| A message that recommends `PI_CODING_AGENT_DIR` hides the user's workflows | Denial of service (self-inflicted) | The way-out text names only `--scope user` and the project folder |

## Docs and Records to Update

- `.planning/PROJECT.md`: a D-SI-02 row in Key Decisions in the D-SI-01 format ("(scope-isolation, 2026-12-18; amends NFR-10 and the Scope model, reversibility costly; WISO-01 to WISO-06)", with the capability gap stated). Add `D-SI-02` to the **Containment** constraint, whose workflow-directory clause gets "a project may not place a workflow into a saved folder that is also the user's (D-SI-02)", and to the **Scope model** constraint ("two saved workflow folders that are one folder: the user scope owns it; project placement there is refused, and no scope removes or replaces a name the other claims (D-SI-02)"). Add a `_Last updated:` line. Mirror both constraint texts in `AGENTS.md`.
- `README.md` + `README.es.md` (readme skill): a paragraph under **Scoping** (after the Phase 1 paragraph at README.md:201). It covers the case at home, the refusal, the warning, and the way out. It must not suggest `PI_CODING_AGENT_DIR`.
- `docs/workflows-compatibility.md` "Where this extension saves workflows" (~297-305): the shared-folder case and its rules.
- `docs/output-catalog.md`, `docs/json-output.md`: the new reasons, the kind, and the occupancy row.
- `.planning/codebase/ARCHITECTURE.md` (persistence `workflow-dirs.ts`, the claims module, the bridge publish), `STRUCTURE.md` (new files), `TESTING.md` (the harness flag, the race test).
- `CHANGELOG.md`: untouched until the PR (01-08 precedent).

## Sources

### Primary (HIGH confidence)
- Code read this session: `bridges/workflows/{stage,unstage,types,index}.ts`, `shared/errors-bridges.ts`, `persistence/{scope-roots,locations,state-io}.ts`, `platform/{directory-identity,workflow-home}.ts`, `orchestrators/scope-roots.ts`, `orchestrators/plugin/{install-outcome,update-swap,enable-disable,shared,info,install.messaging,dependency-move,install-flow-planning,install-flow-ledger,install-cascade}.ts`, `orchestrators/marketplace/shared.ts`, `orchestrators/reset/{sweep,sweep-removals}.ts`, `orchestrators/reconcile/load.ts`, `shared/notification-*.ts`, `shared/notify-reasons.ts`, `features/lib/pi-rpc.ts`, `features/support/world.ts`, `test/integration/concurrent-install*.ts`
- Local probe of `link`/`rename` semantics (output quoted in Pattern 4)
- `.planning/phases/02-shared-workflow-directories/02-CONTEXT.md`, `02-UPSTREAM.md`; `.planning/REQUIREMENTS.md`; Phase 1 summaries 01-01..01-08 and `01-VALIDATION.md`
- `.planning/PROJECT.md` lines 2144, 2149, 2489, 2863 (Containment, Scope model, D-LOC-01, D-SI-01)

### Secondary (MEDIUM confidence)
- `docs/workflows-compatibility.md` (engine discovery order, storage root rule)
- https://code.claude.com/docs/en/workflows.md via 02-UPSTREAM.md (upstream loads workflows in place)

### Tertiary (LOW confidence)
- The errno set for filesystems without hard links (A4)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. Built-ins only, and the link behavior was probed.
- Architecture: HIGH for the chokepoints (every file:line was read). MEDIUM for the update policy (Open Question 1).
- Pitfalls: HIGH. Pitfall 1 was probed. Pitfall 5 was read in the harness code.
- Notifications: MEDIUM. The split is a discretion item.

**Research date:** 2026-12-18
**Valid until:** 2027-01-17 (stable code. Re-check if the engine floor moves past 3.15.0)
