---
gsd_state_version: "1.0"
milestone: scope-isolation
milestone_name: Scope Isolation
status: Awaiting next milestone
stopped_at: "Milestone scope-isolation closed; no PR yet"
last_updated: "2026-12-20T04:29:55.224Z"
last_activity: 2026-12-19
last_activity_desc: Milestone scope-isolation completed and archived
state_head: 8ed8dddbc337ebb570f1293163ecf450486ee761
progress:
  total_phases: 2
  completed_phases: 2
  total_plans: 24
  completed_plans: 24
  percent: 100
current_phase: null
current_phase_name: null
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-19 when the scope-isolation milestone closed)

**Core value:** A Pi user can install a Claude plugin and load each supported
component as a working Pi artifact.

**Current focus:** Milestone scope-isolation complete; the pull request is next

## Current Position

Phase: Milestone scope-isolation complete
Plan: —
Status: Awaiting next milestone
Last activity: 2026-12-19 — Milestone scope-isolation completed and archived


### system-git Phase 1 (Harness on System Git): records for Phase 3

- `Then the git host receives these requests:` occurs in 79 tables in 19
  files: `marketplace/hosted-source` 12, `marketplace/device-flow` 7,
  `marketplace/url-source` 7, `plugin/git-source` 7, `marketplace/git-source`
  6, `marketplace/hosted-source-update` 6, `plugin/fetch` 5,
  `marketplace/github-source` 4, `plugin/info` 4, `marketplace/add` 3,
  `marketplace/failed-add` 3, `plugin/bootstrap` 3, `plugin/git-source-update`
  3, `marketplace/url-source-update` 2, `mcp-server/verdict-fetch` 2,
  `plugin/install-dependencies` 2, `plugin/apply` 1, `plugin/autoapply` 1,
  `plugin/url-marketplace-update` 1 (all under `features/`).
- The transport swap re-baselines the 59 tables in 17 files that hold
  smart-HTTP rows (`info/refs` or `git-upload-pack`):
  `marketplace/device-flow` 7, `marketplace/url-source` 7, `plugin/git-source`
  7, `marketplace/git-source` 6, `plugin/fetch` 5, `marketplace/github-source`
  4, `plugin/info` 4, `marketplace/failed-add` 3, `plugin/bootstrap` 3,
  `plugin/git-source-update` 3, `marketplace/url-source-update` 2,
  `mcp-server/verdict-fetch` 2, `plugin/install-dependencies` 2,
  `marketplace/add` 1, `marketplace/hosted-source` 1, `plugin/autoapply` 1,
  `plugin/url-marketplace-update` 1.
- The other 20 tables hold only hosted-catalog GETs, which Node `fetch` sends
  and the swap does not change: `marketplace/hosted-source` 11,
  `marketplace/hosted-source-update` 6, `marketplace/add` 2, `plugin/apply` 1.
- Other git-traffic assertions: 7 `Then pi routes these github requests:`
  tables in `features/marketplace/device-flow.feature`; 2 inline
  `requestsSince` assertions in
  `features/step_definitions/marketplace/background-update.steps.ts` (lines
  68-70 and 92-101, `GET /acme/ghp.git/info/refs?service=git-upload-pack` as
  `pending` and as `dropped`); 49 `Then the git host receives no request`
  steps in 17 files, which the swap does not change.
- Baselines under system git: a clone, a `--depth 1` clone, and a v2 SHA fetch
  each send one `GET info/refs` and then `POST git-upload-pack` requests; under
  `refuse-sha-want` a SHA fetch sends only the `GET`.
- The git host still answers an upload-pack error (`not our ref`) with HTTP
  500, because `runHttpBackend` rejects a non-zero exit of `git http-backend`.
  Forwarding the backend's answer is Phase 3's work, with
  `PinnedCommitMissingError`.
- Five test files keep a value import of isomorphic-git for the production
  module's contract, and a later phase removes them with `platform/git.ts`:
  `test/integration/auth-e2e.test.ts`,
  `test/orchestrators/plugin/reinstall-flow.test.ts`,
  `test/orchestrators/plugin/update-flow.test.ts`,
  `test/orchestrators/plugin/update-preflight.test.ts`,
  `test/platform/git.test.ts`.


### integration-rescope closeout: `override_closeout`

Completed 2026-11-23 on `claude/stoic-shannon-la9q7o` (PR #332, merged to main
2026-11-24 as squash `22040546`; released in npm 0.24.0).
9/9 phases (`06.1/` inserted), 26 plans,
22/22 requirements. The audit reads `tech_debt` with no blockers (integration
4/4, flows 3/3), and `npm run check` passed at `b9c0a04` (adapter 2285/2285,
builtin 260/260, 376 direct-coverage records). The archive is
`.planning/milestones/integration-rescope-*`, with phase records under
`milestones/integration-rescope-phases/`.

- Override: seven phase reports (01 to 06.1) read `stale` only because later
  phases edited files they cover; the gate above ran after those edits.
  Known verification overrides: 7 newly acknowledged (stale only), 18 carried
  forward. The open-artifact audit was clear.
- For the PR: the three `06.1/` CHANGELOG parent lines (Blockers/Concerns),
  the version bump offer, and the accepted fallow `weakened-tests` finding on
  `standalone-prune`.
- Nyquist validation: all nine phases validated on 2026-11-24 (no gaps in 01
  to 07 and 06.1; Phase 08 filled three with
  `test/architecture/integration-suite-charter.test.ts`). Closed after the
  close by quick batch 261123-gtf: the `dispatch-exec.test.ts` fragility
  (261123-gtg), DIRGITTAG-01 (261123-gth), and HOOKASYNCRESUME-01
  (261123-gti); by quick task 261123-jdc: HOOKLATESS-01 (HOOKLATESS-D1);
  and by quick batch 261123-qrt: `/claude:plugin reload` (261123-qru,
  RELOADCMD-D1) and the RPC scenarios reloading through it (261123-qrv).

Completed 2026-11-17 on `features/gaps` (PR #324, merged to main 2026-11-17 as
squash `1b33c7eb`; released in npm 0.24.0). 11/11 phases, 102 plans, 42/42 requirements.
The audit reads `tech_debt` with no blockers (integration 9/9, flows 6/6), and
`npm run check` passed at `421863f6` (adapter 2100/2100, builtin 204/204, 376
direct-coverage records). The archive is `.planning/milestones/parity-gaps-*`,
with phase records under `milestones/parity-gaps-phases/` and the session
handoff at `milestones/parity-gaps-HANDOFF.json`.

- Override: Phase 5 is `human_needed` on A9 alone (the start-failure notice
  of `features/hook/failures.feature:157` has not run on Node 24); it closes
  with the PR's CI `behavioral` job. Known verification overrides: 1 newly
  acknowledged, 0 carried forward.
- Runtime UAT skipped by the user's choice: the cucumber suite (real Pi, real
  companion extensions, scripted model) stands in for it.
- Still open: AGTLONGNAME-01, PG1-TIMING-01, and SEED-261107-kax (dormant,
  upstream open-gsd/gsd-core#4649).

### parity-gaps Phase 11 (Skills, Commands, and Records)

Phase 11 complete 2026-11-16 (8/8 plans).

- Phase gate: `npm run check` exit 0 at 9874efc2 (`/tmp/pg11-phasegate2.log`, hermetic `PI_CODING_AGENT_DIR`): adapter 2094 scenarios / 25908 steps, builtin 204 / 2762, direct.lcov 374 records. An earlier run at b574dd55 (`/tmp/pg11-phasegate.log`, exit 0, 2092 + 204) preceded the last fix round.
- Validation: Nyquist-compliant, 0 gaps (cd2da90e).
- Security: 27/27 threats closed (25 mitigate, 2 accepted: AR-11-01 closing tag in file content, AR-11-02 author mention reach), threats_open 0, ASVS 1 (cd2da90e).
- Review: iteration 1 WR-01 (frontmatter `name` drops the path alias, 3c9f6415) and WR-02 (escaped backticks and block starts end a code span, 4ba4a058); iteration 2 WR-03 (thematic break and setext underline, 8b1c0eb1), IN-06 (paragraph-end rules, bfca1330), IN-07 (positive alias rows, 259f969a); iteration 3 WR-04 and WR-05, regressions of bfca1330, fixed in 32402034 and 2222bacd with IN-10 docs (79408239). The loop cap of three review iterations was reached, so no review read the last round; its owner rows were red then green and the gate passed after it. README alias wording fixed after verification (29661a49).
- Verification: passed, 7/7 (6 verified, 1 by override: the documented CommonMark residual of the D-PG11-03 mask, pending maintainer review) (ceb1e3a1). PG-SKILL-01, PG-CMD-09, PG-SKILL-11, PG-DOC-01, PG-DOC-02 complete (marked by hand: the ROADMAP requirements line did not parse).

Decisions (Phase 11):

- A bridged command also answers to Claude Code's name `/<plugin>:<path>:<file>` when it differs from the Pi name, stored as `claudeName` in the staged command record; a command staged before this phase gets it at its next restage (D-PG11-01, amends D-141-01).
- The alias reader drops the stored path name when the command's frontmatter declares `name` (`declaresFrontmatterName`, as Claude Code 2.1.323's `dBt`: any present value whose string form is non-empty and at most 256 characters), so a renamed command answers only to its frontmatter names, as upstream (D-PG11-01, WR-01).
- Only author-written `@path` mentions are attached: the scan input is the body with variables filled and no arguments, built before `!` commands run (D-PG11-02).
- A mention inside fenced code or an inline code span is attached, as upstream: the maintainer reversed D-PG11-03 on 2026-11-16, and the code mask is removed (residuals IN-09 and IN-11 list half no longer apply).
- Mentions use upstream syntax (quoted, unquoted, CJK marks, `#L` ranges, `@agent-` excluded); each file is appended as Pi's `<file name="...">` block, inside the skill block for a skill (D-PG11-04, D-PG11-05).
- A mention qualifies only for a regular file of at most 262,144 bytes with no NUL byte; a directory is not attached (D-PG11-06).
- Attachment runs on typed invocations only; `run_plugin_command` and the model's skill read attach nothing (D-PG11-07), through an injected `MentionFileReader` (D-PG11-08).
- Each alias suggestion carries its target's description and, for a skill, its `argument-hint`, in pi-tui 1.5.0's row format (D-PG11-09).
- Hooks and MCP servers keep a plugin's `bin` on `PATH`, where Claude Code gives it to the Bash and PowerShell tools only; recorded as a divergence in `docs/env-vars.md` (D-PG11-10).

Open for the maintainer (Phase 11):

- Decided 2026-11-16: D-PG11-01 and D-PG11-02 confirmed, D-PG11-03 reversed, D-PG11-06 confirmed as deferred (BACKLOG MENTIONDIR-01; it has no PROJECT.md Key Decisions row).
- The verification override (CommonMark residual) and the 14 judgment-tier prohibitions.
- WR-01 rule: a whitespace, list, or mapping frontmatter `name` also drops the path alias, though it adds no alias of its own (copied from upstream `dBt`).
- Open Info: IN-01 (empty file attaches an empty block; Pi skips it), IN-02 (reversed or zero `#L` range), IN-03 (`</skill>` in content splits Pi's display), IN-04 (repeats deduplicated by text, not path), IN-05 (map key with `/` stored as `plugin:a:b`), IN-08 (`commandUpstreamNames` path name vs frontmatter `name`, upstream unverified), IN-09 (tab after `>`), IN-11 list half (fence indented four columns in a list item). BACKLOG CMDNESTNAME-01 stays unverified.

### parity-gaps merge of features/gaps-mcp (Phases 9 and 10)

Phase 9 (Adapter Entries and MCP Features, 6/6 plans) and Phase 10 (Plugin
Options, Variables, and Trust, 21/21 plans) are complete.

- Phase 10 complete 2026-11-15: 6/6 truths, PG-SEC-02 by override, PG-SEC-02 Pending; gate exit 0 at 16ef48af (adapter 1983, builtin 199).
- Phase 10 security: 52/52 closed, threats_open 0.
- Phase 07 security re-audited at 24de427b: 21/21 closed, threats_open 0; UF-07-02 open for maintainer decision. (3a59a8fd)
- Phase 09 security re-audited at 25caef67: 23/23 closed, threats_open 0; T-09-09 stays an accepted residual under D-PG9-07 (locked 2026-11-16); UF-09-01 (low, quadratic CLAUDE_VARIABLE scan) logged, no fix. (976c4786)

Decisions (Phase 10):

- A required option with no default gives the reason `options not set` on install, list, and info; info names the unset keys in one note (D-PG10-06).
- The install record holds the declared userConfig schema in an optional field with no schemaVersion bump, written through userConfigFieldsOf at install and at each restage (D-PG10-23).
- A hook's environment holds CLAUDE_PLUGIN_OPTION_<KEY> for each option with a default, read from the record's userConfig through recordedOptionsOf at load (D-PG10-10, D-PG10-23).
- Skill content gets each ${user_config.KEY} at staging through substituteClaudeContent: the sensitive-option text for a sensitive key, the default for a key with one, the reference as written otherwise, and no option pass for a plugin that declares no userConfig (D-PG10-08, D-PG10-09, D-PG10-13, D-PG10-21).
- Each option of an enabled plugin's MCP value map gets PI_CLAUDE_MARKETPLACE_OPTION_<16 hex>, valued with the split-token escape and owned through the scope-tagged ledger PI_CLAUDE_MARKETPLACE_OPTIONS; the factory sets the user scope, a load sets the project scope only when trusted and removes it otherwise, and every command applies again with the last load's answer (D-PG10-11, D-PG10-23).
- A scope whose state cannot be read keeps its option variables; an empty option ledger is deleted.
- An exec-form hook's command and string arguments get each ${user_config.KEY} filled from the routing entry's option values after the path variables; a key with no value fails the run with UnsetPluginOptionError, for every plugin (D-PG10-08, D-PG10-10, D-PG10-21).
- A shell-form hook command that names any ${user_config.KEY}, set or not, is refused with ShellFormOptionReferenceError before the spawn on both lanes (D-PG10-10).
- An MCP server whose command, args, env, url, or headers name ${user_config.KEY} for a key the MCP value map lacks is left out of mcp-adapter.json and the record, and the command reports it with an option-blocked notice (reason unset) that names the keys; a plugin with no userConfig blocks nothing (D-PG10-08, D-PG10-21).
- The option-blocked notice names the server by its declared name, because the file holds no entry for it.
- An update, a reinstall, and the load-time MCP move stage a plugin's servers with the options of the resolution they stage from, so a server that names an option with no value is left out and reported at every staging (D-PG10-08, D-PG10-21).
- foldUnstageNotices drops an option-blocked notice by plugin and scope, whatever its server, because a blocked server is in no recorded list and so is never among the dropped servers (D-PG10-21).
- Under Pi's built-in MCP, a plugin server whose fields name ${user_config.KEY} for an option with no value is not registered; the registration step debug-logs it and adds no notice, because the command that staged the plugin already reported it (D-PG10-08, D-PG10-21).
- McpSubstitutionContext carries the plugin's options as a required member, undefined for a plugin that declares no userConfig (D-PG10-21).
- A stdio server whose command, or an args element, starts with ${user_config.KEY} for an option whose MCP value pi-mcp-adapter 7.0.1 would expand to a home path is left out and reported with the option-blocked reason home-path; the same option later in a field, or in env, url, or headers, blocks nothing; a server that also names an option with no value is reported as unset (D-PG10-11, D-PG10-21).
- A command that stages a plugin's hooks caches them with the options of the resolution it staged from, so a hook gets CLAUDE_PLUGIN_OPTION_<KEY> in that session with no /reload (D-PG10-10, D-PG10-15).
- Under pi-mcp-adapter, ${user_config.KEY} in command, args, env, url, and headers is written as ${PI_CLAUDE_MARKETPLACE_OPTION_<16 hex>}, with no :- fallback, so mcp-adapter.json holds no option value; the stage overlays each option variable, with the escaped text the process holds, on the environment it decides the caFile origin and the OAuth header rule with (D-PG10-11, D-PG10-23).
- The option pass runs after the path variables and before the environment scan; the option becomes its own segment and is never sent through the deny-list or the missing-variable report, and its value is not scanned again (D-PG10-11).
- Command content, agent bodies, and the skills an agent preloads get each ${user_config.KEY} at staging through substituteClaudeContent, by the skills rule: the sensitive-option text for a sensitive key, the default for a key with one, the reference as written otherwise, and no option pass for a plugin that declares no userConfig (D-PG10-08, D-PG10-09, D-PG10-13, D-PG10-21).
- Under Pi's built-in MCP, ${user_config.KEY} in command, args, env, url, and headers is filled with the option's MCP value when the registration step builds the config at each session; the value is held in Pi's in-memory registry only, and env and headers values get Pi's escape ($ doubled, a leading ! behind a $) (D-PG10-12, D-PG10-21).
- The project trust gap of D-LOC-01 is confirmed for Pi 1.5.0 and 1.5.2, and the maintainer review of 2026-11-16 confirmed option A (PG-SEC-02 complete; the Pi request stays a draft): option B (an extension-kept consent record) recorded as the safer posture, the gap stays open until Pi lets an extension register a trust path (D-PG10-01).
- An unreadable stored userConfig reads as declared with no values, so the built-in MCP skips servers that name an option; no notice (D-PG10-25).
- The load-time MCP move writes the staged options to the record whatever its verdict (D-PG10-23).

Open for the maintainer:

- Phase 7: UF-07-02 anchor-on-repeated-key deny loss (design choice); AR-07-04; the quoted-deny change 5d985107; the D-PG7-02 retry residual.
- Phase 10: the D-PG10 decisions were answered by the maintainer review of 2026-11-16 (D-PG10-01 option A, D-PG10-06 partial kept, D-PG10-19 defaults kept, D-PG10-25 fail closed, the rest confirmed). Still open: D-PG10-04 "Open /plugin manage" (IN-04); AR-10-01 and AR-10-02; the WR-01 residual; the `features/lib/mcp-configuration.ts` fixture edit; IN-01..IN-08 open (IN-07: unguarded mode check in `index.ts`).
- Parity question (BACKLOG HOOKOPTFAIL-01): an option failure before a hook starts shows `Failed to run:`; Claude Code 2.1.323 may show `Failed with non-blocking status code: <message>` (10-RESEARCH E3; unconfirmed; `dispatch-exec.ts`, `hook-labels.ts`).
- Review note: `${user_config.KEY}foo` with a `~` value blocks conservatively (home-path rule). Known gap: `${FOO:-${user_config.x}}` stays partly literal (BACKLOG MCPOPTFALLBACK-01).
- CHANGELOG note: the first restage of a plugin whose entry held a literal `${user_config.KEY}` changes the entry's bytes, so pi-mcp-adapter asks for project approval again once.

### parity-gaps merge of features/gaps-agents (Phases 7 and 8)

Phase 7 (Agent Frontmatter and Grants, 6/6 plans) and Phase 8 (Workflow
Agents and Run Paths, 7/7 plans; 08-06 skipped under option A) are complete.
Both verifications passed with overrides pending maintainer review: Phase 7
criteria 3 and 4 (D-PG7-17 writes `model: ""`), Phase 8 criterion 5 (option A
of D-PG8-11; ROADMAP criterion 5 and PG-WF-05 amended to it). The maintainer
review of 2026-11-16 confirmed D-PG7-02/04/07/10/17/18/19 and D-PG8-04..15
(D-PG8-07 changed to keep the last script). T-08-13 is closed: the maintainer
accepted the risk on 2026-11-16, with no engine request.


### parity-gaps Phase 3 execution

Waves 1-3 are merged and verified: 5/8 plans complete. Child journals isolate
parent/sibling process ownership. Child PreToolUse, PostToolUse and
PostToolUseFailure carry a session-checked identity.
Installed-plugin scenarios under both MCP profiles prove a child runs only tool
hooks, ignores a blocking Stop hook, and leaves parent and sibling hooks
running; a real-process test proves survival and dead-owner recovery.

Wave 3 resumed from the user pause in its preserved worktree and merged as
`9a242dc3`. The full `npm run check` passed there, Node v26.13.1: 1880 adapter
scenarios, 173 builtin scenarios and all 361 direct coverage pairs.
Log: `/tmp/pg3-wave3-check.log`; 03-VALIDATION.md records the evidence.
Wave 4 next: 03-06 complete lanes and real detached/concurrent companion
acceptance. No manual verification is requested.

### parity-gaps Phase 2 execution

All nine waves and ten plans are merged and verified.
`npm run check` exited 0 at `fae378d2b58ea520a6557a61d198c77e71a7d03e`, Node v26.13.0: 1867 adapter scenarios / 22776 steps and 161 built-in scenarios / 2193 steps. Merged LCOV: coverage/direct.lcov (361 records). Log: `/tmp/pg2-wave9-check.log`.
All phase gates are complete. Goal verification passed 55/55 must-haves;
PG-HOOK-01, PG-HOOK-03 and PG-HOOK-13 are complete. The final full gate at
`d8930842` on Node v26.13.1 passed 1869 adapter scenarios, 162 builtin
scenarios and all 361 direct coverage pairs. See `02-VALIDATION.md`.
The Stop checks observed eight continuations before ninth override, ten
tool-separated blocks with no cap notice, and a fresh eight after reload.

Wave 9 documents the supported contracts, all twelve accepted decisions,
and task/threat/probe evidence. Its 107-scenario focused run and full gate
passed. Parent review restored an accidentally removed UserPromptSubmit
context explanation in `fae378d2`; the combined gate above includes it.
Nyquist validation corrected the stale scenario filter and verified all five
current scenarios (75 steps). All 29 tasks have automated coverage; the latest
combined-tree gate also passes with pi-subagents 0.88.1. Independent code
review found four runtime defects and one documentation issue; all were fixed
and independently rechecked. The refreshed security audit closes 27/27 threats.
No manual verification remains.

Wave 8 selects MCP output aliases after identity recovery, preserves native
MCP/custom result schemas, and replaces all stale result carriers. Both MCP
profiles prove redaction, images, empty modern precedence and immutable failures
with complete hook, model and downstream records. All five direct pairs and the
full module suite passed. The module run caught an omitted-name fallback and a
stale modern-false assertion; both were corrected before handoff. The executor
stayed within its 15 declared files. The parent verified exact task ancestry,
a clean handoff and Fallow review. Phase scope resolves 38 task/correction
commits with no files outside the declared union. Schema drift is clear;
codebase drift remains advisory.

Wave 7 projects available search/shell result facts and renders validated
replacements. Real model and downstream checks cover search text, shell images,
intentional empties and notice-like source content. The parent proved that Pi
returns the same display for no Glob matches and a real filename equal to its
empty notice. Commit `9d0631ad` omits the uncertain filenames/count. The owner
and real-file regressions failed before the correction and passed afterwards;
all six focused scenarios (91 steps) and direct owner coverage passed. Five
small example tables became concrete scenarios under the cucumber rules.
The first full gate caught four stale Bash response assertions and two empty
result helper spacing failures. Commit `ca9148d4` corrects these fixtures;
all 56 tool-use scenarios (840 steps) and the subsequent full gate passed.
Two additional empty-output examples became concrete scenarios too.
Scope additions for the existing observer step and stale Bash dispatch fixtures
were necessary. Schema drift is clear; codebase drift remains advisory.
All eight task-commit sections now use the canonical list format. GSD resolves
35 exact task/correction commits from them with no files outside their union.
Its separate plan lookup still requires forbidden GSD IDs in commit subjects;
recorded task SHA ancestry is checked directly under the project policy.

Wave 6 projects available Read, Edit and Write facts and renders validated
replacements. Real downstream-handler and model checks cover complete text/image
redaction, including stale details and structured output. The Pi API result type
and existing async/skill scenarios were necessary scope adjustments.
Post-merge checks caught stale dispatch/background assertions and a real partial
result-envelope regression: removing toolName made the file projector throw and
left a spawn-waiting test hanging. Commit `78a9502c` adds the fallback guard and
its failing-before/passing-after owner case; `963f3459` aligns the background Read
expectation. The entire unit suite and corrected full gate pass. The first failed
gate's hung coverage runner was terminated after diagnosis, not counted as a pass.
A later gate reproduced the async rewake failure. GSD debug proved a fixture
cleanup race: a registered child could survive before writing its script PID
file and contaminate the next scenario. Commit `a01d79d6` stops owned registered
groups before the script-PID scan. Its deterministic regression failed without
the fix; three historical async orders and the full gate passed. The old exit-code
mismatch remains unproven under ASYNCLIFECYCLE-01. Schema drift is clear;
codebase drift remains advisory.

Wave 5 gives every executed edit pair the same actual native result or error,
then folds hook output once. Five real scenarios (82 steps), the full failure
feature (12 scenarios), and the full async feature (19 scenarios) passed.
A final-review regression proved a generation change could still launch a later
pair hook; `db6c7af1` prevents that launch. The async and runs step modules were
necessary additions for complete event-driven background evidence. The existing
async lifecycle issue did not reproduce in this wave and remains open.

Wave 4 adds atomic per-pair preflight: every pair is checked before the one
native edit; a later stop or denial blocks the batch, unsupported input restores
the entire original call with notice, and conflicting accepted targets block.
Eight real hook scenarios (131 steps) passed. The input codec's exported path
helper and existing tool-use step module were necessary scope adjustments.
The first combined gate exposed a stale matcher Edit expectation, corrected in
`f382b6bf`, and an intermittent async exit-code mismatch. Subsequent async runs
also exposed cleanup and rewake failures; cleanup failed on the pre-wave
`309a4555` snapshot too. ASYNCLIFECYCLE-01 and WINDOWS #114 remain open;
the passing full gate does not resolve their root cause or waive a check.

The initial sandboxed gate failed on local-process permissions (`mkfifo`
EPERM); all 129 tests in the three affected architecture files passed with
normal elevated test permissions. The first unrestricted gate found one
stale skill-read `path` expectation. Commit `a7f869eb` changes it to
`file_path`; its scenario and the subsequent full gate passed.

The GSD summary verifier has a false-positive parser: it searches from the
first Verification heading to EOF and treats any `fail` substring as a failed
self-check, including prose about failure hooks. Exact PASSED headings,
created files, clean branches, committed summaries and all task SHA ancestry
were checked directly before the scoped worktree merges. No check was waived.

### pi-subagents 0.88.1 adoption — 2026-11-13

Published pi-subagents 0.88.1 passed all six launch checks and all three real-child controls. PG-MCP-02 is complete; AGTAMBIENT-01 and its seed trigger are retired. `npm run check` passed (exit 0) at `2db3b81a9cc97098bee6bc744d451aeab4fe9fad`, Node v26.13.0; log: `/tmp/subagents0881-root-check.log`. AGTLONGNAME-01 and PG1-TIMING-01 remain open. See the [adoption summary](quick/261113-8yn-adopt-pi-subagents-0-88-1-ambient-mcp-fi/261113-8yn-SUMMARY.md).

### parity-gaps Phase 1 closeout — historical 2026-11-12

All 11 plans are complete. Verification passes with 19 verified truths and one
explicit user-approved deferral, accepted 2026-11-12. The installed companion
remains pi-subagents 0.88.0; its real-child direct-MCP limitation is not fixed here.
[SEED-261112-81c](seeds/SEED-261112-81c-adopt-pi-subagents-ambient-mcp-fix.md)
and BACKLOG AGTAMBIENT-01 carry adoption when a published release includes
upstream PR #3259. PG-MCP-02 stays partial until the positive controls pass on
the adopted release; the two characterization tests alert us when behavior changes.
AGTLONGNAME-01 is a separate explicit-grant defect. PG1-TIMING-01 carries
validation timing bookkeeping; `nyquist_compliant` remains false.

The final full gate passed at `92bace26` on Node v26.13.0: 1,812 adapter scenarios,
155 built-in scenarios and 354 direct-coverage pairs. Only planning Markdown
changed for this closeout, with no new untracked executable inputs. Canonical
completion advanced to Phase 2. Its state was corrected from the CLI's misleading
"ready for verification" to "ready for discussion and planning"; no Phase 2 plan
has been executed. The requirement parser rejected the mixed-case PG-AGENT-07b
ID, so traceability was reconciled directly: three complete, PG-MCP-02 partial.

### mcp-4 closeout

Completed 2026-10-10 on `features/mcp-4` and merged to main the same day as
PR #250; released as npm 0.20.0 (tag `v0.20.0`, D-07-11). 8/8 phases (`01/`
to `08/`), 73 plans, 41/41 requirements. The first audit read `tech_debt`;
`08/` cleared it, and the re-audit passed (12/12 integration seams, 6/6 flows,
Nyquist compliant on all eight phases, `threats_open: 0`). It was a verified
close, so no verification override was acknowledged. The archive is
`.planning/milestones/mcp-4-*`, with phase and quick-task records under
`milestones/mcp-4-phases/` and `milestones/mcp-4-quick/`. Its decisions are
kept under `### mcp-4 decisions` below.

Carried items:

- `ROOTKEY-01` in `BACKLOG.md` (WINDOWS #90, waived): `install __proto__@<mp>`,
  and any root plugin name outside the dependency token alphabet, is refused
  with a misleading dependency cause.
- From the mcp-4 `05/` session notes, not re-checked since: the user-scope
  plugin record was moved aside to
  `~/.pi/agent/pi-claude-marketplace/state.json.broken-20261008`; run `/reload`
  or reinstall `plugin-dev@claude-plugins-official` in Pi to recreate it.

### workflows-replay closeout

Completed 2026-09-21 with no accepted debt: 46/46 requirements, 9/9 phases
verified, `threats_open: 0`, Nyquist-validated. All twelve
`[workflows-replay]` broken-window entries are fixed or waived with named
`BACKLOG.md` carriers (VSTALE-01, WLREC-01, RLHINT-01, PCERR-01, WSTOR-01,
WPIN-01).

The bridge reached `main` in PR #205 (`5c652697`) on 2026-09-24. The `0.19.x`
tags deliberately exclude it: they were cut from `releases/v0.19.2`, which PR
#216 then merged back into `main`. No release action is outstanding — whatever
is cut from `main` next carries workflows by construction.

### test-backlog closeout: `override_closeout`

Shipped 2026-09-18; merged to main 2026-09-20 as PR #202; in npm 0.19.0. All eight phases read `status: passed`
(5/5, 4/4, 18/18, 7/7, 10/10, 2/2, 8/8, 7/7); the audit is `tech_debt` with no
blockers (requirements 18/18, phases 8/8, integration 9/9, flows 2/2). Two
override reasons, neither an outcome failure:

1. **`init.manager` reports every phase `stale`** because each `covered_files`
   list names `STATE.md`, `ROADMAP.md` and `REQUIREMENTS.md`, which every later
   close rewrites. Third milestone with this artifact.
2. **Two artifacts acknowledged at close** (the `05/` and `06/` deferred-item
   records). Known verification overrides: **2 newly acknowledged, 16 carried
   forward**.

The refine-unit-tests close (2026-09-13) carried the same shape: 4 newly
acknowledged, 17 carried forward, and the phase-25 table conversion.

### Known snags for the next close

- `phase.complete` drops `current_phase_name`, resets Current Position to
  `Plan: Not started`, and rewrites the historical `Stopped at:` line under an
  older heading. Restore by hand and check with `git diff`.
- `milestone complete` leaves every original-path deletion **unstaged**
  (`git add -u .planning/phases .planning/quick`) and writes 40 verbose
  accomplishment bullets that need a hand rewrite. `.planning/workstreams/` no
  longer exists, so the verb runs; the earlier `--ws` refusal is gone.
- The `audit-open` line parser stops at a frontmatter list item that begins
  with a backtick, so a complete quick task reads `unknown`, and the
  acknowledge writer then **replaces the whole frontmatter** with its marker.
  Quote the scalar instead of acknowledging; restore the file from git if the
  writer already ran.
- A table-shaped deferred item still cannot be acknowledged; convert it to
  bullets with every cell preserved.
- `state.advance-plan` resets `Status:` and rewrites a historical `Stopped at:`
  line; re-read STATE.md after every state verb.
- **Name an archived phase by its directory token (`05/`, `09/`), never
  `Phase 5`.** `/gsd-health`'s W002 archived-phase exemption matches
  `^v\d+.*-phases$` only, so `test-backlog-phases`,
  `refine-unit-tests-phases`, `url-source-phases` and every `ws-*` workstream
  archive are invisible to it: a `Phase N` token from one of those reads as an
  undeclared phase as soon as N leaves ROADMAP.md. The directory form says the
  same thing, more precisely, and the check stays quiet. Do not re-add a phase
  checklist to ROADMAP.md to silence it — that trades each W002 for a W006.
- **Do not zero the `progress:` block between milestones.** The 9/9 phases and
  39/39 plans are workflows-replay's, not root scope's, but 0 routes worse:
  `smart-entry` tests `total_phases <= 0` first and recommends
  `/gsd-discuss-phase` for a phase that does not exist. Measured both ways.

## Known Risk Worth Revisiting

`IN-03` from the refine-unit-tests `09/` code review. **NFR-10 path containment now rests on an
injected collaborator honoring a prose-only contract that nothing type-enforces.**
`IN-01` and `IN-04` are also open by choice but carry no comparable risk.

## Deferred Verification

No phase is open. The notes below are from the closed scope-isolation milestone.

Phase 1 (scope-isolation) is `human_needed`, 5/5 truths, no gaps, verified again after phase 2: only the letter-case check of the scope folders on macOS or Windows is left. The released Pi start with a dangling agent folder and the reset race were settled in that run.

Phase 2 (scope-isolation) planning: the decision coverage gate (`check.decision-coverage-plan`) returned `could-not-parse` because 02-CONTEXT.md lists its decisions as untagged bullets. Override: proceeded; plan-checker iteration 3 confirmed every CONTEXT decision is covered by the 16 plans. verify-phase should re-check decision coverage by hand.

Phase 2 (scope-isolation) is `human_needed`, 10/10 truths, no gaps: hard-link refusal on Android/Termux or AFS, and workflow names or folders that differ only in letter case on macOS or Windows. No such host is available.

Both phases close with a verification override (maintainer, 2026-12-19): the checks on macOS, Windows, Android and AFS above were not run.

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first.

| Category       | Item                                                                                                                                                                                          | Status          | Deferred At          | Milestone |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------------------- | --------- |
| verification_override | Phase 01 (identical scope roots): `human_needed`; letter case on macOS or Windows not tested; also predates `7583380a` | acknowledged | 2026-12-19 | scope-isolation |
| verification_override | Phase 02 (shared workflow directories): `human_needed`; hard-link refusal on Android or AFS and letter case on macOS or Windows not tested; also predates `7583380a` | acknowledged | 2026-12-19 | scope-isolation |
| quick_tasks | 261207-tjb: remove the unreachable earlier-release agent conversion (precondition failed: the paths are the ordinary agent regeneration; nothing executed) | acknowledged — dropped by the user | 2026-12-08 | new-backwards-compatibility |
| verification_gaps | 01, 02, 03, 04, 05, 06, 06.1 VERIFICATION.md: `stale` digests only (later phases edited covered files); combined-tree gate passed at `b9c0a04` | acknowledged | 2026-11-23 | integration-rescope |
| verification_gaps | 05/05-VERIFICATION.md: `human_needed`, A9 (start-failure notice not run on Node 24; closes with the PR's CI `behavioral` job) | acknowledged | 2026-11-17 | parity-gaps |
| seeds | SEED-261107-kax: review the structure of skills, injected skills, and GSD capabilities | dormant -- pending upstream open-gsd/gsd-core#4649 | 2026-11-17 | parity-gaps |
| verification_override | Phase 01 (foundation): verification `stale`; the flake fix `d04a5106` changed `features/lib/pi-process.ts` and `layout.md` after it; combined tree `npm run check` exit 0 | acknowledged | 2026-11-08 | behavioral-gaps |
| verification_override | Phase 04 (PostToolUseFailure hooks): verification `stale`; later hooks phases changed `bridges/hooks/dispatch.ts`, its tests, and `docs/hooks-compatibility.md`; combined tree `npm run check` exit 0 | acknowledged | 2026-11-08 | behavioral-gaps |
| verification_override | Phase 06 (SessionEnd hooks): verification `stale`; later hooks phases changed `bridges/hooks/timeout.ts` and `docs/hooks-compatibility.md`; combined tree `npm run check` exit 0 | acknowledged | 2026-11-08 | behavioral-gaps |
| verification_override | Phase 02 (built-in materialization): `human_needed`, 5/7 must-haves at the combined-tree re-verification (c7a0358); the milestone closed with an override, MS-06 | resolved 2026-11-06 — re-verified `passed` 7/7 after the review fixes | 2026-11-05 | mcp-builtin |
| uat_gaps       | 02/02-UAT.md: 2 pending manual scenarios (BLT-04 "reported, never silent" as `info` plus `/mcp`; `/reload` and `/new` in a real Pi with built-in MCP), P2-DC-100 | resolved 2026-11-06 — 02-UAT 2/2 passed (283db43) | 2026-11-05 | mcp-builtin |
| todos          | 2026-10-13-cucumber-rules-trial.md: try the cucumber rules on another repository (§3; reviewed in Phase 10 and not folded) | acknowledged — still pending | 2026-10-21 | marketplace-features |
| deferred_items | 07/deferred-items.md: DEP-07-03-01 brace-expansion advisory in the root Pi tree; TEST-07-06-01 optional pi-subagents resolver skip | acknowledged — carried as BACKLOG DEPADV-01; WINDOWS #92 (was #89 before the main merge) | 2026-10-11 | json-output |
| deferred_items | 08/deferred-items.md: DEF-08-04-01 `windows status --pick` fails when stdout is a pipe | acknowledged — upstream gsd-tools, out of scope | 2026-10-11 | json-output |
| deferred_items | 05/deferred-items.md: the record (five open comment-drift items, three closed; the scanner reads the file as one entry)                                                                | acknowledged    | 2026-09-18           | test-backlog |
| deferred_items | 06/deferred-items.md: Six ledger notes name a witness coordinate the fresh report no longer holds (table converted to bullets at this close; item 1 was resolved by the #196 hermetic merge)  | acknowledged    | 2026-09-18           | test-backlog |
| quick_tasks    | 260907-qqo-hkps-01-if-field-powershell-rule-prefix-                                                                                                                                           | unknown (work is complete; scanner misreads it) | 2026-09-13 | refine-unit-tests |
| deferred_items | 06/deferred-items.md: 1. Stale notification hub reference outside Plan 06-19 callers                                                                                                          | acknowledged — RESOLVED, condition no longer holds | 2026-09-13 | refine-unit-tests |
| deferred_items | 06/deferred-items.md: 2. Node 26 direct-coverage negative-control subprocess capture                                                                                                          | acknowledged — promoted to backlog `NEGCTL-01` | 2026-09-13 | refine-unit-tests |
| deferred_items | 25/deferred-items.md (archived v1.4.1): `test/e2e/import-command.test.ts` 3 failures                                                                                                         | acknowledged — promoted to backlog `E2EIMP-01` | 2026-09-13 | refine-unit-tests |
| Tooling        | Detect unused code and unused type members — no gate reports a type member nothing reads (measured: typecheck, lint, and fallow all pass with one planted)                                    | closed — test-backlog `06/` (06-VERIFICATION 2/2); gate `lint:type-members` in `check` | Phase 116 discussion | v1.19     |
| quick_tasks    | 260720-d8i-move-agent-provenance-from-body-comment-                                                                                                                                           | unknown         | 2026-09-04           | v1.19     |
| todos          | 2026-09-02-detect-unused-code-and-type-members.md                                                                                                                                             | (presence-only) | 2026-09-04           | v1.19     |
| uat_gaps       | 89/89-UAT.md (archived v1.16)                                                                                                                                                                 | passed          | 2026-09-04           | v1.19     |
| uat_gaps       | 63/63-UAT.md (archived v1.13)                                                                                                                                                                 | passed          | 2026-09-04           | v1.19     |
| uat_gaps       | 56/56-UAT-FIX-2.md (archived v1.12)                                                                                                                                                           | all_fixed       | 2026-09-04           | v1.19     |
| uat_gaps       | 56/56-UAT-FIX.md (archived v1.12)                                                                                                                                                             | all_fixed       | 2026-09-04           | v1.19     |
| deferred_items | 112/deferred-items.md: Phase 112 deferred items - `npm run check` reaches `format:check` but reports pre-existing format differences in user-owned, untracked `.mcp.json` and                 | acknowledged    | 2026-09-04           | v1.19     |
| deferred_items | 117/deferred-items.md: 1. Stale test path in an `install.messaging.ts` doc comment                                                                                                            | acknowledged    | 2026-09-04           | v1.19     |
| deferred_items | 117/deferred-items.md: 2. Stale byte-form-lock path in the output catalog                                                                                                                     | acknowledged    | 2026-09-04           | v1.19     |
| deferred_items | 117/deferred-items.md: 3. Stale `test/helpers/` references throughout the codebase map                                                                                                       | acknowledged    | 2026-09-04           | v1.19     |
| deferred_items | 117/deferred-items.md: 4. RESOLVED - `--all` cannot complete: the seven D-116-01a shortfalls are accepted                                                                                     | acknowledged    | 2026-09-04           | v1.19     |
| deferred_items | 117/deferred-items.md: 5. RESOLVED - The PATH interpreter was upgraded mid-phase and reddened 11 tests                                                                                        | acknowledged    | 2026-09-04           | v1.19     |
| deferred_items | 117/deferred-items.md: 6. RESOLVED - The direct-coverage sweeps still have no automated control                                                                                               | acknowledged    | 2026-09-04           | v1.19     |
| deferred_items | 90/deferred-items.md (archived v1.17): 90-03 execution — pre-existing pi-subagents global-peer environment failure                                                                            | acknowledged    | 2026-09-04           | v1.19     |
| deferred_items | 86/deferred-items.md (archived v1.15): pre-existing integration test failures, identical on the base commit                                                                                   | acknowledged    | 2026-09-04           | v1.19     |
| deferred_items | 85/deferred-items.md (archived v1.14): pre-existing integration-test failures, unrelated to the phase                                                                                         | acknowledged    | 2026-09-04           | v1.19     |
| deferred_items | 50/deferred-items.md (archived v1.11): pre-existing reinstall README documentation gap                                                                                                        | acknowledged    | 2026-09-04           | v1.19     |

### The phase-25 table limitation is FIXED

v1.19's close disclosed one item the tool could not suppress: phase 25's deferred
items lived in a markdown **table**, and the scanner synthesizes a row's `text` by
joining cells with a spaced hyphen while the file stores them with a spaced vertical
bar — so the `acknowledge` writer's literal-text search could never match, and it
refused with `no deferred item matched --text`. That row was disclosed here instead
and was expected to resurface at every future close.

It did resurface, and it is now closed. At this milestone's close the row was
converted to the bullet shape the writer understands, **with every cell preserved
verbatim**, and it acknowledged cleanly. Any future table-shaped deferred item will
hit the same wall; convert it rather than re-disclosing it.

## Quick Tasks Completed

| # | Description | Date | Commit | Status | Directory |
| --- | --- | --- | --- | --- | --- |
| 1 | Run init.sh in new worktrees: SessionStart guard keyed on node_modules/.init-done (7f4c2178) | 2026-10-24 | 7f4c2178 | — | — |
| 2 | APPLYTHROW-01: report the changes an apply made before it failed | 2026-10-25 | 20ee9b25 | complete | [261025-j40](./quick/261025-j40-report-the-changes-an-apply-made-before-/) |
| 3 | APPLY1-01: move a plugin and its newer dependency in one apply | 2026-10-25 | a777b12f | complete | [261025-n1z](./quick/261025-n1z-move-a-plugin-and-its-newer-dependency-i/) |
| 261025-vf1 | UPD-DEP-D1: settle the dependencies of every version a plugin moves to | 2026-10-26 | 1daa12d0 | complete | [261025-vf1-resolve-the-new-version-s-dependency-clo](./quick/261025-vf1-resolve-the-new-version-s-dependency-clo/) |
| 261026-26d | UPDDEP-REVIEW: plan every dependency move before the first write | 2026-10-26 | 6d57cb9a | complete | [261026-26d-plan-dependency-moves-before-any-write](./quick/261026-26d-plan-dependency-moves-before-any-write/) |
| 261026-c06 | Lifecycle-coverage leftovers: a lost state lock, apply dependency judgement, cross-marketplace trust | 2026-10-26 | 82ef8cac | complete | [261026-c06-fix-lock-compromise-apply-dependency-jud](./quick/261026-c06-fix-lock-compromise-apply-dependency-jud/) |
| 261026-gv1 | GV-01: record git plugin versions as Claude Code does; errno wording per Node; two Sonar findings | 2026-10-26 | cf2a1c37 | complete | [261026-gv1-record-git-plugin-versions-as-claude-code](./quick/261026-gv1-record-git-plugin-versions-as-claude-code/) |
| 261026-gvt | GV-01: record plugins at a range-selected release tag as Claude Code does, the tag semver kept as resolvedVersion | 2026-10-26 | 2638b001 | complete | [261026-gvt-record-plugins-at-release-tags-as-claude-code](./quick/261026-gvt-record-plugins-at-release-tags-as-claude-code/) |
| 261026-glv | GV-01: an update with no tag drops the tag commit from the record; plugin directory plugins pick no release tag and their listed copy answers the range | 2026-10-26 | 33c9ac69 | complete | [261026-glv-match-claude-code-on-untagged-updates-an](./quick/261026-glv-match-claude-code-on-untagged-updates-an/) |
| 261026-dpt | GV-01: a pinned plugin directory plugin at its listed commit is up to date before the range check; its refusal names every requirer, MISS-01 included; list and completion compare the recorded version string | 2026-10-26 | ece42b45 | complete | [261026-dpt-match-claude-code-on-directory-pins-and](./quick/261026-dpt-match-claude-code-on-directory-pins-and/) |
| 261030-ogp | bootstrap runs only marketplace add | 2026-10-30 | 841e3dc2 | complete | [261030-ogp-bootstrap-runs-only-marketplace-add](./quick/261030-ogp-bootstrap-runs-only-marketplace-add/) |
| 12 | Fix STATE.md health warnings: archived 03.x phase tokens, milestone-complete status, PR #290 merged | 2026-10-31 | 9847e01b | — | — |
| 261103-eqa | Make tests robust to Pi upgrades: stop pinning upstream text | 2026-11-03 | 5de5e65 | — | [261103-eqa-make-tests-robust-to-pi-upgrades](./quick/261103-eqa-make-tests-robust-to-pi-upgrades/) |
| 261106-u95 | Agent grant forms (AGENTIDXFORM-01, GRANTFORMGAP-01, REVIEWSUGG-01 agents part) | 2026-11-07 | 6adefd3 | — | .planning/quick/261106-u95-agent-grant-forms-agentidxform-01-grantformgap-01-reviewsugg |
| 261106-u96 | Recorded MCP servers (LEGACYSRC-01, REVIEWSUGG-01 RecordedMcpServers part) | 2026-11-07 | 7eca160 | — | .planning/quick/261106-u96-recorded-mcp-servers-legacysrc-01-and-reviewsugg-01-recorded |
| 261106-u97 | MCP status lookup (STATUSLOOKUP-01, REVIEWSUGG-01 status part) | 2026-11-07 | dfc7001 | — | .planning/quick/261106-u97-mcp-status-lookup-statuslookup-01-and-reviewsugg-01-status-p |
| 261106-u98 | Hooks tool view (HOOKTOOLREAD-01, REVIEWSUGG-01 hooks part) | 2026-11-07 | 4546f56 | — | .planning/quick/261106-u98-hooks-tool-view-hooktoolread-01-and-reviewsugg-01-hooks-part |
| 261106-u99 | Import warning cause (IMPORTCAUSE-01) | 2026-11-07 | 8a9b5c6 | — | .planning/quick/261106-u99-import-warning-cause-importcause-01-see-planning-backlog-md |
| 261106-u9a | Built-in registration error handling (REVIEWSUGG-01 error-handling part) | 2026-11-07 | 5b1da7b | — | .planning/quick/261106-u9a-built-in-registration-error-handling-reviewsugg-01-error-han |
| 261106-u9b | MCP domain and soft-dependency types (REVIEWSUGG-01 types part) | 2026-11-07 | 0007063 | — | .planning/quick/261106-u9b-mcp-domain-and-soft-dependency-types-reviewsugg-01-types-par |
| 261106-u9c | MCP implementation test gaps and the apply row fix (REVIEWSUGG-01 tests part) | 2026-11-07 | e27276c | — | .planning/quick/261106-u9c-mcp-implementation-test-gaps-reviewsugg-01-tests-part-see-pl |
| 261107-36g | Name the unsupported kinds in the not-installable message (NOTINSTALLMSG-01) | 2026-11-07 | 93168c0 | — | [261107-36g-fix-notinstallmsg-01-name-the-unsupporte](./quick/261107-36g-fix-notinstallmsg-01-name-the-unsupporte/) |
| 261107-lth | Install codegraph as a devDependency instead of globally | 2026-11-07 | 55cf1393 | — | [261107-lth-codegraph-local-install](./quick/261107-lth-codegraph-local-install/) |
| 261108-a00 | Isolate the Pi home for every test run | 2026-11-08 | 29904755 | — | [261108-a00-isolate-the-pi-home-for-every-test-run](./quick/261108-a00-isolate-the-pi-home-for-every-test-run/) |
| 261109-cpl | PRUNECFG-01: prune and `uninstall --prune` drop a removed dependency's `enabled: false` declaration from the scope's claude-plugins.json (sh | 2026-11-09 | 65833926 | — | .planning/quick/261109-cpl-prunecfg-01-prune-and-uninstall-prune-drop-a-removed-depende |
| 261109-cpm | Browse picker install-scope screen: drop the `(Recommended)` marker from the `Project local` option and keep the option order (reverses D-BG | 2026-11-09 | 80eadf5f | — | .planning/quick/261109-cpm-browse-picker-install-scope-screen-drop-the-recommended-mark |
| 261109-cpn | Async rewake: `stop_hook_active` is true only for the woken turn, as in Claude Code 2.1.319, not until the user's next input, and it is not | 2026-11-09 | 58d91f65 | — | .planning/quick/261109-cpn-async-rewake-stop-hook-active-is-true-only-for-the-woken-tur |
| 261109-cpo | P7-DC-04: when a load refuses a newer state.json (schema version above this release's), stop offering that scope's installed components (ski | 2026-11-09 | 6f908fd5 | — | .planning/quick/261109-cpo-p7-dc-04-when-a-load-refuses-a-newer-state-json-schema-versi |
| 261109-cpj | Model-facing list tool (extensions/pi-claude-marketplace/edge/handlers/tools.ts): an installed-but-disabled plugin shows a new `[disabled]` | 2026-11-09 | bcd68aa6 | — | .planning/quick/261109-cpj-model-facing-list-tool-extensions-pi-claude-marketplace-edge |
| 261109-cpk | CLOSEDLIST-01: accept `\|` and `,` matcher lists on SessionStart, SessionEnd, PreCompact, and PostCompact hooks, as StopFailure already does | 2026-11-09 | ae298e7b | — | .planning/quick/261109-cpk-closedlist-01-accept-and-matcher-lists-on-sessionstart-sessi |
| 261108-og5 | Split the cloud environment setup from the per-session init | 2026-11-08 | 57e5b7d | — | [261108-og5-split-cloud-environment-setup-from-per-s](./quick/261108-og5-split-cloud-environment-setup-from-per-s/) |
| 25 | Run the cloud setup script with no guard; one environment per repository | 2026-11-09 | d495d39 | — | — |
| 261109-jm6 | Move the init scripts to scripts/init and state each one's purpose | 2026-11-09 | 4e964d6 | — | [261109-jm6-move-the-init-scripts-to-scripts-init-an](./quick/261109-jm6-move-the-init-scripts-to-scripts-init-an/) |
| 34 | Run one cucumber worker per available CPU, at most 8 (CI timeouts on PR #310) | 2026-11-09 | 6be7cb0c | — | — |
| 35 | Wait for the background save of a migrated state.json in the state-migration step (CI run 42842685676 flake) | 2026-11-10 | ecc72b9d | — | — |
| 261112-jzs | Add installed-companion MCP gap tests and upstream PR 3259 | 2026-11-12 | 92bace26 | — | [261112-jzs-add-installed-companion-characterization](./quick/261112-jzs-add-installed-companion-characterization/) |
| 261113-8yn | Adopt pi-subagents 0.88.1, verify ambient MCP regression tests, and retire the upgrade trigger | 2026-11-13 | 2db3b81a | complete | [261113-8yn-adopt-pi-subagents-0-88-1-ambient-mcp-fi](./quick/261113-8yn-adopt-pi-subagents-0-88-1-ambient-mcp-fi/) |
| 261116-gwm | Restore the `Original prompt:` part of the UserPromptExpansion block notice (maintainer review of D-PG6-18..22) | 2026-11-16 | 4d6825ba | complete | [261116-gwm-restore-the-original-prompt-part-of-the-](./quick/261116-gwm-restore-the-original-prompt-part-of-the-/) |
| 261116-hk1 | Keep the last of two workflow scripts with one name, as Claude Code does (maintainer review of D-PG8-07) | 2026-11-16 | b35b86d1 | complete | [261116-hk1-keep-the-last-workflow-script-that-parse](./quick/261116-hk1-keep-the-last-workflow-script-that-parse/) |
| 261116-im3 | Fail closed on unreadable recorded plugin options (maintainer review of D-PG10-25) | 2026-11-16 | 6d9a3cdd | complete | [261116-im3-fail-closed-on-unreadable-recorded-plugi](./quick/261116-im3-fail-closed-on-unreadable-recorded-plugi/) |
| 261116-kw7 | Keep both workflow names that the plugin prefix elision would merge (maintainer decision D-PG8-18) | 2026-11-16 | 3488bf29 | complete | [261116-kw7-keep-both-workflow-names-the-prefix-elis](./quick/261116-kw7-keep-both-workflow-names-the-prefix-elis/) |
| 261116-p4s | End the UserPromptSubmit block notice with the original prompt (maintainer decision, HOOKORIGPROMPT-01) | 2026-11-16 | 8c64be00 | complete | [261116-p4s-end-the-prompt-block-notice-with-the-orig](./quick/261116-p4s-end-the-prompt-block-notice-with-the-orig/) |
| 261119-fst | Drop accidental GSD agent model overrides from .planning/config.json (back to quality profile) | 2026-11-19 | 6e8eeb56 | complete | — |
| 261119-59e | Bring the --map-model alias table to Claude Code 2.1.328 and raise the Pi floor to 1.5.1 (maintainer decision D-PG1-15, closes AGENT-06) | 2026-11-19 | e76a60e | complete | [261119-59e-bring-the-map-model-alias-table-to-claud](./quick/261119-59e-bring-the-map-model-alias-table-to-claud/) |
| 261119-h5n | Pin fallow 3.44.0 and move shared harness files out of test/ to fix the degraded fallow audit | 2026-11-19 | fa449db | — | [261119-h5n-fallow-3-44-pin-and-audit-degraded-fix](./quick/261119-h5n-fallow-3-44-pin-and-audit-degraded-fix/) |
| 261119-jmd | Split test/e2e/_helpers.ts into modules named by function | 2026-11-19 | bcbea72 | — | [261119-jmd-split-test-e2e-helpers-ts-by-function](./quick/261119-jmd-split-test-e2e-helpers-ts-by-function/) |
| 261120-env | Run the portable dispatch-exec hook test on a small allowlisted environment so a large host environment cannot push its context over the cap | 2026-11-20 | f2225cc | complete | — |
| 261120-i6p | Centralize environment allowlisting in the spawning tests: one node:test helper, one cucumber picker, each test names only the variables it needs (Windows base list included) | 2026-11-20 | e321030 | complete | [261120-i6p-centralize-environment-allowlisting-in-t](./quick/261120-i6p-centralize-environment-allowlisting-in-t/) |
| 47 | Make PluginBrowser.render() typecheck against pi-tui 1.6.0 (copy rendered lines); CHANGELOG line | 2026-11-20 | dff44ec | — | — |
| 261123-gtg | Make the dispatch-exec portable boundary test independent of environment size | 2026-11-23 | c8df983 | — | .planning/quick/261123-gtg-fix-the-dispatch-exec-portable-boundary-unit-test-test-bridg |
| 261123-gth | DIRGITTAG-01: install a dependency from a tag of a local git marketplace | 2026-11-23 | 87446bd | — | .planning/quick/261123-gth-dirgittag-01-planning-backlog-md-add-a-publication-kind-for |
| 261123-gti | HOOKASYNCRESUME-01: stop repeating an unchanged async SessionStart answer on resume or fork | 2026-11-23 | c099652 | — | .planning/quick/261123-gti-hookasyncresume-01-planning-backlog-md-an-async-sessionstart |
| 261123-jdc | HOOKLATESS-01: run SessionStart for plugins that autoapply adds in headless modes | 2026-11-23 | 4df8c22 | passed | [261123-jdc-hooklatess-01-late-sessionstart-for-plug](./quick/261123-jdc-hooklatess-01-late-sessionstart-for-plug/) |
| 261123-qru | Add /claude:plugin reload and word reload hints for the host that shows them | 2026-11-23 | 5ec2fdf | passed | .planning/quick/261123-qru-add-claude-plugin-reload-and-the-sessionful-predicate-planni |
| 261123-qrv | Reload pi over RPC with /claude:plugin reload instead of starting a new session | 2026-11-23 | 6e06697 | passed | .planning/quick/261123-qrv-rpc-tests-reload-instead-of-starting-a-new-session-planning |
| 261125-i5j | Resolve plugins with no supported component as unavailable (D-NSC-01) | 2026-11-25 | 33d6318 | complete | [261125-i5j-resolve-plugins-with-no-supported-compon](./quick/261125-i5j-resolve-plugins-with-no-supported-compon/) |
| 261202-egk | Make npm run check pass on macOS | 2026-12-02 | e82d39e97 | complete | [261202-egk-make-npm-run-check-pass-on-macos](./quick/261202-egk-make-npm-run-check-pass-on-macos/) |
| 261204-bt6 | D-SKN-01: name a plugin skill in Pi from its frontmatter name | 2026-12-04 | dc13c204c | complete | [261204-bt6-name-a-plugin-skill-in-pi-from-its-front](./quick/261204-bt6-name-a-plugin-skill-in-pi-from-its-front/) |
| 261204-d4s | D-MSN-01: show each MCP server in info under the active MCP implementation's name | 2026-12-04 | ef18c0eda | complete | [261204-d4s-show-each-mcp-server-in-info-under-the-a](./quick/261204-d4s-show-each-mcp-server-in-info-under-the-a/) |
| 261205-c3g | Keep docs and comments about the present | 2026-12-05 | b363062f7 | complete | [261205-c3g-keep-docs-and-comments-about-the-present](./quick/261205-c3g-keep-docs-and-comments-about-the-present/) |
| 261207-tj7 | Bare reset resets only the scopes of another generation | 2026-12-08 | 3b9bf0d7 | complete | [261207-tj7-bare-reset-resets-only-old-scopes-a-claude-plugin-reset-with](./quick/261207-tj7-bare-reset-resets-only-old-scopes-a-claude-plugin-reset-with/) |
| 261207-tj8 | Always export CLAUDE_PROJECT_DIR (Claude Code parity) | 2026-12-08 | fb3df9f6 | complete | [261207-tj8-always-export-claude-project-dir-claude-code-parity-remove-t](./quick/261207-tj8-always-export-claude-project-dir-claude-code-parity-remove-t/) |
| 261207-tj9 | Reset rows say data kept with --keep-data | 2026-12-08 | 67cfeb0e | complete | [261207-tj9-reset-rows-say-data-kept-with-claude-plugin-reset-keep-data](./quick/261207-tj9-reset-rows-say-data-kept-with-claude-plugin-reset-keep-data/) |
| 261207-tja | Browse lists each scope's own plugins under its marketplace | 2026-12-08 | 608d4df5 | complete | [261207-tja-fix-list-grouping-bug-claude-plugin-list-can-show-a-project](./quick/261207-tja-fix-list-grouping-bug-claude-plugin-list-can-show-a-project/) |
| 261207-tjc | Output catalog entries for reset and generation messages | 2026-12-08 | b81f6d35 | complete | [261207-tjc-output-catalog-entries-for-reset-and-generation-messages-add](./quick/261207-tjc-output-catalog-entries-for-reset-and-generation-messages-add/) |
| 261207-tjd | Docs: PRD TC-9, superseded decisions, new D-NBC rows | 2026-12-08 | f971b0c8 | complete | [261207-tjd-docs-amend-prd-tc-9-docs-prd-pi-claude-marketplace-prd-md-th](./quick/261207-tjd-docs-amend-prd-tc-9-docs-prd-pi-claude-marketplace-prd-md-th/) |
| 67 | Fix the reset race in the ssh stand-in test: wait ANSWER_WAIT_MS before host.reset() (a72ecab8, PR #356) | 2026-12-08 | a72ecab8 | — | — |
| 261209-chk | Raise the Pi floor to 1.8.0 (maintainer decision D-PFL-01): peer and dev pins, lockfiles, pin tests, harness expectations, docs and changelog | 2026-12-09 | 3208d075 | complete | [261209-chk-raise-the-pi-floor-to-1-8-0-peer-pi-codi](./quick/261209-chk-raise-the-pi-floor-to-1-8-0-peer-pi-codi/) |
| 68 | Remove the SessionStart dedupe of the hooks bridge now that the Pi floor is 1.8.0; closes SSDEDUP-01 (d6d83b69) | 2026-12-09 | d6d83b69 | — | — |
| 69 | Drop the setup session of the exit-2 SessionEnd scenario after 57 clean runs under load; closes RPCENDNOTICE-01 (9dbf2c10) | 2026-12-09 | 9dbf2c10 | — | — |
| 261212-ef8 | Raise the Pi floor from 1.8.0 to 1.9.1 | 2026-12-12 | 49f855be | — | [261212-ef8-raise-the-pi-floor-from-1-8-0-to-1-9-1](./quick/261212-ef8-raise-the-pi-floor-from-1-8-0-to-1-9-1/) |
| 261212-n42 | Investigate pi-subagents registerRequiredChildExtensions for foreground children (report only) | 2026-12-12 | b9561c9a | complete | [261212-n42-investigate-pi-subagents-registerrequire](./quick/261212-n42-investigate-pi-subagents-registerrequire/) |
| 261212-n4t | Raise the pi-subagents floor to 0.89.2 and write openUi false on every plugin server entry | 2026-12-12 | d1295758 | — | [261212-n4t-raise-the-pi-subagents-floor-to-0-89-2-a](./quick/261212-n4t-raise-the-pi-subagents-floor-to-0-89-2-a/) |
| 261213-ttc | Add a weekly canary run against the newest Pi and companions, and rename the nightly e2e run to the marketplace canary | 2026-12-13 | ae98b97e | complete | [261213-ttc-add-a-weekly-pi-canary-workflow-that-tes](./quick/261213-ttc-add-a-weekly-pi-canary-workflow-that-tes/) |
| 261214-wz2 | Build and verify an agent-operated interactive TUI harness | 2026-12-15 | e767ee55 | complete | [261214-wz2-build-and-verify-an-agent-operated-inter](./quick/261214-wz2-build-and-verify-an-agent-operated-inter/) |
| 76 | Add the interactive TUI harness changelog entry for PR #373; retain version 0.24.0 | 2026-12-15 | d24e3354 | complete | — |
| 261215-cez | Resolve PR #373 interactive TUI review findings | 2026-12-15 | 155c87b9 | complete | [261215-cez-resolve-pr-373-interactive-tui-harness-r](./quick/261215-cez-resolve-pr-373-interactive-tui-harness-r/) |
**Stopped at:** Completed 11-13-PLAN.md
**Resume file:** None

**lifecycle-coverage (2026-10-22):** requirements and roadmap are defined on
`claude/plugin-lifecycle-coverage-b1d431`. Next: `/gsd-plan-phase 1` (Suite
Foundation). After Phase 1 lands, Phases 2-15 run in parallel; each depends on
Phase 1 only.

**Phase 8 closed (2026-10-20):** all five plans executed, Nyquist-compliant,
`threats_open: 0`, the code review fix loop closed 7 of 7 findings, and
`npm run check` exited 0 at `a393bead`; verification passed 12/12. The work
lives only in the worktree
`/home/acolomba/src/pi-claude-marketplace-cucumber-behavioral-tests` on
`features/cucumber-behavioral-tests`, nothing pushed. Next:
`/gsd-autonomous --from 9 --interactive` from the worktree. Debts: the
codebase map is stale by 468 elements (advisory drift gate only); Phases 1-6
verifications are stale for the milestone audit; the un-numbered CHANGELOG
bullets are consolidated into one at PR time.

**Main merge (2026-10-11, quick task 261011-bsm):** `origin/main` at
`94160614` (#248, and #250, the mcp-4 milestone released as 0.20.0) is merged
into `features/json`, and main's MCP notices are ported to the run and
row-policy model. The WINDOWS.md ledger now holds 92 entries: 1-87 are shared,
88-90 are mcp-4's, and json-output's 88 and 89 were renumbered to 91 and 92
(open 0, waived 51, fixed 41). Dated archives keep the old numbers. The root
`.planning/research/` files are mcp-4's; json-output's research moved to
`milestones/json-output-research/`.

**Earlier work:** json-output on `features/json`. Phases 1 and 2 are complete
and verified. Phase 2's review-fix loop closed after three iterations with ten
findings fixed (CR-01, WR-01..WR-06, IN-01..IN-03); D-07 now records 29 approved
corpus replacements (29 / 2,632 / 2,661 against the original blob). The full
`npm run check` passed at `571b6883`. Phase 3 (Typed Raw Surfaces) has all 4
plans complete and is verified (11/11). Its review-fix loop converged clean
after three iterations (three gate warnings fixed in 95237f7c, 16f507cd,
13729cd8; four Info items open in 03-REVIEW-DISPOSITION.md). The full
`npm run check` passed at `13729cd8`; corpus 3134 present / 0 extra per the
D-17 ledger; catalog unchanged. Phase 4 (Wire Schema and JSON Strategy) has
all 5 plans executed; its review-fix loop converged clean at iteration 2 (CR-01
and WR-01..WR-05 fixed, WR-06 deferred to Phase 5 criterion 6, nine Info items
open in 04-REVIEW-DISPOSITION.md), and the full check passed on `ad5348ab`.
Verification found one gap (SC3 / PMOD-04: marketplace block names and other
subject names are not redacted). Gap-closure plan 04-06 is executed
(`c8a45a9b`, `5d988d7d`, SUMMARY `8c861f3b`): `resolveRows` redacts every block
and plugin row name, `presentNotification` redacts the marketplace-not-added
name, and AUTH-09 has three subject-name rows, each proven to fail before its
fix. Corpus 3143 present / 0 extra; catalog unchanged from `4e6c568a`. The
full-scope pre-commit (`npm run check` plus all-pair coverage) passed on the
exact code committed as `5d988d7d`. Phase 4 is now complete; its final re-verification is recorded below.

**Current resumption (2026-10-06):** Gap review iteration 2 confirmed all
three fixes. The distinct ledger IDs are CR-02, WR-07, WR-08, and IN-10.
The user accepted both conservative masking rules. Full `npm run check`
and corpus passed at `c5494971`, Node v26.10.0: 264 direct coverage pairs,
3149 corpus entries, zero extras. Validation covers 12 tasks and 10
requirements; security records 18 mitigated and four accepted threats, zero
open. Re-verification passed 5/5 with no code gaps. The user explicitly
confirmed all five prohibition assessments on 2026-10-06 ("sure");
`04-UAT.md` records 5/5 passed. Phase 4 is complete; Phase 5 discussion is
next. Current-session checks remain reusable while build inputs are unchanged.

**Corpus determinism (resolved by quick task 261002-dys):** prune rollback
now receives its backup-directory creator through `PruneRestoreOps`, so tests
name a fixed `prune-backup-ABC123`. The 8 prune.test.ts corpus entries that
held random suffixes were re-captured; `node scripts/notify-corpus.mjs check`
exits 0 (3,133 present, 0 extra). The D-17 ledger then removed 2 and added 3
entries, so the baseline holds 3,134. Later phases compare the catalog against
main's `8b6ac3bc` (or the latest merged main) rather than `e40d3dda`, because
#198 changed catalog bytes.

**Release context (unchanged):** The 0.19.1 and 0.19.2 releases are tagged and
published, PR #216 merged `releases/v0.19.2` back into `main`, and PRs #218 and
#219 landed after it. `main` carries the workflows bridge from PR #205, which no
tag includes yet. Handoffs for the earlier milestones moved into their archives
(`milestones/refine-unit-tests-HANDOFF*.md`,
`milestones/ws-defaults-enabled-2026-09-17/HANDOFF.md`) and the paused phase-117
handoff moved to `milestones/ws-workflows-2026-09-27/`. Earlier milestone
continuity is preserved in `inputs/test-backlog/PRE-MILESTONE-STATE.md` and
archived milestone artifacts.

## Operator Next Steps

- Start the next milestone with /gsd-new-milestone

## Performance Metrics

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 01 P01 | 34 min | 2 tasks | 24 files |
| Phase 01 P02 | 63min | 2 tasks | 17 files |
| Phase 1 P03 | 70min | 3 tasks | 29 files |
| Phase 01 P04 | 35min | 2 tasks | 5 files |
| Phase 01 P05 | 67min | 2 tasks | 20 files |
| Phase 01 P06 | 22min | 2 tasks | 6 files |
| Phase 01 P07 | 41min | 3 tasks | 17 files |
| Phase 01 P08 | 3min | 2 tasks | 8 files |
| Phase 02 P01 | 26min | 2 tasks | 13 files |
| Phase 02 P02 | 33 min | 1 tasks | 24 files |
| Phase 02 P03 | 25 min | 1 tasks | 5 files |
| Phase 02 P04 | 28min | 1 tasks | 15 files |
| Phase 02 P05 | 40min | 2 tasks | 9 files |
| Phase 02 P06 | 62min | 3 tasks | 17 files |
| Phase 02 P07 | 43min | 2 tasks | 17 files |
| Phase 02 P08 | 70min | 2 tasks | 19 files |
| Phase 02 P09 | 36min | 2 tasks | 9 files |
| Phase 02 P10 | 47min | 2 tasks | 10 files |
| Phase 02 P11 | 50min | 2 tasks | 18 files |
| Phase 02 P12 | 50min | 3 tasks | 11 files |
| Phase 02 P13 | 41min | 2 tasks | 20 files |
| Phase 02 P14 | 62min | 2 tasks | 4 files |
| Phase 02 P15 | 52min | 2 tasks | 15 files |
| Phase 02 P16 | 42min | 3 tasks | 14 files |

## Decisions

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).
- [Phase 01]: formatRawSurface routes both scope-roots kinds through one relation guard before its switch, to stay within fallow's cyclomatic limit of 20 while ESLint keeps the switch exhaustive
- [Phase 01]: The scope-roots wire members share one SCOPE_ROOTS_RELATION union and are appended after state-generation-refused, so earlier anyOf indexes stay put
- [Phase 01]: The cucumber world reads an aliased Pi's first session before remembering scope files, because Pi writes auth.json and models-store.json into its agent folder after start; the full project byte check stays (ISO-03)
- [Phase 01]: routeClaudePlugin passes a fourth handler argument only when the scope-roots gate gives a read-only view (ISO-01)
- [Phase 1]: Under the read view, plugin info reads no project record (readsProjectScope: false), and marketplace list/info label a record with the scope it was read from (ISO-01)
- [Phase 01]: The home-folder list control expects both installations under the user marketplace header, the list's CMC-21/D-13-17 rule
- [Phase 01]: [scope-isolation] ISO-04: index.ts computes the scope-roots relation once per resources_discover (a throw counts as uncertain); the project scope loads only when trusted and distinct
- [Phase 01]: [scope-isolation] ISO-04: writers that run without a command (agent grants, factory MCP hold-back, background pass) take the relation through a defaulted parameter and stand down unless distinct; the hooks bridge takes it as an option defaulted from persistence
- [Phase 01]: Reset sweeps recheck the scope roots as their first statement, under the scope lock or before the unlocked removals, and refuse the scope with ScopeRootsChangedError (ISO-05)
- [Phase 01]: Shared-store skills and commands are classified user-first; distinct roots never match both paths (ISO-01, D-SI-01)
- [Phase 01]: Event-time readers (aliases, /skill:, typed command, command tool, skill read fill, typed expansion) ask projectScopeLoads instead of Pi's bare trust (ISO-04)
- [Phase 01]: D-SI-01 recorded in PROJECT.md: two scope roots that reach one folder are one store, read once as the user scope, every write refused; amends NFR-2 and the Scope model, mirrored in AGENTS.md
- [Phase 02]: D-SI-02 recorded: a project placement into a saved workflow folder shared with the user's is refused, and neither scope replaces or removes a workflow the other scope's records claim
- [Phase 02]: workflow-folder-shared stays out of the jq outcome lists of docs/json-output.md, because it is never a command outcome
- [Phase 02]: notifyWorkflowFolderShared is bridged by an ignoreExports entry only, not by making notification-dispatch.ts an entry, which would exempt all its exports; 02-15 removes it
- [Phase 02]: Harness: the Given quotes the variable name, with the environment variable "PI_CODING_AGENT_DIR" unset, because check:features refuses upper-case step text outside quotes; later plans must use the quoted step
- [Phase 02]: Harness: the two home steps share the private helper assertHomeScopeRoots, because fallow dupes fails on the repeated assertions
- [Phase 02]: directoryRelation takes its two folders as a function, so scopeRootsRelation still never throws when a folder path cannot be worked out
- [Phase 02]: sameDirectory is private to platform/directory-identity.ts, because no other production module uses it
- [Phase 02]: Update and reinstall failure rows carry a refused workflow placement as their cause, so a WorkflowPlacementRefusedError message must hold no absolute path (WISO-01)
- [Phase 02]: The enable row reads a refused workflow placement's reason in narrowEnableFailure of enable-disable.messaging.ts, because an enable's ledger failure never reaches classifyTransactionThrow
- [Phase 02]: apply's refused install and enable rows carry the WorkflowPlacementRefusedError as their cause, so the user sees the way out
- [Phase 02]: A taken workflow name is refused with its holder: this scope's enabled records are checked first, and the other scope's claims are read without its lock, only when the two workflow folders are not distinct (D-SI-02)
- [Phase 02]: An unreadable other scope answers the holder unknown; the refusal of a placement for it comes with 02-08
- [Phase 02]: A user placement into a shared workflow folder is refused with {unreadable} while the project's records cannot be read; with distinct folders those records are never read (D-SI-02, WISO-02)
- [Phase 02]: A workflow is published with link(2), which fails when the name is taken, or with a check and a rename where hard links do not work; a target that another file took is named in the error but left out of onPlaced, because callers remove by name what onPlaced reports
- [Phase 02]: An enable leaves out of its previous names each recorded workflow name that the other scope claims, so the commit refuses it as taken and names the holder instead of moving the file aside (D-SI-02, WISO-03)
- [Phase 02]: workflowKeepFor keeps every name when the folders or the other scope's claims cannot be read, and reads nothing of the other scope while the folders are distinct (D-SI-02, WISO-06)
- [Phase 02]: An update or a reinstall is refused whole while the other scope claims a workflow of the installed record too, before staging and again under the state lock (D-SI-02, WISO-04)
- [Phase 02]: A phase-3 update row reads {workflow name taken} only when the refusal is the one failure and its undo restored everything; otherwise it keeps {rollback partial}
- [Phase 02]: A removal or a rollback keeps every workflow file the other scope claims, and every file when those claims cannot be read (D-SI-02, WISO-04)
- [Phase 02]: The removal of a disabled record unlinks no workflow and reads no claims, because a disabled record holds no file (D-SI-02, ENBL-18)
- [Phase 02]: A removal that leaves a workflow file in place says {workflow kept} last on its row, and the token changes no severity (D-SI-02, WISO-04)
- [Phase 02]: An orchestrated disable returns workflowKept although it hides the lingering command, because a reload does not change a kept file (D-SI-02, WLIF-06)
- [Phase 02]: Apply's (uninstalled) row shows its reasons, so that {workflow kept} is visible there (D-SI-02, WISO-04)
- [Phase 02]: A reset keeps each workflow name an enabled record of the other scope claims, and every name when that scope's state.json cannot be read (D-SI-02, WISO-04)
- [Phase 02]: A folder that another process makes during the folder check is resolved again, and one path that is missing for one check and there for the other counts as shared (D-SI-02)
- [Phase 02]: The load sends the workflow folder warning after the generation warnings and before autoapply, so it names the plugins that were there when the load started (WISO-05)
- [Phase 02]: An autoapply load that itself places the first project workflow warns at the next load (WISO-05)
- [Phase 02]: The docs state that an update whose new workflow name is taken is refused after its other components were replaced, and promise no change to that (D-SI-02)
- [Phase 02]: The docs name only a user-scope install or a start from the project's own folder as the way out of a shared workflow folder (D-SI-02)

## Earlier Verification Checkpoint

Phase 6 implements all four plans. CR-01 is fixed by `e7a8182f`, `6680ff1b`,
and `045f53cd`. The independent review is clean and all fifteen declared
security threats are closed. `npm run check` passed at `045f53cd`, Node
`v26.11.0`, with all 266 direct pairs. The strict corpus retains 3149 entries
and zero extras. Only planning Markdown changed after these checks.

The code-fixer workflow requires developer confirmation of redaction logic
before goal verification. Recognized local paths become `[path]`.
Ambiguous affected causes become `Command failure details omitted.`.
Text output remains unchanged. The user accepted this behavior with option 1
on 2026-10-09. The redaction confirmation is resolved.

The final verifier confirmed all 15 positive truths with no implementation
gaps. The user accepted both remaining judgments with option 1 on 2026-10-09:
per-command correlation does not introduce tracking or telemetry, and failure
output does not promise rollback. `06-UAT.md` records both checks as passed.
`06-VERIFICATION.md` is passed with a current fingerprint. Phase 6 is complete.

**Current work:** Phase 7 is complete. All seven UAT reviews passed explicitly
on 2026-10-10; canonical verification and the phase-completion predicate pass.
The six phase requirements are complete. Full `npm run check` passed at
`bfd0d2db` on Node `v26.11.1`; only planning Markdown changed afterwards.
The root dependency advisory and optional-peer integration skip remain recorded
in the phase deferred items. The milestone remains open for audit and archival.

## Accumulated Context

Also planned: Phase 2 (Shared Workflow Directories) — 16 plans

### Roadmap Evolution

- new-backwards-compatibility roadmap created 2026-12-05 (phase numbers
  reset to 1), from the REQUIREMENTS.md inventory with no research: Phase 1
  (Reset Command), 2 (Reset for Earlier Releases), 3 (Generation Stamp), 4
  (Load Without Migrations), 5 (Complete Records), 6 (Legacy Fence), 7
  (Documentation). `reset` comes before every removal because it is the
  only remedy once the migration code is gone. RMV-01 sits in Phase 3
  because reading one generation leaves `persistence/migrate.ts`
  unreachable; GEN-05 sits with RMV-04 and RMV-05 in Phase 5, because
  required record fields make the readers' fallbacks dead. Phases run one
  at a time; 4 and 5 share `update-swap.ts` and the MCP bridge.
- system-git roadmap created 2026-11-22 (phase numbers reset to 1), in
  SUMMARY.md's eight-phase order with no change: Phase 1 (Harness on System
  Git), 2 (Git Process Seam and Typed Failures), 3 (System Git Transport and
  Clone Shape), 4 (SSH Sources and Transport Selection), 5 (Credential
  Surface), 6 (Failure-Message Parity), 7 (Submodules and Marketplace Pins),
  8 (Close). Phase 3 stays one phase, so the cucumber request tables change
  once and old-clone normalization lands with the swap. Each phase lists the
  SUMMARY.md open questions (Q1 to Q21) its discuss step answers; the roadmap
  decides none.
- integration-rescope roadmap created 2026-11-20 (phase numbers reset to 1),
  from the overlap audit `research/INTEGRATION-OVERLAP.md`: Phase 1
  (Duplicate Integration Files, ITDUP), then one migration phase per feature
  area (2 plugin layers, names, and list fold; 3 marketplace layers and
  cross-scope install; 4 prune; 5 MCP install, legacy move, and overrides; 6
  hooks and auth; 7 path-source dependency tags), then Phase 8 (Integration
  Suite Rescope, ITSCOPE-01..04, alone after the last merge). Phases 1 to 6
  depend on no other phase; Phase 7 follows Phase 3 because both change the
  marketplace publishing harness. ITMIG-04 (list fold) sits in Phase 2
  because its scenarios land in `plugin/list.feature`.
- behavioral-gaps roadmap created 2026-11-07 (phase numbers reset to 1), with
  the phase structure the user fixed for maximum concurrency: Phase 1
  (Foundation, serial in the parent session; builds every stand-in and shared
  step, then freezes every shared file and writes the child-session brief),
  then Phases 2-16 in parallel child sessions on
  `features/behavioral-gaps-phase-N`, each depending on Phase 1 alone. No
  closing phase: the parent applies parent lines at each merge. Phase 1 also
  builds four stand-ins derived from the stream requirements (a scripted-model
  error turn, an automatic compaction, a json-mode and terminal command run,
  and a stale state lock), because the streams cannot edit the frozen harness.
- mcp-builtin roadmap created 2026-11-04 (phase numbers reset to 1): Phase 1
  (Foundation and Pi 1.5.0, serial, freezes the shared files and the
  cross-phase interfaces), then Phases 2-5 in parallel child sessions
  (Built-in Materialization, Read-Time Verdicts, Agent Grants, Hook Tool
  Names), then Phase 6 (Release Docs and Combined Tree, serial, parent). The
  research's settings-cleanup phase is dropped (D-MB-01); the built-in status
  reader moved from the verdicts phase to the built-in phase.
- component-features roadmap created 2026-10-31: Phase 1 (Harness and
  Version Raise, with the pre-fan-out decisions in its discuss step) then
  Phases 2-7, one per component kind, in parallel; no suite-close phase, the
  parent applies each phase's collected CHANGELOG, README, README.es,
  PROJECT, and BACKLOG lines at merge
- lifecycle-coverage roadmap created 2026-10-22: Phase 1 (Suite Foundation)
  then Phases 2-15 in parallel, each owning disjoint feature files and step
  modules
- Phase 8 added: Address tech debt: ledger dispositions and advisory
- Phase 9 added: Address tech debt: redact LLM tool error text
- `03.1/` inserted after `03/`: Local Declaration Leak Fix: a --local marketplace leaks into claude-plugins.json on the first-run migration (FIX-02), found in Phase 3 discussion
- `03.2/` inserted after `03.1/`: Marketplace Layer Partition (LAYER-01..03, D-MF-03)
- `03.3/` inserted after `03.2/`: Plugin Layer Partition (LAYER-04..06, D-MF-03)

### Recent Decisions

- [parity-gaps Phase 2] D-PG2-01..12 are implemented and verified: per-pair
  Edit checks, available-field result translation, whole-original fallback,
  whole regex matchers and eight Stop continuations. HOOKRESULT-01 and
  Phase 5 Stop timing/environment work remain scoped follow-ups.

Full log: PROJECT.md Key Decisions (D-MB-01..29, D-P3, D-P5 rows pending the user's review; D-CF1-01..17).

- [mcp-builtin Phase 6] DUAL-04 reads `{requires mcp}` with one read-only
  `/claude:plugin list` between the switches (D-P6-18); completions follow
  the active implementation through a stamped single cache file (D-P6-22,
  amended); the legacy reader refuses an uncontained root (UF-1, D-P6-23);
  `SoftDepStatus.piMcpAdapterLoaded` is gone (D-P6-09); `.fallowrc.json`
  has one entry and no `ignoreExports` (D-P6-21).
- [mcp-builtin Phase 6] CI run 41960058038 on the combined tree: every leg
  under 5 minutes, so `timeout-minutes: 15` stays (D-CF1-16, D-P6-25).

- D-CF1-01..05: user-invoked bridged skills and commands get Claude Code's
  argument substitution, `` !`cmd` `` injection, description fallback, and
  dropped-field warnings. Phase 1 built the unwired cores; Phases 2 and 3
  wire them.
- D-CF3-01..13 (Phase 3, child session, pending parent merge): commands are
  wired to the Phase 1 cores in `edge/command-invocation.ts`; commands stay
  invisible to the model (Pi gap); `user-invocable: false` stays listed; the
  object-map `commands` form installs; a marketplace entry's `commands` adds
  to `commands/`; project commands run only with a user-scope ledger entry.
  Rows and parent lines: `03-09-SUMMARY.md`.
- D-CF1-06: a declared `commands`, `agents`, or `workflows` path replaces the
  conventional folder; a declared `skills` path still adds (shipped).
- D-CF1-09..12: `user-invocable: false` keeps today's behavior (gap reported
  to Pi); `new` is sent as `clear`; `compact` fires SessionStart; `clear`,
  `compact`, and `fork` matchers are admitted. Phases 2 and 5 pin them.
- D-CF1-13/14: under pi-mcp-adapter 7.x the bridge leaves `${NAME:-default}`
  to the adapter; `appendStructuredContent` and `roots` are carried fields.
- D-CF1-15..17: one profile Pi per scenario through a `Given`, two CI
  behavioral shards, `.ts` stand-ins under `features/lib/` and a file-backed
  model script.
- D-CF4-01..14 (Phase 4, Agents; rows drafted in `04-06-SUMMARY.md` for the
  parent): nested agent names, upstream description fallback, `advertise:
  true`, `async: false` by default, 5.x `--map-model` table, preloaded skill
  content inlined into the agent prompt, trust divergence licensed as a Pi
  gap, AGT-04 closed on a recorded gap (D-CF4-10).

### Blockers/Concerns

- [system-git] Q1 (Phase 2), Q2 (Phase 5), Q7 (Phase 4), and Q10 (Phase 3)
  change what their phase builds. A fallback chosen for Q1 keeps
  `isomorphic-git`, which moves SG-CLS-01 to Out of Scope.
- [system-git] Phase 3 deletes the `isomorphic-git` auth callbacks before
  Phase 5 answers Q2, so Phase 3's discuss step settles how the Device Flow
  scenarios stay green until Phase 5.
- [system-git] No Windows or macOS host ran the research, and the experiments
  ran on git 2.43.0 only; Phase 2 plans a manual check on macOS and Windows,
  and CI logs its git version (SG-HRN-04).
- [system-git] Phase 1 measures the request-table re-baseline (estimated at
  79 tables in 20 feature files) that Phase 3 carries out.
- [integration-rescope] CHANGELOG parent line for the milestone PR (`06.1/`, HKRL-03, `c93f75f`/`996f933`): "A plugin's `SessionStart` context now reaches the next model call after a compaction in the middle of a run or after a context overflow."
- [integration-rescope] CHANGELOG parent line for the milestone PR (`06.1/`, HKRL-02, `66219fb`): "A resumed or forked session no longer shows a plugin's `SessionStart` context twice; only context that changed is added."
- [integration-rescope] Phase 8 planned and checked (5 plans, 2 waves); decision-coverage gate overridden after the plan checker confirmed coverage. Wave 1 runs beside `06.1/`'s gap planning on disjoint files; 08-05 waits for `06.1/` to complete.
- [integration-rescope] CHANGELOG parent line for the milestone PR (quick task 261123-jdc, HOOKLATESS-01, `962e8a5`/`efeb21e`): "In print, JSON, and RPC mode, a plugin that `autoapply` installs or enables as Pi starts now runs its `SessionStart` hooks in that session."
- [integration-rescope] CHANGELOG parent line for the milestone PR (quick task 261123-gti, HOOKASYNCRESUME-01, `c099652`): "An `async` `SessionStart` hook's unchanged answer no longer reaches the model again each time you resume or fork the session."
- [integration-rescope] CHANGELOG parent line for the milestone PR (quick task 261123-qru, RELOADCMD-D1, `5ec2fdf`/`9b7efc1`/`0fa3804`): "`/claude:plugin reload` now reloads Pi, also over RPC, where Pi has no `/reload`. Reload hints and refusals name the command your host offers, and a one-shot run shows none."
- [integration-rescope] CHANGELOG parent line for the milestone PR (`06.1/`, HKRL-01, `b116f4f`): "A Pi `/reload` before your first prompt no longer drops the context that a plugin's `SessionStart` hook added at startup."
- [integration-rescope] Parity question for the user at milestone end: HOOKLATESS-01 (BACKLOG) — Claude Code 2.1.296 runs SessionStart in headless mode for a plugin that loads after the session starts; the bridge does not.
- [integration-rescope] `06.1/` (inserted, HKRL-01, user decision 2026-11-22: fix the /reload parity gap in this milestone) planned and checked: design A (SessionStart context sent as a hidden session message); runs beside Phase 7's review loop on disjoint files. Assumption-delta fired on "another"/"additional" (false positives). Decision-coverage gate overridden after the plan checker confirmed coverage, as in earlier phases.
- [integration-rescope] Phase 7 planning: decision-coverage gate `could-not-parse` (bracket-named decisions); proceeded by override after the plan checker confirmed coverage. Assumption-delta fired on "fallback" (false positive, `no-change`). `06.1/` (inserted, HKRL-01) is planned beside it on disjoint files.
- [integration-rescope] HOOK-E2E-04 parity (user decision 2026-11-22: research upstream first): the integration case `hooks-additionalcontext-end-to-end.test.ts` HOOK-E2E-04 is restored until Claude Code's `/reload-plugins` behavior for buffered SessionStart context is known; the scenario at `features/hook/additional-context.feature:230` pins today's documented drop meanwhile.
- [integration-rescope] Phase 6 planning: decision-coverage gate `could-not-parse` (bracket-named decisions); proceeded by override after the plan checker confirmed coverage. Assumption-delta fired on "additional" (file name, false positive, `no-change`). Research found the async.feature:261 flake cause (ESRCH in `features/lib/hook-files.ts`, a zombie hook under PID 1) and a partial-line race in `features/lib/turn-records.ts`; plan 06-01 fixes both. Open parity question for the user at milestone end: whether Claude Code keeps SessionStart context across `/reload-plugins` (HOOK-E2E-04 pins today's documented drop). A planning commit title (`965c0ec`) names the milestone, against the committing skill; history is not rewritten.
- [integration-rescope] Phase 5 gate: `features/hook/async.feature:261` ("A plain async hook runs past its declared timeout") failed in its After hook (`scenario releases failed`, `features/support/world.ts:1053`) in 2 of 4 full adapter runs on 8f1a87b, and passed alone (4/4), with its feature (3/3), and in an instrumented full run. Cause not captured; candidates: `pi.stop()` or the scenario cwd removal while the timed-out hook still runs. Input for Phase 6 (Hooks). The gate verdict on 8f1a87b is composed: check:static and direct coverage (p5d), test:unpaired and test:integration (p5e), adapter 2259/2259 (instrumented run, release message only), builtin 260/260.
- [integration-rescope] Harness race fixed in 2c7d42d: `features/lib/subagent-hook-session.ts` read an exited child's `/proc/<pid>/environ` and failed with ESRCH (`subagent-hook-ownership.test.ts:232`).
- [integration-rescope] Phase 5 planning: decision-coverage gate `could-not-parse` (bracket-named decisions); proceeded by override after the plan checker confirmed coverage. Research measured the legacy-move and override scenarios byte-identical under both profiles, so they are tagged `@mcp` (CONTEXT [Tags, after research]) where the ROADMAP note said `@adapter-only`. The planner run was lost once to a container restart and re-run. A planning commit body (`b935623`) names a phase, against the committing skill; history is not rewritten.
- [integration-rescope] CHANGELOG parent line for the milestone PR (Phase 4,
  prune backup fix `d24f937`): "A prune that cannot remove a plugin's read-only
  directory no longer leaves its `prune-backup-` folder behind in the scope's
  `pi-claude-marketplace` folder."
- [integration-rescope] Phase 4 planning: decision-coverage gate `could-not-parse` (bracket-named decisions); proceeded by override after the plan checker confirmed coverage. Research found a prune backup leak (a failed member with a read-only directory leaves `prune-backup-*`); plan 04-02 fixes it under rule 4.
- [integration-rescope] CHANGELOG parent line for the milestone PR (Phase 3,
  D-SEED-01 fix `cd728de`): "A plugin that a marketplace offers from its own
  repository, through a `git-subdir` URL that ends in `.git` or `/`, now shows as
  available right after `marketplace add`, and a pinned install of it makes no
  new clone."
- [integration-rescope] Phase 3 planning: decision-coverage gate `could-not-parse` (bracket-named decisions); proceeded by override after the plan checker confirmed coverage. Assumption-delta fired on "second clone" (false positive, recorded `no-change`).
- [integration-rescope] Phase 2 planning: the decision-coverage gate returned
  `could-not-parse` (bracket-named smart-discuss decisions); proceeded by
  override after the plan checker confirmed coverage of every CONTEXT decision.
- [integration-rescope] Container facts measured 2026-11-21 (Phase 1 gate):
  (1) Pi's `find` tool needs `fd` on `PATH`; without it the Glob scenarios of
  `hook/tool-use.feature` fail ("fd is not available and could not be
  downloaded"). Fix per container: `apt-get install -y fd-find`. (2) Fixed by quick task 261123-gtg
  (c8df983): the case "executes a blocking hook through the portable process
  boundary" compares the hook child's environment through a capture file, so
  it passes at any environment size, and direct coverage runs without
  `env -i`.
- [integration-rescope] Phase 1 planning: the decision-coverage gate returned
  `could-not-parse` (smart-discuss decisions carry no `D-NN` IDs; cited IDs such
  as `D-PG3-01` trip the parser). Proceeded by override: the plan checker
  confirmed every CONTEXT decision is covered by 01-01 or 01-02.
- [integration-rescope] User decision 2026-11-21: no `.fallowrc.json` change
  for fallow's `weakened-tests` rule. Each deleted integration file gives one
  `warn` in `fallow audit`, so the milestone PR's `fallow-audit` CI job fails
  and a reviewer accepts it once. Measured: an `overrides` entry turning the
  rule off is itself a `rule-severity` warn with no suppression, so it would
  not make the audit pass. Each phase records its findings in its SUMMARY.
- [integration-rescope] The audit's verdicts come from reading code; every
  phase checks a verdict again with a deliberate break before it deletes an
  integration case (REQUIREMENTS.md rule 2).
- [integration-rescope] Open for Phase 8: the audit lists user-visible cases
  that no ITMIG requirement names (ROADMAP.md, Milestone rules), and
  ITSCOPE-01 offers only a unit test or deletion for them. A case kept under
  rule 4 (a BACKLOG bug) also falls outside ITSCOPE-01's three classes.
- [integration-rescope] ITMIG-13 needs a print-mode Pi driver, which the
  harness lacks (D-BG-601), and ITMIG-07 needs a marketplace tag step; both
  are shared harness additions.
- [behavioral-gaps] Phase 1 must settle how Pi reaches the Device Flow
  stand-in: GHB-02 turns Device Flow off while
  `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` points GitHub sources at the
  loopback git host, which every cucumber Pi sets. A request redirect inside
  the Pi process is preferred; a product seam needs a decision ID.
- [behavioral-gaps] The requirements say every scenario passes under both
  cucumber profiles, but the `builtin` profile selects only `@mcp` and
  `@builtin-only` scenarios. Phase 1's discuss step decides what "both
  profiles" means for a scenario with no MCP surface.
- [behavioral-gaps] `hook/session.feature` and `hook/tool-use.feature` (no
  owner) already pin part of PCOMP-01, SEND-01, and TFAIL-01; Phases 4-6 add
  only what they do not pin.
- [mcp-builtin] Resolved 2026-11-04: pi-mcp-adapter 7.0.0 writes
  `-builtin:mcp` into the user's Pi settings once per version, so after the
  adapter is removed the next start is usually `none`. Under D-MB-01 that is
  `{requires mcp}` until the user turns built-in MCP back on (D-MB-07). MSEL-02
  and DUAL-04 now say so, and DUAL-04 moved to Phase 6 because it needs
  Phase 2's registration and Phase 3's marker on the combined tree.
- [mcp-builtin] Resolved 2026-11-05: Phases 4 and 5's built-in legs re-ran
  on the combined tree (06-12 re-verification table), and Phase 3 merged last.
- [mcp-builtin] Open for the user: the Pi 1.5.0 RPC `new_session` leak
  (P6-DC-0503, unreported upstream), the 02-UAT.md manual checks, and the
  version bump and pull request (D-P6-17). Decisions waiting are listed at
  the top of `.planning/milestones/mcp-builtin-DUBIOUS-CHOICES.md`.
- [component-features] No scenario may pin an unlicensed gap before the user
  decides; the pre-fan-out decisions are recorded (D-CF1-01..17).
- [Phase 1] `.fallowrc.json` carries `dynamicallyLoaded` and `ignoreExports`
  entries for the six unwired invocation cores (argument substitution, shell
  words, context injection, description fallback, and the rest); remove them
  and rerun `npm run fallow` once Phases 2 and 3 import the cores.
- [Phase 4] Settled by D-CF4-09: Claude Code runs plugin agents in untrusted
  folders; pi-subagents refuses project-scope runs, a Pi-gap divergence. The
  trust-blind list is drafted as a pi-subagents defect report (not filed).
- [Phase 4] `advertise: true` (D-CF4-14) changes every parent system prompt
  with pi-subagents loaded; re-verify sibling whole-prompt comparisons at merge.
- [Phase 1] The sandbox runs as root, which breaks the permission-injection
  tests; run npm scripts and hook-running commits through the non-DAC shell
  wrapper (`npm_config_script_shell`) with a 6 GB heap.
- [component-features] Parallel phases share append-only closed sets, the
  `soft-dep.ts` arms, and reviewed clone pairs; rerun `npx fallow dupes` after
  the second merge and re-verify a phase after any merge that touches its files.
- [lifecycle-coverage] Parallel Phases 2-15 own disjoint `features/` files,
  but a product fix can touch production code or `CHANGELOG.md` that another
  phase also changes; the later merge resolves the overlap and re-runs
  `npm run check`.
- [Phase 9] The url stand-in is proven only locally (OpenSSL 4, Node 26, git 2.55);
  CI (OpenSSL 3.0.13, Node 24) first runs it when the branch is pushed.
- [Phase 10] Resolved: no tag is excluded; every `@github` row runs (48 pass).
- [Phase 10] BACKLOG SHORTREF-01: the `owner/repo@ref` shorthand splits at the
  last `@` (D-76-04), Claude Code at the first; a parity decision for later.
- [Milestone] Phases 1-7 read stale verification (later phases touched files
  their reports cover); the milestone audit must re-verify them.
- ASYNC-04 product gap: the next Pi start does not stop async rewake hooks a dead Pi left in the project scope; reapOrphans runs only at bridge registration with cwd homedir() (index.ts:153, event-router.ts:1077) and the project hydrate reaps nothing. Phase 2 must fix or license it (01-05-SUMMARY Issues)

## Session Continuity

Last session: 2026-12-19T14:32:28.033Z
Stopped at: Completed 02-16-PLAN.md
Resume file: None

### Phase 2 completion-helper notes

The completion helper mistook command strings and short module aliases for
missing paths. The independent verifier checked all 22 artifacts and 20 links
against real paths. Its requirement-list parser also rejected PG-prefixed IDs;
`requirements.mark-complete PG-HOOK-01 PG-HOOK-03 PG-HOOK-13` updated all three
checkboxes and traceability rows successfully. No verification gate was waived.
