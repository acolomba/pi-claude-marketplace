# Hook review corrections

Resolved in 90832d772 before the integrated commit.

- CR-01. The adapter decodes a rewrite against the original Pi tool and checks the resulting operation before changing input. The two scenarios in features/hook/rewrite-identity.feature preserve the original listing and read. Eight owner cases initially failed.
- CR-02. A renamed operation compares only its verified name. The original correction retained the Read alias for staged reads. D-CPL6-05 supersedes that choice. The negative TaskStop expression and foreign Workflow unit cases now pass. The native subagent_stop hook recorded an extra message before the fix and none afterward.
- WR-01. The map and routing entry contracts now distinguish an absent condition from a condition that never fires.
- The first commit attempt failed lint and Fallow. The declarations now precede their uses, the exported signatures expose no private types, and Fallow reports no new issues.

## Maintainer review

Commit 04492436b records D-CPL6-03 through D-CPL6-06. Three exact Cron matchers required no consent before the change, and the CronList regex could intercept a workflow schedule. All four regression cases now pass. The staged skill scenario reproduced duplicate Read matches. The TaskStop scenario reproduced the native ids field and now proves both the task_id input and the rewritten target. The focused runs passed 22 adapter scenarios and three built-in scenarios.
