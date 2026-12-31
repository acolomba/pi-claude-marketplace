# Phase 3: Fetch, Messages and Reload - Context

**Gathered:** 2026-12-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Fetch remote plugins from the open browser, watch and cancel that work, read earlier results in Messages, retry a failed action, and reload Pi. This phase adds the Fetch controls, the progress row with Cancel, the Messages tab, Retry, Open plugin, Clear messages, the reload notice, and the Settings tab with Reload now. It retires D-PBT-05 and restores TUI-S61.

It does not install a remote plugin, and it adds no checkbox, Partial or Map model (Phase 4). Update, Reinstall and Prune are Phase 5. Marketplace changes are Phase 6, Pending and Autoapply Phase 7, and Import, Reset and Help Phase 8. Each of those phases adds its own operation to Messages and Retry.

D-PBT-01 to D-PBT-07 in PROJECT.md and TUI-S01 to TUI-S119 in sketches/MANIFEST.md govern the interaction. A later decision wins over an earlier one.

</domain>

<decisions>
## Implementation Decisions

The IDs D-01 to D-23 are local to this file. Do not cite them in source, tests or commit messages: PROJECT.md uses similar IDs for other decisions.

### Fetch
- **D-01:** Fetch shows only for a source that the typed command would fetch: a remote plugin, and a git source without a pinned commit. The page of a plugin offers `Fetch`, a marketplace offers `Fetch plugins`, and a request for every plugin takes a scope. A scope without such a source shows `No sources need fetching in this scope`.
- **D-02:** The browser runs the handler of `/claude:plugin fetch`, through the same generation and scope gates as every other action. It adds no second fetch path.
- **D-03:** After a fetch, rows, Info, Filters and counts are read again. Search, filters, marketplace choices and focus stay (PBN-04). A failed fetch keeps the last usable data on screen.

### Work in progress
- **D-04:** One operation runs at a time. A row above the hints names it from start to end, as TUI-S11 says, and a bulk fetch adds how many targets are done. Only targets that use git count. After Cancel the row says that the fetch is being canceled, until the git command ends.
- **D-05:** During an operation users can move, search, switch tabs and open Info. An action that would start another operation does nothing except say what is still running. Nothing is queued.
- **D-06:** A result belongs to the operation and never to the page that is open when it arrives. It adds its message and refreshes the data. It moves neither the page nor the focus of a user who went elsewhere (TUI-S71 holds when they stayed). After the browser closes, the result draws nothing, but the session still gets its message and its reload notice.
- **D-07:** Only Fetch offers Cancel. It uses the abort scope that the background update already has (`runWithGitAbortSignal`). An install, an enable, a disable or an uninstall offers none, because it changes several files under a lock.
- **D-08:** A canceled bulk fetch reports three groups: fetched, canceled while it ran, and not started. It claims no rollback. What was fetched stays in the cache. Its message has the mark `⊘` and offers Retry for the unfinished targets.
- **D-09:** Closing the browser during a fetch cancels the fetch. Closing it during a change to an installation keeps today's behavior.

### Feedback and Messages
- **D-10:** A success clears on the next input or after 10 seconds. An error stays until its page changes or a new result replaces it (TUI-S28). A result takes at most two rows, and `See Messages.` goes first when space is short (TUI-S61). The temporary full view of D-PBT-05 goes away, with its tests and its allowance in the comparator.
- **D-11:** Messages keeps every result of the session, newest first, successes and errors alike (TUI-S15). The tab shows the full count, `100+` above 100, whatever the scope filter says.
- **D-12:** The history belongs to the Pi session, not to one opening of the browser: it survives closing and reopening. It is never written to disk, and a reload empties it.
- **D-13:** A message shows its text, its scope and the equivalent typed command. It shows no time, as in the prototype. The command is data that was redacted and cleaned before storage. The browser never runs it: Retry uses the stored typed intent.
- **D-14:** Clear messages asks first, with Cancel selected (TUI-S44). A message can be dismissed alone.
- **D-15:** The list formats only visible rows, also with thousands of messages. The bounded-work test of the plugin lists is repeated for it (PBC-07).

### Open plugin and Retry
- **D-16:** Open plugin looks the plugin up in the current catalog by scope, marketplace and name. When it is gone, the action is gone.
- **D-17:** Retry appears only when a new attempt can change something, by the rules of the prototype's `retryable` for the operations that exist now: Fetch, Install, Enable, Disable and Uninstall. Eligibility is checked when the message opens and again when Retry runs.
- **D-18:** Retry keeps the original scope, configuration and options, and leaves out targets that are already done. A retried Uninstall shows a new confirmation with Cancel selected and a new preview (TUI-S107).

### Reload and Settings
- **D-19:** The notice `Changes applied. Reload now ^R` shows when something that runs has changed (TUI-S57), never for a fetch, and does not depend on Pending. It stays until the reload, also when the browser closes and opens again.
- **D-20:** Settings joins the tab strip with one action, Reload now, which also works when nothing changed. The other Settings rows come with their phases.
- **D-21:** Reload now closes the browser, then uses the code of `/claude:plugin reload`, with its checks for a busy session. The browser does not open again after the reload (TUI-S03 left that open).
- **D-22:** When Pi refuses or fails the reload, the notice stays and the user reads what to do: wait until the session is idle, then use Reload now or `/reload`. If a reload fails halfway, `/reload` recovers. No recovery needs a restart of Pi (NFR-2).
- **D-23:** Messages and Settings join the tab strip in the prototype's order, after Marketplaces. Pending still waits for Phase 7.

### Decided autonomously
- [Cancel] Q: "Which work can users cancel?" → Selected: "Fetch only." — It writes only to a cache. Other operations can gain Cancel later, one at a time.
- [History] Q: "Does the history survive closing the browser?" → Selected: "Yes, in memory, until a reload or the end of the session." — The prototype has one long run and does not decide this. The requirement says session Messages.
- [Closing] Q: "What happens to a fetch when the browser closes?" → Selected: "It is canceled." — Nobody would see its result, and a new fetch can continue.
- [Navigation] Q: "Is a second action queued while work runs?" → Selected: "No. It is refused with one line." — A queue would act on data that changed since the key press.
- [Reopen] Q: "Does the browser open again after a reload?" → Selected: "No." — Pi replaces the extension during a reload. A later phase can add it.

### Decided after research
- [Fetch] Q: "Where does a fetch of every plugin start, when the prototype starts it from the Actions menu of Phase 5?" → Selected: "`Actions ^A` on Installed ships now with `Fetch plugins` alone." — Phase 5 adds its rows to the same menu.
- [Late result] Q: "Does an operation that ends after closing still report?" → Selected: "Yes, in Messages and in the reload notice." — Today the reload notice is lost in that case.
- [Mark] Q: "Which mark has a canceled fetch?" → Selected: "`⊘`, because the request was not completed." — One value.
- [Time] Q: "Does a message show its time?" → Selected: "No. The prototype does not show it." — One line on the message page can add it.
- [Order] Q: "What comes first?" → Selected: "The tab strip, the reload notice and the comparison tools." — The comparator reads the current phase from STATE.md, and every rule that is due in Phase 3 expires at once. Rules for a strip without Pending stay, with Phase 7 as their end.

### Claude's Discretion
The key and the place of Cancel, which the prototype does not have: choose a key that is free on every page and in every text field, and give it a pointer target. Also module layout and the way progress leaves the fetch code. List what a maintainer may want to revisit in each SUMMARY under "Decisions to revisit".

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `orchestrators/plugin/fetch.ts` enumerates targets, fetches them one after another and turns a thrown failure into a row. It has no progress callback and no stop between targets.
- `platform/git.ts` `runWithGitAbortSignal` stops the git command in flight. `index.ts` already composes it for the background update pass, and `orchestrators/marketplace/shared.ts` exports it. BLOCK F of `eslint.config.js` limits which orchestrators may name git surfaces; `edge/` is outside that rule.
- `edge/handlers/plugin/reload.ts` checks for one-shot runs and busy sessions, reports the start, and hands the context to `requestReload`, which reloads after the command settled.
- `edge/handlers/plugin/browse.ts` captures the output of a handler (`captureTuiPresentations`) and builds a `BrowserResult` with a `reload` flag.
- `edge/browser/viewport.ts`, `pointer.ts` and `browser-list.ts` serve any list.
- `.planning/spikes/029-plugin-browser-terminal/terminal.mjs` holds the reference: `notify`, `retryable`, `remainingInstalls`, `sourceAction`, `scopeActions`, the message page, and the footer. Production must not import it.

### Established Patterns
- Register the pointer target of a new control in the frame that draws it, give it a key, and add it to the table of the `TUI-S83` test. Call `dropFrame` on every state change that can move a row.
- Every shown text passes `clean` or `safeProse`. Callbacks hold records, never text from the screen.
- Hidden controls follow the inventory in 01-CASES.md. When a control ships, delete its allowance in `scripts/tui-compare.mjs`.

### Integration Points
- `writing` in `plugin-browser.ts` drops all input while an action runs, and `reading` does the same for Info. D-05 replaces the first with a check at the point where an operation starts.
- The page of a long result (D-PBT-05) and its cases R13-overflow go away.
- `browse.ts` creates one browser for each command. The history of D-12 and the notice of D-19 need an owner that lives as long as the extension instance.

</code_context>

<specifics>
## Specific Ideas

Compare 60×20, 80×24, 100×32, and below the minimum through recovery, in dark, light and monochrome. Include a slow fetch that is canceled between two targets and inside one, a late result after a tab change and after closing, more than 100 messages, a message with several commands, a retry whose target was resolved elsewhere, and a reload that Pi refuses.

Prove Reload in a real Pi: a plugin installed in the browser works after Reload now, without a restart. Prove Fetch against local git repositories, never the network.

The prototype simulates its operations and finishes them at once, so progress, cancellation and late results are proved in Pi only. Record that in `03-CASES.md`.

</specifics>

<deferred>
## Deferred Ideas

- Install from a remote plugin's page, checkboxes and batch retry: Phase 4.
- Retry for Update and Reinstall: Phase 5; for marketplace changes and Bootstrap: Phase 6; for Reset: Phase 8.
- Cancel for operations that change an installation.
- Opening the browser again after a reload.

</deferred>
