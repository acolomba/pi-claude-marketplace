---
status: complete
phase: 04-compatibility-and-batch-installs
source: [04-VERIFICATION.md]
started: 2026-12-26T16:00:00.000Z
updated: 2026-12-26T18:39:35.000Z
---

## Independent review

The verifier left each point to a person, with what happens now and the alternative, in [04-VERIFICATION.md](04-VERIFICATION.md). The orchestrator put all 14 to the maintainer in short form and in another order, and recommended to accept them. The maintainer accepted all of them together on 2026-12-26. The evidence run and the full check were still pending then, so the closing of the phase waited for both. Both passed.

The verifier then found three rules that none of the 14 points asked. The orchestrator put them to the maintainer as a second question, with two details that the short form had left out of points 3 and 4. The maintainer answered yes to all five together on 2026-12-26.

## Current Test

[testing complete]

## Tests

### 1. When you tick Partial for a plugin, may the browser also install or update its needed plugins without some of their parts, and tell you only afterwards?
expected: Yes. The form names only what the chosen plugin loses. The result names each other loss after the install. A needed plugin that you already have can be updated this way. Retry does the same.
result: pass
note: Point 1 of the short form.

### 2. A plugin is on your computer only because another one needs it. May Retry mark it as installed by you although its marketplace now points to a different place?
expected: Yes. Only the record and the configuration entry change. No file is copied.
result: pass
note: Point 4 of the short form.

### 3. If a plugin changes after you press Enter but before it is installed, is it enough that the result tells you what was left out?
expected: For several plugins nothing compares again after the key press. Retry compares once, before its first install. If another Pi window removes a needed plugin in that moment, the current version is installed.
result: pass
note: Point 2 of the short form. The short form named the change after the press. It did not name the moment in which another Pi window removes a needed plugin (N6).

### 4. Should the browser stop and ask again whenever it cannot show that your Partial tick still covers what it would install?
expected: Yes. A plugin that is not downloaded yet needs a second Enter after the download. In an install of several it is skipped and stays checked. On Retry, if one plugin changed, all of them lose Partial. One small hole, read in the code and not run: a plugin folder that cannot be read may count as unchanged; the install should then fail on that folder.
result: pass
note: Point 3 of the short form. The short form did not name the hole of a folder that cannot be read. It was found by reading and not run.

### 5. When an install of several plugins has failures or a Cancel, do the messages tell you truthfully and clearly what is and is not installed?
expected: Every plugin is named or counted, and the tests pass. One known exception: after a Cancel the browser waits at most 2 seconds to see what is installed. On a very slow disk it can then say "Not started" for a needed plugin that is installed.
result: pass
note: Point 8 of the short form.

### 6. The bottom line says, for example, "i install 2 (1 hidden)". Is the count enough, or must it name the hidden plugins?
expected: A count there, and the names under "Selected plugins" in the form.
result: pass
note: Point 10 of the short form.

### 7. When one of several plugins fails, or you press Ctrl+X, should the ones already installed stay?
expected: Yes. Each plugin is its own install. A failure does not stop the others. Ctrl+X and closing the browser let the current one finish and start no other. There is no undo, and the documents promise none.
result: pass
note: Point 7 of the short form.

### 8. May Retry sometimes say "The offer changed" when nothing changed?
expected: Yes, for a plugin that has to be downloaded again. It asks once too often and never installs without asking.
result: pass
note: Point 5 of the short form.

### 9. If a marketplace folder never answers (for example a hung network drive) and you press Cancel, may the browser refuse all other actions while it waits?
expected: Yes.
result: pass
note: Point 9 of the short form.

### 10. For a needed plugin that you switched off, Retry can copy newer files while the record keeps the old version number. Is that acceptable?
expected: Yes, and the typed install command does the same.
result: pass
note: Point 6 of the short form.

### 11. The command `info --fetch` can leave out the list of needed plugins the first time it downloads a plugin. Can the fix wait?
expected: The documentation says so, and the browser does not have the problem.
result: pass
note: Point 11 of the short form.

### 12. Every plugin state that exists today was given a form or a page. Is it acceptable that nothing checks a state that a later release adds?
expected: Yes. Such a state would be treated as installable unless somebody changes the code.
result: pass
note: Point 12 of the short form.

### 13. Some rare situations are proved only by small automated tests, not in a running Pi. Is that enough?
expected: Yes. They are: the lists cannot be read or never answer after a Cancel; another Pi changes a record between the check and the install; a download after which the plugin is still not there; a plugin whose own install fails and that a later one brings in; checks that survive an unreadable catalog. Three scenarios (Q6, U9, U13) also have weaker fault proofs.
result: pass
note: Point 13 of the short form. The short form named the group and one example, not the whole list.

### 14. Do you want to try the new flow by hand before the merge?
expected: No manual step is planned. Progress, Cancel and closing have no prototype to compare with, and the fix reports ask a person to confirm the Retry behavior.
result: pass
note: Point 14 of the short form.

### 15. May the browser never say or suggest that a plugin is compatible while its content is unknown?
expected: Yes. A plugin that is not downloaded says `Compatibility unknown until the source is fetched.`
result: pass
note: Rule 1 of the second question.

### 16. Must the browser have no install path of its own beside the typed command?
expected: Yes. It always installs through the typed command.
result: pass
note: Rule 2 of the second question.

### 17. Does Retry never repeat an installed plugin, and never widen the scope, the configuration or the consent to Partial?
expected: Yes, apart from what tests 1 and 2 accept.
result: pass
note: Rule 3 of the second question. It named the exceptions as points 1 and 4 of the short form, which are tests 1 and 2 here.

### 18. If another Pi window removes a needed plugin just before Retry handles it, may Retry install the version that is offered then?
expected: Yes (N6).
result: pass
note: The detail that was missing from the short form of test 3.

### 19. May Retry treat a plugin as unchanged, and keep Partial for it, when Pi cannot read its folder?
expected: Yes. The install should then fail on the same folder. Nobody has run this.
result: pass
note: The detail that was missing from the short form of test 4.

## Summary

total: 19
passed: 19
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

None.
