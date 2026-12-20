# Pitfalls Research

**Milestone:** scope-isolation, 2026-12-17. **Confidence:** MEDIUM.
The observations below come from disposable Linux homes at `59fdfaca`,
Pi 1.9.1 and pi-dynamic-workflows 3.15.0. The tests proposed below remain
to be written. Discuss ownership and recovery with the operator before
changing policy or paths.

## Phase 1 — Identical scope roots

**Observed.** With `PI_CODING_AGENT_DIR=<cwd>/.pi` or a symlink to it,
a user-only install appeared in both scopes. A second install reported
that the plugin was installed already. Project update changed the user
version. Project reset rebuilt the shared installation. Unscoped reset
reported both scopes. A held user lock blocked project uninstall, but
after release project uninstall removed the only copy, even for a
skills-only plugin. Filtering duplicate rows alone leaves that loss possible.

**Identity before creation.** In a probe with a symlinked parent, both
full paths returned `ENOENT` before the first write. After creation they
had the same inode. Check first use as well as existing roots. Keep
dangling links and inaccessible paths distinct from known separate roots.
At home the default roots are nested and independent. A prefix comparison
would reject working installs. See [directory identity](STACK.md).

**Trust.** Pi's `SettingsManager.create` read an aliased settings file as
global even with `projectTrusted: false`. The project settings were empty.
This probe covered settings only. Test background apply, updates and
registration under both trust decisions before relying on a project gate.
See Pi's `dist/core/settings-manager.js:223–259` and D-LOC-01.

**Recovery checks.** Start with a populated root. Compare config, state,
plugin data and artifacts before and after scoped and unscoped operations.
Include marketplace removal, apply and reset. An ambiguous action must
leave a usable recovery path. Verify a retry and reload after resolving
the ambiguity, including older-generation state (D-NBC-07).

## Phase 2 — Shared workflow directory

**Observed.** At home with the variable unset, the second same-name
install failed in both orders. A project retry with `--partial` also
failed. The engine found a project workflow as a user workflow elsewhere.
Explicitly setting the default agent path kept the state root but moved
user discovery to `~/.pi/agent/workflows/saved`. The old file remained on
disk and disappeared from discovery outside home. A profile change can
therefore hide installed data. Check discovery from both directories.

**Concurrent writes (inferred).** Separate state locks allow two installs
to reach the occupancy check. A successful check reserves no filename.
[Linux rename](https://www.man7.org/linux/man-pages/man2/rename.2.html)
can replace a file created in the gap. Race two processes with different
script bytes and the same generated name. Check the surviving bytes,
ownership records and rollback. Include a user process outside home.

**Removal (source trace).** Reset passes recorded names to the workflow
remover, which resolves them under the current saved directory. Seed old
records, conflicting claims and an unrelated file. Exercise update,
uninstall and reset in both orders. Check the other scope's bytes and
records after failures and retries. With distinct paths, both copies
must remain independently manageable.

## Source anchors

Under `extensions/pi-claude-marketplace/`, see `persistence/locations.ts:228–286`,
`transaction/with-state-guard.ts:208–222`, `orchestrators/reset/reset.ts:296–317`,
`orchestrators/reset/sweep-removals.ts:52`, `bridges/workflows/unstage.ts:73–84`
and `bridges/workflows/stage.ts:439–445`. Engine discovery is in
`src/workflow-paths.ts:30–39` and `src/workflow-saved.ts:280–305`.
