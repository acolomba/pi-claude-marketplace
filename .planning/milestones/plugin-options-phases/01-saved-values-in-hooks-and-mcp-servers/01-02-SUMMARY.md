---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 02
subsystem: notifications
tags: [config-io, notifications, closed-sets, wire-schema, redaction]

requires: []
provides:
  - "loadConfig reports a config file that is not JSON without a word of the file"
  - "the plugin status configured, with PluginConfiguredMessage, in text, JSON, the browser maps, and the schema"
  - "the reason invalid options, a ContentReason and a FailureReason"
affects: [configure command, load rows, plugin list, plugin info]

actuals:
  tokens: 18022
  tasks: 3
  commits: 3
plan_head_before: 054d670e19a82fa4e28bd1941ebcb31d21703718
plan_head_after: 817be5841c824afbca9cabae4aa68dce2d9c7c20

tech-stack:
  added: []
  patterns:
    - "A parser's message is read for its position only, from its end, and never passed on"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/persistence/config-io.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notify-reasons.ts
    - schema/claude-plugin.schema.json
    - docs/output-catalog.md
    - docs/json-output.md
    - features/plugin/configuration.feature

key-decisions:
  - "The error of a config file that is not JSON is built from fixed words, a line, and a column"
  - "PluginConfiguredMessage is exported, because fallow refuses a private type in the exported row union"

patterns-established: []

requirements-completed: [OPTST-05, OPTCMD-03]

coverage:
  - id: D1
    description: "The row of a config file that does not parse holds no text of the file"
    requirement: "OPTST-05"
    verification:
      - kind: e2e
        ref: "features/plugin/configuration.feature#A load reports a config that does not parse and quotes nothing from it (D-PO1-09)"
        status: pass
      - kind: unit
        ref: "test/persistence/config-io.test.ts#D-PO1-09: quotes nothing of the file for a text at ..."
        status: pass
    human_judgment: false
  - id: D2
    description: "A configured row renders in text and in JSON, with and without a cause"
    requirement: "OPTCMD-03"
    verification:
      - kind: unit
        ref: "test/shared/notification-dispatch.test.ts#D-PO1-07: a configured row ..."
        status: pass
    human_judgment: false
  - id: D3
    description: "The reason invalid options is in the closed set, the wire maps, the schema, and both documents"
    requirement: "OPTST-05"
    verification:
      - kind: unit
        ref: "test/shared/notification-wire.test.ts#D-PO1-08: accepts the invalid options reason on an installed and on a failed row"
        status: pass
    human_judgment: false
  - id: D4
    description: "The catalog sample of the invalid config row shows the new text"
    verification:
      - kind: other
        ref: "held-back patch, see Open item"
        status: unknown
    human_judgment: true
    rationale: "The change is written and its test passes, but it is not committed: the commit hook cannot pass on this machine for a commit that stages a catalog fixture"

duration: 25min
completed: 2026-12-26
status: complete
---

# Phase 1 Plan 02: Config parse errors without file text, and the words for option rows Summary

> **Update:** Nothing of this plan is held any more. On 2026-12-26 the maintainer approved that the two IPv6 cases skip themselves on a machine without IPv6 (`65ca5d6`). After that, the three held changes are committed as `d338f7b`, each through the full commit hook. Where the text below says "held" or "not committed", it describes the state before that.

**A broken `claude-plugins.json` is now reported with a line and a column and no text of the file, and the closed sets hold the status `configured` and the reason `invalid options`. One three-line sample change is not committed (see Open item).**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-12-26
- **Tasks:** 3
- **Files modified:** 32, this file not counted

## Open item

The sample of the invalid config row in `docs/output-catalog.md`, its fixture, and the byte count still show the old text. The prose above the sample already describes the new texts, so the document contradicts itself until this is applied.

Why it is not committed: a staged file under `test/` that is no test module makes the commit hook run the direct coverage of every pair. Two cases of `test/platform/http-hook-request.test.ts` (`contacts [::1] directly even with a proxy` and `contacts [::ffff:127.0.0.1] directly even with a proxy`) need IPv6, and this machine's kernel starts with `ipv6.disable=1`. They fail with `EAFNOSUPPORT` and have nothing to do with this change. I did not bypass the hook.

What to apply, on a machine with IPv6 or with the user's word on how to commit it here:

| File | Old | New |
| ---- | --- | --- |
| `docs/output-catalog.md`, sample `invalid-config-abort` | `cause: JSON parse failed: Expected property name or '}' in JSON at position 1 (line 1 column 2)` | `cause: JSON parse failed at line 1, column 2` |
| `test/architecture/catalog-uat/fixtures/plugin-pending.ts` | the same text in `new Error(...)` | `new Error("JSON parse failed at line 1, column 2")` |
| `test/architecture/catalog-uat/catalog-contract.test.ts` | `EXPECTED_UTF8_BYTES = 72_569` | `EXPECTED_UTF8_BYTES = 72_518` |

With the three changes applied, `catalog-contract.test.ts` passed (5 of 5), and so did the fixers and linters of pre-commit. The patch was also saved as `/tmp/claude-0/s/747546746061/scratchpad/01-02-catalog-sample.patch`. That folder does not outlive the session.

## Accomplishments

- `loadConfig` gives `JSON parse failed at line L, column C`, `JSON parse failed: the file ends too early`, or `JSON parse failed`.
- `PluginConfiguredMessage` is a member of the row union. The row has the icon of an installed plugin, the version, the scope bracket under the usual rule, optional reasons, and an optional cause line.
- `invalid options` is the last member of `Reason` and sits in the group of `unreadable`.

## Task Commits

1. **Task 1: A broken config file is reported without its text** - `f63359a` (fix), without the three changes of the open item
2. **Task 2: The plugin status `configured`** - `5e7fba9` (feat)
3. **Task 3: The reason `invalid options`** - `817be58` (feat)

Each commit passed the hook (`npm run check:commit`).

## Checks

| Check | Result |
| ----- | ------ |
| New scenario before the change | failed: the cause quoted the file |
| New unit cases before each change | failed |
| `configuration.feature`, `reset-recovery.feature` (adapter) | passed, 35 scenarios |
| Those two with `reconcile`, `pending`, `missing-config`, `failure-messages` (adapter) | passed, 76 scenarios |
| Unit files of task 1, `apply.test.ts` included | passed |
| Unit and architecture files of task 2 | passed, 1272 |
| Unit and architecture files of task 3 | passed, 393 |
| `npx tsc --noEmit`, `npm run fallow` | exit 0 |
| Direct coverage of `config-io.ts` | exit 0 |
| Direct coverage of every pair | not run to its end: it stops at the IPv6 cases |

## Deviations from Plan

**1. [Blocked by the machine] Three changes of task 1 are not committed.** See Open item.

**2. [Rule 3 - Blocking] `test/architecture/soft-dep-marker-policy.test.ts` changed.** It pins the central row policy, so the new status made it fail. The plan does not name it. Committed in `5e7fba9`.

**3. [Rule 2 - Missing] `docs/messaging-style-guide.md` changed.** Its table states one row for each member of `PluginStatus`, and its `cause` bullet lists the rows that can carry one. The plan does not name it, and no plan of this phase does. Committed in `5e7fba9`.

**4. Two files of the plan's list did not change.** `notify-grammar-invariant.test.ts` and `notify-will-reload-agreement.test.ts` hold no map over the statuses. Both pass as they are, and `notification-dispatch.test.ts` pins the row's text and its `/reload` line.

**5. The counts in the plan are the new ones.** The tests held 87, 27, and 20 and now hold 88, 28, and 21.

## Issues Encountered

- One commit attempt failed because the kernel killed ESLint for lack of memory, with another executor at work. The next attempt passed.
- `package-lock.json` was already changed in this worktree when the work started: the install that created the worktree removed `libc` members. It is not staged and not part of a commit.

## Questionable decisions

- **The sample change stays out of the commit.** Alternative: `SKIP=npm-check` for one commit. That bypasses the project's gate, and nobody approved it. Cost to change: apply three lines.
- **The three error texts are this project's words.** D-PO1-09 fixes only `JSON parse failed` and that the parser's text goes. Alternative: name the kind of mistake too, such as a missing comma. That needs a list of the parser's messages, which change between Node releases. Cost to change: one function and its pins.
- **A file with a stray word gives no position.** Node's parser gives none there. Alternative: find the position with an own scan. Cost to change: small, in one function.
- **A `configured` row has the icon of an installed plugin for a disabled plugin too**, because one status has one icon. Alternative: a second status. Cost to change: high, because the status is in the published schema.
- **`invalid options` is a `FailureReason`**, also for the warning rows of the load, `list`, and `info`. The plan says so. The severity comes from the row, not from the group. Cost to change: one line.

## Known Stubs

None. No command sends `configured` or `invalid options` yet. Later plans of this phase add the producers.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-06 is mitigated: unit cases put a marked text at each place where Node's parser quotes the source, and the whole error is compared.

## Next Phase Readiness

- A producer imports `PluginConfiguredMessage` from `shared/notification-types.ts`. `severity` and `needsReload` are required. It has no `clone`, `description`, or `dependencies`.
- Any commit here that stages a file under `test/` that is no `.test.ts` file, `package.json`, or `tsconfig.json` hits the same IPv6 cases, and so does `npm run check:merge`, which runs every pair.

---

_Completed: 2026-12-26_

## Self-Check: PASSED

The three commits are on the branch, and each file under `key-files` exists. The open item is not part of this check.
