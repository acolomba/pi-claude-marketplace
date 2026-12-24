---
phase: "02"
slug: "hook-sources"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-15"
---

# Phase 02 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| plugin files to the resolver | The plugin author controls `hooks/hooks.json` and the `plugin.json` `hooks` field. | JSON event maps, inline objects, path strings |
| resolver to the staged copy | The composed value becomes the staged file that the load routes from. | Supported hooks config written to `<scopeRoot>/pi-claude-marketplace/hooks/<plugin>/hooks.json` |
| plugin files to the info output | `info` shows event names and matchers that the author wrote. | Event keys, matchers, refusal reasons |
| plugin name to a file path | The router fill builds a path from a plugin name that the marketplace author chose. | Plugin name joined to `<hooksDir>/<plugin>/hooks.json` |
| `plugin.json` path text to the file system | The author chooses each hooks path. | Relative or absolute path strings, and the bytes of the named files |
| resolve-time read to stage-time write | The plugin tree can change between the two. | The named files' relative paths, and the composed value (bytes read once, at resolve) |
| plugin path text to a note | The note repeats the author's path. | The manifest path in the `malformed hooks.json:` note and in the refusal |
| note text to the reason classifiers | Substring arms read the note, and the conflict note holds the plugin name. | Note strings mapped to closed reason tokens |
| marketplace manifest to the resolver | The marketplace author writes the entry `hooks`. | An inline event map, or a path or array form that is never read |
| marketplace entry and `plugin.json` to the resolver | Two authors can declare components for one plugin. | Entry `strict`, component keys, the conflict note |
| probe output to a committed document | The probe ran in a sandbox whose paths name the machine. | Probe transcripts copied into `docs/research/claude-hook-sources.md` |
| error cause chain to a failed row | Resolver notes and file system errors reach the enable row. | Error messages that can hold absolute paths and author text |

---

## Threat Register

Paths are relative to `extensions/pi-claude-marketplace/` unless they start with `test/`, `features/`, or `docs/`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-02-01 | Tampering | `composeHooks` merge | low | mitigate | `mergeEvents` builds the value with a `Map` and `Object.fromEntries`, so `__proto__` stays an own key, and `partitionHooks` drops it as an unknown event (`domain/hooks-composition.ts`, `domain/components/hooks/partition.ts`; `test/domain/hooks-composition.test.ts` asserts the prototype is untouched) | closed |
| T-02-02 | Elevation of privilege | inline element that fails the schema | medium | mitigate | `parseHooksValue` fails, the composer returns a refusal, and the resolver gives the unavailable arm, which has no hooks value and no plugin root (`domain/hooks-resolution.ts`, `domain/plugin-resolver.ts`, `domain/resolver-types.ts`; composer and resolution unit cases) | closed |
| T-02-03 | Elevation of privilege | hook commands from an inline source | low | accept | the install is the user's consent, as in Claude Code (AR-02-01) | closed |
| T-02-04 | Information disclosure | the composer's debug lines | low | mitigate | every line goes through `hookDebugLog`, which redacts it (`shared/debug-log.ts`; `test/shared/debug-log.test.ts`) | closed |
| T-02-05 | Tampering | `info` hooks line | low | accept | author text is rendered as text (IL-2) and blank keys are skipped; T-02-24 now also escapes it (AR-02-02) | closed |
| T-02-06 | Denial of service | `info` file reads | low | mitigate | the hook summary comes from the resolver's value with no read; only the stand-in for an unavailable plugin reads `hooks/hooks.json`; `info.ts` is outside `NETWORK_SEAMS` (`orchestrators/plugin/info.ts`; `test/orchestrators/plugin/info.test.ts` counts reads) | closed |
| T-02-07 | Tampering | `stagedHooksPath` | medium | mitigate | `assertSafeName`, then `assertPathInside` of the scope's hooks directory, both before the path is returned (`orchestrators/plugin/shared.ts`; `test/orchestrators/plugin/shared.test.ts` covers an unsafe name and a linked directory) | closed |
| T-02-08 | Spoofing | scope of a router fill | low | mitigate | every fill builds its locations from the command's own scope (`install-flow-ledger.ts`, `enable-disable.ts`, `update-swap.ts` with `update-flow.ts`) | closed |
| T-02-09 | Information disclosure | path branch of `composeHooks` | high | mitigate | `resolveContainedComponentPath` refuses an absolute path, then `assertPathInside` runs a lexical escape check and an `lstat` of every segment that refuses any symbolic link, all before any stat or read; the composer is the only reader of a hooks field (`domain/hooks-composition.ts`, `domain/component-paths.ts`, `shared/path-containment.ts`; unit cases for absolute, `../`, and linked paths with no read; `features/hook/sources.feature` scenarios for an escaping path and a linked file) | closed |
| T-02-10 | Tampering | `writeHookConfig` | high | mitigate | a path-shape recheck, as defense in depth: `assertNamedFilesContained` runs `assertPathInside` again for every named file before the target check and the atomic write, at both stage call sites (`bridges/hooks/stage.ts`, `install-outcome.ts`, `update-swap.ts`; `test/bridges/hooks/stage.test.ts` covers a link and a path outside the root with nothing written). The race inside the resolver is AR-02-05 | closed |
| T-02-11 | Denial of service | a very large named file | low | accept | read whole, as `hooks/hooks.json` is (AR-02-03) | closed |
| T-02-12 | Information disclosure | the duplicate-file debug line | low | mitigate | the line goes only to `hookDebugLog`, which redacts it, and no note is produced (`domain/hooks-composition.ts`; composer unit case) | closed |
| T-02-13 | Information disclosure | the refusal note | medium | mitigate | each note holds the path as the manifest writes it; `info` runs `redactAbsolutePaths` on the refusal; row causes go through `redactCauseChain` for install, dependency moves, apply, and enable; `update` drops the cause and `list` shows tokens only (`info.ts`, `install.messaging.ts`, `update-preflight.ts`; `info.test.ts`) | closed |
| T-02-14 | Tampering | the reason classifiers | medium | mitigate | the hooks prefix arm runs before the `lspServers` and `source` arms in both classifiers (`shared/probe-classifiers.ts`, `install.messaging.ts`; `test/architecture/cross-surface-reason-parity.test.ts`) | closed |
| T-02-15 | Spoofing | author text in the note | low | accept | one line of the plugin's own text through IL-2; T-02-23 now also escapes it (AR-02-04) | closed |
| T-02-16 | Elevation of privilege | hooks of a refused source | medium | mitigate | a refused source gives the unavailable arm, so nothing is staged (`domain/plugin-resolver.ts`; `features/hook/configuration.feature` install-refused scenario) | closed |
| T-02-17 | Information disclosure | entry path and array forms | low | mitigate | the entry form is refused with no stat and no read (`domain/hooks-composition.ts`; `test/domain/hooks-resolution.test.ts` asserts no read for path, escaping, absolute, array, and missing forms) | closed |
| T-02-18 | Tampering | the entry merge | low | mitigate | the entry object passes `parseHooksValue` first, and the merge uses a `Map` and `Object.fromEntries` (`domain/hooks-composition.ts`; composer unit case) | closed |
| T-02-19 | Tampering | the classifiers and the conflict note | medium | mitigate | the `Plugin "` prefix plus conflict-tail check runs first in both classifiers (`shared/probe-classifiers.ts`, `install.messaging.ts`; parity rows for plugins named `lspServers-kit` and `source-kit`) | closed |
| T-02-20 | Elevation of privilege | entry and `plugin.json` conflict | medium | mitigate | the conflict check runs in the preflight, and the resolver returns before the structural stages (`domain/plugin-resolver.ts`; `features/hook/sources.feature` conflict scenarios) | closed |
| T-02-21 | Information disclosure | `docs/research/claude-hook-sources.md` | low | mitigate | machine paths are placeholders and no user name is written; the auditor's search of the file finds no home path. The check ran once, as the plan's verify step; no committed check guards a later edit | closed |
| T-02-22 | Information disclosure | failed enable row and its typed cause (added by code review) | medium | mitigate | both take the cause through `installDisplayCause`, which runs `redactCauseChain` (`enable-disable.ts`, `install.messaging.ts`; three unit cases in `test/orchestrators/plugin/enable-disable.test.ts`; scenario in `features/plugin/enable.feature`) | closed |
| T-02-23 | Spoofing | the hooks refusal text (added by code review) | low | mitigate | `forMessage` escapes control and format characters in the reason before the note and the refusal are built, which covers `info` and the enable cause (`domain/hooks-composition.ts`; composer and `info` unit cases; `features/hook/sources.feature` line-break scenario) | closed |
| T-02-24 | Spoofing | `info` hooks lines and the hook type mismatch note (added by code review) | low | mitigate | `info` escapes each event name and matcher with `forMessage`, for resolved and installed rows, and the mismatch note escapes its matcher (`info.ts`, `orchestrators/plugin/shared.ts`; unit cases; `features/hook/sources.feature` scenario) | closed |
| T-02-25 | Denial of service | hooks schema record key (added by code review) | low | mitigate | the key pattern matches every key, so a key that holds a line break is validated and can no longer make the composer throw (`domain/components/hooks/schema.ts`; unit cases for `\n`, `\r`, U+2028, U+2029; `features/hook/sources.feature` scenario) | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

The auditor checked every mitigation against the code at `18d2d151`, after both code review fix passes. Threats T-02-22 to T-02-25 were not in any plan: the code review fixes added their mitigations, and the auditor gave them rows so that this record holds them.

**T-02-10 is closed as a path-shape recheck, not as the end of the race.** The staged hooks are the bytes that the resolver read once, so a check at stage time cannot change what is staged. The window that remains is inside the resolver, between its `lstat` walk and its read. AR-02-05 accepts it.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-02-01 | T-02-03 | Inline hooks run with the same trust as `hooks/hooks.json`. The install is the user's consent, as in Claude Code. | Plan-time disposition of an autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-02-02 | T-02-05 | Event names and matchers are the plugin's own text, rendered as text through IL-2. Blank keys are skipped, and T-02-24 escapes control characters. | Plan-time disposition of an autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-02-03 | T-02-11 | A named hooks file is read whole with no size limit, as `hooks/hooks.json` is, inside a plugin that the user chose. | Plan-time disposition of an autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-02-04 | T-02-15 | The note is one line of the plugin's own text through IL-2, and T-02-23 escapes control characters. | Plan-time disposition of an autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-02-05 | T-02-10 | A process with the user's own write access to the plugin clone can swap a path segment for a link between the resolver's `lstat` walk and its read, and swap it back before the stage. Such a process can already edit the hooks directly, so it gains nothing. A plugin author ships static files and cannot race. `shared/path-containment.ts` already records this race as accepted. | Audit-time disposition of an autonomous run, pending the maintainer's review | 2026-12-15 |

*Accepted risks do not resurface in future audit runs.*

---

## Items Outside the Register

The auditor found three items that no threat of this phase covers. None blocks. Each has a backlog entry.

- **`HOOKSTDLINKNOTE-01`.** A malformed `hooks/hooks.json` now gives `info` a note (code review finding WR-02). The resolver reads the standard file through a symbolic link, and the stage-time walk that refuses such a link never runs for an unavailable plugin. So a plugin whose `hooks/hooks.json` links to a file outside its root makes `info` show the first characters of that file, inside the JSON parser's message. The install failure cause carried the same text before this phase. Severity: low.
- **`DISABLECAUSEPATH-01`.** The failed `disable` row and the transaction-failure row of `enable` and `disable` show their cause with no path redaction. No author-written path reaches them, because the disable branch reads no hooks field. A file system error or a containment error can put an absolute path of the user's machine there. This predates the phase.
- **`FORMESSAGESEP-01`.** `forMessage` escapes control and format characters but not U+2028 and U+2029, which are separators. A terminal or a JSON reader that treats them as line breaks would break the line.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-15 | 25 | 25 | 0 | gsd-security-auditor (ASVS level 1, block on high) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-15 by an autonomous run; five accepted risks and three backlog items wait for the maintainer.
