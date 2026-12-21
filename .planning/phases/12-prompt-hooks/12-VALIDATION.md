---
phase: "12"
slug: "prompt-hooks"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-21"
---

# Prompt hook validation

Use only local scripted models and isolated homes. Test with dummy credentials.
Assert zero calls on protected commands, load without autoapply and untrusted
project hooks. Check that the provider only sees authorized transcript data.
Prove the negative case before the fix and verify the exact model call and
outcome afterward. Allow about 25 minutes for the full suite.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (unit), cucumber (behavioral) |
| Config file | `package.json` scripts; `features/` profiles `adapter`, `builtin` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/hook-verdict.test.ts` (per pair) |
| Full suite command | `npm run check` (gates only, per the local-verification skill) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| HTYP-05 | reader accepts and refuses per Q4 | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/hook-verdict.test.ts` | ❌ Wave 2 |
| HTYP-05 | PreToolUse `ok: false` blocks and ends the turn; `continueOnBlock` continues | cucumber + unit | `npm run test:cucumber:profile -- features/hook/prompt-hooks.feature` | ❌ Wave 2 |
| HTYP-05 | per-event mapping (Q1 table) | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/dispatch-prompt.test.ts` | ❌ Wave 3 |
| HTYP-05 | Stop transcript and feedback | cucumber + unit | as above | ❌ Wave 3 |
| HTYP-05 | model rule main and child | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/hook-model.test.ts` | ❌ Wave 3 |
| HTYP-05 | usage entry | cucumber | as above | ❌ Wave 3 |
| HTYP-05 | 12 at once, timeout, abort | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/dispatch.test.ts` | ✅ (extend) |
| HTYP-05 | install without `--partial`, `info` supported | cucumber + unit | `features/hook/handler-types.feature`, `test/domain/components/hooks/handler-types.test.ts` | ✅ (extend) |
| HTYP-05 | network policy | static | `npm run fallow` (`pi-ai-chokepoint`) | ❌ Wave 1 |

### Sampling Rate

- **Per task commit:** the pre-commit hook (`check:commit`) plus the touched pair's `node --import "$PWD/scripts/isolated-pi-home.mjs" --test`.
- **Per wave merge:** `npm run check` on the merged tree.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `features/lib/scripted-model/` second script keyed by model id (Wave 2)
- [ ] `features/lib/hook-files.ts` prompt text, `model`, `continueOnBlock` columns (Wave 2)
- [ ] a fake model registry double for unit tests (Wave 2)

## Sign-off

- [ ] Each task has an automated check or a named manual check.
- [ ] All test support exists.
- [ ] The combined check passes after each wave.
- [ ] HTYP-05 is verified against the recorded model and event rules.

## Concurrent calls

Use a scripted-model scenario in addition to the unit test. Hold twelve
independent calls at a barrier and check that a thirteenth cannot start.
Release a slot, then check that all remaining calls finish. Removing the
limit must fail the scenario.
