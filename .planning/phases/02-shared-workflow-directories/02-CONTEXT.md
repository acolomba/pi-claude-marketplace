# Phase 2: Shared Workflow Directories - Context

**Gathered:** 2026-12-18
**Status:** Ready for planning

<domain>
## Phase Boundary

The user scope and the project scope keep distinct scope roots, yet their saved workflow directories can be one folder. The main case is Pi started from `$HOME` with `PI_CODING_AGENT_DIR` unset or empty: the user saved directory is `~/.pi/workflows/saved` and the project saved directory `<cwd>/.pi/workflows/saved` is the same folder. Aliases reach the same state (a cwd that links to home, or a project `.pi` or `.pi/workflows` linked into the user workflow home). Phase 1 (D-SI-01) does not fire, because the roots `~/.pi/agent` and `~/.pi` stay distinct.

This phase delivers: detection of a shared saved directory; refusal of project-scope operations that would place workflows there (WISO-01); name ownership that never displaces, claims, or unlinks another scope's workflow (WISO-02, WISO-03, WISO-04); messages that name the overlap and a way out that does not silently move the engine's search paths (WISO-05); and zero behavior change when the directories are distinct (WISO-06).

The full mechanism (code refs), the engine's discovery order, the `PI_CODING_AGENT_DIR` trap, per-requirement failure table, and upstream evidence are in `02-UPSTREAM.md` in this folder.

</domain>

<decisions>
## Implementation Decisions

### Parity and license
- Claude Code 2.1.352 loads plugin workflows in place from the plugin root (namespaced `/<plugin>:<name>`), so upstream has no cross-scope file collision and a project-enabled plugin's workflow never becomes global. This extension must copy workflows into the engine's saved directories because the engine has no plugin-root source (Pi capability gap). The protections below restore upstream's visible behavior by a different mechanism. Record this as decision D-SI-02 in `.planning/PROJECT.md` Key Decisions, and add D-SI-02 to every constraint it amends (Containment NFR-10 / D-LOC-01 wording if the gate changes what a project install may place; Scope model). — **Reversibility:** costly — decision row and constraint wording are the project's published record.

### Policy for a shared saved directory
- A project-scope operation that would place a workflow into a shared saved directory is refused before any write: project install, enable, update, reinstall, apply and autoapply of a plugin that has workflows. The refusal changes nothing (NFR-3) and the other components are not installed partially (no "install and warn"). — **Reversibility:** costly — fixes which wire kinds and scenarios exist.
- The gate is per operation, not per command: a plugin without workflows still installs, updates and removes at project scope at home (ISO-06), and user-scope operations are not restricted beyond the ownership rules below.
- "Shared" is decided by folder identity, reusing Phase 1's `directoryIdentity`/`sameDirectory` with the missing-leaf walk on the two saved directories (`saved/` may not exist yet). Uncertain identity fails closed like shared (D-SI-01 precedent). The relation is probed once per command, load or background pass and checked again under the state lock right before the first workflow write.

### Ownership of a name in a shared saved directory
- Proof of ownership is this scope's recorded name AND no claim on the same name in the other scope's `state.json` (read-only cross-scope read, no schema change, no generation bump). — **Reversibility:** costly — decides which bytes survive on existing machines.
- A name both scopes claim (older records) is never unlinked or displaced by either scope. Uninstall and reset of the removing scope drop its own claim, leave the file and the other record intact, and report the workflow as kept because the other scope claims it. Update replaces the file only when this scope is the sole claimant. Rollback removes only what this commit placed.
- Re-enabling a disabled plugin whose workflow name the other scope placed during the disabled period refuses the whole enable with no change, naming the workflow and the scope that holds it (same shape as the WISO-02 install refusal; no partial enable). — **Reversibility:** costly — user-visible lifecycle outcome.
- A fresh install whose workflow name is occupied keeps today's whole-install refusal, in both scopes and with `--partial` (`--partial` never permits overwriting a foreign name). The raw `WorkflowTargetOccupiedError` text with an absolute path is replaced by a typed row that names the workflow and which scope (or "not installed by this extension") holds it.
- With distinct saved directories none of these cross-scope checks apply; each scope keeps its independent lifecycle and the engine keeps its discovery order (WISO-06).

### What the user sees and how they recover
- New notification kinds follow the `scope-roots-refused` / `scope-roots-shared` template (error for a refusal, warning for a notice; subject-first rows; a summary after `Error:`/`Warning:`).
- Reported in: the refusal row; a load warning only when a project record already has workflows placed in the shared directory; and `info` of an affected plugin.
- Way out offered: install the plugin at user scope (`--scope user`), or run Pi from the project's own folder. The message does not recommend `PI_CODING_AGENT_DIR`, because setting it moves where the workflow engine looks for user workflows and hides existing ones.
- Project workflows that earlier releases already placed in `~/.pi/workflows/saved` stay where they are (no silent migration); the load warning says they are visible in every project and how to fix it (uninstall at project scope, reinstall at user scope).
- Messages name folders in words ("this project's `.pi/workflows` folder", "your user workflow folder"), never absolute paths.

### Decided autonomously
- [Concurrency] Q: 'How is the race closed where both scopes pass the existence check and rename replaces the file?' → Selected: 'Publish without replacing: link(staged, target) or copyFile with COPYFILE_EXCL, failing on EEXIST; no cross-scope lock' — inside the bridge, behind one function.
- [Concurrency] Q: 'Does update displace-then-place still work when shared?' → Selected: 'Yes, after filtering out foreign or doubly claimed names before displacePreviousTargets' — internal filtering.
- [Placement] Q: 'Where is the shared/distinct answer computed?' → Selected: 'A workflowDirsRelation(cwd) next to persistence/scope-roots.ts, passed through install/enable/update/reset contexts; locationsFor stays synchronous; reset rechecks under the lock like recheckScopeRoots' — internal module layout.
- [Tests] Q: 'Test strategy?' → Selected: 'Cucumber scenarios that fail without the change at home with the variable unset, both install orders with --partial, update, rollback, uninstall, reset, seeded double claims, bytes and both records asserted after each step, discovery from another project, distinct-directory controls; unit tests for the relation' — test-only.

### Claude's Discretion
- Exact notification kind names and the split between kinds, following Phase 1's naming.
- Whether the load warning and the `info` line share one kind.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `platform/directory-identity.ts` (`directoryIdentity`, `sameDirectory`, missing-leaf walk), `persistence/scope-roots.ts` (never-throwing relation), `orchestrators/scope-roots.ts` (probe helpers).
- Notification kinds `scope-roots-refused` / `scope-roots-shared` with their wire, resolve, JSON and grammar arms; `ScopeRootsChangedError` and the reset recheck in `orchestrators/reset/sweep.ts`.
- `bridges/workflows/stage.ts` `foreignOccupiedTargets` / `unownedNames` (foreign-name exclusion used only by update today), `WorkflowTargetOccupiedError`.
- Test helpers: `features/lib/workflow-files.ts`, `features/lib/companions.ts`; scenarios `features/workflow/storage.feature`, `collisions.feature`, `lifecycle.feature`, `features/plugin/reset-removal.feature`.

### Established Patterns
- Fail closed on uncertain identity; refusals change nothing; never move records between scopes (D-SI-01).
- A recorded name is the only claim on an envelope (WLIF-01); every removal goes through `unstagePluginWorkflows`.
- Disabled records keep `resources.workflows` (ENBL-18) — the WISO-03 hole.

### Integration Points
- Paths: `platform/workflow-home.ts`, `persistence/locations.ts` (`workflowsSavedDir`, `workflowArtifactPath`).
- Placement: `orchestrators/plugin/install-outcome.ts` workflows phase, `update-swap.ts`, `enable-disable.ts` (enable via `runInstallLedger`).
- Removal: `orchestrators/marketplace/shared.ts` (uninstall and disable cascade), `orchestrators/reset/sweep-removals.ts`, install undo, `bridges/workflows/unstage.ts`.
- Load/pending: `orchestrators/reconcile/load.ts`, `pending.ts`.
- Harness: `features/lib/pi-rpc.ts` (HOME as cwd with the variable unset).

</code_context>

<specifics>
## Specific Ideas

- The engine (3.15.0) reads `projects/<key>/saved`, then `<cwd>/.pi/workflows/saved`, then `<workflowHome>/saved`, comparing paths as strings; at home a project install lands in the engine's user source and every project sees it.
- Setting `PI_CODING_AGENT_DIR=~/.pi/agent` keeps the state root but moves the engine's user source to `~/.pi/agent/workflows/saved` (the engine only checks the variable is truthy).

</specifics>

<deferred>
## Deferred Ideas

- Redirecting project workflows at home into the engine's own `projects/<key>/saved` source (collides with reset's RST-05 legacy remover; key hashes the cwd string).
- A plugin-root source in the engine (BACKLOG WFLOCAL-01 tracks the engine dropping the legacy in-project source).
- Protecting hand-saved (non-plugin) workflows beyond today's occupancy refusal.
- Two marketplaces publishing plugins with one name (the `<plugin>:` prefix collides within one scope too).
- Engine releases before 3.15.0.

</deferred>
