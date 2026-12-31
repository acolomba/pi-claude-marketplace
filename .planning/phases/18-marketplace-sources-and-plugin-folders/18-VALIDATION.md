# Validation strategy

Use direct coverage for each source and test pair. Check import, add, apply, update and secret handling through local Cucumber fixtures. Run the commit hook and the full serialized check before verification. Verify decisions and scenarios through check:parity.

## Results

Node v26.15.1. All full and behavioral runs held the shared lock.

- Both implementation commits passed check:commit and the project parity check passed. Direct coverage of the changed pairs and all 121 credential architecture checks passed.
- The hosted refresh file passed all 9 scenarios and 94 steps. The first sparse run correctly skipped an unchanged catalog. After changing the catalog as well as the neighboring file, both scenarios and all 24 steps passed (seed 924456).
- npm run check exited 0. It started at 3ac71b9cc. The fixture correction was committed before direct coverage and Cucumber began. At clean 3543a38a010bad50b2a1699a82aeed435427c4cc, adapter passed 4543 scenarios and 62012 steps (seed 982081), builtin passed 359 scenarios and 5144 steps (seed 134805).
- npm run check:merge reran from the clean corrected commit 3543a38a010bad50b2a1699a82aeed435427c4cc and exited 0. Static checks, unpaired tests, integration tests and direct coverage (583 records) passed. Combined with both profiles above, all final build inputs passed.
