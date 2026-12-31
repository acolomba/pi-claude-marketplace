---
phase: 19
slug: plugin-options
status: validated
nyquist_compliant: true
wave_0_complete: true
---

# Plugin options validation

The first three terminal scenarios failed before the implementation. The focused rerun passed all five terminal scenarios and JSON help (98 steps). All 54 configure scenarios passed.

| Plan | Requirement | Regression checks |
| --- | --- | --- |
| 19-01 | POPT-01, POPT-02 | The 18 option-form tests exercise keys, masked paste, previously saved secrets, required fields, empty text, untouched values and Escape. |
| 19-02 | POPT-01, POPT-02 | The edit-options, option-edit and option-save pairs cover lifecycle prompts, ownership, sensitivity changes and cancellation. The configure, install-options and secrets scenarios check the saved files. |
| 19-03 | POPT-01, POPT-02 | The picker, routing, completion and redaction tests cover browser access and config as an alias. |
| 19-04 | POPT-01, POPT-02 | features/plugin/option-form.feature drives a terminal. features/mcp-server/saved-options.feature exercises the consumer. The parity gate checks the ledger. |

## Initial phase gates

Node v26.15.1, clean implementation commit `6c496195bf4742e52decea0ca0f31f64b918e3e7`, 2026-12-30 UTC. The combined tree contains all four plans. The two commands together cover the full check under the local verification rules.

- `TEST_CONCURRENCY=4 timeout 2400 npm run check:merge` exited 0 at 14:21:49. Static checks, unit and integration tests and direct coverage passed. The merged LCOV contains 574 records.
- `npm run test:cucumber` exited 0 at 15:04:58. The adapter profile passed 4,518 scenarios and 61,646 steps with seed 177232. The built-in profile passed 359 scenarios and 5,144 steps with seed 845907. Both passed all 32 hooks.

Only planning Markdown changed after the implementation commit. No build input changed.

## Follow-up validation

| Plan | Requirement | Regression checks |
| --- | --- | --- |
| 19-05 | POPT-01 | features/plugin/browse-fixed-choice.feature distinguishes a command hook from an HTTP hook. The HTTP example failed before the fix. The 21 browser scenarios passed 276 steps. The operations pair checks the whole saved record after install, disable and reinstall. |
| 19-06 | POPT-01, POPT-02 | features/plugin/option-form.feature reproduced a lost line on resize. The final six scenarios passed 107 steps. The paired tests check wrapping, paging, current height, control removal and masking. |

Clean commit `5d994c0c4f3e9fe2dc028459ca13627d30d45c2a`, Node v26.15.1, 2026-12-30 UTC. The first combined check failed on three whole-record expectations at `44ea5e7ec`. The test correction passed its commit hook.

- `TEST_CONCURRENCY=6 timeout 2400 npm run check:merge` exited 0 at 16:51:42. All static checks, unpaired tests, integration tests and direct coverage passed. The merged LCOV contains 574 records.
- Two adapter attempts on that commit failed. Seven failures in the first run passed on focused retry. Three failed in the second run. The MCP setup timeout cleared on retry. Two reload scenarios still read a startup warning before the reload completed. The terminal driver now waits for Pi's completion message after issuing the reload command. The three state warnings, ordinary reload and MCP configuration passed all 50 steps together. The full gate must run again after this test change.

## Final verification after the reload test correction

Both gates ran on clean `ae459adad3595b4eacb4b076409919896b9ea436`, Node v26.15.1. The final changes after these checks are planning Markdown only.

- `TEST_CONCURRENCY=6 timeout 2400 npm run check:merge` exited 0 on 2026-12-30 at 20:05:47 UTC. The combined tree passed static checks, unpaired tests, integration tests and full direct coverage with 574 LCOV records.
- The first adapter attempt on this commit passed the reload scenarios but timed out waiting for the wake hook in features/hook/async.feature:508. That scenario passed all 16 steps alone. With the shared test lock in place, `npm run test:cucumber` exited 0 on 2026-12-31 at 00:09:28 UTC (December 30 local). Adapter seed 694340 passed 4,521 scenarios and 61,686 steps. Built-in seed 31182 passed 359 scenarios and 5,144 steps. All 32 hooks passed in each profile. No deadline or assertion was relaxed.

## D-CPL19-02 selection follow-up

The old terminal failed the new scenario in features/plugin/option-form.feature at 40 columns and 12 rows. All seven terminal scenarios then passed 123 steps with seed 678650. The option-form, edit-options and install pairs passed direct coverage. The second review used Pi's fullscreen compositor with a taller footer, widgets and a resize. Both long labels and the selection were visible.

Final clean commit `0618c0a2fd7e016c9c4eecfbc9559615b6a98ab1`, Node v26.15.1, 2026-12-31 UTC. Only planning Markdown changed after the gates.

- `TEST_CONCURRENCY=6 timeout 2400 npm run check:merge` exited 0 at 01:12:47. Static checks, unpaired tests, integration tests and direct coverage passed with 574 LCOV records.
- `npm run test:cucumber` ran under the shared test lock and exited 0 at 03:37:31. Adapter seed 719576 passed 4,522 scenarios and 61,702 steps. Built-in seed 197536 passed 359 scenarios and 5,144 steps. Both profiles passed all 32 hooks.
