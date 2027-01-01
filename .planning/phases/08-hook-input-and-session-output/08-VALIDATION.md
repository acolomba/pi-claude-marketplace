---
phase: 08
slug: hook-input-and-session-output
status: passed
nyquist_compliant: true
wave_0_complete: true
---
# Validation

Each task uses the mirrored unit pairs with npm run test:coverage:direct and the matching features/hook scenarios. Verify status lifetime, terminal rejection and name persistence in Pi, inspect common fields and event-specific values in recording hooks, and check compaction and session lifecycle against Pi. Run both MCP profiles, check:parity, then the serialized full npm run check.

## Results

On Linux with Node v26.15.1 the serialized npm run check exited 0 on clean commit cf948fe6b8614f9fe8cd658085e6673ed85cf2e9. The full check includes the merge check and both Cucumber profiles. The static checks, integration tests and all 604 direct coverage records passed.

| Profile | Seed | Scenarios passed | Skipped | Failed | Steps passed |
| --- | --- | --- | --- | --- | --- |
| adapter | 156091 | 4632 | 5 | 0 | 63322 |
| builtin | 43012 | 363 | 0 | 0 | 5198 |

Both profiles passed all 32 hooks. The local log is tmp/full-check.log. The verification marker records the revision that passed. A review decision that changes a build input requires a new check.
