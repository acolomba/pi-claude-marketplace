# Architecture Research

**Scope Isolation** · 2026-12-17 · baseline `59fdfaca` · Pi 1.9.1

## Standard Architecture

A scope names an owner. Its paths determine which files an operation actually
touches. Compare the two scope roots and the two saved workflow directories
separately. The second comparison matters even when the first pair differs.

| Situation | State and locks | Saved workflows | Consequence |
|---|---|---|---|
| Ordinary project, default profile | Separate | Separate | Both installs can own the same generated name. |
| Home as project, override unset | Separate | Both use `~/.pi/workflows/saved` | One project's workflow can be visible in other projects. |
| Agent directory equals the project `.pi`, directly or through a symlink | Shared | Shared | Project uninstall can remove the only user installation. |

See `persistence/locations.ts:228–246,270–286` and `platform/workflow-home.ts:34–41`.
An explicit override of `~/.pi/agent` leaves state in place but changes the user
workflow directory. Changing this setting can hide existing workflows.

## Integration Points

### Phase 1 — Identical scope roots

| Entry | Current flow | Implication |
|---|---|---|
| Command | `edge/register.ts:220–237` routes the command. `orchestrators/plugin/list-flow.ts:822–858` reads state and merged config for both scopes before folding marketplace rows. | Distinguish one physical record from two genuine installs of the same plugin. A display filter leaves conflicting writes possible. |
| Mutation | `transaction/with-state-guard.ts:112–117,143,204–222` creates the extension root on one path and acquires a lock on an existing root on another. | An alias reaches one lock. A later operation can still act under the wrong scope. Check before directory creation and cover callers that enter the existing-root path directly. |
| Startup and load | `index.ts:117–123,187–213,225–254,300–325,352–363` initializes user options and hooks before project hydration. Discovery still runs if preparation throws. | Evaluate identity with the actual event cwd. Factory-time `homedir()` is a placeholder for hook registration. Review both user and trusted project reads, including MCP materialization. |
| Reconciliation | `orchestrators/reconcile/load.ts:162–208` selects autoapply scopes using project trust. `orchestrators/reconcile/apply.ts:2357–2413` processes project then user by default. | Guard explicit and automatic passes before either acts. Trust alone cannot detect an alias. |
| Background | `index.ts:370–389` connects input to background updates. `orchestrators/marketplace/background-pass.ts:388–449` iterates eligible scopes. | Apply the same rules outside command dispatch, even when only the user scope is eligible. |
| Recovery | `orchestrators/reset/reset.ts:296–318,372–386` selects scopes, sweeps project first and rebuilds user first. `orchestrators/reset/sweep.ts:145–190` can restore a missing config, remove resources and delete state. | Resolve ambiguity before the first sweep. Include single-scope and unscoped reset, including older generations. |

**Recommendation for discussion.** Keep path composition synchronous. Add a
read-only identity check at the points where both roots and the real cwd are
known. Reuse the result within an operation and retain containment checks.
Include a symlinked parent with a missing `.pi` leaf. A failed lookup alone
cannot establish independence. Refusing ambiguous writes preserves evidence
but needs recovery guidance. Selecting one owner allows continued use but can
assign project data user-wide trust. The operator should settle this first.

### Phase 2 — Shared workflow directory

1. **Prepare.** `orchestrators/plugin/install-outcome.ts:1547–1556` takes previous
   names from the current scope's record. `bridges/workflows/stage.ts:133–151`
   excludes those names from its foreign-file probe.
2. **Publish.** `bridges/workflows/stage.ts:290–310,355–364,439–446` moves prior
   files aside, checks occupancy, then renames. Separate state locks leave a
   possible race between check and rename. The sequential refusal, including
   `--partial`, does not establish concurrency safety.
3. **Update and rollback.** `orchestrators/plugin/update-swap.ts:797–839,926–928`
   records intent before finalizing ownership. Install rollback uses the names
   actually placed (`orchestrators/plugin/install-outcome.ts:1579–1605`).
4. **Removal.** `orchestrators/marketplace/shared.ts:602–604` and
   `orchestrators/reset/sweep-removals.ts:52` supply names to
   `bridges/workflows/unstage.ts:64–85`. Disable retains the inventory after
   removing files (`orchestrators/plugin/enable-disable.ts:1873–1903`).
   The [offline probe](SUMMARY.md#confirmed-overwrite-and-deletion) confirmed
   that re-enabling a disabled user plugin replaced a project workflow of the
   same name. User uninstall then deleted the file and left the project record.

**Open choice.** Restricting new project writes in the shared directory can
prevent accidental global visibility. Coordinating writers could reduce races
but leaves discovery shared. Discuss existing installations, safe removal and
retry before choosing. Preserve the engine's lookup paths and D-LOC-01.

## Sources

Paths above are relative to `extensions/pi-claude-marketplace/`. The milestone
probes confirmed the table and the disable sequence with isolated homes.
Background effects and concurrent writes remain source-based risks. [Pi configuration](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/configuration.md)
agrees with the installed 1.9.1 configuration guide on roots and trust
(MEDIUM confidence for the moving upstream reference).
