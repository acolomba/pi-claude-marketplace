# Upstream evidence: identical user and project roots

Research for pi-claude-marketplace scope isolation, where `PI_CODING_AGENT_DIR` equals `<cwd>/.pi`.
The Claude Code analogue: `<cwd>/.claude` is the user config directory (cwd = `$HOME`,
`CLAUDE_CONFIG_DIR=<cwd>/.claude`, or a symlink alias).

Observation date for everything below: 2026-12-18.

## Sources

- **Binary:** `/home/linuxbrew/.linuxbrew/Caskroom/claude-code@latest/2.1.352/claude`.
  `claude --version` prints `2.1.352 (Claude Code)`. The binary also embeds `Commit: 123a529f7471a9db5873bcac0e7d7b3e5e95eb5f` and `2.1.352 (built 2026-12-17T02:01:15Z)`.
  The application code is compiled to bytecode, so it holds no readable JS logic. Only its string constants are greppable, through `grep -oaP` and a UTF-16LE scan.
  So the binary can supply messages, but not the comparison logic.
- **Docs, retrieved 2026-12-18 through https://code.claude.com/docs/llms.txt:**
  - https://code.claude.com/docs/en/settings.md
  - https://code.claude.com/docs/en/permissions.md
  - https://code.claude.com/docs/en/security.md
  - https://code.claude.com/docs/en/claude-directory.md
  - https://code.claude.com/docs/en/env-vars.md
  - https://code.claude.com/docs/en/hooks.md
  - https://code.claude.com/docs/en/plugins/cli-reference.md
  - https://code.claude.com/docs/en/plugins/loading.md
  - https://code.claude.com/docs/en/plugins/manifest-reference.md
  - https://code.claude.com/docs/en/plugins/troubleshooting.md
  - https://code.claude.com/docs/en/plugins/security.md

  `plugins-reference` no longer exists as one page. Its content now lives under `/docs/en/plugins/`.
- **CHANGELOG:** https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md, retrieved 2026-12-18. Its top entry is 2.1.352.
- **Sandboxed probes:** run with the 2.1.352 binary. Isolation is recorded below, and the transcript is in the appendix.

### Probe isolation (all rules of the claude-code-compat-research skill met)

- **Tree:** a fresh `mktemp -d` tree under the session scratchpad. Each tree held HOME, the
  config dirs, the plugin cache, the projects, the fixtures, TMPDIR, and the output. All trees were removed afterwards.
- **Namespaces:** `unshare -rnm`, which creates a user, network, and mount namespace. Only loopback was brought up.
  - A tmpfs was mounted over the real `/home/<user>`, so the real `~/.claude`, `~/.claude.json`, and caches were invisible. The script checked that the mount point was empty before it continued.
  - A tmpfs was mounted over `/run/user/1000`.
  - `/home/claude/.claude/remote` does not exist on this host. That is the credential directory hardcoded in the binary: `/home/claude/.claude/remote/.oauth_token`, `.api_key`, and `.session_ingress_token`.
  - `/etc/claude-code/managed-settings.json` does not exist.
- **Environment:** `env -i HOME=<tree> PATH=/usr/bin:/bin TMPDIR=<tree>/tmp ANTHROPIC_BASE_URL=http://127.0.0.1:18080 ANTHROPIC_API_KEY=dummy-probe-key`.
  Some scenarios added `CLAUDE_CONFIG_DIR=<tree path>`.
- **Stub:** a loopback HTTP stub answered 404 and logged each request.
- **Timeouts:** every command ran under `timeout 90`, or `timeout 60` for `-p` runs.
- **Fixture:** a local directory marketplace `mp` with one relative-path plugin `p1`. It is non-interactive, with stdin set to `/dev/null`.
- **Network attempts:**
  - The binary sent `HEAD /api/hello` to the stub.
  - Its built-in telemetry endpoint failed with `ENETUNREACH`, as the debug log shows. Nothing left the namespace.

---

## Q1. Coinciding user and project roots: detection and settings loading

**Claude Code behavior (2.1.352):** Claude Code does not detect the coincidence for settings.

- **Settings:** the one file is loaded as user settings *and* as the project's shared settings. It is not skipped, not de-duplicated, and no warning is shown.
- **Local file:** `<cwd>/.claude/settings.local.json`, in the same directory, is read as local scope.
- **Other resources:** Claude Code de-duplicates skills by file identity, and the docs say it de-duplicates hooks by handler. So a double load has no visible effect except on writes.

All four shapes behaved the same: cwd = HOME (S1/S2/F3), `CLAUDE_CONFIG_DIR=<cwd>/.claude` (S3), `<cwd>/.claude` as a symlink to `~/.claude` (S4/F2), and `CLAUDE_CONFIG_DIR` as a symlink to `<cwd>/.claude` (S5).
One guard applies only when the project's `.claude` itself is a symlink: Claude Code refuses to *write* project settings through it (see Q2).

**Evidence:**

- **Probe S1, user-only install at home:**
  `claude plugin list --json` shows the row `{"scope":"user","enabled":true,"projectEnabled":true}`.
  The docs define `projectEnabled` as "Whether the project's shared `.claude/settings.json` turns the plugin on". So the user file was read as the project file.
  S3, S4, and S5 show the same `projectEnabled: true`.
- **Probe F1, control with a separate project:**
  `projectEnabled:false`. `--setting-sources project plugin list --json` gives `"enabled":false`, which shows that the flag is honored.
  At home (S1), `--setting-sources project plugin list --json` gives `"enabled":true` for the user-scope install. The project source alone sees the user file's `enabledPlugins`.
- **Probe S4 debug log** (`--debug-file`): `[DEBUG] Reading through symlink: <T>/s4/proj/.claude/settings.json -> <T>/s4/home/.claude/settings.json`.
  The project settings were read through the alias, and no "duplicate" or "same file" note followed. The S1 log shows the user file once, and `settings.local.json` was looked up at `<home>/.claude/settings.local.json`.
- **No warnings:** no plugin command printed anything to stderr on success, and `claude doctor` at home ended with `No installation issues found.`
- **Skills de-duplicated by identity (probes M1 to M5, `claude -p` with a stub that captured request bodies):**
  - A user skill in the shared `.claude/skills/` appears once in the request at home (M2), with `CLAUDE_CONFIG_DIR=<cwd>/.claude` (M3), and with a symlinked project `.claude` (M4).
  - The control M5, with distinct user and project skills, shows both. So project skills do load in `-p`, and the single copy is a de-dup that works through a symlink, so it does not compare spellings.
  - Binary string: `Skipping duplicate skill ' (same file already loaded from`.
- **Hooks:** hooks.md says "If you define the same handler in more than one settings file, it runs once."
- **Docs, permissions.md ("When your local settings file needs trust"):**
  > "In your configuration home: Claude Code applies that folder's `.claude/settings.local.json` right away without running git. Your configuration home is your home directory, or a directory whose `.claude` subdirectory you've set as `CLAUDE_CONFIG_DIR`."

  > "The configuration-home exception skips only the trust step. `~/.claude/settings.local.json` is still local scope, so Claude Code reads it only in sessions you start in your home directory itself, not in every project."

  So upstream knows about the coincidence (it names a "configuration home"). It uses that knowledge only for the trust step, and still loads the files under their project and local labels.
- **Docs, settings.md:** the local settings file "stays with `.claude/settings.json` ... when the repository root is your home directory".
- **CHANGELOG:**
  - 2.1.329: "Fixed a new skills, commands or agents folder being missed when `--add-dir` names the working directory or Claude Code starts in the home folder". This is consistent with de-duplicated resource folders at home.
  - 2.1.47: "Windows: Fixed the same CLAUDE.md file being loaded twice when drive letter casing differs between paths".

**Confidence:**

- **High** that settings are not skipped and that no warning is shown. Four probe shapes plus a control show it, and the debug log agrees.
- **High** that skills are de-duplicated.
- **Low** on the comparison mechanism (plain path, realpath, or inode) for any home check. The logic is bytecode. The binary carries a diagnostic `home directory realpath unavailable` among the CLAUDE.md loader strings, which hints at realpath, but that is not proof.

**Unresolved:**

- **CLAUDE.md at home:** the CLAUDE.md content never reached the stubbed `-p` request, even in the control. The run stopped at a model-check 404, so whether `~/.claude/CLAUDE.md` loads once or twice at home is unresolved.
- **Trust mechanism:** how the home check for trust compares paths is unknown.

**Pi constraints:**

- **Record store:** Pi keeps one `state.json`, plus artifacts and data, per scope root. Claude Code keeps one per-user `installed_plugins.json` whose records carry `scope` and `projectPath` (Q2). So upstream's coincidence merges only *enablement*, while Pi's merges the *whole store*.
- **SC-1:** Pi has no `local` scope.

**Divergence:** none proposed in this record. See "Options" at the end.

---

## Q2. `claude plugin install|uninstall|enable|disable --scope project` at home

**Claude Code behavior (2.1.352):** Claude Code does not refuse or redirect these commands.

**Commands at cwd = HOME:**

- **`install --scope project`:**
  - It succeeds: `Successfully installed plugin: p1@mp (scope: project)`.
  - It writes `enabledPlugins` into `<home>/.claude/settings.json`, which is also the user file.
  - It adds a second record to `~/.claude/plugins/installed_plugins.json`. Records are keyed by plugin id, then hold an array of installations, each with `scope`. Project and local records also carry `projectPath`, set to the cwd as spelled.
- **`plugin list` with both installs:** two rows, both `enabled:true`, both `projectEnabled:true`. The text output shows `p1@mp` twice, once with `Scope: user` and once with `Scope: project`.
- **`uninstall --scope project` with both records:**
  - It succeeds.
  - It removes the project record **and deletes the `enabledPlugins` key from the shared file**. The user install is left recorded but `enabled:false` everywhere.
  - Data is kept because a user record remains.
- **`uninstall --scope project` with only a user record:** refused. Nothing changes:
  `Plugin "p1@mp" is installed in user scope, not project. Use --scope user to uninstall.` (`failureCode: not_installed_at_scope`).
- **`disable --scope project` with a user-only install:** it writes `"p1@mp": false` into the shared file. The user install then lists `enabled:false` from another directory.
- **`enable --scope user` from elsewhere:** it re-enables the home project install.
- **Project-only install at home:**
  - Listed from another directory, it shows the project row with `projectPath` set to home and `enabled:true` (the shared file is user settings there) and `projectEnabled:false`.
  - `uninstall --scope user` at home is refused: `Plugin "p1@mp" is enabled at project scope (.claude/settings.json, shared with your team). To disable just for you: claude plugin disable p1@mp --scope local` (`failureCode: enabled_at_project_scope`, `installedScope: project`).
- **`install --scope local` at home:** it writes `<home>/.claude/settings.local.json` and adds a record `{scope:"local", projectPath:<home>}`.

**`CLAUDE_CONFIG_DIR=<cwd>/.claude` (S3) and `CLAUDE_CONFIG_DIR` symlink (S5):** these behave exactly like S1.

**Symlinked project `.claude` → `~/.claude` (S4, F2):**

- **Project-first install (F2):** refused, and nothing is recorded:
  `Failed to update settings: Failed to read raw settings from <proj>/.claude/settings.json: SymlinkWriteRefusedError: Refusing to write into symlinked directory: <proj>/.claude` (`failureCode: settings_write_failed`).
- **User install first, then `install --scope project` (S4):** it succeeds and adds the project record. The inference is that no write was needed, since the shared value was already `true`.
- **The later `uninstall --scope project` (S4):** it fails with `settings_still_on`:
  `"p1" was not uninstalled: it is still switched on in <proj>/.claude/settings.json, and the settings change failed (... SymlinkWriteRefusedError: Refusing to write into symlinked directory: <proj>/.claude). It is still installed. Once that file can be saved, uninstall it again.`
- **`uninstall --scope user` (S4):** it then succeeds and clears the shared key. The remaining project record shows `enabled:false`.

**Evidence:**

- The probe transcript (appendix): S1 steps 008–017, S2 019–034, S3, S4 059–068, S5, and F1 to F3.
- **Docs, cli-reference.md:**
  - `projectPath`: "Project the install belongs to. `project` and `local` scope only".
  - "When the plugin isn't installed at that scope, the command prints a line that starts `Failed to uninstall plugin ...`".
- **Docs, loading.md:** "`installed_plugins.json` records each install with its `scope`, `installPath`, and `version`".
- **Docs, troubleshooting.md:** "`installed_plugins.json` held two install records of the plugin for the project folder, each spelling the folder's path differently, and one uninstall removes one of them". This shows that `projectPath` matching is by spelling. The CHANGELOG 2.1.295 entry fixed only the Windows drive-letter case.
- **Binary schema string:** `Project path (required for project/local scopes)`.

**Confidence:** **high**. The behavior was observed directly, the control shows the same refusal wording, and the docs agree.

**Unresolved:**

- Whether a *session* started elsewhere loads a project-only install from home. `plugin list` shows `enabled:true` there, but no session was run.
- The S4 "write skipped" step is an inference.

**Pi constraints:**

- In Pi both scope labels reach one `state.json`, so records cannot stay distinct the way upstream's `scope` + `projectPath` records do.
- A Pi project uninstall at coincidence deletes the only record. Upstream deletes the project record and keeps the user record, but disables it through the shared file.

**Divergence:** none proposed here.

---

## Q3. Other special treatment of the home directory (exact strings)

**Claude Code behavior:**

- **Trust:** the home directory is special for workspace trust. Trust there lasts for the session only and is never saved.
- **Remote and cloud features:** several features refuse to start from home: serving tools to cloud sessions, uploading a working tree, and moving a session to the cloud.
- **Plugins and settings:** no refusal to write project settings at home and no warning about running at home were found (see Q2).

**Binary strings, 2.1.352:**

- **Trust dialog:** `Quick safety check: is this a project you created or one you trust?` … `This is your home directory, so trust lasts for this run only and is not saved.`
- **Remote control:**
  - `… is your home directory, and for security home-directory trust is never saved, so running `claude` here first won't help. Run `…`
  - UTF-16: `… is the home directory, whose trust is never saved — running `claude` there first won't help. Run Remote Control from a project directory instead.`
- **Launch:** `it is the home directory, whose trust is session-only, so launch from a project directory you have trusted`
- **Background session:** UTF-16: `bg: workspace trust check threw — Workspace not trusted. The home directory is trusted one session at a time — start this from an interactive terminal there, or from a project directory.`
- **Background fallback dispatch:** `… could only take its fallback dispatch path), so hooks and project settings from your home directory stay off in it`
- **MCP headersHelper:** `….hasTrustDialogAccepted in not available to a session rooted at the home directory without a person present (home trust is session-only): run Claude Code interactively here and accept the trust dialog for that session, or work from a project directory you have trusted`
- **Serving tools:** `this helper was started in a folder or repository that is never served, such as your home directory or a hidden folder there; serve a project folder instead.`
- **Upload:** UTF-16: `Not uploading this working tree: this checkout’s git root is your home directory, or a folder above it (a repository rooted there makes every folder under it part of it, so the upload would carry your tracked home files). Start from a project folder that is its own repository, or work on these files from a separate clone.`
- **Moving to the cloud:** UTF-16: `Can’t move. Moving to the cloud needs a remote named origin, in a repository that isn’t your home directory.`
- **Importer from other tools:** this is a different feature, an analogous precedent only. UTF-16: `The user-scope read or write root has been redirected (resolves inside this project, to a network path, or away from the real home directory) — skipping user-scope scan for safety.` and `Is (or is under) a symlink — skipping project-scope read for safety.`

**Docs:**

- **security.md:** "Note: When you start Claude Code directly in your home directory, trust acceptance is held for the current session only and is not written to disk, so the prompt reappears on each launch. There is no setting to persist it. Start Claude Code from a project subdirectory instead, where trust acceptance is saved per directory".
- **permissions.md:** "When you start in your home directory, Claude Code holds the trust for the current session only and doesn't write it to disk". The configuration-home quote is in Q1.

**CHANGELOG:**

- 2.1.3: "Fixed trust dialog acceptance when running from the home directory not enabling trust-requiring features like hooks during the session".
- 2.1.214: "Improved the `claude rc` workspace-trust error in the home directory to say trust there is never saved and to suggest running from a project directory".
- 2.1.284: "Fixed the workspace trust dialog appearing a second time … when Claude Code was started in the home directory".
- 2.1.352: "Added a warning at startup when `CLAUDE_CONFIG_DIR` starts with `~`: it isn't expanded, so each project gets its own config folder".

**Confidence:** **high** for the strings and docs. The probes add negative evidence: no plugin command and no `claude doctor` run warned about home.

**Unresolved:** an interactive session at home was not run, so the dialog's exact rendering was not seen. The string is from the binary.

**Pi constraints:** Pi has no workspace-trust dialog. This is a capability gap.

---

## Q4. Data directory and cache when another installation may remain

**Claude Code behavior:**

- **Data:** data and stored options are deleted only when the uninstall removes the **last install record** across scopes. This is counted from `installed_plugins.json` records, not from settings.
- **Cache:** the cache version directory gets an `.orphaned_at` marker only when no record remains. A background sweep then deletes it after 14 days.

**Docs, cli-reference.md, "What an uninstall deletes and keeps":**

> "When you uninstall a plugin from the last scope it's installed at, Claude Code also deletes the plugin's stored options and secrets and its data directory, `~/.claude/plugins/data/<id>/`. Some or all of them can stay, such as in these cases:
>
> - With `--keep-data`, the data directory stays
> - When another installed plugin uses the same folder, such as one whose ID differs from this one only in letter case, the data directory stays
> - When Claude Code can't read the list of installed plugins back after it removes the plugin from that scope, the options, secrets, and data directory all stay, because the plugin may still be installed at another scope. The uninstall still succeeds. The message lists what stayed and how to delete it, and with `--json` the result carries `savedKept: "install_records_unreadable"`"

**Docs, manifest-reference.md:** "By default, Claude Code deletes the `${CLAUDE_PLUGIN_DATA}` directory when you uninstall the plugin from the last place it's installed."

**Docs, loading.md, "Cleanup of previous versions":** "When you update or uninstall a plugin, Claude Code writes an `.orphaned_at` marker into the previous version directory. A background cleanup removes that directory once the marker is at least 14 days old, and skips a version that it sees a session on the same machine still using."

**Binary strings:**

- `" is, and it uses the same data folder, so nothing was removed. To free the name,`
- `The list of installed plugins could not be read, so nothing it saved was removed`
- `" appeared while it was being uninstalled, so nothing it saved was removed.`
- `Its data folder was kept (`

**Probe:**

- **S1, S3, S5:** a marker file in `plugins/data/p1-mp/` survived `uninstall --scope project` while the user record remained (`keptData:false`). That user record had just been *disabled* through the shared file, and its record still counted. The marker was deleted by the final `uninstall --scope user`.
- **S4:** after `uninstall --scope user`, the project record remained. Data was kept, and the cache dir had no `.orphaned_at`.
- **S1, S2, S3, S5 final states (no records):** the cache dir has `.orphaned_at`.

**Confidence:** **high**. The docs give the rule, the probe matches it, and the binary strings agree.

**Pi constraints:**

- **Record view:** with one shared `state.json`, Pi cannot tell "the last scope" from its own records once both labels point at one store. Upstream's rule depends on a single record list that sees every scope.
- **Reset:** D-NBC-02 (`--keep-data`, `data/_shared/`) is the Pi-side analogue.

---

## Options A / B / C: what the evidence supports

- **(C) Copy what Claude Code does:**
  - For the coincidence itself, Claude Code does nothing: it accepts project-scope commands and lets them hit the user file. Copying that reproduces the reported Pi bug, in a stronger form, because Pi's records are per root.
  - Parts that can be copied:
    - per-record scope labels in one store, so records never merge;
    - an uninstall that is refused when the named scope has no record of its own (`not_installed_at_scope`);
    - the "last record across scopes" data rule;
    - the refusal to write project settings through a symlinked project `.claude` (`SymlinkWriteRefusedError`).
- **(A) Refuse mutations while ownership is ambiguous:**
  - This has a partial upstream precedent. Claude Code refuses project-scope settings writes when the project `.claude` is a symlink, though this covers only that shape and does not cover cwd = home or `CLAUDE_CONFIG_DIR`.
  - The importer also skips a user root that "resolves inside this project".
  - It is still a divergence for the cwd = home and config-dir shapes, so it needs a decision ID.
- **(B) Pick one owner (user) and refuse or redirect project commands:** no upstream precedent was found. Upstream keeps both labels live, and never redirects or merges scopes.

**Recommendation input:** upstream gives no position that prevents the hazard, so any protection is a divergence. That makes it a question for the user under the upstream-parity rule. Of the two choices, A has the closer precedent (the symlink write refusal). B has none.

---

## Appendix: probe transcript (2.1.352, 2026-12-18; `$T` = the removed temp tree)

Each step is listed as: label | cwd | extra env | command and exit code. The next line is stdout: for `plugin list --json`, only the `p1@mp` rows, reduced to `{scope, enabled, projectEnabled, projectPath}`.
`snap-*` entries are file snapshots. They are compacted JSON, and "(absent)" marks a missing file.
Scenarios:
- S1: cwd = HOME.
- S2: cwd = HOME, project-first.
- S3: `CLAUDE_CONFIG_DIR=<cwd>/.claude`.
- S4: `<cwd>/.claude` → `~/.claude` symlink.
- S5: `CLAUDE_CONFIG_DIR` is a symlink to `<cwd>/.claude`.
- F1: control, separate project.
- F2: symlink, project-first.
- F3: HOME, user-only, then project ops.
- M1–M5: skill de-dup via captured request bodies (counts are given in Q1).

```text
001-s1-mp-add | $T/s1/home |  | cmd: claude plugin marketplace add $T/fixtures/mp --json exit=0
{"command":"marketplace-add","outcome":"ok","marketplace":"mp","message":"Successfully added marketplace: mp (declared in user settings)"}

002-s1-install-user | $T/s1/home |  | cmd: claude plugin install p1@mp --scope user --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","message":"Successfully installed plugin: p1@mp (scope: user)"}

003-snap-s1-after-install-user
  $T/s1/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s1/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s1/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:16.407Z","lastUpdated":"2026-12-18T13:56:16.407Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s1/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}

004-s1-list-1 | $T/s1/home |  | cmd: claude --debug-file $T/out/s1-debug-list-1.log plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

005-s1-list-1-src-user | $T/s1/home |  | cmd: claude --setting-sources user plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

006-s1-list-1-src-project | $T/s1/home |  | cmd: claude --setting-sources project plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

007-s1-list-1-text | $T/s1/home |  | cmd: claude plugin list exit=0
Installed plugins:
  ❯ p1@mp
    Version: 1.0.0
    Read from: $T/fixtures/mp/plugins/p1
    Scope: user
    Status: ✔ enabled
Built-in plugins:
    Status: ✔ enabled

008-s1-install-project | $T/s1/home |  | cmd: claude plugin install p1@mp --scope project --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","message":"Successfully installed plugin: p1@mp (scope: project)"}

009-snap-s1-after-install-project
  $T/s1/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s1/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s1/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:16.407Z","lastUpdated":"2026-12-18T13:56:16.407Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}},{"scope":"project","installPath":"$T/s1/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:17.579Z","lastUpdated":"2026-12-18T13:56:17.579Z","projectPath":"$T/s1/home","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s1/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}

010-s1-list-2 | $T/s1/home |  | cmd: claude plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null},{"scope":"project","enabled":true,"projectEnabled":true,"projectPath":"$T/s1/home"}]

011-s1-list-2-text | $T/s1/home |  | cmd: claude plugin list exit=0
Installed plugins:
  ❯ p1@mp
    Version: 1.0.0
    Read from: $T/fixtures/mp/plugins/p1
    Scope: user
    Status: ✔ enabled
  ❯ p1@mp
    Version: 1.0.0

012-s1-uninstall-project | $T/s1/home |  | cmd: claude plugin uninstall p1@mp --scope project --json exit=0
{"command":"uninstall","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","keptData":false,"message":"Successfully uninstalled plugin: p1 (scope: project)"}

013-snap-s1-after-uninstall-project
  $T/s1/home/.claude/settings.json: {"enabledPlugins":{},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/s1/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s1/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:16.407Z","lastUpdated":"2026-12-18T13:56:16.407Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s1/home/.claude/plugins/data: d . d ./p1-mp f ./p1-mp/marker

014-s1-list-3 | $T/s1/home |  | cmd: claude plugin list --json exit=0
[{"scope":"user","enabled":false,"projectEnabled":false,"projectPath":null}]

015-s1-uninstall-user | $T/s1/home |  | cmd: claude plugin uninstall p1@mp --scope user --json exit=0
{"command":"uninstall","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","keptData":false,"message":"Successfully uninstalled plugin: p1 (scope: user)"}

016-snap-s1-after-uninstall-user
  $T/s1/home/.claude/settings.json: {"enabledPlugins":{},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/s1/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{}}
  $T/s1/home/.claude/plugins/data: d .

017-s1-list-4 | $T/s1/home |  | cmd: claude plugin list --json exit=0
[]

018-s2-mp-add | $T/s2/home |  | cmd: claude plugin marketplace add $T/fixtures/mp --json exit=0
{"command":"marketplace-add","outcome":"ok","marketplace":"mp","message":"Successfully added marketplace: mp (declared in user settings)"}

019-s2-install-project | $T/s2/home |  | cmd: claude plugin install p1@mp --scope project --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","message":"Successfully installed plugin: p1@mp (scope: project)"}

020-snap-s2-after-install-project
  $T/s2/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s2/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"project","installPath":"$T/s2/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:19.239Z","lastUpdated":"2026-12-18T13:56:19.239Z","projectPath":"$T/s2/home","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}

021-s2-list-home | $T/s2/home |  | cmd: claude plugin list --json exit=0
[{"scope":"project","enabled":true,"projectEnabled":true,"projectPath":"$T/s2/home"}]

022-s2-list-home-text | $T/s2/home |  | cmd: claude plugin list exit=0
Installed plugins:
  ❯ p1@mp
    Version: 1.0.0
    Read from: $T/fixtures/mp/plugins/p1
    Scope: project
    Status: ✔ enabled
Built-in plugins:
    Status: ✔ enabled

023-s2-list-elsewhere | $T/s2/elsewhere |  | cmd: claude plugin list --json exit=0
[{"scope":"project","enabled":true,"projectEnabled":false,"projectPath":"$T/s2/home"}]

024-s2-list-elsewhere-text | $T/s2/elsewhere |  | cmd: claude plugin list exit=0
Installed plugins:
  ❯ p1@mp
    Version: 1.0.0
    Read from: $T/fixtures/mp/plugins/p1
    Scope: project
    Status: ✔ enabled
Built-in plugins:
    Status: ✔ enabled

025-s2-uninstall-user-at-home | $T/s2/home |  | cmd: claude plugin uninstall p1@mp --scope user --json exit=1
{"command":"uninstall","outcome":"failed","plugin":"p1@mp","scope":"user","message":"Plugin \"p1@mp\" is enabled at project scope (.claude/settings.json, shared with your team). To disable just for you: claude plugin disable p1@mp --scope local","failureCode":"enabled_at_project_scope","installedScope":"project"}
stderr: ✘ Failed to uninstall plugin "p1@mp": Plugin "p1@mp" is enabled at project scope (.claude/settings.json, shared with your team). To disable just for you: claude plugin disable p1@mp --scope local

026-snap-s2-after-uninstall-user
  $T/s2/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s2/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"project","installPath":"$T/s2/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:19.239Z","lastUpdated":"2026-12-18T13:56:19.239Z","projectPath":"$T/s2/home","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}

027-s2-disable-project-at-home | $T/s2/home |  | cmd: claude plugin disable p1@mp --scope project --json exit=0
{"command":"disable","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","message":"Successfully disabled plugin: p1 (scope: project)"}

028-snap-s2-after-disable-project
  $T/s2/home/.claude/settings.json: {"enabledPlugins":{"p1@mp":false},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/s2/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"project","installPath":"$T/s2/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:19.239Z","lastUpdated":"2026-12-18T13:56:19.239Z","projectPath":"$T/s2/home","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}

029-s2-list-elsewhere-2 | $T/s2/elsewhere |  | cmd: claude plugin list --json exit=0
[{"scope":"project","enabled":false,"projectEnabled":false,"projectPath":"$T/s2/home"}]

030-s2-enable-user-elsewhere | $T/s2/elsewhere |  | cmd: claude plugin enable p1@mp --scope user --json exit=0
{"command":"enable","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","message":"Successfully enabled plugin: p1 (scope: user)"}

031-snap-s2-after-enable-user
  $T/s2/home/.claude/settings.json: {"enabledPlugins":{"p1@mp":true},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}

032-s2-list-home-2 | $T/s2/home |  | cmd: claude plugin list --json exit=0
[{"scope":"project","enabled":true,"projectEnabled":true,"projectPath":"$T/s2/home"}]

033-s2-uninstall-project-at-home | $T/s2/home |  | cmd: claude plugin uninstall p1@mp --scope project --json exit=0
{"command":"uninstall","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","keptData":false,"message":"Successfully uninstalled plugin: p1 (scope: project)"}

034-snap-s2-after-uninstall-project
  $T/s2/home/.claude/settings.json: {"enabledPlugins":{},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/s2/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{}}

035-s3-mp-add | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude plugin marketplace add $T/fixtures/mp --json exit=0
{"command":"marketplace-add","outcome":"ok","marketplace":"mp","message":"Successfully added marketplace: mp (declared in user settings)"}

036-s3-install-user | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude plugin install p1@mp --scope user --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","message":"Successfully installed plugin: p1@mp (scope: user)"}

037-snap-s3-after-install-user
  $T/s3/proj/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s3/proj/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s3/proj/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:21.602Z","lastUpdated":"2026-12-18T13:56:21.602Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s3/proj/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}

038-s3-list-1 | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude --debug-file $T/out/s3-debug-list-1.log plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

039-s3-list-1-src-user | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude --setting-sources user plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

040-s3-list-1-src-project | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude --setting-sources project plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

041-s3-list-1-text | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude plugin list exit=0
Installed plugins:
  ❯ p1@mp
    Version: 1.0.0
    Read from: $T/fixtures/mp/plugins/p1
    Scope: user
    Status: ✔ enabled
Built-in plugins:
    Status: ✔ enabled

042-s3-install-project | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude plugin install p1@mp --scope project --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","message":"Successfully installed plugin: p1@mp (scope: project)"}

043-snap-s3-after-install-project
  $T/s3/proj/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s3/proj/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s3/proj/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:21.602Z","lastUpdated":"2026-12-18T13:56:21.602Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}},{"scope":"project","installPath":"$T/s3/proj/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:22.568Z","lastUpdated":"2026-12-18T13:56:22.568Z","projectPath":"$T/s3/proj","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s3/proj/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}

044-s3-list-2 | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null},{"scope":"project","enabled":true,"projectEnabled":true,"projectPath":"$T/s3/proj"}]

045-s3-list-2-text | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude plugin list exit=0
Installed plugins:
  ❯ p1@mp
    Version: 1.0.0
    Read from: $T/fixtures/mp/plugins/p1
    Scope: user
    Status: ✔ enabled
  ❯ p1@mp
    Version: 1.0.0

046-s3-uninstall-project | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude plugin uninstall p1@mp --scope project --json exit=0
{"command":"uninstall","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","keptData":false,"message":"Successfully uninstalled plugin: p1 (scope: project)"}

047-snap-s3-after-uninstall-project
  $T/s3/proj/.claude/settings.json: {"enabledPlugins":{},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/s3/proj/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s3/proj/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:21.602Z","lastUpdated":"2026-12-18T13:56:21.602Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s3/proj/.claude/plugins/data: d . d ./p1-mp f ./p1-mp/marker

048-s3-list-3 | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude plugin list --json exit=0
[{"scope":"user","enabled":false,"projectEnabled":false,"projectPath":null}]

049-s3-uninstall-user | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude plugin uninstall p1@mp --scope user --json exit=0
{"command":"uninstall","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","keptData":false,"message":"Successfully uninstalled plugin: p1 (scope: user)"}

050-snap-s3-after-uninstall-user
  $T/s3/proj/.claude/settings.json: {"enabledPlugins":{},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/s3/proj/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{}}
  $T/s3/proj/.claude/plugins/data: d .

051-s3-list-4 | $T/s3/proj | CLAUDE_CONFIG_DIR=$T/s3/proj/.claude | cmd: claude plugin list --json exit=0
[]

052-s4-mp-add | $T/s4/proj |  | cmd: claude plugin marketplace add $T/fixtures/mp --json exit=0
{"command":"marketplace-add","outcome":"ok","marketplace":"mp","message":"Successfully added marketplace: mp (declared in user settings)"}

053-s4-install-user | $T/s4/proj |  | cmd: claude plugin install p1@mp --scope user --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","message":"Successfully installed plugin: p1@mp (scope: user)"}

054-snap-s4-after-install-user
  $T/s4/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s4/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s4/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:24.180Z","lastUpdated":"2026-12-18T13:56:24.180Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s4/proj/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}

055-s4-list-1 | $T/s4/proj |  | cmd: claude --debug-file $T/out/s4-debug-list-1.log plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

056-s4-list-1-src-user | $T/s4/proj |  | cmd: claude --setting-sources user plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

057-s4-list-1-src-project | $T/s4/proj |  | cmd: claude --setting-sources project plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

058-s4-list-1-text | $T/s4/proj |  | cmd: claude plugin list exit=0
Installed plugins:
  ❯ p1@mp
    Version: 1.0.0
    Read from: $T/fixtures/mp/plugins/p1
    Scope: user
    Status: ✔ enabled
Built-in plugins:
    Status: ✔ enabled

059-s4-install-project | $T/s4/proj |  | cmd: claude plugin install p1@mp --scope project --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","message":"Successfully installed plugin: p1@mp (scope: project)"}

060-snap-s4-after-install-project
  $T/s4/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s4/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s4/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:24.180Z","lastUpdated":"2026-12-18T13:56:24.180Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}},{"scope":"project","installPath":"$T/s4/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:25.168Z","lastUpdated":"2026-12-18T13:56:25.168Z","projectPath":"$T/s4/proj","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s4/proj/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}

061-s4-list-2 | $T/s4/proj |  | cmd: claude plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null},{"scope":"project","enabled":true,"projectEnabled":true,"projectPath":"$T/s4/proj"}]

062-s4-list-2-text | $T/s4/proj |  | cmd: claude plugin list exit=0
Installed plugins:
  ❯ p1@mp
    Version: 1.0.0
    Read from: $T/fixtures/mp/plugins/p1
    Scope: user
    Status: ✔ enabled
  ❯ p1@mp
    Version: 1.0.0

063-s4-uninstall-project | $T/s4/proj |  | cmd: claude plugin uninstall p1@mp --scope project --json exit=1
{"command":"uninstall","outcome":"failed","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","message":"\"p1\" was not uninstalled: it is still switched on in $T/s4/proj/.claude/settings.json, and the settings change failed (Failed to read raw settings from $T/s4/proj/.claude/settings.json: SymlinkWriteRefusedError: Refusing to write into symlinked directory: $T/s4/proj/.claude). It is still installed. Once that file can be saved, uninstall it again.","failureCode":"settings_still_on"}
stderr: ✘ Failed to uninstall plugin "p1@mp": "p1" was not uninstalled: it is still switched on in $T/s4/proj/.claude/settings.json, and the settings change failed (Failed to read raw settings from $T/s4/proj/.claude/settings.json: SymlinkWriteRefusedError: Refusing to write into symlinked directory: $T/s4/proj/.claude). It is still installed. Once that file can be saved, uninstall it again.

064-snap-s4-after-uninstall-project
  $T/s4/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s4/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s4/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:24.180Z","lastUpdated":"2026-12-18T13:56:24.180Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}},{"scope":"project","installPath":"$T/s4/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:25.168Z","lastUpdated":"2026-12-18T13:56:25.168Z","projectPath":"$T/s4/proj","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s4/home/.claude/plugins/data: d . d ./p1-mp f ./p1-mp/marker

065-s4-list-3 | $T/s4/proj |  | cmd: claude plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null},{"scope":"project","enabled":true,"projectEnabled":true,"projectPath":"$T/s4/proj"}]

066-s4-uninstall-user | $T/s4/proj |  | cmd: claude plugin uninstall p1@mp --scope user --json exit=0
{"command":"uninstall","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","keptData":false,"message":"Successfully uninstalled plugin: p1 (scope: user)"}

067-snap-s4-after-uninstall-user
  $T/s4/home/.claude/settings.json: {"enabledPlugins":{},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/s4/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"project","projectPath":"$T/s4/proj","installPath":"$T/s4/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:25.168Z","lastUpdated":"2026-12-18T13:56:25.168Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s4/home/.claude/plugins/data: d . d ./p1-mp f ./p1-mp/marker

068-s4-list-4 | $T/s4/proj |  | cmd: claude plugin list --json exit=0
[{"scope":"project","enabled":false,"projectEnabled":false,"projectPath":"$T/s4/proj"}]

069-s5-mp-add | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude plugin marketplace add $T/fixtures/mp --json exit=0
{"command":"marketplace-add","outcome":"ok","marketplace":"mp","message":"Successfully added marketplace: mp (declared in user settings)"}

070-s5-install-user | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude plugin install p1@mp --scope user --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","message":"Successfully installed plugin: p1@mp (scope: user)"}

071-snap-s5-after-install-user
  $T/s5/alias/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s5/alias/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s5/alias/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:26.790Z","lastUpdated":"2026-12-18T13:56:26.790Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s5/proj/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}

072-s5-list-1 | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude --debug-file $T/out/s5-debug-list-1.log plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

073-s5-list-1-src-user | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude --setting-sources user plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

074-s5-list-1-src-project | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude --setting-sources project plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null}]

075-s5-list-1-text | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude plugin list exit=0
Installed plugins:
  ❯ p1@mp
    Version: 1.0.0
    Read from: $T/fixtures/mp/plugins/p1
    Scope: user
    Status: ✔ enabled
Built-in plugins:
    Status: ✔ enabled

076-s5-install-project | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude plugin install p1@mp --scope project --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","message":"Successfully installed plugin: p1@mp (scope: project)"}

077-snap-s5-after-install-project
  $T/s5/alias/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/s5/alias/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s5/alias/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:26.790Z","lastUpdated":"2026-12-18T13:56:26.790Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}},{"scope":"project","installPath":"$T/s5/alias/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:27.802Z","lastUpdated":"2026-12-18T13:56:27.802Z","projectPath":"$T/s5/proj","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s5/proj/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}

078-s5-list-2 | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":true,"projectPath":null},{"scope":"project","enabled":true,"projectEnabled":true,"projectPath":"$T/s5/proj"}]

079-s5-list-2-text | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude plugin list exit=0
Installed plugins:
  ❯ p1@mp
    Version: 1.0.0
    Read from: $T/fixtures/mp/plugins/p1
    Scope: user
    Status: ✔ enabled
  ❯ p1@mp
    Version: 1.0.0

080-s5-uninstall-project | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude plugin uninstall p1@mp --scope project --json exit=0
{"command":"uninstall","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","keptData":false,"message":"Successfully uninstalled plugin: p1 (scope: project)"}

081-snap-s5-after-uninstall-project
  $T/s5/alias/settings.json: {"enabledPlugins":{},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/s5/alias/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/s5/alias/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:56:26.790Z","lastUpdated":"2026-12-18T13:56:26.790Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/s5/alias/plugins/data: d . d ./p1-mp f ./p1-mp/marker

082-s5-list-3 | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude plugin list --json exit=0
[{"scope":"user","enabled":false,"projectEnabled":false,"projectPath":null}]

083-s5-uninstall-user | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude plugin uninstall p1@mp --scope user --json exit=0
{"command":"uninstall","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","keptData":false,"message":"Successfully uninstalled plugin: p1 (scope: user)"}

084-snap-s5-after-uninstall-user
  $T/s5/alias/settings.json: {"enabledPlugins":{},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/s5/alias/plugins/installed_plugins.json: {"version":2,"plugins":{}}
  $T/s5/alias/plugins/data: d .

085-s5-list-4 | $T/s5/proj | CLAUDE_CONFIG_DIR=$T/s5/alias | cmd: claude plugin list --json exit=0
[]

001-f1-mp-add | $T/f1/proj |  | cmd: claude plugin marketplace add $T/fixtures/mp --json exit=0
{"command":"marketplace-add","outcome":"ok","marketplace":"mp","message":"Successfully added marketplace: mp (declared in user settings)"}

002-f1-install-user | $T/f1/proj |  | cmd: claude plugin install p1@mp --scope user --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","message":"Successfully installed plugin: p1@mp (scope: user)"}

003-f1-list | $T/f1/proj |  | cmd: claude plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":false,"projectPath":null}]

004-f1-list-src-user | $T/f1/proj |  | cmd: claude --setting-sources user plugin list --json exit=0
[{"scope":"user","enabled":true,"projectEnabled":false,"projectPath":null}]

005-f1-list-src-project | $T/f1/proj |  | cmd: claude --setting-sources project plugin list --json exit=0
[{"scope":"user","enabled":false,"projectEnabled":false,"projectPath":null}]

006-f1-uninstall-project-no-record | $T/f1/proj |  | cmd: claude plugin uninstall p1@mp --scope project --json exit=1
{"command":"uninstall","outcome":"failed","plugin":"p1@mp","scope":"project","message":"Plugin \"p1@mp\" is installed in user scope, not project. Use --scope user to uninstall.","failureCode":"not_installed_at_scope","installedScope":"user"}
stderr: ✘ Failed to uninstall plugin "p1@mp": Plugin "p1@mp" is installed in user scope, not project. Use --scope user to uninstall.

007-f2-mp-add | $T/f2/proj |  | cmd: claude plugin marketplace add $T/fixtures/mp --json exit=0
{"command":"marketplace-add","outcome":"ok","marketplace":"mp","message":"Successfully added marketplace: mp (declared in user settings)"}

008-snap-f2-after-mp-add
  $T/f2/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}

009-f2-install-project | $T/f2/proj |  | cmd: claude plugin install p1@mp --scope project --json exit=1
{"command":"install","outcome":"failed","plugin":"p1@mp","scope":"project","message":"Failed to update settings: Failed to read raw settings from $T/f2/proj/.claude/settings.json: SymlinkWriteRefusedError: Refusing to write into symlinked directory: $T/f2/proj/.claude","failureCode":"settings_write_failed"}
stderr: ✘ Failed to install plugin "p1@mp": Failed to update settings: Failed to read raw settings from $T/f2/proj/.claude/settings.json: SymlinkWriteRefusedError: Refusing to write into symlinked directory: $T/f2/proj/.claude

010-snap-f2-after-install-project
  $T/f2/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/f2/home/.claude/plugins/installed_plugins.json: (absent)

011-f3-mp-add | $T/f3/home |  | cmd: claude plugin marketplace add $T/fixtures/mp --json exit=0
{"command":"marketplace-add","outcome":"ok","marketplace":"mp","message":"Successfully added marketplace: mp (declared in user settings)"}

012-f3-install-user | $T/f3/home |  | cmd: claude plugin install p1@mp --scope user --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"user","message":"Successfully installed plugin: p1@mp (scope: user)"}

013-f3-uninstall-project-no-record | $T/f3/home |  | cmd: claude plugin uninstall p1@mp --scope project --json exit=1
{"command":"uninstall","outcome":"failed","plugin":"p1@mp","scope":"project","message":"Plugin \"p1@mp\" is installed in user scope, not project. Use --scope user to uninstall.","failureCode":"not_installed_at_scope","installedScope":"user"}
stderr: ✘ Failed to uninstall plugin "p1@mp": Plugin "p1@mp" is installed in user scope, not project. Use --scope user to uninstall.

014-snap-f3-after-uninstall-project
  $T/f3/home/.claude/settings.json: {"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}},"enabledPlugins":{"p1@mp":true}}
  $T/f3/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/f3/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:59:26.763Z","lastUpdated":"2026-12-18T13:59:26.763Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}
  $T/f3/home/.claude/plugins/data: d . d ./p1-mp f ./p1-mp/marker

015-f3-disable-project | $T/f3/home |  | cmd: claude plugin disable p1@mp --scope project --json exit=0
{"command":"disable","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","message":"Successfully disabled plugin: p1 (scope: project)"}

016-snap-f3-after-disable-project
  $T/f3/home/.claude/settings.json: {"enabledPlugins":{"p1@mp":false},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}

017-f3-list-elsewhere | $T/f3/elsewhere |  | cmd: claude plugin list --json exit=0
[{"scope":"user","enabled":false,"projectEnabled":false,"projectPath":null}]

018-f3-enable-project | $T/f3/home |  | cmd: claude plugin enable p1@mp --scope project --json exit=0
{"command":"enable","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"project","message":"Successfully enabled plugin: p1 (scope: project)"}

019-snap-f3-after-enable-project
  $T/f3/home/.claude/settings.json: {"enabledPlugins":{"p1@mp":true},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}

020-f3-install-local | $T/f3/home |  | cmd: claude plugin install p1@mp --scope local --json exit=0
{"command":"install","outcome":"ok","plugin":"p1@mp","pluginId":"p1@mp","scope":"local","message":"Successfully installed plugin: p1@mp (scope: local)"}

021-snap-f3-after-install-local
  $T/f3/home/.claude/settings.json: {"enabledPlugins":{"p1@mp":true},"extraKnownMarketplaces":{"mp":{"source":{"source":"directory","path":"$T/fixtures/mp"}}}}
  $T/f3/home/.claude/settings.local.json: {"enabledPlugins":{"p1@mp":true}}
  $T/f3/home/.claude/plugins/installed_plugins.json: {"version":2,"plugins":{"p1@mp":[{"scope":"user","installPath":"$T/f3/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:59:26.763Z","lastUpdated":"2026-12-18T13:59:26.763Z","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}},{"scope":"local","installPath":"$T/f3/home/.claude/plugins/cache/mp/p1/1.0.0","version":"1.0.0","installedAt":"2026-12-18T13:59:27.827Z","lastUpdated":"2026-12-18T13:59:27.827Z","projectPath":"$T/f3/home","entryDeclarations":{"strict":true,"relativeSource":"./plugins/p1"}}]}}

022-f3-doctor | $T/f3/home |  | cmd: claude doctor exit=0
Claude Code doctor
Running: package-manager (2.1.352)
Commit: 123a529f7471
Platform: linux-x64
Package manager: homebrew
Path: /home/linuxbrew/.linuxbrew/Caskroom/claude-code@latest/2.1.352/claude
Config install method: unknown
Search: OK (bundled)

M-series skill counts (MARKER-SKILL occurrences in first POST /v1/messages body):
bodies-m1-control:  1 MARKER-SKILL-user;
bodies-m2-home:  1 MARKER-SKILL-user;
bodies-m3-configdir:  1 MARKER-SKILL-cfg;
bodies-m4-symlink:  1 MARKER-SKILL-user;
bodies-m5-control-both:  1 MARKER-SKILL-proj; 1 MARKER-SKILL-user;
```
