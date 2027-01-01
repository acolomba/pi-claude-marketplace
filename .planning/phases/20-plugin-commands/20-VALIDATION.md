# Validation strategy

Node v26.15.1 on features/gaps13. Verify the four plans together, since they share the router, argument completion and dispatch. The pre-commit hook checks staged pairs. Run the full gate under the shared lock on the committed tree.

| Requirement | Evidence to check |
| --- | --- |
| PCMD-01 | install-source, install and install-options, including conflicting names and user versus project sources |
| PCMD-02 | json, list, list-filters and notification transport tests |
| PCMD-03 | disable, browse, errors, help and the decision on usage counts |
| PCMD-04 | Maintainer decision on author commands |
| PCMD-05 | Maintainer decision on reload |
| PCMD-06 | autoapply and background-update, Git and hosted catalog cancellation tests |
| PCMD-07 | enable, disable, apply, list and discovery tests |

The command changes reach more than ten feature files. The focused selection covers the commands above. The full checkpoint covers the other commands, component loaders, and the second MCP profile.
