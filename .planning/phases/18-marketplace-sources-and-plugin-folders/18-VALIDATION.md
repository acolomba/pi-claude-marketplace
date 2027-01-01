# Validation strategy

Use direct coverage for each source and test pair. Check import, add, apply, update and secret handling through local Cucumber fixtures. Run the commit hook and the full serialized check before verification. Verify decisions and scenarios through check:parity.

## Results

Node v26.15.1. All full and behavioral runs held the shared lock.

- Both implementation commits passed check:commit and the project parity check passed. Direct coverage of the changed pairs and all 121 credential architecture checks passed.
- The hosted refresh file passed all 9 scenarios and 94 steps. The first sparse run correctly skipped an unchanged catalog. After changing the catalog as well as the neighboring file, both scenarios and all 24 steps passed (seed 924456).
- npm run check exited 0. It started at 3ac71b9cc. The fixture correction was committed before direct coverage and Cucumber began. At clean 3543a38a010bad50b2a1699a82aeed435427c4cc, adapter passed 4543 scenarios and 62012 steps (seed 982081), builtin passed 359 scenarios and 5144 steps (seed 134805).
- npm run check:merge reran from the clean corrected commit 3543a38a010bad50b2a1699a82aeed435427c4cc and exited 0. Static checks, unpaired tests, integration tests and direct coverage (583 records) passed. Combined with both profiles above, all final build inputs passed.

## Header review follow-up

Commit 6585e71a4 passed check:commit and parity. On Node v26.15.1 the new adapter scenario passed alone (seed 974846) and both archive and hosted refresh files passed (16 scenarios, 188 steps, seed 421554). The full serialized npm run check passed from this clean commit with 583 coverage records, 4,544 adapter scenarios (seed 744756) and 359 builtin scenarios (seed 533207). See tmp/headers-full.log.

## Marketplace precedence follow-up

The commit hook passed for c84c0fe00, a6a69e746, 89265a0c7 and 0786fc16f. Focused adapter scenarios passed for autoupdate, hosted refresh and sparse checkout (57 scenarios, seed 975091) and list (9 scenarios, seed 234137). Earlier full runs exposed stale expectations for bulk writes, local install and enable, and a list fixture that needed to enable the local declaration before disabling it. The final serialized npm run check exited 0 on clean 0786fc16f with Node v26.15.1, 583 coverage records, 4,544 adapter scenarios (seed 269337) and 359 builtin scenarios (seed 924690). See tmp/layers-verified.log.
