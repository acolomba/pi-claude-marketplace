# Phase 1: Identical Scope Roots - Context

**Gathered:** 2026-12-18
**Status:** Ready for planning

<domain>
## Phase Boundary

When the user scope root (Pi's agent directory) and the project scope root (`<cwd>/.pi`) reach one directory, directly, through a symlink, or through a symlinked parent before `.pi` exists, the extension recognizes the overlap, shows the shared installations once, and refuses every write to either scope until the user separates the roots. Loading Pi, `apply`, autoapply, the background autoupdate, and both reset modes obey the same rule and touch the shared store at most once per operation. Distinct roots, including the nested default roots at home (`~/.pi` and `~/.pi/agent`), keep working unchanged (ISO-01 to ISO-06). The shared saved workflow directory at home is Phase 2.

</domain>

<decisions>
## Implementation Decisions

### Upstream evidence record (identical roots)
- Question: what Claude Code does when the project `.claude` and the user config directory are one directory (cwd = home, `CLAUDE_CONFIG_DIR=<cwd>/.claude`, or a symlink alias). Behavior: nothing. The one settings file loads as both user and project settings, `plugin list` shows a user-only install as project-enabled too, `install --scope project` adds a second record, and `uninstall --scope project` deletes the shared `enabledPlugins` key, which disables the user install everywhere. No warning, no refusal, except that project-scope writes through a symlinked project `.claude` fail with `SymlinkWriteRefusedError`. Its trust dialog is the only home special case ("This is your home directory, so trust lasts for this run only and is not saved."). Evidence: sandboxed probes and docs against Claude Code 2.1.352 (commit 123a529f), 2026-12-18; full record in `01-UPSTREAM.md`. Confidence: high for behavior, low for how it compares paths. Unresolved: whether `CLAUDE.md` loads twice at home.
- Pi constraint: Pi itself has no alias policy either; `SettingsManager.create` loads `<agentDir>/settings.json` as global and `<cwd>/.pi/settings.json` as project, the same file twice when they coincide. Unlike upstream, this extension keeps one record store per root, so copying upstream keeps the reproduced data loss (a project uninstall deletes the only user installation).
- Divergence: any protection diverges from upstream. Licensed by this milestone's requirements ISO-01 to ISO-05, recorded as a new Key Decisions row (D-SI-01) in `.planning/PROJECT.md` during this phase. Of the options, refusal is closer to upstream's one guard (the symlink write refusal) than picking an owner, which has no upstream precedent.

### Ownership policy
- While the two roots are the same directory, every `/claude:plugin` command that can write either scope refuses before any write, for both scopes, with one refusal that names the shared folder and the way out: point `PI_CODING_AGENT_DIR` at a folder outside this project's `.pi`, or start Pi from another folder, then retry. The refusal is an edge gate modeled on the GEN-03 state-generation gate (`edge/state-generation-gate.ts`) and writes nothing. — **Reversibility:** costly — it defines a user-visible refusal kind (wire/JSON payload, catalog, cucumber scenarios) and a decision row; picking an owner instead would rework the gate, the load and reset.
- The extension does not pick an owner for the shared store (no "the store belongs to the user scope" mode). The records in a shared `state.json` cannot tell which label installed them, so assigning them to one scope would give project data user-wide reach or the reverse.
- When identity cannot be established (a dangling link, a permission error, a link loop on either root or a missing-leaf ancestor), the extension treats the roots as possibly shared and refuses the same way, with wording that says it could not tell. Fail closed. — **Reversibility:** costly — same refusal contract.
- Commands that only read run and are not refused: `list`, `info` (without `--fetch`), `search`, `pending`, `help`, `reload`, `marketplace list`, `marketplace info`, and `autoapply` with no value. Every other command is gated, `browse` included (it can install). The alias gate runs before the generation gate, so a shared store of another generation reports the overlap first.

### What the user sees
- `list`, `info`, `search`, `pending`, tab completion and the LLM tools read the shared store once and show its installations under the user scope, never twice. Each such command also reports one warning that the project folder and the user folder are the same, with the same way out as the refusal.
- The refusal is an error; the read-only notice is a warning. Wording follows the existing grammar rules (`Error:`/`Warning:` lead into a summary, subject first). Exact text is the planner's, within those rules.

### Load, apply and background work
- At load (`resources_discover`), with the roots shared or uncertain, the extension reads the store once as the user scope and skips the project scope with one warning (the GEN-02 pattern), under either trust decision. Resources, hooks routing, `PATH`, MCP registrations and agents come from that one read, so nothing loads twice.
- While shared or uncertain, the load writes nothing to the store: no autoapply step, no MCP option hold-back write, no agent grants rewrite at `session_start`, and the background autoupdate pass does not run. The read-only pass still reports pending changes. — **Reversibility:** costly — changes when autoapply and autoupdate run for a user who sets this up; reversing it means re-auditing every load-time writer.

### Reset and recovery
- `reset`, scoped or unscoped, refuses while the roots are shared or uncertain, like every other write, and changes nothing; the refusal gives the same way out. After the user separates the roots, a retry of the command or of `reset` runs normally (ISO-05). The extension never moves records between scopes. Old-generation state in a shared store gets the overlap refusal first.

### Decided after research
- [Recovery] The way out (change `PI_CODING_AGENT_DIR` or start Pi from another folder) needs a Pi restart, which the Recovery model constraint (NFR-2) forbids. D-SI-01 amends NFR-2 for this case and the AGENTS.md constraint line is updated, as D-NBC-07 did. — **Reversibility:** costly — a project constraint amendment.
- [Gate] A scope-roots probe that throws refuses writing routes (GEN-03 runs the command instead); read-only routes still run and read the store once as user. While shared, read-only routes probe the generation of the user scope only.
- [Readers] Event-time project readers (skill aliases, command invocation, skill read fill, typed expansion) use the same distinct-aware trust, so they see the shared records once.
- [Writers] The hooks bridge's factory-time maintenance on the user label (PID-table reap, hook-output sweep) keeps running; it changes no installation state. The status cache may be written once, as user.
- [Wording] Refusal and warning text name the folder as "this project's `.pi` folder" and the variable `PI_CODING_AGENT_DIR`, never an absolute path.
- [Out of scope] A user root nested inside the project's extension root (which a project reset would delete) is not an identity overlap; it goes to BACKLOG. Companion extensions (pi-subagents, pi-mcp-adapter) discovering shared files on their own is outside the extension's control.

### Decided autonomously
- [Detection] Q: 'How are the two roots compared?' → Selected: 'Resolve each root with realpath; for a missing leaf, walk up to the nearest existing ancestor (lstat tells a dangling link from an absent component), resolve it and append the missing components; when both exist, also compare dev and ino from stat with bigint. Never a prefix test, so the nested default roots at home stay distinct.' — internal function, replaceable behind one interface.
- [Detection] Q: 'Where and when does the check run?' → Selected: 'An async read-only check, outside the synchronous locationsFor, computed once per command, load and background pass from the real event cwd, and checked again just before a destructive step that holds a lock.' — call sites are few and local.
- [Detection] Q: 'Does the lock change?' → Selected: 'No. Keep proper-lockfile with realpath false and the current lock path; the gate, not the lock, carries the protection.' — nothing changes.
- [Tests] Q: 'How is it tested?' → Selected: 'Cucumber scenarios that fail without the change: agent directory equal to the project .pi, a symlink to it, a symlinked parent before .pi exists, a dangling link; each checks config, records, artifacts and plugin data bytes before and after, a skills-only plugin included; distinct-roots controls at home with two installations of the same plugin. Unit tests for the identity function. The harness passes the agent directory unresolved for the symlink cases, since resolveRpcSandbox resolves realpaths today.' — test-only.

### Claude's Discretion
- Message wording within the grammar rules, the notification kind names, the module placement of the identity check (`platform/` or `persistence/`), and how the gate and the load share one identity result.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `edge/state-generation-gate.ts` (`runThroughStateGenerationGate`, exempt command set) and `orchestrators/state-generation.ts` (the probe): the shape of the new gate and probe.
- `orchestrators/reconcile/load.ts` (`warnOtherGenerations`, `without`, `autoapplyScopes`): the warn-and-skip pattern at load.
- `notifyStateGenerationRefused` / `notifyStateGenerationSkipped` and their wire, resolve, JSON and grammar arms: the template for the new message kinds.
- `features/plugin/state-generation-refusal.feature`: the scenario-outline shape for "every gated command refuses and changes nothing".

### Established Patterns
- `persistence/locations.ts` `locationsFor(scope, cwd)` is synchronous with 459 callers; keep it so.
- `transaction/with-state-guard.ts` creates `extensionRoot` before locking; a check has to run before that `mkdir`.
- Fail closed on unreadable data; refusals change nothing (NFR-2, NFR-3).

### Integration Points
- Commands: `edge/register.ts` dispatch, before the generation gate.
- Load and session: `index.ts` `resources_discover` and `session_start` (MCP materializer, agent grants), `bridges/hooks` project hydration.
- Reconcile: `orchestrators/reconcile/load.ts`, `apply.ts`.
- Background: `orchestrators/marketplace/background-pass.ts`.
- Reset: `orchestrators/reset/reset.ts`, `sweep.ts`.
- Read paths that show rows: `orchestrators/plugin/list-flow.ts`, `search.ts`, `info.ts`, `orchestrators/edge-deps.ts` (completion), `edge/handlers/tools.ts`.
- Harness: `features/lib/pi-rpc.ts` `resolveRpcSandbox`.

</code_context>

<specifics>
## Specific Ideas

- The reproduced loss to pin: user-only install, then a project uninstall with the roots shared deletes the only copy, even for a skills-only plugin.
- Upstream pieces worth noting for later, not adopted here: per-record scope labels, refusing an uninstall at a scope with no record, the last-record rule for plugin data.

</specifics>

<deferred>
## Deferred Ideas

- Adopting Claude Code's last-record rule for deleting plugin data on uninstall (a separate parity item).
- The shared saved workflow directory at home: Phase 2.

</deferred>
