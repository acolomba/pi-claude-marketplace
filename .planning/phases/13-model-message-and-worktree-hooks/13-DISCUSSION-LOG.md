# Discussion log

The maintainer authorized parallel independent trials before Phase 12 and requested review one group at a time. The first question concerns persisted model defaults. See the model trial for the separate session and settings results. Decisions remain open until reviewed.

## Group 1 approved

The maintainer approved session rollback and a visible refusal. Pi may already have saved a new default. Document that exception and leave Pi and its settings alone. The trial shows why substituting the old session model for the old default would be wrong.

## Group 2 approved

The maintainer chose to skip MessageDisplay after reviewing the trial. Pi's synchronous transformer cannot guarantee display-only replacement in the correct block before the first paint. Print bypasses it. D-CPL13-02 records the decision. Leave the implementation unchecked and preserve original messages.

## Group 3 approved

Defer workflow children and investigate directory selection in pi-subagents. See [WFWORKTREE-01](../../BACKLOG.md#wfworktree-01-investigate-per-child-workflow-directories-in-pi-subagents). Keep direct subagent support. No companion changes or external submissions.
