---
phase: 11-http-hooks
fixed_at: 2026-12-21T22:54:47Z
review_path: .planning/phases/11-http-hooks/11-REVIEW.md
iteration: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# HTTP hook fixes

The initial review at `3d8d3084` listed seven blockers and two warnings.
The security audit identified one additional blocking issue. The second
review checked all fixes at `07b993e8` and found no open issues.

| Finding | Commit | Verified behavior |
|---|---|---|
| CR-01 | def1cc0d | A URL with extra slashes cannot expose Basic credentials. |
| CR-02 | d9319eb2 | An explicit zero port is refused before header expansion. |
| CR-03 | d97fdf79 | A dangling policy link blocks the request. |
| CR-04 | 272692d9 | Two reloads send no request. Quit after a turn sends one. |
| CR-05 | 5bc70a8a | The deadline includes the settings read. |
| CR-06 | e731f363 | SubagentStart and PostModelSwitch still report failures. |
| CR-07 | c14eddd4 | Removing the send guard fails four assertions outside the executor. |
| T-11-33 | 800e7830 | A failed save gives the model a fixed message without private paths. |
| WR-01 | 079eb169 | Network imports are limited to the sanctioned module and specifiers. |
| WR-02 | 7a3c8f04 | A test and the docs show why host wildcards can also match paths. |

The integration kept both the refusal cases and the deferred-settings helper.
All 78 executor tests passed. The combined Node v26.15.1 `npm run check`
exited 0 at `07b993e8` with 3,024 adapter and 259 builtin scenarios.
