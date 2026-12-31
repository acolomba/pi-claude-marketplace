# Phase 6: Hook Matching and Sources - Context

**Gathered:** 2026-12-30
**Status:** Ready for research and planning

<domain>
## Phase Boundary

Match the calls selected by Claude Code matchers and `if` rules (PHRN-01), route equivalent Pi and companion tool calls (PHRN-02), and let the user turn off all plugin hooks (PHRN-10). Verify the existing installation rules in PHRN-03 and PHRN-04. Keep the Phase 5 rule for competing hook owners. Phase 7 owns process timing and replies.
</domain>

<decisions>
## Implementation Decisions

### D-CPL6-01 — Matchers for unavailable tools

- The maintainer chose to keep `--partial` for a matcher that covers only tools Pi lacks. A matcher that also covers a supported tool must retain its current behavior. A new mapping can make a previously unavailable tool available.
- Claude Code 2.1.358 accepts a hook on a missing tool. The hook has no matching call. Evidence from 2026-12-26 is in `.planning/research/FEATURES-HOOKS.md` MA-30 and `parity/hook-matchers.json`. Confidence is medium because the ledger records the result without a fresh runtime trial.
- Pi can represent an inactive hook. This divergence is a maintainer decision that preserves explicit consent to a partial installation. Preserve the separate rules for unsupported events and absent companions.

### D-CPL6-02 — Malformed sources and bare files

- The maintainer chose current behavior. Keep D-RG2-02 as amended by D-CPL5-08. Refuse a malformed source or an entry that fails validation, keep diagnostics visible, and preserve containment checks. Keep accepting a bare event map in the conventional `hooks/hooks.json`. A separately named file cannot supply a bare event map. Preserve existing module handling.
- Claude Code keeps valid sources when one source fails. A malformed entry normally leaves others working, except on `PreToolUse`, `PermissionRequest` and `PreSkillShellCommand`. It rejects a bare default file. Evidence comes from the 2026-12-26 review of 2.1.358 in `.planning/research/FEATURES-HOOKS.md` SRC-11 through SRC-13 and the 2026-12-23 observations of 2.1.357 in `.planning/BACKLOG.md` HOOKSRCLENIENT-01. Confidence is high for the measured cases. Do not extend the result to untested shapes.
- This is a project exception. Preserve installed plugins that use bare default files. Check the unknown-event limit in `parity/hook-running.json` separately from schema errors.

### Maintainer review of the implementation

On 2026-12-30 the maintainer resolved four questions. The decision rows in PROJECT.md carry the rationale and the parity rows cite those decisions.

- D-CPL6-03 keeps explicit partial consent for unknown events in a plugin hook file. An unknown skill event still drops only that entry.
- D-CPL6-04 defers CronCreate, CronDelete and CronList until a tool schedules session prompts. Workflow schedules stay separate.
- D-CPL6-05 gives an installed skill read only the Skill identity. Pi still enforces its independent file permissions.
- D-CPL6-06 translates equivalent input fields and supported rewrites in both directions. Fields unique to Pi retain their native names.

### Original research questions

- Follow the event regex and `if` evidence, including rules that never select a call. Test matching and nonmatching inputs. Distinguish a bare tool name from a tool with an argument.
- Map only equivalent operations. D-CPL-06 excludes rebuilding a missing tool. TN-21 remains unresolved. On 2026-12-30 a literal search of the installed 2.1.358 binary found the name `ListAgents` but no return contract. Confidence in equivalence to `subagent_status` is low. Probe before mapping. If a safe probe is unavailable, record the uncertainty.
- Use the extension’s config files for `disableAllHooks` as directed by the roadmap. Verify scope and layer precedence, reload and restoration, including plugin hooks already installed. Leave administrator policy and non-plugin hooks outside scope.
- Keep the parity rows open until verified. Record the two departures using their decision IDs, with regression evidence for existing behavior. Regenerate the parity pages and run the parity check as part of the ledger changes.
</decisions>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md` Phase 6 and `.planning/REQUIREMENTS.md` PHRN-01 to PHRN-04 and PHRN-10.
- `.planning/PROJECT.md` D-CPL-06, D-CF5-19, D-RG2-02, D-CPL5-04, D-CPL5-08, D-CPL6-01 and D-CPL6-02.
- `.planning/research/FEATURES-HOOKS.md` MA, IF, TN and SRC tables and the row-specific evidence links in `docs/parity/`.
</canonical_refs>

<code_context>
## Existing Code Insights

- Start with `domain/components/hook-events.ts`, `hook-if-targets.ts`, `hook-tool-names.ts` and `hooks.ts` under `extensions/pi-claude-marketplace/`. Trace the hook readers through `bridges/hooks/stage.ts` and dispatch through `bridges/hooks/event-router.ts` and `dispatch.ts`.
- Pair every production module with its owner tests. Use Cucumber for each visible change, with a failing example before the implementation. Start with `features/hook/matchers.feature`, `configuration.feature` and `sources.feature`. Preserve positive and negative cases for existing behavior.
</code_context>

<specifics>
## Specific Ideas

Test a `SessionStart` matcher of `start.*`, a mixed tool matcher, and the same bare event map at the default and a named path. Check the hook runs as well as the installation result.
</specifics>

<deferred>
## Deferred Ideas

No new features were requested.
</deferred>
