---
phase: quick-261231-cx6
plan: "01"
requirements-completed: [PAGT-07]
---

# Remove the extension agent flag

The maintainer declined the startup option under D-CPL16-01. Commit `f6252378f` removes its registration, lookup, launch fixtures and override example. Enabled plugins still select the main agent. The last default in the loaded records wins. There is no per-session override. A missing choice silently leaves the ordinary Pi session active. The general hook identity gap remains open.

## Checks

On Node v26.15.1, the strict mock first failed on the old flag registration. The three owner modules then passed all 143 tests. The real Pi help comparison retained `--agent-dir` and removed the extension flag. The preflight and commit hooks passed. The serialized profile commands in the plan passed 243 adapter and 16 built-in scenarios. The first full run hit a busy background agent. Its integration test passed in isolation. The unchanged clean commit passed serialized `TEST_CONCURRENCY=8 npm run check` with exit 0, including all 595 coverage records and 4,933 scenarios. See [the acceptance evidence](../../phases/16-output-styles-and-the-main-agent/16-UAT.md).

## Threat Flags

Removing the flag leaves no per-launch way to bypass a plugin that selects a different model or limits tools. Existing trust, enablement and dispatch checks still apply.
