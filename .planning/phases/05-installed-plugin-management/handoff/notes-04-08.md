# Notes 04-08
Task 1 done: a1cd38f80 (V5-journey: 270 cases, ledger 282+19=301, self-test 41, 16/16 folders; reports browser-selected in /var/tmp/pbt/0408/reports1).
Nothing had to be fixed: the scenario passed once its last page had the right text ("No plugins to install. Ctrl+F shows …").
The seven proposed edges = PBL-04 precision+boundary, PBL-05 ordering+empty+adjacency, and the two unclassified (PBL-01, PBL-03).
Session with all README sentences: /var/tmp/pbt/0408/session.txt (session.mjs)
Task 2 done: 5423138e7 (one commit with README, CHANGELOG, harness doc, STRUCTURE and the case records; its message names only the audit, because the first commit of two failed gitlint at 74 characters and its files stayed staged).
Next: test:modules, then final3.sh 0408-final on HEAD.
Task 3 done: final run on 5423138e7 PASSED (final.txt, folders in 04-CASES.md "Final evidence"). Records 3b05a8a3c, then the summary.
For code review, security audit and verification:
- Weak proofs: 04-CASES.md "Weak proofs". Prohibitions for a person: same file.
- Checkout paths in reports: accepted by the user in Phase 3; same property now, not asked again.
- Pi and the browser: 04-01 to 04-07 changed edge/browser/{batch,selection,install-form,install-outcome,retry,operation,plugin-browser,browser-session,...} and handlers/plugin/browse.ts. OfferCheck.isAdded lets a batch continue after its own first install declared the marketplace (04-05, 04-06 Threat Flags): look there first.
- If code changes after the review, the ledger, comparison and Cucumber evidence need a new run of final3.sh.
