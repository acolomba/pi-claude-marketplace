---
milestone: new-backwards-compatibility
status: passed
date: 2026-12-07
---

# new-backwards-compatibility: runtime UAT

## Setup

- Pi 1.5.1 from `node_modules`, launched through `./scripts/pi.sh --home tmp/uat-home --cd tmp/uat-work`, plus `-e features/lib/scripted-model/extension.ts --provider faux --model faux-1` (no model call is made). The wrapper also set `HOME=tmp/uat-fakehome` and `PI_CM_RUNTIME_PREFIX=~/.cache/pi-claude-marketplace/pi-runtime` (the default prefix; pi.sh refuses a prefix inside the checkout). The real `~/.pi/agent` was never read or written.
- User scope: `tmp/uat-home/agent`. Project scope: `tmp/uat-work/.pi`.
- Marketplace: `tmp/uat-mp`, a git-initialised path-source marketplace `uatmp` with one plugin `hello` 1.0.0 that ships the skill `greet`.
- Commands ran in two ways: json mode (`--mode json "<command>"`, stdin closed), which prints the structured notification entries, and the real TUI in a pseudoterminal (160x60), driven by a Python pty script, so the rendered text a user sees could be captured. The TUI input was sent as a bracketed paste, so Pi's autocomplete did not change it. Finding F1 is the exception: there the input was typed one character at a time.
- The schema-3 state was produced with `rewriteStateAsRelease({ release: "0.23.0" })` from `features/lib/earlier-version-state.ts`, the same helper the cucumber steps use. It ran on states that this build installed.

## 1. Fresh install: PASS

Empty home (only Pi's `auth.json` and `models-store.json`). `/claude:plugin help` (json mode) lists `reset`:

```
Usage: /claude:plugin <bootstrap|install|uninstall|prune|update|fetch|reinstall|list|ls|info|pending|apply|reset|autoapply|enable|disable|import|browse|marketplace|market|help> ...
  ...
  reset [--scope user|project] [--keep-data]
```

`/claude:plugin marketplace add <repo>/tmp/uat-mp` gave `kind: cascade`, `uatmp [user] status: added`. `/claude:plugin install hello@uatmp --scope user` gave `hello@uatmp status: installed, version 1.0.0, needsReload: true`. `/claude:plugin list` gave a tally of `Plugin list`, success 1, with the row `hello@uatmp installed 1.0.0 "UAT hello plugin"`.

User scope files:

```
./claude-plugins.json
./pi-claude-marketplace/resources/skills/hello-greet/SKILL.md
./pi-claude-marketplace/state.json        -> schemaVersion 4, keys [schemaVersion, marketplaces]
```

## 2. State from an earlier release (schema 3): PASS, with issues F1 and F3

Both scopes held `hello@uatmp`. Both `state.json` files were rewritten to the 0.23.0 shape (`schemaVersion 3`). Plugin data was planted at `pi-claude-marketplace/data/uatmp/hello/notes.txt` in each scope.

Fresh TUI launch. The startup block shows one warning per scope:

```
Warning: project scope skipped: this release does not read its state.json (schema version 3). Run /claude:plugin reset --scope project to rebuild it.
Warning: user scope skipped: this release does not read its state.json (schema version 3). Run /claude:plugin reset --scope user to rebuild it.
[Skills]
  hello-greet
```

The skill that the earlier release staged still loads, as the README says.

File hashes of both scopes, taken before and after a launch that ran `/claude:plugin pending` and `/claude:plugin ls --scope user`: no file of the extension changed. The only files that changed were Pi's and the companions' own files (`trust.json`, `settings.json`, `mcp-last-seen-version.json`, `pi-subagents/last-seen-version.json`, and `crashes.json` from F1). A json-mode run of `list` and `help` changed no file (`diff` empty).

`/claude:plugin list` (TUI, pasted) refuses and names `reset`:

```
Error: project scope refused: this release does not read its state.json (schema version 3), so nothing was changed. Run /claude:plugin reset --scope project
to rebuild it.
Error: user scope refused: this release does not read its state.json (schema version 3), so nothing was changed. Run /claude:plugin reset --scope user to
rebuild it.
```

In json mode, these are two entries of `kind: state-generation-refused`, `severity: error`, `found: "3"`, one with `scope: project` and one with `scope: user`. `/claude:plugin pending` gives the same refusal. `/claude:plugin ls --scope user` also gives both rows, the project one included (see F3).

`/claude:plugin help` still works (TUI and json mode) and lists `reset`. The TUI usage line also lists `reload`. The json-mode usage line does not.

## 3. Reset: FAIL (F2), then PASS when the user scope is reset first

### 3a. The documented path: `/claude:plugin reset` with both scopes at schema 3

`/claude:plugin reset --keep-data` (TUI):

```
Error: A plugin operation has failed.
● uatmp [project] (added)
  ⊘ hello (failed) {unreadable}
● uatmp [user] (added)
  ● hello v1.0.0 (installed)
Reset: 1 failure, 3 successes
/reload to pick up changes
```

After it ran:

- project `state.json`: schemaVersion 4, `uatmp.plugins` = `{}`. The project skill `hello-greet` was deleted and **not reinstalled**.
- user `state.json`: schemaVersion 4, `hello` recorded, skill restaged.
- Both `claude-plugins.json` files were byte-identical to the copies saved before (`cmp` passed).

The same failure happened when the project scope was reset alone while the user scope was still at schema 3 (`/claude:plugin reset --scope project --keep-data`, first attempt): `⊘ hello (failed) {unreadable}`, `Reset: 1 failure, 1 success`. The json entry has `reasons: ["unreadable"]`, `leaks: []`, `rollbackPartial: []`. With `PI_CLAUDE_MARKETPLACE_DEBUG=1`, the only related debug line was `[env] plugin options: kept the user scope's variables: state.json at state.json has an unsupported schema version. Run /claude:plugin reset to rebuild it.`

Cause confirmed: once the user scope was at schema 4, `/claude:plugin reset --scope project --keep-data` succeeded:

```
● uatmp [project] (added)
  ● hello v1.0.0 (installed)
Reset: 2 successes
/reload to pick up changes
```

`resetEachScope` in `orchestrators/reset/reset.ts` runs the project scope before the user scope. So with both scopes old, the project rebuild always meets an unreadable user scope.

### 3b. Plain `/claude:plugin reset` with both scopes at schema 4

```
● uatmp [project] (added)
  ● hello v1.0.0 (installed)
● uatmp [user] (added)
  ● hello v1.0.0 (installed)
Reset: 4 successes
/reload to pick up changes
```

Both `state.json` files are at schema 4, both skills are restaged, and both `claude-plugins.json` files are byte-identical to before.

### 3c. Relaunch: PASS

A fresh TUI launch showed 0 `Warning:` lines. `/claude:plugin list`:

```
● uatmp [user]
  ● hello [project] v1.0.0 (installed)
    UAT hello plugin
  ● hello v1.0.0 (installed)
    UAT hello plugin
Plugin list: 2 successes
```

Typing `/claude:plugin list ` one character at a time no longer crashes Pi (compare F1).

## 4. `--keep-data`: PASS

- After `/claude:plugin reset --keep-data` (3a), and after the `reset --scope project --keep-data` runs, both `data/uatmp/hello/notes.txt` files still held their text (`keep-me`, `keep-me-project`).
- After the plain `/claude:plugin reset` (3b), both `data/uatmp/hello/` trees were gone. The file listing showed only `resources/skills/hello-greet/SKILL.md` and `state.json` in each scope.

## 5. Wording: issues found

- README "Upgrading" tells the user to run `/claude:plugin reset`, which per 3a fails for a project-scope plugin when both scopes are old. The load warning tells the user to run `reset --scope project` for the project and `reset --scope user` for the user, and it lists the project warning first. A user who runs the commands in the order they are printed gets the failure (F2). Neither text says that the user scope must be reset first.
- `{unreadable}` on the failed row does not say what is unreadable (the user scope's `state.json`) or what to do next (reset the user scope, then reset the project scope again or run `apply`).
- The README says that reset "deletes the data directory of every plugin", but no row of the reset result says that data was deleted or kept. A reset without `--keep-data` prints the same block as one with it.
- The README lists `reload` among the commands that do not refuse. The usage line in print/json mode does not list `reload` (only the TUI one does). This is probably correct for the mode, but it can confuse a reader.
- The load says "skipped" (`Warning: ... scope skipped`). A command says "refused" (`Error: ... scope refused ... so nothing was changed`). Both are clear.

## Findings

1. **F1: High.** Pi crashes (`pi exiting due to uncaughtException: StateGenerationError ... Run /claude:plugin reset to rebuild it.`) while the user types an argument of `/claude:plugin` in the TUI with a schema-3 `state.json`. Reproduced by typing `/claude:plugin list `, `/claude:plugin install `, and `/claude:plugin marketplace info `. Typing `/claude:plugin l`, then Enter to accept the completion, also crashes. The argument autocomplete calls `getMarketplaceNamesAcrossScopes` -> `rebuildNamesForScope` (`edge/completions/data.ts:254-260`), which lets the state error escape on purpose (TC-9). Pi then treats it as an uncaught exception, exits, and writes `crashes.json`. This is the normal state right after an upgrade, so the advertised recovery (typing a command) can kill the session before the user reaches `reset`. Pasted or fully submitted input does not crash. Where: `extensions/pi-claude-marketplace/edge/completions/data.ts`, `edge/completions/provider.ts:369`, `shared/completion-cache.ts`.
2. **F2: High.** `/claude:plugin reset`, the README's upgrade command, fails to reinstall the project-scope plugins when the user scope is also from an earlier release: `⊘ hello (failed) {unreadable}`, `Reset: 1 failure, 3 successes`. The project scope ends at schema 4 without its plugin, and its skill is deleted. `reset --scope project` has the same failure while the user scope is old. The project scope runs first (`resetEachScope`, `orchestrators/reset/reset.ts:266-270`), and its rebuild reads the user scope's still-old `state.json`. Workaround: run `reset` (or `reset --scope project`) a second time. Where: `orchestrators/reset/reset.ts`, with the rebuild's cross-scope read of the user state (debug line `[env] plugin options: kept the user scope's variables: ... unsupported schema version`).
3. **F3: Low.** `/claude:plugin ls --scope user` with both scopes old also prints `Error: project scope refused ...`. The user asked about the user scope only. Where: the state-generation refusal of the command edge.
4. **F4: Low (wording).** The load warning and the refusal name a per-scope reset command, project first. The README names a plain `reset`. Neither says what order to use, and the per-scope order that is printed hits F2. The failed row's `{unreadable}` names no cause and no next step. Where: the `state-generation-*` notification wording, and the README "Upgrading" section.
5. **F5: Info.** The reset result does not show whether plugin data was deleted or kept with `--keep-data`. Where: `orchestrators/reset/reset.messaging.ts`.
6. **F6: Info, not from this milestone.** `list` shows the project-scope `hello [project]` row under the heading `● uatmp [user]`. The startup block reports a `"hello-greet" collision` when the same plugin is installed in both scopes.

## Re-run 2026-12-07 after fixes (HEAD 9811a10a)

I rebuilt the same hermetic setup from scratch: `scripts/pi.sh --home tmp/uat-home --cd tmp/uat-work`, the faux model, `HOME=tmp/uat-fakehome`, and the path marketplace `uatmp` with `hello` 1.0.0. The schema-3 state was written again with `rewriteStateAsRelease({ release: "0.23.0" })`. TUI input was pasted, except in the F1 checks, where it was typed one character at a time, 150 ms apart, then Enter.

### R1. F1, completion crash: PASS (fixed)

- **Only the project scope at schema 3, user scope readable.** Typed `/claude:plugin list `, `/claude:plugin install `, and `/claude:plugin marketplace info `. None crashed (`exiting due to uncaughtException`: 0) and no `crashes.json` was written. The readable user scope still gave completions: Enter accepted them as `/claude:plugin list uatmp` and `/claude:plugin marketplace info uatmp`. `install ` offered no candidate, because `hello@uatmp` was already installed. The submitted `install` printed the normal refusal for the project scope.
- **Both scopes at schema 3.** The same three typed inputs: no crash, and no `crashes.json`.

### R2. F2 and F4, reset with both scopes at schema 3: PASS (fixed)

The load warnings now read:

```
Warning: project scope skipped: this release does not read its state.json (schema version 3). Run /claude:plugin reset to rebuild it.
Warning: user scope skipped: this release does not read its state.json (schema version 3). Run /claude:plugin reset --scope user to rebuild it.
```

`/claude:plugin list` refuses with the same remedies:

```
Error: project scope refused: this release does not read its state.json (schema version 3), so nothing was changed. Run /claude:plugin reset to rebuild it.
Error: user scope refused: this release does not read its state.json (schema version 3), so nothing was changed. Run /claude:plugin reset --scope user to
rebuild it.
```

That launch changed no extension file: the hashes of both scopes and both configs were the same before and after.

One plain `/claude:plugin reset`:

```
● uatmp [project] (added)
  ● hello v1.0.0 (installed)
● uatmp [user] (added)
  ● hello v1.0.0 (installed)
Reset: 4 successes
/reload to pick up changes
```

After it, both `state.json` files are at schema 4 and record `hello`. Both skills are restaged, both `claude-plugins.json` files are byte-identical to before, and the planted plugin data in both scopes was deleted (no `--keep-data`). On a fresh launch there was no `Warning:` line, and `list` gave `Plugin list: 2 successes`.

The README "Upgrading" section now says that a project-scope reset reads the user scope, and that you should reset with no `--scope` or reset the user scope first. This matches what Pi prints.

### R3. Regression of checks 1, 3 and 4: PASS

- **Check 1.** `help` lists `reset [--scope user|project] [--keep-data]`. `marketplace add`, then `install hello@uatmp --scope user`, gave `installed`. `list` gave `Plugin list`, success 1. User `state.json` has schemaVersion 4.
- **Check 3, user scope only.** The user scope was at schema 3 and no project scope existed. The load showed only the user warning (`... Run /claude:plugin reset --scope user to rebuild it.`). `/claude:plugin reset --scope user --keep-data` gave `Reset: 2 successes`, with `hello` reinstalled. The config was byte-identical. After a relaunch there was no warning, and `list` gave `Plugin list: 1 success`.
- **Check 4.** `data/uatmp/hello/notes.txt` survived `reset --scope user --keep-data`. After the state was rewritten to schema 3 again, `reset --scope user` deleted it.

### Re-run verdict

F1 and F2 are fixed. F4 is fixed in the warning, the refusal, and the README. No new High finding. F3 (`ls --scope user` also reports the project refusal), F5 (the reset result does not say whether data was deleted) and F6 (not from this milestone) were not re-checked and stay open as Low or Info.
