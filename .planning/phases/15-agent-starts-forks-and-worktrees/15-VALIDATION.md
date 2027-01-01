---
nyquist_compliant: false
---

# Validation in progress

FK-05 requires a failing then passing scripted skill scenario with a real companion, owner tests for enabled and disabled values, and the affected fork features. Run all Cucumber commands and full checks under the shared Marbles lock. Require commit hooks, focused checks and a full check before a verified head. Check every remaining ledger row separately before phase verification.

## First verified checkpoint

Marbles, features/gaps18, 28a63f96831cee0e50abe12f1165d1f5a9daef41. The commit hook passed. The combined focused adapter run passed 160 scenarios and the builtin run passed 10. All three linked-path scenarios passed independently after reproducing their failures. The reviewed MCP pair passed all 177 cases with direct coverage.

The locked npm run check on Node 26.13.1 exposed an unrelated path-dependent EISDIR assertion in test/orchestrators/marketplace/update.test.ts. The same case passed unchanged on the CI major, Node 24.15.0. The first Node 24 check exhausted the default ESLint worker heap. With NODE_OPTIONS=--max-old-space-size=8192 the full locked npm run check exited 0, including the merge check and 644 direct coverage records. Adapter seed 675616 passed 5475 with five skips. Builtin seed 961511 passed 399. The tree was clean when the verified-head marker was written. The remaining requirements stay open.

## Second verified checkpoint

Marbles, features/gaps18, d34825747392650b5faaccda377006952d5f095d. The commit hook passed for the Bash and MCP changes. The full npm run check under the shared lock exited 0 on Node 24.15.0 with NODE_OPTIONS=--max-old-space-size=8192. Static checks, integration tests and 645 direct coverage records passed. The adapter run (seed 127238) passed 5,479 scenarios and skipped five. The builtin run (seed 267667) passed all 399 scenarios. See tmp/full5.log. The tree was clean when the verified-head marker was written. All five requirements remain open.
