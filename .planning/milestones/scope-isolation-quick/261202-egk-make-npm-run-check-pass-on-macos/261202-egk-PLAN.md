---
quick_id: 261202-egk
description: Make npm run check pass on macOS
date: 2026-12-02
mode: quick
phase: quick-261202-egk
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - features/lib/process-table.ts
  - features/lib/subagent-hook-session.ts
  - features/lib/real-subagent-child.ts
  - features/lib/pi-rpc.ts
  - features/lib/pi-tui.ts
  - features/lib/pi-tui-pty.py
  - features/lib/mcp-implementation.ts
  - features/support/world.ts
  - features/support/pi-process.ts
  - features/step_definitions/hook/session.steps.ts
  - features/step_definitions/plugin/picker.steps.ts
  - features/hook/async.feature
  - features/plugin/browse.feature
  - test/integration/subagent-hook-ownership.test.ts
  - test/architecture/hermetic-git-environment.test.ts
  - test/bridges/hooks/dispatch-exec.test.ts
  - test/bridges/hooks/async-rewake/registry.test.ts
  - test/bridges/commands/stage.test.ts
  - test/orchestrators/plugin/clone-cache.test.ts
  - test/orchestrators/plugin/uninstall.test.ts
  - test/platform/git-test-repository.ts
  - .agents/skills/cucumber/rules/features.md
  - .agents/skills/cucumber/rules/world-and-stand-ins.md
  - CHANGELOG.md
autonomous: true
requirements: [NFR-6]
---

<objective>
`npm run check` exits 0 on macOS, and it proves on Linux what it proved before.
No production file changes: every macOS failure at `main` `87c4f0a3c` is a test
or harness assumption about Linux, not a product bug.
</objective>

<findings>
1. The harness read `/proc/<pid>/environ` to find a fixture's processes and a
   hook's dispatch marker. macOS has no `/proc`, and `ps -E` shows the
   environment of a process only when its program is not a system binary, so
   it hides the environment of a `/bin/sh` hook script.
2. The extension stops a live hook process of an earlier load only on Linux
   (D-62-05, D-BG-207, `docs/hooks-compatibility.md`). Seven scenarios of
   `features/hook/async.feature` and one integration case state that stop.
3. macOS adds `__CF_USER_TEXT_ENCODING` to a process whose environment has
   none, so a hook child holds one variable the bridge did not pass.
4. The child-journal recovery cases of the registry test read the real
   platform, so the Linux path had no coverage on macOS.
5. The fallback description of a command is cut at 100 characters, and the
   macOS temporary folder made one test's first body line longer.
6. The picker cuts a row at the 120-column terminal edge, and a row with a
   macOS sandbox path is longer.
7. pi-mcp-adapter reads OAuth credentials from the macOS keychain, which the
   system finds under the home folder, so the read fails under a sandbox home.
</findings>

<tasks>

<task type="auto">
  <name>Task 1: read processes without /proc off Linux</name>
  <files>features/lib/process-table.ts, features/lib/subagent-hook-session.ts, features/lib/real-subagent-child.ts</files>
  <action>Add the `ps` reads. Off Linux, take a hook's dispatch from the journal row of its process group, and count a fixture process by the home in its shown environment or command line. Keep the Linux branches as they are.</action>
  <verify>`features/plugin/subagent-child.feature` and `features/agent/frontmatter.feature` pass on macOS under the adapter profile.</verify>
</task>

<task type="auto">
  <name>Task 2: run the Linux-only stops only on Linux</name>
  <files>features/step_definitions/hook/session.steps.ts, features/hook/async.feature, test/integration/subagent-hook-ownership.test.ts</files>
  <action>Add a first `Given` that names Linux and skips the scenario elsewhere, and use it in the seven scenarios. Skip the integration case off Linux with the reason.</action>
  <verify>`features/hook/async.feature` reports seven skipped scenarios and no failure on macOS; `npm run check:features` passes.</verify>
</task>

<task type="auto">
  <name>Task 3: make the unit tests independent of the host system</name>
  <files>test/bridges/hooks/dispatch-exec.test.ts, test/bridges/hooks/async-rewake/registry.test.ts, test/bridges/commands/stage.test.ts</files>
  <action>Keep the runner's `__CF_USER_TEXT_ENCODING` in the hook child's allowlist. Pin the platform to Linux in the recovery cases that inject every probe. Give the malformed command a first body line with no path.</action>
  <verify>Each pair reaches 100% direct coverage on macOS.</verify>
</task>

<task type="auto">
  <name>Task 4: picker width and adapter credential store</name>
  <files>features/lib/pi-tui.ts, features/lib/pi-tui-pty.py, features/support/world.ts, features/step_definitions/plugin/picker.steps.ts, features/plugin/browse.feature, features/lib/pi-rpc.ts, features/lib/mcp-implementation.ts, test/architecture/hermetic-git-environment.test.ts</files>
  <action>Let a TUI session state its terminal width, and open the picker of the path-row scenario 240 columns wide. On macOS give a profile Pi that loads pi-mcp-adapter the adapter's in-memory credential store.</action>
  <verify>`features/plugin/browse.feature`, `features/mcp-server/configuration.feature:253`, and `features/mcp-server/options.feature:335` pass on macOS.</verify>
</task>

<task type="auto">
  <name>Task 5: record and gate</name>
  <files>.agents/skills/cucumber/rules/features.md, .agents/skills/cucumber/rules/world-and-stand-ins.md, CHANGELOG.md</files>
  <action>Document the system rules in the cucumber skill and add an `Internal:` entry under `[Unreleased]`.</action>
  <verify>`npm run check` exits 0 on macOS.</verify>
</task>

</tasks>

<threat_model>
No production code, no new network use, and no new write outside a test
sandbox. The harness runs `/bin/ps` with a fixed argument list. On macOS the
adapter's in-memory credential store holds nothing and lives only in a test
Pi.
</threat_model>
