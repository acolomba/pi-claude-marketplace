---
status: complete
phase: 05-installed-plugin-management
source: [05-VERIFICATION.md]
started: 2026-12-27T17:53:09Z
updated: 2026-12-27T20:30:00Z
---

## Independent review

The verifier left 23 points to a person, with what happens now and what was not checked, in [05-VERIFICATION.md](05-VERIFICATION.md). The orchestrator put them to the maintainer in short form and in another order, with two points of its own (24 and 25), and recommended to accept them. On 2026-12-27 the maintainer accepted 24 of the 25 points together and changed one, point 5 (H11).

The maintainer read the short form and did not try the browser by hand for these points.

## Current Test

[testing complete]

## Tests

### 1. When one configuration file overrides the other, is it enough that the page names the override only when the two disagree?
expected: Yes, or a decision that the row says more
result: pass
note: Point 1 of the short form (H1).

### 2. When the browser cannot tell which plugins need a plugin, can a user tell that apart from nothing needing it?
expected: Yes, in Info and in the Uninstall question
result: pass
note: Point 2 of the short form (H2).

### 3. Is it acceptable that a scope whose records cannot be read offers no change of its plugins (the browser does not open, or keeps its old lists)?
expected: Yes
result: pass
note: Point 3 of the short form (H3).

### 4. Does the Uninstall question say plainly what goes, who still needs it and what happens to saved data, and promise nothing that Pi does not do?
expected: Yes
result: pass
note: Point 14 of the short form (H4).

### 5. Is it right that a removal is refused only when it would take a plugin that the question did not name, and not when a new dependent appeared?
expected: Yes
result: pass
note: Point 15 of the short form (H5).

### 6. Is it acceptable that only the debug log knows when the saved data of a removed or pruned plugin cannot be deleted?
expected: Yes
result: pass
note: Point 16 of the short form (H6).

### 7. Does the Update form make clear that the offered version is not a promise of the version that will be installed?
expected: Yes
result: pass
note: Point 6 of the short form (H7).

### 8. Are the limits of the check that asks again before an update leaves something out acceptable?
expected: Yes
result: pass
note: Point 7 of the short form (H8). The point also named the accepted risk T-05-14, an Info that was not opened, and Partial for several plugins.

### 9. Is the typed update command unchanged, so that it never declines an update because of what a form showed?
expected: Yes
result: pass
note: Point 8 of the short form (H9).

### 10. Does Info ever say something untrue about the installation, or announce content that an update does not bring?
expected: No
result: pass
note: Point 4 of the short form (H10).

### 11. May the page of a disabled plugin say `Installed components: Skills` when nothing of it is staged?
expected: Yes, or a change of wording
result: pass
note: Point 5 of the short form (H11). The maintainer did not accept the old words. The page now says `Components: Skills` in every state, and the state has its own row (D-PBT-08). Commit f05ca7e0e has the change, and the full evidence ran again on it.

### 12. Is `Some options are not set; see Info.` enough when a server that needs the option stays out?
expected: Yes
result: pass
note: Point 9 of the short form (H12).

### 13. Is it enough that Reinstall warns in one sentence and then deletes the saved data with no question, also on Retry?
expected: Yes, or add a question
result: pass
note: Point 11 of the short form (H13). The point also named the accepted risk T-05-32, the repeated deletion on Retry.

### 14. Does the Reinstall form say enough about what will be left out, with reason words only and no way to Info?
expected: Yes
result: pass
note: Point 12 of the short form (H14).

### 15. In a real terminal, can one key press, a held key or a key repeat ever open and start a bulk reinstall?
expected: No
result: pass
note: Point 13 of the short form (H15).

### 16. Are the group names of a bulk result clear, and are three names and `and N more` enough?
expected: Yes
result: pass
note: Point 18 of the short form (H16).

### 17. After a bulk operation that stopped or ended in an error, can a user tell what changed, what did not start and what is not known?
expected: Yes
result: pass
note: Point 19 of the short form (H17).

### 18. Do Disable and Enable name the other plugins that they affect well enough?
expected: Yes
result: pass
note: Point 21 of the short form (H18).

### 19. Does each form change only what it says it changes?
expected: Yes
result: pass
note: Point 22 of the short form (H19).

### 20. Can a Prune dry run be mistaken for a removal, and is it fine that the real prune looks again?
expected: No mistake possible; the second look is fine
result: pass
note: Point 17 of the short form (H20).

### 21. Is it clear that Retry after several plugins runs only the rest?
expected: Yes
result: pass
note: Point 20 of the short form (H21).

### 22. Do the two `ENOTDIR` lines below the repair sentence of a half-done update help the user?
expected: Yes, or remove them
result: pass
note: Point 10 of the short form (H22).

### 23. Do the README files and the changelog say plainly enough what cannot be stopped or undone, and to wait for a result before a reload or quit?
expected: Yes
result: pass
note: Point 23 of the short form (H23). The maintainer accepted two corrections with it, both made in commit 21366e632: what the check of an update covers, and what Retry repeats after an unexpected error. It also named that a reload loses Retry.

### 24. Two names of one catalog can look the same, because the browser keeps zero-width characters. Is that acceptable?
expected: Yes. The command still acts on the exact record. Read in the code, not tried.
result: pass
note: Point 24 of the short form (T-05-08).

### 25. May the local reports of the runs hold the path of this checkout?
expected: Yes. They stay on this machine and hold no secret.
result: pass
note: Point 25 of the short form.

## Summary

total: 25
passed: 25
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

None. The one change that the maintainer asked for is made and checked.
