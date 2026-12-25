---
phase: "03"
slug: fetch-messages-and-reload
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-25"
---

# Phase 3 — Security

`threats_open` counts what blocks: open threats of high severity. No threat is open. The user accepted the rest of T-03-31 on 2026-12-25.

## Trust Boundaries

| Boundary | Data crossing the boundary |
| --- | --- |
| Command output to message history | Results, notes and causes, which can hold paths, addresses and credentials |
| Message history to terminal | Stored text with untrusted names and git output |
| Browser to Pi session | The request for a reload, and the operation that outlives its browser |
| Running command to an open page | A late result and new lists under the marker of the user |
| Key press to installation state | Fetch, Retry, install, toggle, removal and Clear messages |
| Catalog to command | Plugin and marketplace names as arguments |
| Browser to network and git processes | Fetch, its stop, and what git prints |
| Stored intent to current data | The selection and the confirmed offer that Retry uses |
| Two Pi processes | The state lock of each scope |
| Evidence to repository | Reports, the ledger and the records |
| Document to user | Recovery steps in README.md and README.es.md |
| Pin to acceptance | Rules that hide known differences from the comparison |

## Threat Register

The eight plans share the dependency check. The table counts it once. [03-CASES.md](03-CASES.md) lists the cases and the final evidence. Case names such as W2-busy stand in the features of `features/plugin/tui/`. `plugin-browser.ts` and `browser-session.ts` are in `extensions/pi-claude-marketplace/edge/browser/`, and `browse.ts` is in `extensions/pi-claude-marketplace/edge/handlers/plugin/`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-03-01 | Denial of service | Reload during a response | high | mitigate | The browser only calls the reload handler, and `extensions/pi-claude-marketplace/edge/handlers/plugin/reload.ts:56` checks `ctx.isIdle()` before it asks for a reload. Z4-busy proves the refusal and that the notice stays. | closed |
| T-03-02 | Repudiation | Reload notice | medium | mitigate | `browser-session.ts` has no code that clears `reloadDue`, so only a new load of the extension ends it. `register.test.ts` ("PBO-06: the reload stays due in every browser") covers a refused, a rejected and an empty reload. | closed |
| T-03-03 | Denial of service | Outstanding installation | high | mitigate | `browse.ts` awaits `settle()` in `finally` before it calls the reload handler. `reloadNow` (`plugin-browser.ts`) also refuses while an operation of an earlier browser runs. W2-busy, W9-reopen, and `browse.test.ts` ("Ctrl+R reloads once"). Escape over an older result keeps the guard: W10-below. | closed |
| T-03-04 | Repudiation | `hideTabs`, `stageSettings` | medium | mitigate | `scripts/tui-compare.mjs` changes only named cells, each with the phase in which the rule ends, and never hides the selected tab. Self-tests plant a wrong cell and require a failure. | closed |
| T-03-05 | Information disclosure | `Message.lines`, `Message.commands` | high | mitigate | `report()` in `plugin-browser.ts` (line 1500) is the only maker of messages. Each line, note, cause and command goes through `shownText` before the store. `plugin-browser.test.ts` ("a refusal with credentials and paths") checks it with the browser open and closed. | closed |
| T-03-06 | Spoofing | Control and direction characters in a text | high | mitigate | `clean` runs before the store, and Messages quotes marks at the start of a row (`message-rows.ts`). `safeProse` also quotes each row after the first of a result above the hints (`notice-rows.ts`) and of the line `Cannot read <marketplace>`. `notice-rows.test.ts`, `plugin-browser.test.ts` and C11-forged. | closed |
| T-03-07 | Elevation of privilege | Shown command | high | mitigate | The shown command is text. Only `message-rows.ts` reads it, and nothing parses it. `Open plugin` and Retry use the typed selection of the message. | closed |
| T-03-08 | Denial of service | Long history | medium | mitigate | A frame formats only the visible window. `plugin-browser.test.ts` ("PBC-07") reads as many texts of 2,000 messages as of 100. The history itself has no upper limit. | closed |
| T-03-09 | Repudiation | Cut result | medium | mitigate | The mark stands first, a longer text starts with `See Messages.`, and an error has no time limit. `notice-rows.test.ts`, `plugin-browser.test.ts` ("TUI-S61: an error has no time limit"), R8, R13-overflow and G11-error. | closed |
| T-03-10 | Repudiation | Clear messages | medium | mitigate | A question comes first and starts on Cancel. Clearing has one caller and keeps the due reload. `plugin-browser.test.ts` ("TUI-S44: asks first and starts on Cancel"), G9-cancel and G10-clear. | closed |
| T-03-11 | Denial of service | Timer after closing | medium | mitigate | `dispose()` ends the timer, the timer does not keep Pi alive, and a closed browser draws nothing. `plugin-browser.test.ts` ("TUI-S61: a closed browser draws nothing when the time is over"). | closed |
| T-03-12 | Tampering | Old lists after a failed refresh | high | mitigate | Install reads its offer again and compares source, layer and confirmation. A toggle reads its plugin first. `extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts:578` compares the removal preview under the lock. `browse.test.ts` ("refuses an old offer after a refresh that failed"). | closed |
| T-03-13 | Tampering | Two operations at once | high | mitigate | Each operation starts in `begin()` (`plugin-browser.ts:1405`), which refuses while `session.work` is set. The review fix made this guard hold for all browsers of a session. The test table "a second operation while one runs", W2-busy and W9-reopen. Escape over an older result keeps the guard: W10-below. | closed |
| T-03-14 | Tampering | Late result under the marker | high | mitigate | Pages find their objects by scope, marketplace and name (`open-pages.ts`). Input waits for a frame when rows change, and a press that is under way is canceled. "Enter runs nothing on a row that came under the marker unseen", "a result ends a press", W3-late, W6-away and X13-mark. | closed |
| T-03-15 | Tampering | Old objects on an open page | high | mitigate | Pages get the new records after each result, and `browse.ts` checks again before each change. The new way to install from User when the Project marketplace is gone still passes the form and these checks. W8-gone, and "Install works on a page whose marketplace left its scope meanwhile". | closed |
| T-03-16 | Repudiation | Work after closing | medium | mitigate | `report()` stores the message and the due reload before the lists are read, and `settle()` waits for the command. The result goes to the browser that is open then, or to the next one. W4-closed, W9-reopen, and "leaves the operation running when it closes, for the browser after it". | closed |
| T-03-17 | Information disclosure | Network use that nobody asked for | high | mitigate | Opening the browser, a page or Info starts no fetch. `browse.test.ts` ("NFR-5") counts the calls, and X1-fetch reads the log of the host before Enter. The ESLint rule for network code did not change. | closed |
| T-03-18 | Tampering | Catalog names as arguments | high | mitigate | `isTypable` refuses spaces, quotes, control characters, a leading dash and a second `@`. `runSelection` in `browse.ts` parses the arguments again and compares them with the selection. `browse.test.ts` ("rejects an ambiguous plugin reference"). | closed |
| T-03-19 | Information disclosure | Credentials in a source or a git failure | high | mitigate | The raw source ends in the `select` hook of `readScope` in `browse.ts`, and only a yes or no leaves it. `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`, which gets the same candidates, does not read the source. Y7-secret, and `browse.test.ts` ("without the password"). | closed |
| T-03-20 | Tampering | Data after a failed fetch | medium | mitigate | The clone is still replaced by a swap, and that code did not change in this phase. X5-fail compares version, record and configuration before and after. | closed |
| T-03-21 | Repudiation | False claim about a stopped fetch | high | mitigate | The report comes from the events of the fetch loop, not from the key press. `test/orchestrators/plugin/fetch.test.ts` has stops before, between, inside and after the sources, and a held lock after a stop. X9-cancel, and "a fetch that finished before the stop keeps its result". | closed |
| T-03-22 | Tampering | Stop that reaches other work | high | mitigate | The abort scope in `browse.ts` holds only the call of the fetch handler. `browse.test.ts` ("Cancel stops the git commands of the fetch alone") runs git before, inside and after it. | closed |
| T-03-23 | Denial of service | Git processes after closing | high | mitigate | `dispose()` stops a running fetch before `settle()` waits for it. X11-closed, and "a fetch stops when Ctrl+C or Pi closes the browser, and keeps its message". The ssh check (3 seconds at most) and a local git command run to their end. | closed |
| T-03-24 | Denial of service | Repeated keys start many fetches | high | mitigate | `begin()` refuses a second fetch, and the loop takes one source after the other. `plugin-browser.test.ts` ("a second fetch from the actions is refused while the first runs"). | closed |
| T-03-25 | Tampering | Lock of another Pi | medium | mitigate | `extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts` takes the lock of the scope for each source without a pin and reports a held lock. X12-lock uses a real lock. | closed |
| T-03-26 | Tampering | Install of changed content | high | mitigate | Retry compares the new offer with the confirmed one. If they differ, the form opens and nothing runs. The new way to install from User opens the form too. `plugin-browser.test.ts` ("PBO-05: another … opens the form with the first choices"). | closed |
| T-03-27 | Tampering | Removal without consent | high | mitigate | Retry of a removal only opens the question, with a new preview and Cancel selected. This also holds for dependencies that nothing declares, which the review fixes added. "a removal asks again with a preview of the lists of now", Y4-remove and Y8-dependency. | closed |
| T-03-28 | Elevation of privilege | Wider scope or configuration | high | mitigate | Retry takes scope, configuration and target from the stored selection. A fetch that failed before it began repeats only its first target. "runs … with the arguments of the first attempt" and Y2-install. | closed |
| T-03-29 | Tampering | Shown command that runs | medium | mitigate | `retrySelection` in `retry.ts` takes the typed message and never reads the shown command. | closed |
| T-03-30 | Information disclosure | Credentials in failure texts | high | mitigate | Each cause goes through `shownText` before the store. Y7-secret searches the whole terminal output for the invented password and token. | closed |
| T-03-31 | Information disclosure | Credentials or home paths in the evidence | medium | mitigate | Runs use temporary homes and invented credentials. The lines that this phase added to committed files hold no real home path. The local report folders that 03-CASES.md names hold paths of the checkout, which lies in the real home folder. The user accepted these paths on 2026-12-25 (accepted risk below). | closed |
| T-03-32 | Repudiation | Evidence from different trees | medium | mitigate | One frozen revision, `8730b050`, after all fixes. New report folders, no name filter, and an audit of the ledger against the new streams. 03-CASES.md has the counts. | closed |
| T-03-33 | Denial of service | A recovery text that does not work | medium | mitigate | Z4-busy proves the refusal and its text. For a failed reload the README names Pi's own `/reload`, as the plan says. 03-08-SUMMARY.md records that the other sentences were tried by hand. Nobody tried a failed reload. | closed |
| T-03-34 | Repudiation | Result that names a later choice | medium | mitigate | The submit copies the command, and the operation keeps its own target and place. Each choice on the form refuses while it runs. "nothing that was refused runs later, and the result names the submit". | closed |
| T-03-SC | Tampering | Package installs | high | mitigate | `package.json` and `package-lock.json` did not change since the phase base, and no script of the phase installs a package. | closed |

## Accepted Risks Log

No threat has the disposition `accept`. The user accepted these limits on 2026-12-25. [03-UAT.md](03-UAT.md) records it.

| Limit | Rationale |
| --- | --- |
| The message history has no upper limit | It lives in memory for one load of the extension, and a frame reads only visible rows |
| After Cancel, the ssh check (3 seconds at most) and a local git command run to their end | They change no installed plugin. Cancel was tried with one git, on Linux, with a local host |
| Another Pi can act between the last read of Retry and the lock of its command | The command decides again under its own lock |
| Local, uncommitted reports hold paths of this checkout, with the name of the home folder (T-03-31) | They leave this computer with no commit. The search found no other home path, credential or token |
| A reload that fails halfway is unproven | Pi has no way to force such a failure |

## Surface Without a Threat Entry

- **A running operation belongs to the session, so it can outlive its browser.** The review fixes added this. T-03-03, T-03-13, T-03-14, T-03-16 and T-03-23 cover it. Two browsers on top of each other had one gap, which SA-02 in [03-REVIEW-FIX.md](03-REVIEW-FIX.md) closed.
- **Two browsers above one another.** Since `d9d86f5a`, closing a browser ends only the fetch that it started. Its `Cancel` still stops the fetch that the row names, also one of the browser below. X15-below and the tests under "browsers above one another" cover the closing.
- **Pi's own `/reload`, typed after the browser closed during an installation.** From its code, Pi refuses it only during a response or a compaction. Typed commands have the same limit.

## Security Audit Trail

| Audit date | Threats total | Closed | Open | Run by |
| --- | --- | --- | --- | --- |
| 2026-12-25 | 35 | 32 | 3, one of them blocking (T-03-06) | Security auditor, on `d3e3215b`. It read code and tests and ran none |
| 2026-12-25 | 35 | 34 | 1, below the blocking level (T-03-31) | Orchestrator, on `55184202`. The two fixes were read against the audit, and the full evidence ran again. No new security audit |
| 2026-12-25 | 35 | 34 | 1, below the blocking level (T-03-31) | Orchestrator and verifier, on `8730b050`. The fixes `277a987a` and `d9d86f5a` were read against T-03-13 to T-03-16 and T-03-23, and the full evidence ran again. No new security audit |
| 2026-12-25 | 35 | 35 | 0 | The user accepted the paths of the checkout in local reports (T-03-31) |

## Sign-Off

- [x] All threats have a disposition
- [x] Accepted risks are in the log
- [x] `threats_open: 0` confirmed for the blocking level
- [x] T-03-31 judged by the user

**Approval:** verified 2026-12-25
