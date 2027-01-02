# Shell environment and watch hooks

Research on Marbles, 2027-01-01. The base is 9deb887c with Pi 1.11.0 and Node v26.13.1. Phase 9 has yet to land. These observations do not establish implementation or verification.

## Setup and the Pi command line

The maintainer declined all three flags and Setup dispatch on 2027-01-01 (D-CPL10-01). The trials below explain the rejected option.

[Claude Code’s Setup reference](https://code.claude.com/docs/en/hooks#setup) and the [2.1.358 event ledger](../../../docs/parity/hook-events.md) agree on the launch cases. Confidence is high for individual flags. The reference does not specify precedence for conflicting flags.

- In print mode, `--init` selects `init` and `--maintenance` selects `maintenance`. The flags alone do not trigger Setup during ordinary interactive use.
- `--init-only` runs Setup with `init`, then SessionStart with `startup`, and exits without a conversation. Only command hooks run for Setup. They receive CLAUDE_ENV_FILE. Ignore decisions, JSON output and exit codes, including 2.
- A session switch, reload or compaction is not a new CLI launch. Keep the launch decision separate from repeat SessionStart dispatch.

Pi parses unknown flags before extension registration. Reproduce the argument test from the checkout with the following command. It calls the installed parser without registering any flags.

```sh
node --import "$PWD/scripts/isolated-pi-home.mjs" --input-type=module <<'JS'
import { parseArgs } from "./node_modules/@earendil-works/pi-coding-agent/dist/cli/args.js"
for (const args of [["-p","--init","hello"],["--init","-p","hello"],["-p","hello","--maintenance"],["-p","--init-only"]]) {
  const p = parseArgs(args)
  console.log(p.messages, [...p.unknownFlags])
}
JS
```

The run exited 0. The first case consumed hello as the value of init and left no message. Both middle cases kept hello as the prompt and set the flag to true. The last had no message and set init-only to true. Pi's dist/core/agent-session-services.js applies a registered boolean as true and drops the captured string.

Pi's dist/main.js selects the mode before handlers run. In dist/modes/print-mode.js, print and JSON bind extensions and then process any supplied messages. They dispose naturally without a prompt. Neither installs a shutdown handler. dist/core/agent-session.js dispatches slash commands before the input callback, so consuming that callback cannot guarantee silence for every invocation. Do not promise standalone parity based on a print run with no prompt.

## File observation

[Claude Code’s FileChanged reference](https://code.claude.com/docs/en/hooks#filechanged) distinguishes literal watch names from dispatch filters. Split matcher names on the pipe character relative to the working directory. An absent matcher contributes no names. An asterisk contributes a literal name even though it matches all events. SessionStart and FileChanged can supply absolute watchPaths. Preserve matcher paths when replacing the dynamic list. Confidence is high for nonempty updates. The installed 2.1.332 binary combines results and yields watchPaths only for a nonempty array. The explicit empty-array clearing rule in the reference describes CwdChanged. Empty FileChanged results remain uncertain for the 2.1.358 baseline.

A Linux trial ran `node tmp/phase10-fs-trial.mjs` with exit 0. To reproduce, open a nonpersistent Node fs.watch on an empty temporary directory. For each operation record only events for .env, wait for a notification and 40 ms of settling, then stat that path with bigint enabled.

| Operation | Raw notifications | State after the operation |
| --- | --- | --- |
| Write a new .env | rename, change | Present, add |
| Rename .env.next over .env | rename | Present with a new inode, change |
| Unlink .env | rename | Absent, unlink |
| Write .env again | rename, change | Present, add |

Observe the parent directory and compare file state after notifications. Watching the original inode would lose replacements. Raw event counts are platform dependent. This trial does not cover missing parents, network filesystems, or rapid consecutive operations.

## Registration dependency

The current bridge in extensions/pi-claude-marketplace/bridges/hooks/event-router.ts hydrates project hooks at session_start, records late starts, and runs a separate compact start before PostCompact. Its shutdown and generation guards must cover queued callbacks and stale results. Reconcile with Phase 9 before editing any shared registration. Check that a watch result from an old session cannot change the current list.

## Shell trial for PENF-01 and PENF-02

[Persisted variables](https://code.claude.com/docs/en/hooks#persist-environment-variables) are shell code in Bash. PowerShell imports only a literal subset. Parse the complete combined script before importing any value. Blank lines, comments, literal assignments and the supported export and declare forms qualify. An unsupported statement invalidates the whole import. Exclude slash and backslash values on Windows and skip imports for sandboxed PowerShell. PowerShell hooks do not receive the file. Confidence is medium from the reference. CwdChanged is outside this phase.

The installed Claude Code 2.1.332 binary sets CLAUDE_PID to the hosting PID, CLAUDE_CODE_CHILD_SESSION to 1 and CLAUDE_EFFORT when defined. Compare [the environment reference](https://code.claude.com/docs/en/env-vars) and D-RG1-03. The existing hook-env.ts prepares those three for hook commands only and contains the SessionStart file in the owning scope. Keep session state out of process.env because foreground children can share the process.

The trial used the optional pi-subagents 0.91.0 peer unpacked under tmp with scripts disabled. Run from the checkout with the local fixture and a disposable empty home.

```sh
unshare -rn env -i HOME="$PWD/tmp/phase10-shell-home" PI_CODING_AGENT_DIR="$PWD/tmp/phase10-shell-home/agent" TMPDIR="$PWD/tmp/phase10-shell-home" PATH="$(dirname "$(command -v node)"):/usr/bin:/bin" timeout 20 node tmp/phase10-shell.mjs
```

Exit 0. The fixture wrote an export expanding CLAUDE_EFFORT, then printed that value, the PID, child marker and a competing backend's marker using Pi's runToolCall. The observed PID was 5 inside the isolated trial.

| Case | Result |
| --- | --- |
| Two createBashToolDefinition records passed to ExtensionRunner in both orders | First registration won. The spawnHook route produced `ok:high\|5\|1\|` in first position. The competing backend alone produced `\|\|\|other` in reverse order. |
| Prefix in preflight with the competing backend | Both contributions survived as `ok:high\|5\|1\|other`. An exact-command gate before mutation accepted the original. The same gate after mutation rejected the changed command. The assistant argument stayed original, while afterToolCall saw the prefix. |
| Real in-memory child from createDefaultChildSessionFactory, ambient extensions disabled | A fixture supplied the prefix to one call. The native tool retained yieldTimeMs and subagent_command reported two completed calls. This does not establish parent-to-child propagation. |
| Extra Bash entry in a copy of the child loader's registration list | The native command-control stub rejected execution. The live child retained its native tool. |
| createPowerShellToolDefinition with mock operations | The original command and a preselected plain value reached the mock. No real PowerShell, Windows, sandbox, or parser test ran. |

High confidence for the tested routes. See Pi dist/core/extensions/runner.js lines 417–428 and 972–986, pi-ai dist/utils/validation.js lines 49–56, and pi-subagents src/runs/shared/child-session.js lines 104–127. A prefix may expose a local path to a remote backend. A replacement can displace a user backend. A native per-call environment API would avoid both. The maintainer chose to preserve native tools and record the per-call environment gap (D-CPL10-02, 2027-01-01).

## Instruction and settings events

Pi paths in this section refer to @earendil-works/pi-coding-agent 1.11.0.

### PHEV-03 — InstructionsLoaded

**Upstream, MEDIUM.** Fire asynchronously for each loaded instruction file. Match `load_reason`, send the absolute `file_path` and `memory_type`. Ignore decisions, messages and exit status. Cover `session_start` and `compact` only. Keep `nested_traversal`, `path_glob_match` and `include` deferred under D-CPL-06. [CITED: https://code.claude.com/docs/en/hooks#instructionsloaded] [VERIFIED: parity/hook-input-other-events.json:219-265] [VERIFIED: docs/parity/hook-events.md:62-64]

**Pi timing, HIGH for the installed peer.** The ordinary event context offers `getSystemPrompt(): string`. Only the command context gains `getSystemPromptOptions(): BuildSystemPromptOptions`. The first structured event source is `before_agent_start` with `systemPromptOptions.contextFiles`, an array of `path` and `content` entries that earlier handlers may have changed. Pi builds it from the resource loader’s selected files, including `AGENTS.override.md`, and honors context disabling and overrides. A fresh call to exported `loadProjectContextFiles` would independently read disk and could report files that the session excluded. Parsing the rendered prompt also risks treating text in a file as metadata. [VERIFIED: dist/core/extensions/types.d.ts:235-279,309-314,771-777] [VERIFIED: dist/core/extensions/runner.js:701-705,739-747] [VERIFIED: dist/core/system-prompt.d.ts:56-59] [VERIFIED: dist/core/agent-session.js:1432-1444] [VERIFIED: dist/core/resource-loader.js:129-146,180-215,488-497] [VERIFIED: dist/core/system-prompt.js:26-29] [VERIFIED: dist/index.d.ts:19-19]

**Recommendation.** Record one pending startup per runtime, snapshot only the selected absolute paths at the first run, preserve Pi order, dispatch once per path, and classify the agent folder as `User` and other loaded paths as `Project`. Report the cached paths again on each successful `session_compact`, including manual, threshold and overflow compactions. A compaction can precede the first run, so retain its pending reason until the first snapshot. Do not run on failure or on every prompt. This route cannot report a startup that ends before any agent run. It observes the prompt list rather than proving a disk reread after compaction. Record this Pi timing limit before claiming parity. [VERIFIED: dist/core/agent-session.js:1621-1630,2484-2501,2775-2790] [VERIFIED: dist/core/extensions/types.d.ts:660-673] [VERIFIED: parity/hook-input-other-events.json:243-257]

### PHEV-05 — ConfigChange

**Upstream, MEDIUM.** Match `source`, include optional `file_path`. Sources are `user_settings`, `project_settings`, `local_settings`, `policy_settings` and `skills`. The last covers Markdown skills, commands and agents and may report one file or directory for a batch. Settings saved by certain in-session controls skip the hook in the originating session. Exit 2 or top-level `decision` equal to `block` silently skips the ensuing reload except for managed settings. The change stays on disk. Ignore `reason`, stderr, `systemMessage` and `continue` for a block. [CITED: https://code.claude.com/docs/en/hooks#configchange] [VERIFIED: parity/hook-input-other-events.json:6-27] [VERIFIED: docs/parity/hook-events.md:15-17]

**Mapping recommendation.** Watch `join(resolvedAgentDir, "settings.json")` and `join(resolvedCwd, CONFIG_DIR_NAME, "settings.json")` as the first two sources. Include `skills` for Markdown under both scopes’ `skills`, `prompts` and `agents` directories. Pi also discovers `.agents/skills` in the home and trusted ancestors. Define whether those additional roots belong before expanding observation. Avoid assuming the extension’s `claude-plugins.local.json` is Pi's local settings file. Do not synthesize policy events. Respect Pi trust and the shared-root check. [VERIFIED: dist/core/settings-manager.js:120-125,223-230] [VERIFIED: dist/core/package-manager.js:2187-2224] [VERIFIED: extensions/pi-claude-marketplace/persistence/locations.ts:239-262] [VERIFIED: extensions/pi-claude-marketplace/index.ts:605-615]

**Pi gap, HIGH for explicit reload.** Pi emits `session_shutdown`, invalidates the runner, then runs `settingsManager.reload()`, reloads resources, builds a fresh runtime and emits `session_start` with reason `reload`. The old extension has no veto in that sequence. The extension runs `loadReconcile` at resource discovery and considers `autoapply` there. Preserve explicit reload and apply. Never trigger a reload, background apply or settings rollback from a watch. The Phase 2 EX-19 suggestion to suppress autoapply needs a separate decision if extended across a user-initiated reload. Record the inability to block native reads, including a skill body read directly from disk. [VERIFIED: dist/core/agent-session.js:3193-3229] [VERIFIED: extensions/pi-claude-marketplace/index.ts:600-633,704-723] [VERIFIED: extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts:199-223,266-273] [CITED: .planning/phases/02-every-row-and-the-corrected-documents/02-GAP-REVIEW.md:17]


### Watcher lifetime

- Keep the watcher in the platform layer with session ownership in the hook bridge. Reuse current routing, include late `SessionStart` output, and recheck active targets and session ownership before dispatch and after async replies. Stop accepting callbacks before teardown, close handles, and discard stale completions on `quit`, `reload`, `new`, `resume` or `fork`. Keep child and parent state independent. [VERIFIED: .fallowrc.json:161-163] [VERIFIED: extensions/pi-claude-marketplace/index.ts:704-711] [VERIFIED: dist/core/extensions/types.d.ts:684-690]
- Prefer an established watcher for normalization. Native `fs.watch` reports `rename` or `change`, may omit the filename, and can stay attached to a deleted inode. If using Node directly, observe parent directories, reconcile only exact target metadata on uncertain notifications, and test atomic replacement, recreation and missing parents. Handle errors and avoid keeping short-lived Pi modes open. [CITED: https://nodejs.org/download/release/v26.2.0/docs/api/fs.html#caveats]
- Treat paths as data. Reject remote UNC and invalid dynamic paths before filesystem access. Avoid recursive expansion from a file target, symlink traversal into extra roots, content reads, path interpolation into shell commands and logging private paths. Keep file and config subscriptions distinct on overlap. Coalesce duplicate notifications while preserving subsequent genuine rewrites. Upstream warns a hook can retrigger itself. [CITED: https://code.claude.com/docs/en/hooks#filechanged] [VERIFIED: Claude Code 2.1.332 binary, bytes 341072494–341073556]
