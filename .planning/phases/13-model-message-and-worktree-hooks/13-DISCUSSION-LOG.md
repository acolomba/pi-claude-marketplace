# Discussion log

The maintainer authorized parallel independent trials before Phase 12 and requested review one group at a time. The first question concerns persisted model defaults. See the model trial for the separate session and settings results. Decisions remain open until reviewed.

## Group 1 approved

The maintainer approved session rollback and a visible refusal. Pi may already have saved a new default. Document that exception and leave Pi and its settings alone. The trial shows why substituting the old session model for the old default would be wrong.

## Group 2 approved

The maintainer chose to skip MessageDisplay after reviewing the trial. Pi's synchronous transformer cannot guarantee display-only replacement in the correct block before the first paint. Print bypasses it. D-CPL13-02 records the decision. Leave the implementation unchecked and preserve original messages.

## Group 3 approved

Defer workflow children and investigate directory selection in pi-subagents. See [WFWORKTREE-01](../../BACKLOG.md#wfworktree-01-investigate-per-child-workflow-directories-in-pi-subagents). Keep direct subagent support. No companion changes or external submissions.

## Group 4 approved

When several synchronous creators succeed, use the first directory in registration order. A failed or invalid answer still stops the launch. D-CPL13-04 records why completion order should not matter.

## Group 5 approved

Keep direct worktree replacement limited to verified local plugin agents without a machine pin. D-CPL13-05 protects placement and identity across the change of directory. The companion handles other requests.

## Integration and open review

Phase 12 landed at ac13e4816. The shared registrations now include all eight new events on active skills. Notification remains excluded under D-RG10-03.

Two candidate choices still need review. Keeping synchronous creators armed together preserves the first directory on retry but can repeat side effects. Spending a successful sibling immediately avoids that repetition and can change which directory wins. An explicit options.baseRef currently stays with pi-subagents because the hook cannot honor the revision. A visible refusal would stop the launch instead.
