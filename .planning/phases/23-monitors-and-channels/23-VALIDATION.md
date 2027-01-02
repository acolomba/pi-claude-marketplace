# Validation

Node v26.15.1 on Linux. The full check ran on 60c94c3e8fee08b772a45ec2605eedfaf81dc97d with only planning Markdown outside the commit.

| Check | Result |
| --- | --- |
| Isolated ee9513fdc with the new scenarios | All ten failed because the original code refused the component. |
| Adapter monitor lifecycle | Six scenarios passed with 85 steps. |
| Adapter channel delivery | Three scenarios passed with 44 steps. |
| Built-in channel tools | One scenario passed with 17 steps. |
| Offline Pi | Incoming messages worked with the adapter loaded first or last. See 23-RESEARCH.md for client trials. |
| Commit hooks | Passed after a cold lint run with a larger heap and a test fixture rename. |
| Serialized npm run check | Exit 0. The combined gate passed with 652 direct coverage records. |
| Full adapter profile | Seed 114073. 5,475 passed. Five Windows hook cases in features/hook/shells.feature skipped on Linux. |
| Full built-in profile | Seed 687229. All 400 passed. |

The local logs are tmp/commit5.log, tmp/full.log, tmp/monitor-before.log and tmp/channel-check.log. The two profiles used the shared Cucumber lock. PMCP-03 remains deferred. Integration stays on hold.
