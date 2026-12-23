# Phase 2 (Shared Workflow Directories): smart-discuss input

Prepared 2026-12-18 on `features/scope-isolation`, read-only. Engine: `@quintinshaw/pi-dynamic-workflows` 3.15.0
(`node_modules/.cache/optional-peers/...`). Claude Code: 2.1.352 binary
(`/home/linuxbrew/.linuxbrew/Caskroom/claude-code@latest/2.1.352/claude`) and the docs at code.claude.com.
The milestone research already reproduced the main failures: `.planning/research/SUMMARY.md` (the probe table)
and `.planning/research/PITFALLS.md` "Phase 2". That material is used below and not repeated in full.

Paths below are relative to `extensions/pi-claude-marketplace/` unless marked `engine:`, which means the engine's `src/`.

---

## 1. Mechanism

### 1.1 Where each scope saves workflows

- `platform/workflow-home.ts:34-42`: the user workflow home is `<agentDir>/workflows` when `PI_CODING_AGENT_DIR`
  is non-empty. Otherwise it is `~/.pi/workflows`. Note that the unset default is **not** `<default agentDir>/workflows`.
  This copies `engine:workflow-paths.ts:30-34` exactly.
- `persistence/locations.ts:270-286`:
  - user: `workflowsSavedDir = <workflowHome>/saved`, staging at `<workflowHome>/.pi-claude-marketplace-staging`.
  - project: `workflowsSavedDir = <cwd>/.pi/workflows/saved`, staging at `<cwd>/.pi/pi-claude-marketplace/workflows-staging` (D-LOC-01).
- `workflowArtifactPath(name)` (`locations.ts:424`) composes `<savedDir>/<generatedName>.json`. The generated
  name is `<plugin>:<meta.name>`.

### 1.2 When the two saved directories coincide while the roots stay distinct

| Case | User saved dir | Project saved dir | Roots (Phase 1) | Saved dirs |
| --- | --- | --- | --- | --- |
| **cwd = `$HOME`, `PI_CODING_AGENT_DIR` unset or empty** (the main case) | `~/.pi/workflows/saved` | `~/.pi/workflows/saved` | `~/.pi/agent` vs `~/.pi`: distinct | **same** |
| cwd is a symlink or alias of `$HOME` (for example `/srv/me -> /home/me`), variable unset | `~/.pi/workflows/saved` | `<alias>/.pi/workflows/saved` (same inode) | distinct | **same** (by identity, not by string) |
| Project `.pi` or `.pi/workflows` is a symlink to `~/.pi` or `~/.pi/workflows`, variable unset | `~/.pi/workflows/saved` | the link target | usually distinct | **same** |
| `PI_CODING_AGENT_DIR=X` with `X/workflows` linked to `<cwd>/.pi/workflows` | `X/workflows/saved` | `<cwd>/.pi/workflows/saved` | distinct | **same** |
| `PI_CODING_AGENT_DIR=<cwd>/.pi` | `<cwd>/.pi/workflows/saved` | the same | **shared**. Phase 1 already refuses every write. | same |
| `PI_CODING_AGENT_DIR=~/.pi/agent` set explicitly, at home | `~/.pi/agent/workflows/saved` | `~/.pi/workflows/saved` | distinct | distinct. But see 1.4. |

So with the variable unset, the saved directories coincide exactly when `realpath(<cwd>/.pi/workflows/saved)`
is the same as `realpath(~/.pi/workflows/saved)`. Today nothing detects this. Phase 1 compares only the scope
roots (`persistence/scope-roots.ts:50-63`, `platform/directory-identity.ts:84,97`), and at home those are distinct.

A side effect: at home, the user scope's workflow home `~/.pi/workflows/` lies inside the project scope root `~/.pi`.
Even so, project `reset` sweeps only `~/.pi/pi-claude-marketplace/` and the recorded names, never `~/.pi/workflows/` as a whole.

### 1.3 How the engine discovers workflows (engine 3.15.0)

- `engine:workflow-saved.ts:123-130` reads three sources:
  - `project`: `<workflowHome>/projects/<key>/saved`, where `key = slug-sha256(resolve(cwd))[:12]`, from `engine:workflow-paths.ts:40-59`.
  - `legacy`: `resolve(cwd, ".pi/workflows/saved")`. This is where this extension writes project workflows.
  - `user`: `<workflowHome>/saved`.
- `load()` takes the first match in the order project, then legacy, then user (`:280-287`). `list()` also keeps the
  first name it sees, in the same order (`:289-305`). Paths are compared as strings, never as real paths.
- **Is a project workflow discovered from another project?** Only when its `legacy` directory is the user
  directory, which is the home case or an alias of it. From any other cwd, a project's `legacy` directory is that
  project's own directory. At home, though, a project install writes into the engine's **user** source, so every
  other project offers it as a user workflow. The milestone probe confirmed this ("The engine found a project
  workflow as a user workflow elsewhere", PITFALLS).

### 1.4 The PI_CODING_AGENT_DIR trap (WISO-05)

Setting `PI_CODING_AGENT_DIR` to its default value, `~/.pi/agent`, leaves the state root where it was. It does move
the engine's user source from `~/.pi/workflows/saved` to `~/.pi/agent/workflows/saved`, because the engine only
checks whether the variable is truthy. The old files stay on disk, but no project outside home discovers them any
more (PITFALLS, observed). So "point `PI_CODING_AGENT_DIR` elsewhere", which is Phase 1's way out, silently changes
the engine's search path when used for this case. WISO-05 rules out recommending it without saying so.

### 1.5 Ownership today: the recorded name is the claim

- Install, enable, and reinstall set `previousWorkflowNames` from the target scope's own record
  (`orchestrators/plugin/install-outcome.ts:1547-1556`).
- Before placing anything, the commit moves every previous name aside (`displacePreviousTargets`,
  `bridges/workflows/stage.ts:271-336`) into `<staging>/.previous/`. That folder is deleted once the commit
  succeeds. Only then does it refuse any target that is still occupied (`assertTargetsUnoccupied`, `:355-364`,
  which throws `WorkflowTargetOccupiedError`, `shared/errors-bridges.ts:256-263`, with an absolute path in the message).
  The check uses `pathExists` and then `rename(2)` (`:441-445`), which replaces whatever is there.
- `unownedNames` (`stage.ts:133-151`) keeps foreign names out of the record, but only on the update path
  (`orchestrators/plugin/update-swap.ts:812-838`).
- Disable removes the envelopes and **keeps** `resources.workflows` in the disabled record
  (`orchestrators/plugin/enable-disable.ts:1873-1890`, ENBL-18).
- Uninstall unlinks every recorded name (`orchestrators/marketplace/shared.ts:602-605`). So does reset
  (`orchestrators/reset/sweep-removals.ts:43-57`), and so does install rollback (`stagedWorkflowNames`). In every
  case, `bridges/workflows/unstage.ts:64-90` unlinks with no check of the file's content or scope.
- Each scope has its own state lock (a different `extensionRoot`), so two scopes can write the shared directory
  at the same time.

### 1.6 What goes wrong today, per requirement (shared directory, home, variable unset)

| Req | Scenario | Today |
| --- | --- | --- |
| WISO-01 | Project-scope install of `demo` with `demo:check` at home, no user install. | Placed at `~/.pi/workflows/saved/demo:check.json`. The engine in every other project lists it as a **user** workflow. Nothing warns, and this breaks D-LOC-01. |
| WISO-02 | A user install exists. Then a fresh project install of the same name, or the reverse order, with or without `--partial`. | The fresh record has no previous names, so `assertTargetsUnoccupied` refuses. The file survives and the whole install fails (observed in both orders and with `--partial`). It is protected, but the result is a bare failure with an absolute path. The planned fix must not regress this. There is also a race: two processes in different scopes both pass `pathExists`, and the second `rename` replaces the first (inferred, untested). |
| WISO-03 | User install, then user disable (the envelope is removed, the name stays in the record), then a project install of the same name (placed, so the project now owns the file), then user enable. | The user's previous names include the name, so displace moves the **project's** file aside and places the user bytes. The `.previous` copy is deleted on success. Both records now claim the name, and the project's bytes are lost (SUMMARY table: `return "2"` became `return "1"`). |
| WISO-04 | Continue from WISO-03: user uninstall. | It unlinks the name: "Absent", while `list` still shows the project install at 2.0.0 with no file. The same unlink happens through update (the displace step), install rollback (`stagedWorkflowNames`, only if this commit placed it), project or user `reset` (`removeRecordedWorkflows`), and uninstall. Double claims also come from older records that already name the same name, and from a crash in the update-record window (`update-swap.ts:812-838` comment). |
| WISO-05 | The user is at home and wants project-local workflows. | No message names the overlap. The only obvious fix (set `PI_CODING_AGENT_DIR`) hides existing user workflows from discovery (1.4). |
| WISO-06 | Distinct directories, the same plugin in both scopes. | Works today. Each scope places and removes its own copy, and the engine prefers legacy (project) over user. Any new check must be gated on "shared", so this case keeps zero behavior change. |

---

## 2. Upstream (Claude Code 2.1.352)

**Question:** what does Claude Code do with plugin workflows of the same name, or the same plugin, at user and
project scope, and with a project workflow directory that is also the personal one?

- **Plugin workflows are never copied into a saved directory.** They load from the plugin's installed root (the
  plugin cache), namespaced as `/<plugin>:<meta.name>`. The docs say: "Place the script in a `workflows/` directory
  at the plugin root ... Plugin workflows are namespaced by the plugin name"
  (https://code.claude.com/docs/en/workflows.md, "Distribute a workflow in a plugin", retrieved 2026-12-18). The
  binary holds the strings `Plugin workflow ` and `Failed to load workflow from` (grep, 2.1.352). The loader
  itself is compiled to bytecode and cannot be read (same limit as 01-UPSTREAM.md). Memory from the 2.1.267
  loader: one stat and load for each declared path in the plugin root, no copy.
- So upstream has **no file collision and no ownership question** between scopes for plugin workflows. A
  project-enabled plugin's workflows load only in sessions where project settings enable it. Nothing becomes
  global through a shared directory.
- User-saved (non-plugin) workflows: the project location is `.claude/workflows/`, the personal one is
  `~/.claude/workflows/`. "If a project workflow and a personal workflow share a name, the project one runs."
  Project workflows load from every `.claude/workflows/` between cwd and the repository root. Project workflows
  in an untrusted folder are not loaded. Binary string: "The workflows under .claude/workflows in  weren't loaded
  because that folder isn't trusted." At home, the project `.claude` is the config directory, which is
  Phase 1's case. Upstream has no special handling there (01-UPSTREAM.md).
- Symlink write guard (docs): saving to the project location refuses if `.claude`, `.claude/workflows`, or the
  target is a symlink. The personal location refuses only a symlinked target file.
- **Confidence:** high that plugin workflows load in place and are namespaced (docs and binary strings). Low on
  how the same plugin enabled at two scopes, or two marketplaces' plugins with one name, is deduplicated. No probe
  was run, because it does not change the conclusion.
- **Implication:** the shared directory exists only because this extension materializes workflows into the
  engine's directories (a Pi capability gap: the engine has no plugin-root source). Upstream's observable contract
  is: a project-scope plugin's workflows are visible only in that project, and installing never destroys another
  install's or the user's workflow. Any detection, refusal, skip, or redirect is a divergence in mechanism but
  restores that observable parity. Record it as **D-SI-02** (policy for a shared saved directory). If the plan
  also changes ownership semantics (content-checked claims), add **D-SI-03**. Both cite the capability gap and
  WISO-01..06. D-LOC-01 is touched only if the project destination at home changes (see GA-1 Q2).

---

## 3. Grey areas

Classification legend: **TR** technical, reversible. **TH-costly** or **TH-one-way** technical, hard to reverse.
**PP** product preference.

### GA-1. Policy for a shared saved directory (WISO-01, WISO-05)

**Q1. When the saved directories are shared, what happens to a project-scope operation that would place a workflow?**
- Candidate: refuse the command before any write. The refusal names the overlap and the way out (install at user
  scope, or run Pi from the project folder), and changes nothing. Plugins without workflows still install at
  home, as ISO-06 requires. This has the same shape as Phase 1's refusal and upstream's symlink guard.
- Alt A: install the plugin without its workflows, with a per-plugin note (the "partially available" pattern;
  `--partial` style consent). Note that memory says "never install and warn".
- Alt B: redirect project workflows at home into the engine's own project source,
  `~/.pi/workflows/projects/<key>/saved`. That path is inside `<cwd>/.pi/workflows/`, so it stays within the
  NFR-10 project workflow root and D-LOC-01. But it collides with reset's RST-05 legacy remover
  (`orchestrators/reset/legacy/former-workflows.ts:29,54`). The engine key hashes the cwd **string**, so an alias
  of home gets a different key. It also needs WPTH/D-LOC-01 to be amended.
- Class: **PP** (user-visible behavior). Alt B would be **TH-costly** (path contract, reset legacy, migration).

**Q2. Which commands does the shared-directory rule gate?**
- Candidate: only operations that would place or remove workflow files in the shared directory. That means
  project install, enable, update, reinstall, apply, and autoapply for workflow-bearing plugins, plus
  cross-scope-unsafe removals (GA-2). Phase 1's command-level gate is too wide here, because skills-only plugins
  at home must keep working.
- Alt: a command-level gate for every project-scope write while the directories are shared, workflows or not.
  This is simpler, but blocks ISO-06's skills-only home case.
- Class: **TH-costly**. It fixes which wire kinds and scenarios exist, and widening or narrowing later reworks the gate.

**Q3. Do user-scope operations at home also get restricted?**
- Candidate: no. The user directory is the user's normal destination. User operations only get the cross-scope
  ownership checks of GA-2.
- Alt: warn on user installs too, because the project at home sees them as "legacy" project workflows. The engine
  shows them once either way.
- Class: **PP**.

**Q4. How is "shared" decided, and what happens when it is uncertain?**
- Candidate: reuse `directoryIdentity` and `sameDirectory` on the two `workflowsSavedDir` paths, with the
  missing-leaf walk, because `saved/` may not exist yet. Uncertain identity fails closed, the same as shared (D-SI-01 precedent).
  Probe once per command, load, or background pass, and check again under the lock right before the first write.
- Alt: a string rule (cwd equals homedir and the variable is unset). This misses aliases and links.
- Class: **TR** (internal function behind one interface), except that fail-closed is user-visible. Treat that
  part as **PP**, already settled by the D-SI-01 precedent.

### GA-2. Ownership of a name in a shared directory (WISO-02, WISO-03, WISO-04)

**Q1. What counts as proof that a scope owns `<name>.json` when the directory is shared?**
- Candidate: the recorded name **plus** no claim on the same name in the other scope's `state.json` (a read-only
  cross-scope read). If both scopes claim the name, neither may displace or unlink it.
- Alt A: record a content hash (sha256 of the envelope) when placing, and displace or unlink only if the bytes on
  disk still match. This works without reading the other scope, and also protects hand-edited files. It adds a
  record field: a state schema change and GEN bump? Check GEN-01.
- Alt B: an ownership marker inside the envelope (an extra JSON key). The engine spreads unknown keys, but this
  is untested against the engine's validation and visible to engine users.
- Class: **TH-costly**. Alt A changes the record schema and, with it, the state generation (GEN-01/D-NBC-07
  reset path). Alt B changes the bytes written into another tool's directory.

**Q2. Re-enabling when the other scope placed the name during the disabled period (WISO-03): what happens?**
- Candidate: the enable leaves that workflow out. The other scope's file and record are untouched. The enabling
  record drops the name, and the user sees a warning row naming the workflow and the other scope.
- Alt A: refuse the whole enable, with no change.
- Alt B: enable, but keep the name in the record while it stays unplaced. This is rejected, because it keeps a
  false claim that a later uninstall would act on.
- Class: **PP** (outcome and wording). Dropping the name is **TR**.

**Q3. Older records where both scopes already claim the same name (WISO-04): how does update, uninstall, reset, or rollback behave?**
- Candidate: never unlink or displace a doubly claimed name. The removing scope drops its claim and leaves the
  bytes and the other record alone. Uninstall and reset report "kept, claimed by the <other> scope". Update
  replaces the file only if this scope is the sole claimant (or, under Alt A of Q1, if the hash matches).
- Alt: break the tie by the file's bytes. The scope whose recorded hash matches owns it. Only possible with Q1 Alt A.
- Alt: refuse the command and tell the user to uninstall one side. This is unpleasant during reset.
- Class: **PP** for what the user sees. The tie rule is **TH-costly** (it decides which data survives on existing machines).

**Q4. Fresh same-name install in a shared directory (WISO-02): keep today's whole-install failure, or improve it?**
- Candidate: keep the refusal, so the file and its ownership are preserved. Replace the raw
  `WorkflowTargetOccupiedError` text (absolute path) with a typed row that names the workflow and which scope
  owns it, and say the same with `--partial`. `--partial` does not let a foreign name be overwritten.
- Alt: with `--partial`, install everything except the occupied workflow and note the gap.
- Class: **PP**.

### GA-3. What the user sees and how they recover (WISO-05)

**Q1. Where is the overlap reported?**
- Candidate: once in the refusal row (GA-1), as a load warning only if a project record already has workflows
  placed in the shared directory (see Q3), and in `info` for an affected plugin. Each needs a new notification kind,
  following the `scope-roots-refused` and `scope-roots-shared` template (`shared/notification-types.ts:1742-1770`).
- Alt: a warning on every load at home. This is noisy for users who never install project workflows.
- Class: **PP**. The wire kinds themselves are **TH-costly**.

**Q2. Which way out does the message give?**
- Candidate: "install it at user scope (`--scope user`), or run Pi from the project's own folder". Do **not**
  suggest `PI_CODING_AGENT_DIR`. If it is mentioned at all, the message must say that it moves where the workflow
  engine looks for user workflows (1.4).
- Alt: offer `PI_CODING_AGENT_DIR` with the warning.
- Class: **PP**.

**Q3. Project workflows already placed at `~/.pi/workflows/saved` by earlier releases (already global): what happens?**
- Candidate: leave the bytes and the record as they are (no silent migration, D-SI-01 "never move records"). Warn
  at load or `pending` that the workflow is visible in every project. Explain how to fix it: uninstall at project
  scope, then reinstall at user scope.
- Alt A: refuse the project-scope uninstall of such names when the user scope also claims them. That is covered by GA-2 Q3.
- Alt B: move them automatically to the engine's project source (ties to GA-1 Alt B).
- Class: **PP**. Alt B is **TH-one-way** (it moves user files that a later release cannot tell apart).

**Q4. Wording constraints.**
- Candidate: follow Phase 1. Name "this project's `.pi/workflows` folder" and the user workflow folder in words,
  never absolute paths. Use subject-first rows, and put a summary after `Error:` or `Warning:`.
- Class: **PP**.

### GA-4. Concurrency and where the check lives (WISO-02, WISO-04)

**Q1. How do we close the race where two scopes' locks both pass `pathExists` and then `rename` replaces the file?**
- Candidate: publish without replacing. `link(staged, target)` fails with EEXIST, then unlink the staged copy.
  Or use `copyFile(..., COPYFILE_EXCL)` and then fsync. The kernel's no-replace check removes the gap, and no new lock is needed.
- Alt: take the other scope's state lock as well, in a fixed order (user, then project), whenever the directory is
  shared. This risks deadlock with the nested-guard rules (`retries: 0`, not re-entrant).
- Alt: a lock directory inside the shared saved directory. The engine lists only `*.json`.
- Class: **TR** for link/EXCL (inside the bridge). **TH-costly** for any cross-scope lock (lock-ordering contract).

**Q2. Does the update path's displace-then-place keep working when the directory is shared?**
- Candidate: yes, but only for names that pass GA-2 Q1. Foreign or doubly claimed names are filtered out before
  `displacePreviousTargets`.
- Class: **TR**.

**Q3. Where does the shared/distinct answer get computed and passed?**
- Candidate: a `workflowDirsRelation(cwd)` next to `persistence/scope-roots.ts`. It reaches the bridge through the
  install, enable, update, and reset contexts, so `locationsFor` stays synchronous (it has 459 callers). Reset
  checks it again under the lock, like `recheckScopeRoots` (`orchestrators/reset/sweep.ts:138-142`).
- Class: **TR**.

**Q4. Test strategy.**
- Candidate: cucumber scenarios that fail without the change. Use the SUMMARY probe sequence and both fresh orders
  (with `--partial`), update, rollback, uninstall, and reset in both orders, plus seeded double claims. Assert the
  bytes and both records after each step. Check discovery from home and from another project, with the engine
  companion. Add distinct-directory controls (WISO-06). Add a two-process race test if Q1 is adopted. Unit-test
  the relation function.
- Class: **TR**.

---

## 4. Code context

**Reusable assets**
- `platform/directory-identity.ts` (`directoryIdentity`, `sameDirectory`, missing-leaf walk, uncertain kinds).
- `persistence/scope-roots.ts` (`ScopeRootsRelation`, never throws). `orchestrators/scope-roots.ts` (`scopeRootsProbe`, `scopeRootsDistinct`, `projectScopeLoads`).
- `edge/scope-roots-gate.ts` (`runThroughScopeRootsGate`, read-only versus writing command sets, `WRITING_TOKENS`).
- Notification kinds `scope-roots-refused` and `scope-roots-shared`, with their wire, resolve, JSON, and grammar
  arms (`shared/notification-*.ts`). `ScopeRootsChangedError` and the reset recheck (`orchestrators/reset/sweep.ts:100-142`).
- Bridge: `foreignOccupiedTargets` and `unownedNames` (`bridges/workflows/stage.ts:133-151`), already a
  foreign-name exclusion that only update uses. `WorkflowTargetOccupiedError`.
- Engine helpers for tests: `createWorkflowStorage`, `workflowProjectPaths` (`dist/index.js`), and `features/lib/workflow-files.ts`, `features/lib/companions.ts`.
- Existing scenarios: `features/workflow/storage.feature`, `collisions.feature`, `lifecycle.feature`, and `features/plugin/reset-removal.feature`.

**Established patterns**
- Fail closed on uncertain identity. Refusals change nothing (NFR-2, NFR-3). Never move records between scopes (D-SI-01).
- Phase 1 created the load's warn-and-skip pattern (`orchestrators/reconcile/load.ts`) and the edge gate placed before the generation gate.
- A recorded name is the only claim on an envelope (WLIF-01). Every removal goes through `unstagePluginWorkflows`.
- Disabled records keep `resources.workflows` (ENBL-18). This is the WISO-03 hole.

**Integration points**
- Placement: `install-outcome.ts:1537-1590` (the workflows phase), `update-swap.ts:455-465, 800-838, 920-930`,
  `enable-disable.ts` (enable uses `runInstallLedger`).
- Removal: `marketplace/shared.ts:590-615` (uninstall and disable cascade), `reset/sweep-removals.ts:43-57`, the install undo.
- Paths: `persistence/locations.ts:266-286, 424`, `platform/workflow-home.ts`.
- Load and pending: `orchestrators/reconcile/load.ts`, `pending.ts` (if GA-3 Q3 adds a warning). Apply and
  autoapply reach placement through the install and enable steps.
- Harness: `features/lib/pi-rpc.ts` (`resolveRpcSandbox`, HOME as cwd, variable unset).

---

## 5. Deferred and out of scope

- A new workflow engine source, or asking upstream for a plugin-root source in the engine (BACKLOG WFLOCAL-01
  already tracks the engine dropping the legacy in-project source).
- A general storage migration of project workflows into `projects/<key>/saved`, or a third scope (REQUIREMENTS
  "Out of Scope"). Only reachable if GA-1 Alt B is chosen, and then it needs explicit operator approval.
- Protecting the user's hand-saved (non-plugin) workflows beyond today's occupancy refusal.
- Companion extensions writing to the engine's directories on their own.
- Two marketplaces publishing plugins with one name (the `<plugin>:` prefix collides within one scope too). This
  is a separate parity question, and its upstream position is unknown.
- Engine releases before 3.14.0 that ignore `PI_CODING_AGENT_DIR` (below the declared floor of 3.15.0).
