---
phase: 06
slug: hook-matching-and-sources
status: complete
nyquist_compliant: true
wave_0_complete: true
---
# Validation strategy

Use the existing isolated Pi harness, scripted model and recording hooks. Run a failing scenario before each behavior change and owner tests after each edit. Check the adapter and builtin profiles for MCP. Verify source exceptions with diagnostics and recorded runs. Require direct coverage for each pair, check:parity, check:merge and both complete Cucumber profiles before signoff.

## Results after maintainer review

The verified build inputs are commit 47182c75e09dbbb40bf87a7a7a6cc59bbd5cb324 on Node v26.15.1. Both commands ran on the clean checkout and exited 0 on December 31, 2026 UTC. Together they cover the full check.

| Command | Result |
| --- | --- |
| `TEST_CONCURRENCY=6 timeout 2400 npm run check:merge` | Static checks including parity, unpaired tests, integration and direct coverage passed. The merged LCOV file has 573 records. |
| `npm run test:cucumber` | Under the shared scheduling lock, adapter seed 653445 passed all 4,531 scenarios and 61,807 steps. Built-in seed 135525 passed all 360 scenarios and 5,158 steps. No retries or skipped steps. |

Commit 04492436b passed both commit hooks after correcting type and lint findings. The first complete adapter run found a stale SendMessage fixture that expected the native id. Commit 47182c75e keeps `id` in the scripted call and expects `to` in the hook input. The isolated case passed all 14 steps before the full rerun.

## Task coverage

| Plan | Requirements | Automated evidence |
| --- | --- | --- |
| 06-01 | PHRN-01 | Hook configuration, MCP names and condition tests distinguish missing, blank and invalid rules. |
| 06-02 | PHRN-02 | Equivalent tools, agent tools, rewrite identity and tool use cover the selected operation and hook payload. |
| 06-03 | PHRN-10 | Disable-all-hooks examples and configuration tests cover precedence, trust, reload and restoration. |
| 06-04 | PHRN-03, PHRN-04 | Hook source, matcher and event tests cover partial consent, mixed tools, malformed siblings and default versus named files. |

## Signoff

Every plan has automated coverage. No manual-only checks remain. The maintainer confirmed D-CPL6-01 and D-CPL6-02 before implementation and D-CPL6-03 through D-CPL6-06 during review. The follow-up security audit verified all nine controls.
