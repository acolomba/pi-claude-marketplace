# Phase 3: Fetch, Messages and Reload - Research

**Researched:** 2026-12-24
**Domain:** the full-screen plugin browser (`edge/browser/`), the fetch code, cancellation of git, the reload of Pi 1.9.1
**Confidence:** HIGH for the code facts, MEDIUM for the proposed design, because nothing was run

How to read the claims:

- `[VERIFIED: path:lines]` means that the named code was read. No test or program ran in this research.
- `[ASSUMED]` means that it still needs proof. The Assumptions Log lists each one.
- `terminal.mjs` is the prototype, `.planning/spikes/029-plugin-browser-terminal/terminal.mjs`. Paths without a root are under `extensions/pi-claude-marketplace/`. `PI/` is `node_modules/@earendil-works/pi-coding-agent/`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The IDs D-01 to D-23 are local to this file. Do not cite them in source, tests or commit messages: PROJECT.md uses similar IDs for other decisions.

#### Fetch
- **D-01:** Fetch shows only for a source that the typed command would fetch: a remote plugin, and a git source without a pinned commit. The page of a plugin offers `Fetch`, a marketplace offers `Fetch plugins`, and a request for every plugin takes a scope. A scope without such a source shows `No sources need fetching in this scope`.
- **D-02:** The browser runs the handler of `/claude:plugin fetch`, through the same generation and scope gates as every other action. It adds no second fetch path.
- **D-03:** After a fetch, rows, Info, Filters and counts are read again. Search, filters, marketplace choices and focus stay (PBN-04). A failed fetch keeps the last usable data on screen.

#### Work in progress
- **D-04:** One operation runs at a time. A row above the hints names it from start to end, as TUI-S11 says, and a bulk fetch adds how many targets are done. Only targets that use git count. After Cancel the row says that the fetch is being canceled, until the git command ends.
- **D-05:** During an operation users can move, search, switch tabs and open Info. An action that would start another operation does nothing except say what is still running. Nothing is queued.
- **D-06:** A result belongs to the operation and never to the page that is open when it arrives. It adds its message and refreshes the data. It moves neither the page nor the focus of a user who went elsewhere (TUI-S71 holds when they stayed). After the browser closes, the result draws nothing, but the session still gets its message and its reload notice.
- **D-07:** Only Fetch offers Cancel. It uses the abort scope that the background update already has (`runWithGitAbortSignal`). An install, an enable, a disable or an uninstall offers none, because it changes several files under a lock.
- **D-08:** A canceled bulk fetch reports three groups: fetched, canceled while it ran, and not started. It claims no rollback. What was fetched stays in the cache. Its message has the mark `⊘` and offers Retry for the unfinished targets.
- **D-09:** Closing the browser during a fetch cancels the fetch. Closing it during a change to an installation keeps today's behavior.

#### Feedback and Messages
- **D-10:** A success clears on the next input or after 10 seconds. An error stays until its page changes or a new result replaces it (TUI-S28). A result takes at most two rows, and `See Messages.` goes first when space is short (TUI-S61). The temporary full view of D-PBT-05 goes away, with its tests and its allowance in the comparator.
- **D-11:** Messages keeps every result of the session, newest first, successes and errors alike (TUI-S15). The tab shows the full count, `100+` above 100, whatever the scope filter says.
- **D-12:** The history belongs to the Pi session, not to one opening of the browser: it survives closing and reopening. It is never written to disk, and a reload empties it.
- **D-13:** A message shows its text, its scope and the equivalent typed command. It shows no time, as in the prototype. The command is data that was redacted and cleaned before storage. The browser never runs it: Retry uses the stored typed intent.
- **D-14:** Clear messages asks first, with Cancel selected (TUI-S44). A message can be dismissed alone.
- **D-15:** The list formats only visible rows, also with thousands of messages. The bounded-work test of the plugin lists is repeated for it (PBC-07).

#### Open plugin and Retry
- **D-16:** Open plugin looks the plugin up in the current catalog by scope, marketplace and name. When it is gone, the action is gone.
- **D-17:** Retry appears only when a new attempt can change something, by the rules of the prototype's `retryable` for the operations that exist now: Fetch, Install, Enable, Disable and Uninstall. Eligibility is checked when the message opens and again when Retry runs.
- **D-18:** Retry keeps the original scope, configuration and options, and leaves out targets that are already done. A retried Uninstall shows a new confirmation with Cancel selected and a new preview (TUI-S107).

#### Reload and Settings
- **D-19:** The notice `Changes applied. Reload now ^R` shows when something that runs has changed (TUI-S57), never for a fetch, and does not depend on Pending. It stays until the reload, also when the browser closes and opens again.
- **D-20:** Settings joins the tab strip with one action, Reload now, which also works when nothing changed. The other Settings rows come with their phases.
- **D-21:** Reload now closes the browser, then uses the code of `/claude:plugin reload`, with its checks for a busy session. The browser does not open again after the reload (TUI-S03 left that open).
- **D-22:** When Pi refuses or fails the reload, the notice stays and the user reads what to do: wait until the session is idle, then use Reload now or `/reload`. If a reload fails halfway, `/reload` recovers. No recovery needs a restart of Pi (NFR-2).
- **D-23:** Messages and Settings join the tab strip in the prototype's order, after Marketplaces. Pending still waits for Phase 7.

#### Decided autonomously
- [Cancel] Q: "Which work can users cancel?" → Selected: "Fetch only." — It writes only to a cache. Other operations can gain Cancel later, one at a time.
- [History] Q: "Does the history survive closing the browser?" → Selected: "Yes, in memory, until a reload or the end of the session." — The prototype has one long run and does not decide this. The requirement says session Messages.
- [Closing] Q: "What happens to a fetch when the browser closes?" → Selected: "It is canceled." — Nobody would see its result, and a new fetch can continue.
- [Navigation] Q: "Is a second action queued while work runs?" → Selected: "No. It is refused with one line." — A queue would act on data that changed since the key press.
- [Reopen] Q: "Does the browser open again after a reload?" → Selected: "No." — Pi replaces the extension during a reload. A later phase can add it.

### Claude's Discretion

The key and the place of Cancel, which the prototype does not have: choose a key that is free on every page and in every text field, and give it a pointer target. Also module layout and the way progress leaves the fetch code. List what a maintainer may want to revisit in each SUMMARY under "Decisions to revisit".

### Deferred Ideas (OUT OF SCOPE)

- Install from a remote plugin's page, checkboxes and batch retry: Phase 4.
- Retry for Update and Reinstall: Phase 5; for marketplace changes and Bootstrap: Phase 6; for Reset: Phase 8.
- Cancel for operations that change an installation.
- Opening the browser again after a reload.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research support |
| --- | --- | --- |
| PBC-05 | Only eligible sources offer Fetch. Plugin, marketplace and bulk fetches inspect the requested targets and refresh details, filters and selections. A failed fetch preserves the previous usable state. | "Which plugins can be fetched", "Fetch: progress and stop", "What an abort leaves on disk" |
| PBO-02 | During slow work users can see progress and navigate safely. Repeated input cannot start a conflicting operation. Late completions cannot overwrite a newer selection or update a closed browser. | "The input lock and its races", Pattern 2 and Pattern 3 |
| PBO-03 | Cancelable work exposes cancellation. Users can distinguish completed, canceled and unfinished work. Respect atomic writes, locks and rollback. Never claim a cancellation or rollback that did not occur. | "Fetch: progress and stop", Pitfalls 1 to 4, "The Cancel key" |
| PBO-04 | Temporary feedback and persistent session Messages match the prototype, including timeout, error retention, counts, scope filters, details, history clearing with Cancel selected and a safe representation of the command. | "Inventory of prototype behavior", "The shown command" |
| PBO-05 | Open plugin reads current data. Retry rechecks eligibility and original scope, layer and options, skips completed work and asks again before destructive changes. Stale or resolved actions disappear. | "Retry in Pi", inventory rows R1 to R7 |
| PBO-06 | Users see when activation needs Reload independently of Pending. Reload now works from Settings and the activation prompt, returns control to Pi and loads the actual changes. Failure offers a supported recovery path. | "What Pi does on reload", "Who owns the history" |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Do not commit to `main`. Work stays on `features/tui`. Do not rebase. Do not skip hooks.
- A change that users can see ships with a cucumber scenario that fails without it.
- `npm run check` must stay green. Source-test pairs have 100% direct coverage. ESLint and fallow each limit complexity (cognitive 15, cyclomatic 20).
- NFR-1: disk changes are atomic. NFR-2: no recovery needs a restart of Pi. NFR-3: every operation can be repeated.
- NFR-5 and BLOCK F of `eslint.config.js`: a module in `orchestrators/` or `domain/` outside `NETWORK_SEAMS` may not name git surfaces. `orchestrators/plugin/fetch.ts` is outside that list. `edge/` is not covered by the rule.
- IL-2: no output except through the notification code. The browser draws through Pi's component contract.
- IL-4: no telemetry. IL-1: English only.
- Comments and test titles name durable IDs only. The IDs D-01 to D-23 of this phase must not appear in source, tests or commits.
- Use `codegraph explore` before `grep`. Load the `fallow` skill before a deletion of an export.
- Every plan SUMMARY has `## Threat Flags`, and here also "Decisions to revisit".
- A README change also changes the localized copies (`readme` skill). README.md mentions "after closing" once.

## Summary

The phase needs no new package. The hard part is not Messages. It is that the browser today forbids input while an action runs, and several pieces of code depend on that. The operation must become a record of its own that no page owns, and its result must be split in three steps: store the message and the reload flag, swap the data, and move the page only when the user stayed.

Fetch can be canceled safely, also inside one plugin. Clones go to a staging folder, a refresh replaces the mirror with a rename, and the lock is released when the step ends. The abort scope covers every git command that uses the network, but not the ssh probe and not local git commands. A canceled git command takes about two seconds to end, so the browser needs a `Canceling…` state. The kind of the error is not a reliable sign of a cancel. `signal.aborted` is.

Pi 1.9.1 swallows every reload failure in the terminal: `ctx.reload()` resolves even when Pi refused or failed. Our code therefore must not clear the reload notice itself. If the history and the notice live in an object that the extension factory creates, a real reload drops them because Pi runs the factory again, and a refused reload keeps them without any detection.

**Primary recommendation:** create one browser session object per extension load in `edge/register.ts`, pass a `{ signal, onProgress }` control as an optional last parameter through the fetch handler into `fetchPlugins`, and replace `writing` by an operation record that is checked only where an operation starts.

## Findings that touch a decision in CONTEXT.md

No decision is impossible. These points narrow one or need an answer.

| Decision | Finding |
| --- | --- |
| D-01 | The prototype reaches the request for every plugin through the `Actions ^A` menu of Installed. That menu belongs to Phase 5 in `01-CASES.md`. Phase 3 ships that menu now with `Fetch plugins` alone. See Open Question 1. |
| D-04 | The fetch code also lists plugins that need no fetch, and answers them at once. A count over all listed targets would be misleading. Count only targets that will use git. |
| D-06, D-11, D-19 | Today `mutate` returns before it stores the reload flag when the browser is closed. After this phase the history and the flag are updated first, and only the drawing is skipped, as D-06 now says. Otherwise an install that ends after closing loses its reload notice. |
| D-07 | The abort scope does not reach the ssh probe (3 seconds at most) or local git. Cancel waits for that step. It then ends, because the next network command fails at once. |
| D-09 | `settle()` waits for the running action. Closing must abort first. Pi's prompt can stay blocked for about two seconds after the browser closes. |
| D-13 | The prototype shows no time on a message, and D-13 now follows it. So no allowance is needed. |
| D-17, D-18 | A canceled fetch is not an error in the prototype, which has no cancel. D-08 settles it: a canceled or partly failed fetch can be retried, for the targets that are not done. The handler takes one plugin, one marketplace or everything, so the control needs a list of the targets to keep. |
| D-22 | Our code cannot see that Pi refused or failed a reload. The notice still stays, by ownership. After a failure in the middle of a reload, the old extension is already dead, so the way out is the typed `/reload`, not the browser. |
| D-23 | With five tabs, the count and the positions differ from the six tabs of the pin until Phase 7. The two rules must be written with the due phase 7. |

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
| --- | --- | --- | --- |
| Progress and stop of a fetch | `orchestrators/plugin/fetch.ts` | `edge/handlers/plugin/fetch.ts` passes the control | Only the loop knows its targets |
| Abort of git in flight | `platform/git.ts` | `edge/handlers/plugin/browse.ts` opens the scope | The rule for git surfaces leaves `edge/` free |
| Eligibility of Fetch | `orchestrators/plugin/list-flow.ts` hands out the source | `browse.ts` parses it into one flag | The browser holds no source text |
| Operation record, messages view, retry rules | `edge/browser/` | none | Screen state and rules over the loaded lists |
| History and reload flag | a session object made in `edge/register.ts` | `edge/browser/` reads and writes it | Its life is the life of the extension instance |
| Reload | `edge/handlers/plugin/reload.ts` and `edge/register.ts` | `browse.ts` calls the handler after closing | One reload path for both commands |

The browser, server, API and database tiers of the template do not exist here. This is an extension in a terminal process.

## Standard Stack

### Core

| Library | Version | Purpose | Why |
| --- | --- | --- | --- |
| `@earendil-works/pi-tui` | 1.10.0 at the root, 1.9.1 inside Pi | keys, wrapping, mouse events | already used by the browser |
| `@earendil-works/pi-coding-agent` | 1.9.1 | `ctx.ui.custom`, `ctx.reload()`, `ctx.isIdle()` | the host |
| `node:async_hooks`, `AbortController` | Node | the abort scope that exists | `runWithGitAbortSignal` |
| `node:test` with mock timers | Node | the timer of the notice | no real waits in unit tests |

`[VERIFIED: node_modules/@earendil-works/*/package.json]`

The two versions of `pi-tui` are a fact to know: tests and types use the root copy, and Pi itself draws with 1.9.1.

### Alternatives considered

| Instead of | Could use | Tradeoff |
| --- | --- | --- |
| a control parameter on the fetch handler | an event bus or a module variable | rejected. The parameter has a precedent (`UninstallHandler`), and nothing outlives the call |
| `pi.appendEntry` for the history | session entries | rejected by D-12: it writes to disk |

**Installation:** none.

## Package Legitimacy Audit

This phase installs no package. The legitimacy gate was not run because there was nothing to check.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Fetch: progress and stop (question 1)

### The loop

`createFetchPlugins` enumerates the targets, then awaits `fetchOne` for each in one loop, then sends one notification. There is no callback and no stop. `[VERIFIED: orchestrators/plugin/fetch.ts:154-222]`

`fetchOne` has three ways out. `[VERIFIED: orchestrators/plugin/fetch.ts:364-421]`

1. A source that is not git: a `skipped` row at once.
2. A pinned source whose copy is present: a `skipped` row at once, without the network.
3. Everything else uses git. An unpinned source runs under `withExistingScopeLock`, one lock for each target. A pinned one takes no lock.

Every error becomes a `failed` row, except an invalid GitHub base URL, which ends the whole command (`rethrowInvalidGitHubBaseUrl`).

So the loop is the right place for progress. Between two targets no lock is held.

### What the abort scope reaches

`runWithGitAbortSignal(signal, run)` stores the signal in an `AsyncLocalStorage`. `runRemote` reads it. `[VERIFIED: platform/git.ts:299-308, 408-419]`

| Step of a fetch | Carries the signal? |
| --- | --- |
| clone, fetch of a commit, `ls-remote`, tag listing, submodules over the network | yes |
| `ssh -T git@github.com` probe | no, limit 3 seconds |
| `ssh -G` and the check for a rewritten URL | no, limit 5 seconds. The Windows check through git does carry it |
| local git: checkout, `rev-parse`, submodule check | no, limit is the git timeout |
| the rename that swaps a mirror | no. It is short and must finish |

After an abort during such a step, the step ends by itself, and the next network command fails at once with the kind `aborted`. A clone that was aborted does not try the other transport. `[VERIFIED: platform/git-process.ts:1172-1209, 1287-1293; domain/github-transport.ts:135]`

A canceled git command does not end at once. The process group gets SIGTERM, one second later SIGKILL, and the run settles after another second, also when the child closed early. That is about two seconds. `[VERIFIED: platform/process-run.ts:211-249; platform/git-process.ts:1485 "KILL_GRACE_MS = 1_000"]`

### What an abort leaves on disk

| Place | After an abort |
| --- | --- |
| first clone of an unpinned source | a fixed staging folder. It is removed on the error, and also at the start of the next try `[VERIFIED: orchestrators/plugin/clone-cache.ts:827-867]` |
| copy of a pinned commit | a staging folder with a random name, removed on the error `[VERIFIED: orchestrators/plugin/clone-cache.ts:246-270]` |
| refresh of an existing mirror | the new clone is removed. The old mirror stays untouched until the swap `[VERIFIED: orchestrators/marketplace/clone-swap.ts:450-495]` |
| abort during the swap | the swap does not look at the signal, so it finishes. An interrupted swap from an earlier crash is repaired first `[VERIFIED: orchestrators/marketplace/clone-swap.ts:391-416, 613-631]` |
| scope lock | released when the step settles `[VERIFIED: transaction/with-state-guard.ts:143-169]` |
| `state.json` and the configuration | never touched by a fetch |

**Answer:** aborting inside one target is safe. If the process of Pi is killed, a staging folder can stay. The next fetch of that source removes the fixed one.

### Canceled or failed?

The error kind is not enough:

- `narrowFetchFailure` has no reason for an abort. It would say `source missing` or `network error`. `[VERIFIED: orchestrators/plugin/fetch.ts:623-649]`
- `refreshFailure` can replace the abort of a clone by the earlier failure of the freshness check. `[VERIFIED: orchestrators/marketplace/clone-swap.ts:427-437]`

The background update already has the right rule: a target counts as canceled when `signal.aborted` is true and the target ended as failed. A target that finished keeps its success. `[VERIFIED: orchestrators/marketplace/background-pass.ts:319-335]`

A failure for another reason in the same instant as the abort would be called canceled. That is acceptable, because the user asked for the stop, and nothing was changed.

### Recommended control

```typescript
/** What a caller that shows a fetch can follow and stop. */
export interface FetchControl {
  readonly signal: AbortSignal;
  /** Fetches only these targets, by [scope, marketplace, name]. */
  readonly only?: ReadonlySet<string>;
  readonly onProgress: (event: FetchProgress) => void;
}

export type FetchProgress =
  | { readonly kind: "started"; readonly total: number }
  | { readonly kind: "target"; readonly key: string; readonly name: string }
  | {
      readonly kind: "settled";
      readonly key: string;
      readonly outcome: "fetched" | "failed" | "canceled";
    };
```

This is a proposal. No such type exists.

- Apply `only` to the enumerated targets. Then split off the targets that need no git (ways out 1 and 2) before the count. The check of a pinned copy reads the disk only.
- Check `signal.aborted` before each target. Leave the loop, do not run the rest.
- A canceled target adds no row to the notification, so nothing claims `source missing`.
- The three groups of D-08 follow from the events: settled as fetched, settled as canceled, and `total` minus all settled.
- With no control, the typed command must behave byte for byte as today.
- `fetchPlugins` receives only the signal. `browse.ts` wraps the call in `runWithGitAbortSignal`, which `orchestrators/marketplace/shared.ts:374` exports. So `fetch.ts` names no git surface.
- The reference check in `browse.ts:203-226` accepts only `<plugin>@<marketplace>`. A marketplace fetch (`@<marketplace>`) and a fetch of everything need their own checked form there.
- The handler `makeFetchHandler()` gets an optional fifth parameter. `browse.ts:57-63` has the same shape for `uninstall`.

## Reads and writes during a fetch (question 2)

| Work while a fetch holds the lock | Result |
| --- | --- |
| Info in the browser | runs. Info without `--fetch` takes no lock `[VERIFIED: orchestrators/plugin/info.ts:2629-2644]` |
| `refresh()` of the browser | runs. It reads the marketplaces, the list rows and the configuration, and takes no lock `[VERIFIED: edge/handlers/plugin/browse.ts:465-473]` |
| search, filters, tabs | run. They read memory |
| install, enable, disable, uninstall from the same browser | refused by the browser before it starts (D-05) |
| the same from another Pi | fails at once as `lock held`, because of `retries: 0` `[VERIFIED: transaction/with-state-guard.ts:204-237]` |
| the background update | waits. The browse command holds the foreground gate while the browser is open `[VERIFIED: orchestrators/marketplace/background-gate.ts:64-75]` |

The other direction also exists: another Pi can hold the lock when a target starts. That target then fails as `lock held` and the loop goes on.

One small window remains. During the swap the old mirror is renamed for a moment. An Info of exactly that plugin can then read `remote`. The final refresh repairs it. Do not lock Info for this.

The status cache checks the folder `plugin-clones/`, so rows show the new state after a fetch without a special step. `[VERIFIED: orchestrators/plugin/candidate-facts.ts, by its documented check values in ARCHITECTURE.md]`

## Which plugins can be fetched

The browser entries hold no source. `list-flow.ts` gives `select` a list of candidates with only `name`, `displayName`, `description` and `installed`. `[VERIFIED: orchestrators/plugin/list-flow.ts:201-213]`

- Add the raw `source` of the catalog entry to the candidate in `rowCandidatesOf` (`list-flow.ts:350-379`). It is a reference, so `search`, which uses the same hook, pays nothing.
- In `browse.ts`, parse it with `parsePluginSource` and keep one flag on `PluginEntry`. Fetch shows when the row is `remote`, or when the kind is `github`, `url` or `git-subdir` and `sha` is absent.
- An installed plugin that its catalog no longer lists has no candidate source. It gets no Fetch, which matches the typed command: that one enumerates the catalog.
- A `path`, `npm`, `hosted` or `unknown` source gets none.
- Never put the source text itself on the entry. It can hold a credential.

This is the prototype's rule too (`sourceAction`, `terminal.mjs:1915-1918`).

## Who owns the history (question 3)

`claudeMarketplaceExtension(pi)` runs once per load of the extension and builds everything new. `registerClaudePluginCommand` is called once from it and creates `makeBrowseHandler` once. `[VERIFIED: index.ts:143-157, 436-462; edge/register.ts:172-202]`

**Recommendation:** a `BrowserSession` from a new module `edge/browser/browser-session.ts`, created in `registerClaudePluginCommand` and passed to `makeBrowseHandler`. It holds the messages, the next message id and the flag that a reload is due. Each `PluginBrowser` receives it.

| Event | New factory run? | History |
| --- | --- | --- |
| browser closes and opens | no | kept |
| `/reload` or Reload now that works | yes. `reload()` calls the resource loader and builds a new runtime `[VERIFIED: PI/dist/core/agent-session.js:3150-3188]` | empty |
| reload refused | no | kept |
| `/new`, `/resume`, `/fork` | yes. Each creates new services with a new resource loader `[VERIFIED: PI/dist/core/agent-session-runtime.js:147-262; PI/dist/core/agent-session-services.js:63-69; PI/dist/main.js:663-673]` | empty |

So "the Pi session" of D-12 and the life of the factory are the same thing. Do not use a module variable: whether Pi loads the module again or uses a cached one was not checked, and a variable would survive in the second case.

The flag needs one rule: **no code clears it**. The new instance starts without it.

## What Pi does on reload (question 4)

### Order

1. The browser calls `done(null)`. Pi removes the overlay, disposes the component and resolves `ctx.ui.custom`. `[VERIFIED: PI/dist/modes/interactive/interactive-mode.js:2510-2533]`
2. `browse.ts` awaits `settle()` in its `finally`.
3. New: the browse handler calls the reload handler with the same `ctx` and `run`. That one checks and calls `requestReload(ctx)`.
4. The command settles and the foreground gate is released.
5. `reloadWhenRequested` calls `ctx.reload()` as the last thing. `[VERIFIED: edge/register.ts:125-139, 263]`

The reload handler must be created before the browse handler in `register.ts`. Today it is created inside the `handlers` object, after it.

### What happens inside Pi

`ctx.reload()` is `handleReloadCommand()`. `[VERIFIED: PI/dist/modes/interactive/interactive-mode.js:1688-1690, 5622-5718]`

| Case | What Pi does | What our promise does |
| --- | --- | --- |
| a response streams | warning `Wait for the current response to finish before reloading.` | resolves |
| compaction runs | warning `Wait for compaction to finish before reloading.` | resolves |
| an error during the reload | shows `Reload failed: <message>` | resolves |
| success | shows `Reloaded keybindings, extensions, skills, prompts, themes, and context files` | resolves |

**Our code cannot see a failure in the terminal.** A `try` around `ctx.reload()` catches nothing there. The comment in `register.ts` that a failure "reaches Pi, which reports it" stays true.

After a successful reload every use of the old `ctx` throws, because the old runner is invalid. `[VERIFIED: PI/dist/core/extensions/runner.js:489-499, 641-670]` The Pi documentation says to treat the reload as the end of the handler. `[CITED: PI/docs/extensions.md:1528-1536]` The recommendation above needs no use of `ctx` after it.

When an error comes after the old runner was made invalid, our commands are dead until the user types `/reload`. Pi handles that text before any extension command. `[VERIFIED: PI/dist/modes/interactive/interactive-mode.js:2834-2837]` This recovers without a restart, so NFR-2 holds.

### A busy session

Users can open the browser while a response streams. Pi runs an extension command before it looks at the stream. `[VERIFIED: PI/dist/core/agent-session.js:1740-1762; PI/dist/modes/interactive/interactive-mode.js:2898-2905]`

The reload handler checks `ctx.isIdle()`, which is false during a response and during compaction. `[VERIFIED: edge/handlers/plugin/reload.ts:50-53; PI/dist/core/agent-session.js:1148-1150]` Its text is:

```text
The session is busy, so plugins were not reloaded. Ask again once it is idle.
```

These are Claude Code's words, so the typed command keeps them. They do not name Reload now or `/reload`, which D-22 wants. Give `makeReloadHandler` no new behavior. Let the browse handler pass its own sentence through an optional parameter, for example `The session is busy, so plugins were not reloaded. Wait until it is idle, then use Reload now or /reload.` The checks stay in one place.

### Scenarios that prove it

- **Reload works:** open the browser, install a plugin with a command, use Reload now, wait for Pi's line `Reloaded keybindings, …`, then run the plugin's command in the same terminal. `features/plugin/reload.feature` already asserts that line in the terminal.
- **Reload refused:** start the terminal with the scripted model, let a prompt run `bash` with a `sleep`, open the browser, choose Reload now, read the refusal, wait for the end of the turn, open the browser again and see the notice. `reload.feature` has the same idea for a session over RPC (`"while the tool of the prompt … runs"`). That step is in `features/step_definitions/command.steps.ts:208`. A terminal form of that step was not found.
- **Reload fails:** no supported way to force `Reload failed` in a real Pi was found. Cover it in a unit test: the session object keeps its flag after `ctx.reload()` rejects or resolves without a new factory run.

## The input lock and its races (question 5)

### Today

`[VERIFIED: edge/browser/plugin-browser.ts, lines as given]`

- `submit` (768) sets `writing = true`. Its `finally` calls `dropFrame()` and clears the flag.
- `handleInput` (913): while `writing`, Ctrl+C and Escape close the browser, and every other key is dropped (920-926). While `reading`, or while a notice was not drawn yet, every key but Escape is dropped (930-932).
- `isBlind` (973) blocks the mouse in the same three cases.
- `feedback` (1864) shows `  Working…` for both flags.
- `inspect` (352) uses `epoch` so that a late Info cannot open its page. `back` (341) raises `epoch`.
- `pending` (286) holds one promise. `settle` (314) waits for it after closing.

### What assumes that nothing arrives

| # | Code | What goes wrong once users can move |
| --- | --- | --- |
| 1 | `reconcile` (865) rebuilds the stack from the current route and opens the detail page again | the page and the marker of a user who went elsewhere jump. The route no longer belongs to the operation |
| 2 | `reconcile` calls `inspect`, which raises `epoch` | an Info that the user opened meanwhile is dropped without a word |
| 3 | the check `notice.presented === false` (930, 976) | keys typed at the moment a late result arrives are lost, for example in a search |
| 4 | `submit`'s `finally` calls `dropFrame()` (777) | a press of the mouse between press and release is canceled, and the frame has no targets until the next draw |
| 5 | the `catch` of `refresh` in `mutate` (832-846) empties the lists and the stack | a failed refresh throws a reading user out of the page |
| 6 | `reconcile` replaces `markets`, while pages hold the old entry objects | Install from an open page uses an old `MarketplaceEntry`. `sourceIdentities` in `browse.ts:464-471` is a new `WeakMap` after each refresh, so the check of the target fails with a wrong reason |
| 7 | `reconcile` clears the queries of empty tabs (876) while a field can be open | `editor.text` and the query differ |
| 8 | `pending` is one slot | a second operation would replace it, and closing would wait for the wrong one. D-05 prevents that only if the check stands at every start |
| 9 | `mutate` returns when `closed`, before `this.reload ||= result.reload` (812-816) | the reload notice is lost after closing |
| 10 | `toggle` on Installed pushes a page and inspects before `submit` | the check for a running operation must stand before the inspection, not in `submit` |
| 11 | `inspectOffer` of the install form and `removalPreview` read data and then enable the button | a fetch that ends in between changes the offer. The existing comparison `The offer changed. Check it again.` catches it. Keep it |
| 12 | `dismissNotice` on every key (1063) | an error of an operation that ended elsewhere disappears with the next key. D-10 says that it stays until the page changes |
| 13 | Escape while `writing` closes the browser | Escape must go back one page again. Only Escape on a root tab closes |
| 14 | `feedback` puts Working in the place of the notice | the notice of a finished action and the progress of a fetch need an order. Progress wins until the end |
| 15 | the timer of a notice (new) | it can fire after closing. Clear it in `dispose` |
| 16 | `dispose` can come from Pi, not from `close()` | abort the fetch in `dispose`, so every way out is covered |

### Rule for the result

1. Store the message and the reload flag in the session. Always, also when the browser is closed.
2. If the browser is closed, stop.
3. Set the notice. Read the data again. On an error of the read, keep the old lists and say so.
4. Swap the lists. Find the objects of every page on the stack again by scope, marketplace and name. Keep search, scope, filters, the open field and the marker by id.
5. Move the page only when the user still stands on the page that started the operation. Compare the `Position` object that started it with the current one. A user who left and came back counts as elsewhere, which is the safe side.
6. Keep the "drop input until drawn" rule only for step 5, because there the rows under the marker change. In all other cases accept input.

`Position` objects are created new for each page, so identity works for step 5. `[VERIFIED: edge/browser/plugin-browser.ts:333-350]`

## Inventory of prototype behavior (question 6)

All lines are in `terminal.mjs` at the pin. "Phase" says who delivers a row.

### G. Messages

| ID | Behavior | Lines | Phase |
| --- | --- | --- | --- |
| G1 | Tabs: Browse, Installed, Marketplaces, Pending, Messages, Settings | 88 | 3, Pending 7 |
| G2 | Label `Messages (N)` when not empty, `100+` above 100, independent of the scope | 3463-3466 | 3 |
| G3 | The layout uses the widest form of all six labels, so a message never moves it | 3464-3466 | 3 |
| G4 | Compact strip: `‹ Name i/N ›`, then two spaces and a muted `Messages (N)` that takes a click, except on Messages | 3483-3506 | 3 |
| G5 | Messages has the Scope row when there is any message, and no search field | 817, 406-411 | 3 |
| G6 | A row: `✓` or `⊘`, the text, `  [scope]`. A message for both scopes has both tags and matches every filter | 1154-1166, 799 | 3 |
| G7 | Second line of a row: the first command, and `  +N more` for several commands | 1154-1166 | 3, batches 4 |
| G8 | Newest first. The stored text has no `See Messages.` | 351-376 | 3 |
| G9 | `Clear messages ^L` in the row of controls, only when there is a message | 852-853 | 3 |
| G10 | Title `Clear all messages?`, text `Delete all N messages of the history.` or `Delete the one message of the history.`, buttons Cancel (selected) and Clear. No message after it | 2226-2229, 2417-2421, 3252, 3908-3916 | 3 |
| G11 | Page `Message`: text, `Scope: …`, command, a gap, then actions: Open plugin, Open marketplace, Retry, Dismiss message | 1669-1743 | 3 |
| G12 | Empty text: `No messages in <scope>. Operation results appear here.` | 3311 | 3 |
| G13 | Open marketplace shows for a subject that is a marketplace. In Phase 3 that is a message of `Fetch plugins` | 1669-1743 | 3 |
| G14 | The fixture of 105 messages has texts of marketplace commands | 302-320 | comparison only |

### N. Notice and footer

| ID | Behavior | Lines | Phase |
| --- | --- | --- | --- |
| N1 | A success clears on the next input, or after 10 000 ms with an unreferenced timer | 343-376 | 3 |
| N2 | An error clears when its page changes: a new page, back, or another tab | 378, 663, 705 | 3 |
| N3 | `See Messages.` ends the notice of an error that can be retried. It is dropped when the text would not fit | 351-376, 3595-3605 | 3 |
| N4 | At most two rows. The text wraps at the width minus 5, and the rest is cut on the last row | 3724-3728, 3932-3940 | 3 |
| N5 | A long success starts with `See Messages.` (TUI-S61) | reference launcher, `scripts/tui-reference.mjs:258` | 3 |
| N6 | Footer: range, three spaces, `Changes applied. Reload now ^R` in the accent color. It takes a click | 3953-3961 | 3 |
| N7 | Ctrl+R works on every page and in every field while a reload is due, and only then | 4112-4117 | 3 |
| N8 | A fetch sets no reload. An install sets it only when it installed something new | 3063-3066 | 3 |

### F. Fetch

| ID | Behavior | Lines | Phase |
| --- | --- | --- | --- |
| F1 | `Fetch` on a plugin page, after Install or the actions of an installed plugin and before Info | 1383-1415, 1915-1918 | 3 |
| F2 | `Fetch plugins` on a marketplace page. On the pin it stands between Update plugins and Reinstall plugins | 1447-1470 | 3 |
| F3 | A form that only names its scope runs at once. So F1 and F2 open no form | 941-964 | 3 |
| F4 | Page `Fetch plugins` with the rows All, Project and User. A scope without a source is a grey row with `No sources need fetching in this scope` | 1931-1958 | 3, entry open |
| F5 | Results: `Fetched name.`, `Fetched N plugins.`, `Fetched N plugins of market.` | 3146-3225 | 3 |
| F6 | Failure: `Fetch failed for name: source unreachable.` | 2517-2526 | 3 |
| F7 | The result names the scope when both scopes hold the same name (TUI-S74) | 2371-2407 | 3 |
| F8 | After a fetch the plugin page stays and shows the new state | 3076-3095 | 3 |
| F9 | A plugin that turned out unavailable leaves the selection | `deselect` | 4 |

For F4, `All` runs the command without `--scope`, which fetches Project and then User. `[VERIFIED: orchestrators/plugin/fetch.ts:263-293]`

### R. Retry

| ID | Rule for the operations of Phase 3 | Lines |
| --- | --- | --- |
| R1 | Needs an error, a stored intent and no `noRetry` | 1261-1262 |
| R2 | Install: the plugin is in the catalog, not blocked, its marketplace can serve the scope and layer, and the chosen layer does not declare it yet | 1246-1259, 1265 |
| R3 | Fetch: the plugin is still in the catalog, or the marketplace still exists in the scope | 1266-1279 |
| R4 | Enable, Disable, Uninstall: the record exists and the chosen layer declares it | 1291-1298 |
| R5 | Disable only while enabled. Enable only while disabled | 1299-1300 |
| R6 | Retry checks again, returns to Messages, then runs. Uninstall opens its confirmation page | 1713-1735 |
| R7 | On Messages the list goes to the top after a retry | 3073 |

### S. Settings

The pin has Autoapply, Import, Reset, Reload now and Help (1167-1193). Phase 3 ships `Reload now` with `Reload Pi even when no plugin changes are pending`. Autoapply is Phase 7. Import, Reset and Help are Phase 8. Settings has no Scope row (817) and no range.

### What the prototype does not have

Progress, Cancel, `Canceling…`, and a result that arrives late. The prototype ends every operation at once. These behaviors are proved in Pi only.

## Retry in Pi

The prototype runs an install at once. Pi's install compares the offer that the user confirmed with a new inspection (`confirmed` in `browse.ts:507-541`). Store the confirmed Info in the intent, and only for an install. When it still matches, Retry installs. When it does not, open the install form with the stored scope and layer. That asks again exactly when something changed.

| Operation | Stored intent |
| --- | --- |
| Fetch | plugin, marketplace or all, the scope, and the keys that are not done |
| Install | plugin key, scope, `local`, confirmed Info |
| Enable, Disable | plugin key, scope, `local` |
| Uninstall | plugin key, scope, `local`. The preview is never stored |

For the second check, read the data again (`refresh()`) before the rule runs. The lists can be old when another Pi changed something. Batches do not exist in this phase, so a message with several commands can only be shown from test data. Prove the row `+N more` in a unit test.

## The Cancel key (question 7)

**Use Ctrl+X, shown as `Cancel ^X`.**

| Where | Taken keys | Ctrl+X |
| --- | --- | --- |
| text field | Ctrl+A, B, E, F, K, U, W, Y; Ctrl and Alt with arrows, Home, End, Delete, Backspace; Alt+B, D, F, Y `[VERIFIED: edge/browser/text-editor.ts:84-125, 233]` | free. A control character is never typed (`typedText`, 19-31) |
| controls | Ctrl+S, Ctrl+F today. Ctrl+R, Ctrl+L in this phase. Ctrl+A, B, N in later phases | free |
| browser | Ctrl+C closes `[VERIFIED: edge/browser/plugin-browser.ts:920]` | free |
| Pi | `app.message.copy` and `app.models.clearAll` `[VERIFIED: PI/dist/core/keybindings.js:51-54, 115-118]` | not reached. The editor and the model page handle these keys, not the terminal |

Pi gives a key first to extension listeners, then checks Shift+Ctrl+D, then passes it to the focused component. `[VERIFIED: PI/node_modules/@earendil-works/pi-tui/dist/tui.js:813-874]` In fullscreen mode Pi's own viewport keys step aside because the browser sets `capturesViewportInput`. `[VERIFIED: PI/node_modules/@earendil-works/pi-tui/dist/tui-alt-screen.js:486; edge/browser/plugin-browser.ts:264]`

Keys that look free but are worse: Ctrl+D is left to the host, Ctrl+Z suspends, Ctrl+Q and Ctrl+V have a meaning in some terminals, and Ctrl+H, I, J and M are Backspace, Tab and Enter.

**Place:** the progress row above the hints. Register its target in the frame that draws it. Put the check for Ctrl+X in the controls, which `act()` looks up before the field (1070). It works on every page then. Add the key to the table in `features/lib/plugin-picker.ts:35-59` and the control to the `TUI-S83` table (`test/edge/browser/plugin-browser.test.ts:3547`).

Suggested rows. The words are open to the UI review of the plan:

```text
  Fetching 3 of 12: lint@tools   Cancel ^X
  Canceling…
  Still installing app. Wait for it to finish.
```

Below the minimum size no control acts. Ctrl+X does nothing there, and Escape closes and so cancels.

## The shown command (question 9)

The shown command is built from typed data, never from the screen or from a result. Fetch, Install, Enable, Disable and Uninstall take only a plugin name, a marketplace name, a scope and `--local`. None of these commands contains the source. `[VERIFIED: edge/handlers/plugin/browse.ts:165-168]` The token check in `browse.ts:203-226` refuses names that are not plain tokens before a handler runs.

A marketplace name can still be chosen by its author, so clean it like all catalog text.

Rules:

1. One function builds the command from the intent. It returns text for display only.
2. Before storage, pass text and command line by line through `redactShownText`, then through `clean`. `redactShownText` removes credentials in URLs, headers and known token shapes, and shortens absolute paths. `[VERIFIED: shared/redact-absolute-paths.ts:14-27; shared/redact-credentials.ts:76-160]` Line by line matters, because the path rule can cut the rest of a text.
3. Draw it through `safeProse`, so it cannot look like a control or a result. `[VERIFIED: edge/browser/browser-text.ts:31-38]`
4. Retry takes only the typed intent. No function accepts a command string as input.
5. The intent also stays in memory only. It holds names, a scope, a layer and Info. It never holds a source.
6. Nothing writes messages to a file, to `pi.appendEntry` or to the debug log.

Prove rule 2 with a marketplace whose source has a token (the steps of the C8 cases) and a failed fetch. The step `the terminal has exposed no source credentials` exists.

## Architecture Patterns

### Data flow

```text
 key or click
     |
     v
 PluginBrowser --- starts an operation? --- one runs already --> "Still fetching …"
     |                     |
     | no                  | yes, free
     v                     v
 move, search,       Operation record (label, start position, AbortController, progress)
 tab, Info                 |
     |                     v
     |              browse.ts: abort scope + both gates + captured output
     |                     |
     |                     v
     |              fetch handler --> fetchPlugins loop --> clone cache --> git --> repository
     |                     |                |
     |                     |                +-- progress events --> progress row
     |                     v
     |              result
     |                     |
     |        +------------+---------------+
     |        v                            v
     |   BrowserSession              browser still open?
     |   (message, reload flag)        | no: stop
     |        |                        | yes: notice, refresh, swap data
     |        |                        v
     +--------+------------------> user stayed? yes: update the page. no: leave it
              |
              v
   Reload now: close --> settle --> reload handler (checks) --> command ends --> ctx.reload()
```

### Recommended module split

`plugin-browser.ts` has 1972 lines. Do not add the new pages to it.

| Module | Holds |
| --- | --- |
| `edge/browser/browser-session.ts` | messages, count label, add, dismiss, clear, reload flag |
| `edge/browser/operation.ts` | the running operation, its progress text, the refusal text, the groups of a canceled fetch |
| `edge/browser/message-rows.ts` | rows and page of a message, shown command |
| `edge/browser/retry.ts` | intents and the pure rules R1 to R5 |
| `edge/browser/tab-strip.ts` | labels, positions, the compact strip (moved out of the browser) |

Each new module needs its paired test with 100% direct coverage. The names are a proposal.

### Pattern 1: the flag that nobody clears

The session object starts without a reload flag. A successful change sets it. Only a new extension instance is without it. So a refused, failed or skipped reload keeps the notice by itself.

### Pattern 2: one check where an operation starts

```typescript
private start(label: string, run: (operation: Operation) => Promise<void>): void {
  if (this.operation) {
    this.say("Still " + this.operation.label + ". Wait for it to finish.");
    return;
  }
  …
}
```

Fetch, Install, Enable, Disable, Uninstall, Space on Installed, Retry and Reload now all go through it. The line that says what still runs is not a result, so it adds no message.

### Pattern 3: results belong to the operation

See "Rule for the result". Store, then draw, then maybe move.

### Pattern 4: rows on demand

Give the message list to the same viewport code as the plugin lists, with a function that formats one record. Copy the test shape of `test/edge/browser/plugin-browser.test.ts:1428-1452` with 100 and 2000 messages.

### Anti-patterns to avoid

- **A `try` around `ctx.reload()` as proof of failure.** It sees nothing in the terminal.
- **A copy of the fetch loop in the browser**, one handler call per plugin. It opens a new transport check for each plugin and breaks D-02.
- **The error kind as the sign of a cancel.** Use `signal.aborted`.
- **A `writing` check left in `handleInput`.** It brings the lock back.
- **Catalog objects in a stored intent.** They are old after the first refresh. Store keys.
- **A widget timer without a cleanup.** It keeps Pi's process or a closed browser busy.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
| --- | --- | --- | --- |
| stopping git | your own kill | `runWithGitAbortSignal` | it kills the whole process group and types the error |
| fetching | a second path | the handler of `/claude:plugin fetch` | gates, locks, redaction |
| reload | `ctx.reload()` in the browser | `makeReloadHandler` and `requestReload` | the order after the command |
| lists, paging, clicks | new code | `browser-list.ts`, `viewport.ts`, `pointer.ts` | tested in Phase 2 |
| redaction | new patterns | `redactShownText`, `clean`, `safeProse` | many credential forms |
| confirmation page | a new one | the removal page with Cancel selected | keys and focus are proved |
| a slow or broken git host | a fake git program | `hold-git-body` and `404` of the HTTPS host | real git, no network |

## Common Pitfalls

### Pitfall 1: the cancel looks stuck

**What goes wrong:** Cancel seems to do nothing for two seconds or more. **Why:** the grace time of the process, or an ssh probe. **How to avoid:** show `Canceling…` at once and ignore a second Cancel. **Warning sign:** a scenario that expects the result within one second.

### Pitfall 2: a success counted as canceled

**What goes wrong:** the abort comes after the last target finished. **How to avoid:** a target that is not failed keeps its outcome. If every target finished, report a normal fetch and no cancel. PBO-03 forbids the other claim.

### Pitfall 3: closing waits for the network

**Why:** `settle()` awaits the operation. **How to avoid:** abort in `dispose()`, before `settle()`. Test it with a held response.

### Pitfall 4: the timeout of a held response is not the cancel

A held fetch also ends after `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`. A scenario must cancel well before that and assert the word for canceled, or it passes for the wrong reason.

### Pitfall 5: keys lost when a result arrives

See race 3. **Warning sign:** a search with a missing letter in a scenario with a late result.

### Pitfall 6: the message count changes the layout

With five tabs the row is shorter than on the pin. If the thresholds are computed from the five labels, the strip changes in Phase 7 again. Keep the present limits: all tabs from 80 columns, no logo from 80 to 87. They already match six tabs. `[VERIFIED: edge/browser/plugin-browser.ts:1256, 1273; terminal.mjs:3464-3466]`

### Pitfall 7: the phase number in STATE.md

`tui-compare.mjs` reads `current_phase`. At 3, all rules with `due: 3` stop at once, and nearly every case fails until the tab strip and the reload notice are done. `tui-scenarios.mjs` refuses to run at all unless the phase is 2. `[VERIFIED: scripts/tui-compare.mjs:1596-1601; scripts/tui-scenarios.mjs:1469-1477]` `.planning/STATE.md` says 2 today. Do the tab strip, the notice and the tools in the first wave.

### Pitfall 8: complexity limits

`mutate`, `reconcile`, `handleInput` and `actions` are near the limits. New cases of a switch and new pages push them over. Split before you add.

### Pitfall 9: two captures on one run

Info during a fetch opens a second capture on the same `run`. Each capture has its own list, so the outputs do not mix. They do share `commandState`, whose `needsReload` is read only for an unexpected error. `[VERIFIED: shared/notification-dispatch.ts:116-165]` Do not derive the reload flag from that state.

### Pitfall 10: unused exports

A control type or a session method with no caller yet fails `npm run fallow`. Land each export with its first use.

## What must change in the evidence tools (question 8)

### Rules to delete

| Rule | Place |
| --- | --- |
| `Pending, Messages…, Settings` (three forms), `Messages (1)`, `Messages (2)`, `Compact tab count`, `Reload now ^R` | `scripts/tui-compare.mjs:293-317` |
| `Fetch` on a remote or partial page | `scripts/tui-compare.mjs:966` |
| the result document: `overflowCases`, `checkResultPrompt`, `resultDocument`, `openResult`, and their self-tests | `scripts/tui-compare.mjs:1355-1405, 1507, 2660-2690, 2815-2835` |
| the replacement of the reload notice, and `Fetch` in the hidden labels | `scripts/tui-scenarios.mjs:378, 397` |
| the guard for phase 2 | `scripts/tui-scenarios.mjs:1473-1477` |
| the text that seeds a long result | `scripts/tui-reference.mjs:252-262`. Keep it if the pin still needs it for the two-row form |

### Rules to write anew

| Difference | Due | Note |
| --- | --- | --- |
| ` Pending ` missing between Marketplaces and Messages | 7 | the rest of the strip moves nine cells to the left. The present rule only blanks the end of the row, so `applyControl` needs a form that moves cells |
| `/6` to `/5`, and the position of Messages (5 to 4) and Settings (6 to 5) | 7 | |
| Autoapply on Settings | 7 | `omitRow` |
| Import, Reset, Help on Settings | 8 | `omitRow` |
| the time of a message | none: D-13 shows no time, as the pin | no rule |
| ` · ? help` | 8 | exists, stays |

**Ways to Messages in a route:** press Left twice from Browse. Both sides wrap around to Settings and then Messages. Right from Marketplaces goes to Pending on the pin only. For Reload now on Settings the pin needs three more Down keys. `startsOnInstall` (955) shows how to send an extra key to the pin and record it.

The page of a remote plugin still starts on another row than the pin, because Install comes in Phase 4. The extra `End` for the pin stays until then. With Fetch present, check which row the marker of Pi starts on. Fetch stands first there.

### Texts and files with the old notice

`Run /reload after closing.` appears in ten feature files, about 70 times, and in `features/step_definitions/plugin/picker.steps.ts`, `features/lib/picker-inspection.ts`, `scripts/tui-verify.mjs`, `scripts/tui-case-proof.mjs`, the two scripts above, two unit test files and README.md. The most uses are in `navigation.feature` (22), `install-results.feature` (15) and `install.feature` (11). Changed steps change the fingerprints in `scripts/tui-browser-evidence.json`, so the whole ledger is recorded again at the end.

### Cases that lose their page

`R13-overflow` and `R14-long` open the full result. `[VERIFIED: scripts/tui-browser-evidence.json:71, 82; features/plugin/tui/install-results.feature:140, 786]` Change them: two rows with `See Messages.` first, and the last warning read on the message page. Keep both scenarios, because they prove that no warning is lost. Also update `docs/interactive-tui-harness.md`, which names `R14-long`, and mark D-PBT-05 as ended in PROJECT.md.

### Cases to add

| Area | On both sides | In Pi only |
| --- | --- | --- |
| Messages | empty tab, one success, one error, scope filter, 105 messages, clear with Cancel and Clear, dismiss, both sizes of the strip | history after reopening, history after a reload |
| Message page | text, scope, command, Open plugin, plugin gone | a credential in the source |
| Retry | retry gone after the target was resolved, Uninstall asks again | retry after a repaired git host |
| Fetch | plugin page, marketplace page, scope page | progress, cancel between targets, cancel inside one, close during a fetch, result after a tab change, failed fetch keeps the rows |
| Reload | notice on tabs and pages, click on it | real reload, refused reload, notice after reopening |

The Pi-only titles go into `onlyInPi` (`scripts/tui-scenarios.mjs:1439`). Each case also needs an entry in `tui-browser-cases.mjs`, its number of steps in `tui-compare.mjs`, a fault run and a ledger row, as `02-CASES.md` describes.

### Stand-ins for a slow or broken fetch

The HTTPS git host of the harness is a loopback server with real git behind it. It can already do what this phase needs. `[VERIFIED: features/lib/https-git-host/server.ts:79-92, 262-329]`

| Need | Stand-in |
| --- | --- |
| a fetch that waits | arm `hold-git-body`: `Given the git host holds the response body for the plugin "ghp"` (`features/step_definitions/git-host.steps.ts:196`) |
| a fetch that fails | `Given the git host answers 404 for the plugin "ghp"` |
| a host that recovers | `Given the git host serves the plugin "ghp" again` |
| proof that the request is open | the request log says `pending` |
| proof that nothing more was fetched | the request log after the cancel |
| a taken lock | `another process holds the state lock of the project scope` |
| a slow ssh probe | `the user's ssh never answers for "github.com"` |

To cancel **between** two targets: serve the first plugin and hold the second. That is a cancel inside the second. A real gap between two targets is too short to hit from a terminal. Prove the check between targets in the unit test of `fetch.ts`, where the first target aborts the signal. In the terminal, prove the three groups with three plugins: one served, one held, one never requested.

`background-update.feature:118` already cancels a held git request in a real Pi. Its step file, `features/step_definitions/marketplace/background-update.steps.ts:58`, shows how to wait until the request is in flight. It uses `gitHost.waitForRequestAfter` and `gitHost.waitForRequestsSettledAfter` (`features/lib/https-git-host/server.ts:518, 543`). The long wait of 30 seconds in that scenario is the cap of the background gate, not the time that an abort needs.

## Order of work

1. Session object, tab strip with five tabs, reload notice, Settings with Reload now, and the matching rules of the tools. The comparison is red until this is done.
2. Messages: rows, page, clear, dismiss. Remove D-PBT-05.
3. The operation record and the free navigation, still with the operations that exist.
4. The fetch control, its handler parameter and eligibility.
5. Fetch in the browser: labels, progress, Cancel, closing.
6. Open plugin and Retry.
7. Evidence: full comparison, faults, ledger, `03-CASES.md`.

Steps 2 and 4 touch different files and can run side by side. Steps 1, 3, 5 and 6 all change `plugin-browser.ts` and must follow one another.

## Code Examples

These are sketches from the code that was read. They were not compiled.

### The loop with a stop

```typescript
// orchestrators/plugin/fetch.ts, around line 183
control?.onProgress({ kind: "started", total: work.length });
for (const target of work) {
  if (control?.signal.aborted) {
    break;
  }

  control?.onProgress({ kind: "target", key: keyOf(target), name: target.entry.name });
  // eslint-disable-next-line no-await-in-loop -- each unpinned fetch locks the scope (retries: 0)
  const row = await fetchOne(target, deps);
  const canceled = control?.signal.aborted === true && row.status === "failed";
  control?.onProgress({
    kind: "settled",
    key: keyOf(target),
    outcome: canceled ? "canceled" : row.status === "failed" ? "failed" : "fetched",
  });
  …
}
```

`no-nested-conditional` forbids the last line as written. Use a small function.

### The abort scope in the browse handler

```typescript
// edge/handlers/plugin/browse.ts
await runWithGitAbortSignal(control.signal, () => handlers.fetch(args, ctx, run, undefined, control));
```

Info that runs at the same time is outside this call, so its git commands are never stopped by it.

### Reload after the browser closed

```typescript
// edge/handlers/plugin/browse.ts, after the finally block
if (session?.reloadRequested) {
  await reload("", ctx, run);
}
```

### The timer of a success

```typescript
this.timer = setTimeout(() => {
  this.notice = undefined;
  this.options.tui.requestRender();
}, 10_000);
this.timer.unref();
```

Clear it on a new notice, on dismissal and in `dispose()`. Start it when the notice was drawn, not when it was made.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
| --- | --- | --- | --- |
| A1 | No common terminal keeps Ctrl+X for itself | The Cancel key | users need the pointer, or another key |
| A2 | A module variable could survive a reload through a module cache | Who owns the history | none, the design avoids it |
| A3 | The scripted model and a typed browse command work together in one terminal session of the harness | Scenarios that prove it | a new step is needed |
| A4 | A canceled fetch settles in about two seconds in a real run. Read in code, not measured | Fetch | longer waits in scenarios |
| A5 | Running `redactShownText` twice on a text changes nothing more | The shown command | a message shows more `***` than the notice |
| A6 | Pi's `Reload failed` can hardly be forced in a test without changing Pi | Scenarios that prove it | a missing scenario |
| A7 | The browser's marker starts on Fetch for a remote plugin and the comparison can align it | Evidence tools | one more rule |

## Open Questions (RESOLVED)

1. **Where does a user start a fetch of every plugin in Phase 3?** (RESOLVED)
   - Known: the pin has it in `Actions ^A` on Installed. `01-CASES.md` gives that menu to Phase 5.
   - Answer in CONTEXT.md: `Actions ^A` on Installed ships now with `Fetch plugins` alone, and Phase 5 adds its rows. Then the page and its place match the pin. The other rows get rules with the due phase 5.
2. **Does an operation that ends after closing add its message?** (RESOLVED)
   - Answer in CONTEXT.md (D-06): yes. The session gets its message and its reload notice.
3. **Can a canceled fetch be retried?** (RESOLVED)
   - Answer in CONTEXT.md (D-08): yes, for the targets that are not done.
4. **Which sign does a canceled result have?** (RESOLVED)
   - Answer in CONTEXT.md (D-08): `⊘`, because the request was not completed. Example: `Fetch canceled: 1 fetched, 1 canceled, 2 not started.`
5. **Which text does a refused reload show?** (RESOLVED) D-22 says what the user must learn. The typed command keeps its words, and the browser gets a sentence of its own, which 03-01-PLAN.md gives. See "A busy session".
6. **Which format has the time?** (RESOLVED)
   - Answer in CONTEXT.md (D-13): none. A message shows no time, as in the prototype.

## Decisions to revisit

- Ctrl+X as Cancel.
- `Canceling…` as a separate state.
- The history has no upper limit. A message is small, but an install that failed also keeps its confirmed Info.
- A user who left the page and came back does not get the page change of TUI-S71.

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
| --- | --- | --- | --- | --- |
| Node | everything | yes | 26.15.1 (CI uses 24) | none |
| git | fetch scenarios | yes | 2.56.1 | none |
| Python 3 | the terminal driver | yes | 3.15.3 | none |
| `@xterm/headless` | comparison | yes | in `node_modules` | none |
| Pi 1.9.1 | all TUI scenarios | yes | 1.9.1 | none |
| Chromium of Playwright | `npm run test:tui` only | not checked | unknown | skip locally, run in the phase gate |

**Missing dependencies with no fallback:** none found.

## Validation Architecture

### Test framework

| Property | Value |
| --- | --- |
| Framework | `node:test`, cucumber-js in a real Pi terminal, pinned comparison |
| Config file | `cucumber.json`, `package.json`, `scripts/tui-*.mjs` |
| Quick run command | `npm run test:coverage:direct -- test/edge/browser/<module>.test.ts` |
| Full suite command | `npm run check` |

| Purpose | Command |
| --- | --- |
| Scenarios on the pin | `node scripts/tui-scenarios.mjs '^<title>'` |
| Scenarios in Pi | `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '<title>'` |
| One comparison case | `node scripts/tui-compare.mjs --case <ID>` |
| Everything on the pin and in Pi | `node scripts/tui-compare.mjs --all` (about two hours) |
| Tools | `node scripts/tui-compare.mjs --self-test`, `node scripts/tui-browser-cases.mjs --test-audit`, `--audit-cases` |

Set `TMPDIR` to a folder on disk first, for example `/var/tmp/pbt`. Run one comparison at a time.

### Phase requirements to test map

| Req | Behavior | Test type | Automated command | File exists? |
| --- | --- | --- | --- | --- |
| PBC-05 | Fetch shows for a remote plugin and an unpinned git source, and for no other | unit, scenario | `browse.test.ts`, new `features/plugin/tui/fetch.feature` | unit yes, feature no |
| PBC-05 | rows, Info and Filters show the new state, and search and marker stay | scenario | `fetch.feature` | no |
| PBC-05 | a failed fetch keeps the rows | scenario with 404 | `fetch.feature` | no |
| PBO-02 | tabs, search and Info work while a fetch is held. A second action is refused with one line | scenario with a held response, unit for each action | `fetch.feature`, `plugin-browser.test.ts` | no, extend |
| PBO-02 | a result after a tab change moves nothing | unit, scenario | `plugin-browser.test.ts`, `fetch.feature` | extend |
| PBO-02 | a result after closing draws nothing and keeps the reload flag | unit | `plugin-browser.test.ts` | extend |
| PBO-03 | the loop stops between targets. Three groups | unit | `test/orchestrators/plugin/fetch.test.ts` | extend |
| PBO-03 | cancel inside a target leaves no staging folder, the old mirror and no lock | scenario: a second typed fetch succeeds after it | `fetch.feature` | no |
| PBO-03 | Install, Enable, Disable and Uninstall show no Cancel | unit | `plugin-browser.test.ts` | extend |
| PBO-04 | 10 seconds, next input, error until the page changes | unit with mock timers | `plugin-browser.test.ts` | extend |
| PBO-04 | two rows, `See Messages.` first, last warning on the message page | scenario, comparison `R13-overflow`, `R14-long` | `install-results.feature` | change |
| PBO-04 | counts, `100+`, scope filter, clear with Cancel, dismiss | unit, scenario, comparison | new `messages.feature` | no |
| PBO-04 | as many formatted rows for 100 as for 2000 messages | unit | `plugin-browser.test.ts` | extend |
| PBO-04 | no credential in text or command | unit, scenario | `message-rows.test.ts`, `messages.feature` | no |
| PBO-05 | the rules R1 to R5 | unit table | `retry.test.ts` | no |
| PBO-05 | Retry after the host recovered. Retry gone after another terminal solved it. Uninstall asks again | scenario | `messages.feature` | no |
| PBO-06 | a plugin works after Reload now | scenario in a real Pi | new `reload-now.feature` | no |
| PBO-06 | a busy session refuses, the notice stays, the second try works | scenario with the scripted model | `reload-now.feature` | no |
| PBO-06 | the notice shows after reopening, and not after a fetch | scenario | `reload-now.feature`, `fetch.feature` | no |

The strongest check for PBO-03 is the request log of the git host. After a cancel it must show no request for the third plugin.

### Sampling rate

- **Per task commit:** direct coverage of the changed pairs and the scenarios of the area. The hook runs `npm run check:commit`.
- **Per wave merge:** `npm run check`, and the comparison cases of the area at 60×20, 80×24 and 100×32.
- **Phase gate:** `npm run check`, both Cucumber profiles over `features/plugin/tui`, `tui-scenarios.mjs`, `tui-compare.mjs --all`, `--self-test`, `--test-audit`, `--audit-cases` and `npm run test:tui`, all on one tree.

### Wave 0 gaps

- [ ] `scripts/tui-compare.mjs`: delete and rewrite the rules above, with a self-test for the moved strip
- [ ] `scripts/tui-scenarios.mjs`: the phase guard, the notice, six and five tabs
- [ ] `features/lib/plugin-picker.ts`: Ctrl+X, Ctrl+R, Ctrl+L, a reader for the progress row and for the notice
- [ ] steps: open the browser while a held request is in flight, wait for the pending request, open it while the scripted model works
- [ ] `scripts/tui-case-proof.mjs`: faults for progress, groups, count, command and reload notice
- [ ] `03-CASES.md`

No framework install is needed.

## Security Domain

`security_enforcement` is not in `.planning/config.json`, so it counts as enabled, at ASVS level 1.

### Applicable ASVS categories

| Category | Applies | Control |
| --- | --- | --- |
| V2 Authentication | no | git uses the user's own setup, unchanged |
| V3 Session management | no | the history is program memory, not a login session |
| V4 Access control | yes | every action keeps both gates and the confirmation. Retry does not skip the confirmation of Uninstall |
| V5 Input validation | yes | the token check of names, `clean`, `safeProse`, no command string as input |
| V6 Cryptography | no | none |
| V7 Errors and logging | yes | `redactShownText` before storage. No history on disk or in the debug log |

### Known threat patterns

| Pattern | STRIDE | Mitigation |
| --- | --- | --- |
| a credential of a source appears in a message or command | Information disclosure | build the command from names only, redact before storage |
| a catalog name or a git error draws a false result or control | Spoofing | `clean` and `safeProse` on every row |
| a stored command is run again after it was changed | Tampering, elevation | Retry reads the typed intent only |
| Retry acts on a plugin that changed since the confirmation | Tampering | compare the confirmed Info, new preview for Uninstall |
| repeated keys start many git processes | Denial of service | one operation at a time, no queue |
| a cancel leaves processes behind | Denial of service | the process group is killed. Assert it with the request log |
| the browser reports a cancel or a rollback that did not happen | Repudiation | groups come from the outcome of each target |
| a fetch follows a hostile repository | Tampering | unchanged: hardened git, containment and submodule checks of the fetch code |

## Sources

### Primary (HIGH confidence)

- The source files, scripts, features and Pi 1.9.1 files named with lines above, read on 2026-12-24
- `terminal.mjs` at the pin, `.planning/sketches/MANIFEST.md` (TUI-S11, S15, S28, S44, S57, S61, S71, S107, S108)
- `PI/docs/extensions.md`, section `ctx.reload()`
- `03-CONTEXT.md`, `01-CASES.md`, `02-CASES.md`, `docs/interactive-tui-harness.md`

### Secondary and tertiary

- None. No web search was used. No upstream question about Claude Code came up, because the pinned prototype governs this interface.

## Metadata

**Confidence breakdown:**

- Fetch, abort and lock: HIGH. The whole path was read. The time of a cancel was not measured.
- Reload of Pi: HIGH for the order and the swallowed errors. The failure case was read, not seen.
- Races: MEDIUM. They come from reading. Others can appear once the lock is gone.
- Evidence tools: MEDIUM. The rules were read. The effect of a moved strip on 100 cases was not tried.

**Research date:** 2026-12-24
**Valid until:** 2027-01-23 for our code. Read the reload section again when Pi changes its version.
