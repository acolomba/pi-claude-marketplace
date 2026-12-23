---
phase: "16"
slug: "hooks-for-a-typed-shell-line"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-23"
---

# Typed shell line security verification

The coordinator checked the five threats of plan 16-01 against the merged tree. The phase changes no file of the extension, so no separate auditor ran. All five are closed. D-RG16-01 awaits the maintainer's review.

## Threat verification

| ID | Category | Severity | Disposition | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| T-16-01 | Information disclosure | medium | mitigate | CLOSED | A search for `user_bash` in `extensions/` finds nothing. `features/hook/shell-line.feature` holds the guard, and 16-01-SUMMARY.md records its failure with a planted handler. D-RG16-01 is in `.planning/PROJECT.md`. |
| T-16-02 | Elevation of privilege | medium | mitigate | CLOSED | `docs/hooks-compatibility.md`, "Typed shell lines": a guard on `Bash` does not see the line and cannot stop it. |
| T-16-03 | Information disclosure | low | mitigate | CLOSED | A search of `docs/research/claude-typed-shell-lines.md` finds no home folder, temporary folder or account name. |
| T-16-04 | Tampering | medium | mitigate | CLOSED | The phase's own commits change nothing under `extensions/`. |
| T-16-SC | Tampering | high | mitigate | CLOSED | `package.json`, `package-lock.json`, `scripts/` and `test/integration/` did not change. |

## Accepted risks

None.

## Unregistered attack surface

None. The summary reports no threat flag, and no code of the extension changed.
