---
nyquist_compliant: false
---

# Validation strategy

Node v26.15.1 on features/gaps13. Verify the four plans together, since they share the router, argument completion and dispatch. The pre-commit hook checks staged pairs. Run the full gate under the shared lock on the committed tree.

| Requirement | Evidence to check |
| --- | --- |
| PCMD-01 | install, install-options and unchanged qualified install handlers |
| PCMD-02 | usage-errors and existing Pi notification transport tests. PLUGINJSON-01 tracks further work. |
| PCMD-03 | disable, list-filters, usage-errors and help. Decisions exclude stats, manage and errors. PLUGINSIZE-01 tracks disk usage. |
| PCMD-04 | D-CPL20-04 declines all three author commands and the validation flags. |
| PCMD-05 | D-CPL20-05 keeps explicit `/reload` and `Reload now`. See features/plugin/reload.feature and features/plugin/tui/update.feature. |
| PCMD-06 | autoapply and background-update, Git and hosted catalog cancellation tests |
| PCMD-07 | enable, disable, apply, list and discovery tests |

## Final review results on 2027-01-01

The maintainer resolved all nine decisions. This run supersedes the earlier results for the removed install forms, output flags and views. The commit hook and parity checks passed. On clean 6f9e41d603dd258802070cdfa5470eaf78bd2ca9 with Node v26.15.1, the focused adapter run passed 347 scenarios (368477). The serialized `npm run check` exited 0. Direct coverage produced 633 records. The adapter passed 5,441 scenarios with five Windows skips (633252). Builtin passed all 399 (569232). See tmp/trim-cucumber.log and tmp/full7.log. Only planning Markdown changed after this run.

## Earlier runs before final maintainer review

The commit hook passed for 1b5781ade, 41f01f48f and 11129285d. All Cucumber runs and full checks held the shared lock. Node v26.15.1 used the CI heap setting of 6144 MiB after an uncached ESLint worker reached the default heap limit.

- The focused adapter run passed 279 of 280 scenarios. A rule background had already started Pi before the deadline scenario could set the environment. The follow-up run exposed that background, interpolation of literal braces in JSON and an omitted marketplace header. Moving the scenario outside the rule and correcting the expected output brought the affected 17 scenarios to green (seed 760202).
- The three project visibility cases passed (seed 449892), as did both layer checks (510757) and the local dependency case (923838).
- The first full run reached the adapter profile. Four help rows and a completion expectation failed. After adding the missing help rows and suppressing incompatible flags, all 78 terminal checks passed (707523).
- At clean 11129285de9ce0b39f8c8b90bb97d544096e083f, npm run check exited 0. It ran check:merge, including parity and 636 direct coverage records, followed by both behavioral profiles. Adapter passed 5,462 scenarios and skipped five Windows hook scenarios on Linux (154890). Builtin passed all 399 (770085). See tmp/full3.log.

Passing build checks do not resolve the outstanding compatibility decisions. The ledger keeps their requirement references until maintainer review.

## Verification follow-up

At 11129285d the verifier found two JSON refusal gaps. Each new scenario failed on the original code. The corrected handlers passed all 195 JSON and usage-error scenarios (seed 616529), both affected direct coverage pairs and the commit hook for b50b6cfb3.

The final serialized npm run check exited 0 on clean e471ce8f221082adce8946c08704c39958b65ae3, Node v26.15.1. The merge gate passed with 636 direct coverage records. The adapter profile passed 5,464 scenarios, including both JSON refusal cases, and skipped the five Windows hook scenarios on Linux (seed 291860). The builtin profile passed all 399 (seed 579547). See tmp/full4.log. The remaining work is maintainer review of the compatibility limits.

## Author command decision

The maintainer declined init, validate and tag under D-CPL20-04. The commit and parity hooks passed. At clean c3199926e7d1efd514fa8e38e8206f507e7565f1, Node v26.15.1, the serialized npm run check exited 0 with 636 coverage records. Adapter passed 5,464 scenarios and skipped five Windows cases (641156). Builtin passed 399 (159967). See tmp/full5.log.

## Reload and skill usage decisions

The maintainer chose explicit reload under D-CPL20-05 and declined stats and all usage counters under D-CPL20-03. The commit and parity checks passed on 4fe78d386 and 03311f508. On clean 03311f5083f752ef4594fe3dd6446cf27f58fea0 with Node v26.15.1, the serialized npm run check exited 0. Direct coverage produced 636 records. Adapter passed 5,464 scenarios and skipped five Windows cases (393470). Builtin passed all 399 (525276). See tmp/full6.log.
