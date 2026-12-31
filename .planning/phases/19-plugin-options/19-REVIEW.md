---
phase: 19-plugin-options
depth: standard
status: passed
reviewed: 2026-12-30
commit: 6c496195b
---

# Plugin options review

The reviewer checked the changes from d238824b4 and rechecked all six findings on 6c496195b. No finding remains open.

| Finding | Resolution | Regression evidence |
| --- | --- | --- |
| A saved yes or padded choice could change on an unrelated save | Parse the selection before comparing it with the new text | option-form.test.ts |
| A numeric list could fail scalar validation | Keep an untouched validated value, including a list | option-form.test.ts |
| A title could impersonate the sensitive label | Reserve the leading marker and disambiguate plain titles | option-form.test.ts |
| Unusable saved values lost their diagnostic | Pass the refusal reason, without the secret, and block an invalid save | option-edit.test.ts and option-form.test.ts |
| Clearing an optional text left the old value | Allow an explicit empty value only for optional plain form text and paths | option-save.test.ts and option-form.feature |
| The terminal test read the secret row only after leaving it | Compare the entire form while the token still has focus | option-form.feature |

Fallow identified three private signature types and one complex initializer during development. The final audit against d238824b4 found no issues.

## Review of the follow-up

The independent review of `44ea5e7ec` found no blocking issues. The picker reads the command-hook flag written by the hook bridge. Older enabled records can supply the same information from the staged copy. If an older installation is disabled, the fixed choice stays hidden until enable or reinstall. Explicit pairs still work.

The initial implementation matched the offscreen selection observed in Claude Code. D-CPL19-02 supersedes that behavior.

The first full check exposed three stale assertions on entire saved records. Commit `5d994c0c4` added commandHook to the expected install, disable and reinstall records. The full comparisons remain in place.

## Review of selection tracking

The maintainer approved automatic scrolling on navigation. The first fix could leave a distinguishing label suffix below the screen or lose the selected line behind footer widgets. The overlay now measures the selected block and uses the full terminal height. The reviewer verified distinct staging and production token labels, manual paging, masked edits and a fullscreen resize from 12 to 7 rows with two widgets and an extra status line. No blocker remained.
