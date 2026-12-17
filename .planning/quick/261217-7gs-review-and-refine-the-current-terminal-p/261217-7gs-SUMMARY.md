---
quick: 261217-7gs
status: complete
branch: features/tui-terminal-prototype
implementation_commit: f84ebeda9
---

# Terminal prototype alignment review

Used the claude-tui-alignment skill with independent Claude/visual and Pi-command
reviewers. Both reviewers reproduced findings, received fixes and rechecked the
changed paths. The implementation remains in the isolated prototype worktree.
Tooling PR #379 and the main checkout are unchanged.

## Delivered

- Fixed bulk update targets, partial filters and consent, remote inspection,
  User precedence, Base/Local ownership, layer-aware enablement and Autoupdate,
  Autoapply inheritance, and the no-scope marketplace routes.
- Added representative support fixtures for every status category, concrete
  unsupported and structural reasons, unset options, missing companions, MCP
  implementations, runtime warnings and current-versus-candidate degradation.
- Added readable Pending plans, Cancel-first Reset with declaration rebuilding,
  actual fixture pruning and dependency retention during marketplace removal.
- Improved detail spacing, selected-name emphasis, scrollbar separation, complete
  compact Help paging, state-aware shortcut hints and unknown-version display.
- Preserved independent review reports and four paired rendered captures with
  dimensions, renderer, source hashes and exact input events.

## Verification

Node v26.15.0. Executable inputs are those committed in `f84ebeda9`.

- `node --test .planning/spikes/029-plugin-browser-terminal/verify.mjs .planning/spikes/029-plugin-browser-terminal/alignment-verify.mjs .planning/spikes/029-plugin-browser-terminal/support-verify.mjs`: exit 0, 66 passed, none failed or skipped.
- `node .planning/spikes/029-plugin-browser-terminal/verify-pi.mjs`: exit 0 on the
  committed revision. Loaded the component, searched and opened details in Pi.
- `node .planning/spikes/029-plugin-browser-terminal/verify-browser.mjs http://127.0.0.1:51913`:
  exit 0 on the committed revision. Keyboard, install, disable, feedback, paging,
  one-row mouse arrows, thumb dragging and resizing passed. No browser errors.
- Independent Claude 2.1.348 fullscreen PTY study and passive rendered comparisons.
  Fresh upstream coverage and untested branches are listed in the review report.
- Independent Pi reviewer: all 15 reproduced semantic defects fixed and rechecked.
- Repository fixers and commit hooks passed. This task changes only `.planning/`
  inputs. It does not trigger the full production build gate or require production
  cucumber scenarios. No claim is made that prototype tests replace those gates.

## Evidence and limits

See the spike's `ALIGNMENT-REVIEW-2026-12-17.md`,
`PI-DIFFERENCES-REVIEW-2026-12-17.md` and `evidence-2026-12-17/README.md`.
Operations remain in-memory fixtures. Import outcomes, network refresh,
filesystem transactions, generated artifacts, real MCP projection and complete
production dependency/recovery behavior remain integration work.

All five reviewer-owned PTYs exited with code 0 and both reviewer servers stopped.
The browser regression and Pi harness cleaned their owned sessions. User preview
session 41641 remains open at `http://127.0.0.1:51913/?review=alignment`, refreshed
to the final candidate. The pre-existing decision scratchpad remains untracked.

## Threat Flags

None -- no production security-relevant surface was introduced. Claude research
used the maintained offline isolation profile. Computer inspected only the
candidate and passive output, respecting the earlier Ghostty restriction.
