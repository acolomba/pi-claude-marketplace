---
phase: 06
slug: hook-matching-and-sources
status: complete
nyquist_compliant: true
wave_0_complete: true
---
# Validation strategy

Use the existing isolated Pi harness, scripted model and recording hooks. Run a failing scenario before each behavior change and owner tests after each edit. Check the adapter and builtin profiles for MCP. Verify source exceptions with diagnostics and recorded runs. Require direct coverage for each pair, check:parity, check:merge and both complete Cucumber profiles before signoff.

## Results

The final build inputs are commit da0ba9ae39bbc0979cae094c486ffb2f5bb5c97d on Node v26.15.1. The only pending edits are planning Markdown. All three commands below exited 0 on December 30, 2026. Together they cover the full check.

| Command | Result |
| --- | --- |
| `TEST_CONCURRENCY=6 timeout 2400 npm run check:merge` | Static checks including parity, unpaired tests, integration and all direct coverage passed. The merged LCOV file has 572 records. |
| `npm run test:cucumber:profile -- --profile builtin --parallel 5` | Seed 800760 passed all 360 scenarios and 5,158 steps. |
| `npm run test:cucumber:profile -- --profile adapter` | Seed 289383 passed all 4,528 scenarios and 61,769 steps with default workers and no retries. |

## Task coverage

| Plan | Requirements | Automated evidence |
| --- | --- | --- |
| 06-01 | PHRN-01 | Hook configuration, MCP names and condition tests distinguish missing, blank and invalid rules. |
| 06-02 | PHRN-02 | Equivalent tools, agent tools, rewrite identity and tool use cover the selected operation and hook payload. |
| 06-03 | PHRN-10 | Disable-all-hooks examples and configuration tests cover precedence, trust, reload and restoration. |
| 06-04 | PHRN-03, PHRN-04 | Hook source, matcher and event tests cover partial consent, mixed tools, malformed siblings and default versus named files. |

Earlier built-in runs exposed two obsolete hook names in tool-use.feature. Commit da0ba9ae3 corrects both while preserving the scripted Pi call. Earlier adapter runs under heavy concurrent load missed a child stop, a hook start or a background Git request. All three cases passed together with one worker and all passed in the final full adapter run under the shared scheduling lock. No deadline or assertion was relaxed.

## Signoff

Every plan has automated coverage. No manual-only checks remain. The user confirmed the two source and consent decisions. The separate review notes preserve questions about interpretation for the pre-merge review.
