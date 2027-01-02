---
phase: 13-model-message-and-worktree-hooks
status: verified
---

# Validation on Marbles

Use the real Pi adapter with installed plugin fixtures for these observations. Run every profile and full check under the shared full-cucumber.lock.

| Event | Feature under features/hook | Observable result |
| --- | --- | --- |
| PermissionRequest | permission-requests.feature | A skill can decide a request after activation. |
| Interrupt | interrupt.feature and permission-requests.feature | The active skill sees interruption. A command without a deadline stops at 30 seconds. |
| PostToolBatch | post-tool-batch.feature | The active skill observes the completed tool batch. |
| FileChanged | file-events.feature | A skill sees file changes without plugin data. |
| InstructionsLoaded | file-events.feature | Compaction loads instructions after skill activation. |
| PreSkillShellCommand | skill-shell.feature | The skill sees shell expansion on its next invocation. |
| PreModelSwitch | model-switch.feature | RPC cannot confirm a change. The same guard checks the retry. Check the default deadline and model on the next request. |
| WorktreeCreate | worktree-create.feature | An inaccessible path stops a local launch. Only the failed one-time creator runs again. Its folder wins on retry. |

The message trial records the display gap. The model trial separates the live model from the saved default. The worktree and dynamic trials cover the companion limits. See the plan summaries and final verification for results.
