---
phase: "09"
slug: stop-batch-and-permission-hooks
status: reviewed
asvs_level: 1
created: "2027-01-01"
---

# Hook trust boundaries

- A permission hook can answer only the extension’s own question. It receives the translated call without a tool ID. An unusable replacement blocks the call so that the original arguments cannot run on a grant for different input. Other extensions and adapter approvals keep their checks.
- The adapter's broker lacks a pending-dialog indicator. A broker request alone gives a plugin no permission decision and reveals no additional call arguments.
- An unanswered terminal confirmation can send the installed notification hook a generic message. A key resets its timer. A stale generation or cancelled session drops the notice.
- A deferred headless call does not execute. No pending arguments or permission grants persist. A later call runs its own checks.
- Interrupt handlers can observe a main session’s stop but cannot wake it through the async registry. Another extension's abort can look like an external user stop.
- A foreground agent check retains the caller's tool limits. A checking agent cannot recursively ask for another agent check. Background agent checks and denial attribution remain limited by pi-subagents.
- A slow child check runs before the final boundary and may already have had side effects if a later handler changes the answer. The extension applies feedback only at settlement.
