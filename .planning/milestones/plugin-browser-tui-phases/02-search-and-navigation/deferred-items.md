# Deferred items

## The first one-shot Pi of a Cucumber worker compiles the extension within its time limit

status: resolved

- **Found during:** the last run of the browser scenarios, 2026-12-24
- **Symptom:** `/claude:plugin browse extra in print mode failed or did not exit within 25000 ms`. The scenario order is random, so any scenario with a print-mode or json-mode command can fail this way.
- **Cause:** `oneShotPiLaunch` in `features/support/world.ts` gives the one-shot Pi `<run root>/jiti-cache`, which is empty at the start of each run. The shared Pi and a Pi in a terminal use `/tmp/jiti`, which stays. A cold compile took 21.8 to 22.7 seconds in eight of eight runs, and the step allows 25 (`PRINT_MODE_MS` in `features/step_definitions/command.steps.ts`).
- **Evidence:** `/var/tmp/pbt/browser-cases.3Hvwnv/green-adapter.log` (seed 790910) and `/var/tmp/pbt/cold/`.
- **Possible fix:** warm the cache of the run before the first scenario, or link it to the cache that the shared Pi warms. A longer limit is not enough alone, because the step limit is 30 seconds.
- **Why not now:** the code came with #332 and is on `main`, and a change would have ended the freeze of the full comparison.
- **Resolved:** 2026-12-24, commit cc806850. `prepareTemporaryDirectory` in `features/support/world.ts` links the cache of every test Pi to the one that the shared Pi warms. No time limit changed.
