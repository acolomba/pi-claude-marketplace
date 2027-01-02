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

## Third verified checkpoint

Marbles, features/gaps18, 38fd4fe35b35513925f56870680cf9db579917b9. The commit hook passed. On Node 24.15.0 with NODE_OPTIONS=--max-old-space-size=8192, the full npm run check under the shared lock exited 0. The merge checks and 648 direct coverage records passed. The adapter suite (seed 543013) passed 5,489 and skipped five. The builtin suite (seed 160285) passed 399. See tmp/full9.log. The working tree was clean when the verified-head marker was written.

The locked focused run in tmp/focus8.log passed 245 scenarios across the agent, foreground child and skill limit features. The linked child created out.txt without the rule handoff and was refused with it (tmp/child6-before.log and tmp/child6-after.log). The MCP regression run reproduced four failures. The corrected implementation passed all 88 adapter scenarios for skill and command limits (tmp/green-mcp9.log). The earlier local implicit Stop retry probe passed 16 steps under seed 135870 (tmp/implicit-retry4.log).

The approved follow-ups leave all five requirements open. Phase 13 has not landed in this tree. No integration marker was written.

## Phase 13 merge

The two parents of dda4bf29329f1280be641b0aeb11263472a81cea are the verified Phase 15 tree 0a36ddb2 and origin/main e264e2ab6. Dependency refresh added unpdf 3.1.1 from the merged lock file. Commit hooks, the locked merge check and the locked full check passed on Node 24.15.0 with NODE_OPTIONS=--max-old-space-size=8192. The full run recorded 673 direct coverage records, 5,567 adapter scenarios passed and five skipped (seed 302997), and all 402 builtin scenarios passed (seed 231769). See tmp/full429.log. The clean verified marker was updated.

## Worktree regression

On clean 809a54d5fade300ca236db952d5b739ed526a607, the serialized npm run check exited 0 with 673 direct coverage records. The adapter profile passed 5,568 scenarios with five skipped (seed 132171). The builtin profile passed all 402 (seed 739386). See tmp/full10.log. The focused WorktreeCreate and linked child run passed six scenarios (seed 754639). The new child scenario checks that an explicit worktree call retains the saved parent's rule even after a hook changes the working directory. It does not establish a default for agent frontmatter. The clean verification marker was updated. Integration readiness is pending the maintainer's isolation decision.

## Approved worktree default

The maintainer approved D-CPL15-02 after the explicit worktree regression. The new hook and native fallback scenarios and the updated warning scenario failed before implementation (tmp/isolation15-red.log) and passed afterward (tmp/isolation15-green.log). Focused runs passed all 203 adapter and 16 builtin scenarios. Independent review found no actionable defects. The commit gate caught a tool event type error. After narrowing the event, type checking and the commit gate passed.

On clean 857532a14eaaec9aafe698d8721883e4770da0bb the serialized npm run check exited 0 on Node 24.15.0 with 673 direct coverage records (tmp/full11.log). The adapter profile passed 5,570 scenarios with five skipped (seed 208396). All 402 builtin scenarios passed (seed 579129). The verified marker was updated. This validates the agreed direct local behavior. The ledger keeps PAGT-08 and the other deferred requirements open.

## Parameter checks

The local Claude Code trial is in 15-RESEARCH.md. Five new denial cases failed on the previous implementation. Direct coverage for start-limits.ts passed after the change. The test harness originally collapsed the new refusal text to a generic error (seed 708992). After teaching its result projection to preserve these two refusal formats, both parameter scenarios failed on 857532a1 (seed 474297) and the eight focused scenarios passed with the change (seed 340216). See tmp/before12.log and tmp/after12.log.

The verification review found stale upgrade and warning guidance. The guide now names a plugin update or reinstall with --keep-data, then reload, and warns that either replaces local edits. An already-enabled installation is a steady state for apply.

## Combined gate after IN-12

On clean 7ffd533953b49ef113073f6b0257b4e3ff7e30e9, the first locked npm run check had one adapter failure (seed 133423). In features/plugin/tui/configure.feature:500 the browser still showed Checking configuration when the test expected Installing app. All 12 scenarios in the file passed under seed 992237. No code or tests changed between runs.

The complete locked retry exited 0 on Node 24.15.0 with 673 direct coverage records (tmp/full12retry.log). Adapter passed 5,572 scenarios with five skips (seed 17005). Builtin passed 402 (seed 385338). The verified marker was updated. Independent review confirmed the explicit parameter cases and upgrade correction. The guide and ledger now describe the workflow visibility limit.

## Group 10 native ordering

The existing command and the built-in read each allowed the later write in a parallel batch (tmp/fm10red.log, seed 222724). After registering the extension command with Pi's sequential mode, the locked adapter run passed 169 scenarios and 2,511 steps (tmp/fm10focused.log, seed 84854). The command regression asserts ordered tool results and file absence. Temporary controls in tmp/fm10.feature confirmed that an unknown command leaves the write allowed, an ordinary parallel skill read still permits the write, and an independently sequential batch lets the skill deny the write. FM-02 stays open.

On clean 8a41c4ec53d1af6b87df27bf5cc2e69a6521a519 the serialized npm run check on Node 24.15.0 exited 0 (tmp/fm10full.log). The gate recorded 673 direct coverage records. Adapter passed 5,573 scenarios with five skipped (seed 467195). Builtin passed 402 (seed 268641). The clean verified marker was updated. Independent review found no integration blocker for the agreed work. Broader parity requirements remain open.
