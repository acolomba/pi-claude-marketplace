---
phase: "15"
slug: "agent-memory-turns-and-isolation"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-23"
---

# Agent memory, turns and isolation security verification

The level 1 audit covered 9 numbered threats and T-15-SC across two plans. All 10 are closed: 8 have mitigations in the code, the documents or the tests they name, and two are accepted risks with a recorded reason. The threshold is high. The audit read the commit `ef12a1ec`. It ran no test suite, so a cited test shows what is asserted and not that it passes. It ran a few pure functions on crafted input, and the text says where. D-RG15-01 to D-RG15-04 were settled autonomously and await the maintainer's review. This audit does not approve them.

## Threat verification

Short forms:
- `EXT` = `extensions/pi-claude-marketplace`
- `BA` = `EXT/bridges/agents`
- `TBA` = `test/bridges/agents`
- `FA` = `features/agent`
- `PS` = `src/agents/agent-memory.js` of the cached pi-subagents 0.89.2
- `GUIDE` = `docs/agents-compatibility.md`
- `EVID` = `docs/research/claude-agent-memory.md`
- `DRAFTS` = `.planning/upstream`

| ID | Category | Severity | Disposition | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| T-15-01 | Tampering | medium | mitigate | CLOSED | `EXT/domain/name.ts:628-635` lets only `[A-Za-z0-9_-]` through, and `BA/convert.ts:1030-1033` is its only caller. `BA/frontmatter.ts:481-487` writes the lines. `test/domain/name.test.ts:1567-1578` uses a name with `..`, both slashes, a colon, a space and a line break. pi-subagents checks the path again: `PS:173-219`. It opens `MEMORY.md` without following a link: `PS:231-248`. Limit: U-2. |
| T-15-02 | Information disclosure | medium | mitigate | CLOSED | Hash of a changed name: `EXT/domain/name.ts:634-635`; `test/domain/name.test.ts:1552-1553` (`v1-2` and `v1.2`). Generated names are unique in a scope across plugins: `BA/index-mutation.ts:84-99`, `BA/stage.ts:163-167`; `TBA/stage.test.ts:1190`. They are unique in a plugin: `BA/discover.ts:164-169`; `TBA/discover.test.ts:695`. Limits: residual risks 1 and 2. |
| T-15-03 | Elevation of privilege | medium | mitigate | CLOSED | Only the exact values add tools: `EXT/domain/tool-list.ts:72-74`. They join before the deny list applies: `BA/convert.ts:407-409`. An agent with no list gets nothing new: `BA/convert.ts:392-394, 505-541`. Table rows: `TBA/convert.test.ts:3397-3502`; refusal: `:3504`; both grant forms: `TBA/grant-forms.test.ts:360`. Real child: `FA/invocation.feature:508-532`. Claude Code's own rows: `EVID:52-66`. Limit: residual risk 4. |
| T-15-04 | Information disclosure | medium | mitigate | CLOSED | No field for `local`: `BA/convert.ts:1026-1028`. It stays a dropped field: `BA/convert.ts:1041-1043`. `TBA/convert.test.ts:3522-3550` covers nine values, and `FA/frontmatter.feature:1573` states the reported line. Limit: residual risk 5. |
| T-15-05 | Tampering | medium | accept | CLOSED | Reason at `15-02-PLAN.md:289` and `.planning/PROJECT.md:3094`; warning for users at `GUIDE:57`; measured run at `EVID:153`. The "reference data" text is at `PS:313`, and the cut at 16 KiB at `PS:22, 255-268`. See "Accepted risks". |
| T-15-06 | Information disclosure | low | accept | CLOSED | Reason at `15-02-PLAN.md:290`; place and removal at `GUIDE:20-29`. Uninstall removes only the recorded agent files and the plugin's data folder: `BA/unstage.ts:86`, `EXT/orchestrators/plugin/uninstall.ts:1326`. Reset removes marked agent files and the extension's own folder: `EXT/orchestrators/reset/sweep-removals.ts:71-105`. `FA/invocation.feature:457-465` checks the note after an uninstall. See "Accepted risks". |
| T-15-07 | Information disclosure | medium | mitigate | CLOSED | A search of `GUIDE`, `EVID`, the three drafts and every other line that the phase added outside `.planning/phases` found no home folder, temporary folder, account name or mail address. The gates are at `15-02-PLAN.md:185, 220`. TruffleHog is a commit hook at `.pre-commit-config.yaml:46-50`. Limit: residual risk 10. |
| T-15-08 | Repudiation | medium | mitigate | CLOSED | Line 1 of each draft names pi-subagents, and line 3 cites D-RG-02 and says "Nothing sent.": `DRAFTS/pi-subagents-local-agent-memory.md`, `DRAFTS/pi-subagents-agent-worktree-default.md`, `DRAFTS/pi-subagents-delegation-limits.md`. `GUIDE:69` says three times "It is not sent." `.planning/BACKLOG.md:4742` says the same. The audit had no network, so it did not look for a sent request. |
| T-15-09 | Elevation of privilege | high | mitigate | CLOSED | The procedure is at `DRAFTS/pi-subagents-local-agent-memory.md:32`, `DRAFTS/pi-subagents-agent-worktree-default.md:26`, `DRAFTS/pi-subagents-delegation-limits.md:31, 37` and `EVID:15`. The script of the runs is not in the repository. The audit read it, and it has each element: a network namespace, `env -i`, a temporary home and agent folder, an empty folder over four real configuration folders, `PI_OFFLINE=1`, a faux model and a limit of 120 seconds. The real home holds no `agent-memory` folder of Pi or Claude Code. |
| T-15-SC | Tampering | high | mitigate | CLOSED | The diff `e01e7fe9..ef12a1ec` is empty for `package.json`, `package-lock.json`, `scripts`, `sonar-project.properties`, `.github` and the peer version file. The cached peer is pi-subagents 0.89.2, the version at `test/integration/optional-peer-suite-versions.json:2`. |

## Accepted risks

The plans accept these two risks. The maintainer has not approved them yet.

| ID | Severity | Risk | Recorded reason |
| --- | --- | --- | --- |
| T-15-05 | medium | A repository plants notes for an installed agent, also in a project that the user does not trust. | Pi loads `AGENTS.md` of such a project in the same way, and the maintainer keeps Pi's security model. pi-subagents marks the notes as reference data and cuts them at 16 KiB. The page warns the user (`15-02-PLAN.md:289`). |
| T-15-06 | low | Notes stay on disk after an uninstall. | Claude Code leaves them too. The page says where they are and how to delete them (`15-02-PLAN.md:290`). |

Two facts limit the reason of T-15-05:

- Pi 1.9.1 loads context files regardless of trust "unless you disable context loading" (`docs/security.md:57` of the installed package). Nothing turns the notes off (`GUIDE:49`).
- The notes stand between two lines `---` (`PS:325`). A planted note can hold such a line too, so its later text can look as if it stood outside the marked block.

## Residual risks

These do not reopen a threat. The maintainer has not accepted them yet.

1. **A crafted name can share a folder in one scope.** Agent `v1.2` and agent `v1-2-5e6ff6bf` of the plugin `acme` both get `acme-v1-2-5e6ff6bf`, and so does agent `2-5e6ff6bf` of the plugin `acme-v1`. The audit ran `agentMemoryPath` and `generatedAgentName` on these names. The generated names differ, so nothing refuses the pair. Only an agent with an unusual character in its name can be the target. A plugin that wants this can also reach the notes with its other tools. The sentence that two agents of one scope never share a folder is too strong at `.planning/PROJECT.md:3094`, `EVID:195` and `15-CONTEXT.md:33`.
2. **Notes belong to a name and not to a plugin's source.** An agent of the user scope and one of the project scope can share a folder, as in Claude Code (`.planning/PROJECT.md:3094`). A plugin with the same name from another marketplace starts with the notes of the one that was uninstalled. The guide says neither (`GUIDE:29`). The path also keeps letter case, so names that differ only in case would share a folder on a file system that ignores case. The audit did not test that.
3. **The three tools work on every file** (`GUIDE:35`), and the install does not mention them. A fork keeps them and has no notes (`GUIDE:52`). An author who wrote an empty `tools` list also gets them, as in Claude Code (`EVID:55`). The guide does not name that case.
4. **`disallowedTools: "*"` takes nothing away beside a `tools` list.** The converter finds no Pi tool for `*` and gives no message (`BA/convert.ts:429-453`). The audit ran it: `tools: Grep` with this deny and `memory: user` gives `grep,write,edit,read`. The gap is older than this phase. No recorded run shows what Claude Code does with `*`.
5. **A direct install does not report `memory: local`.** `apply`, `reset` and `import` do. This is recorded as AGTWARN-01 (`.planning/BACKLOG.md:6066`) and at `GUIDE:73`.
6. **Reset has no scenario.** That it leaves the notes comes from reading the code.
7. **The checks of a link have no scenario either.** `GUIDE:31` rests on the source of pi-subagents (`EVID:123`).
8. **The path checks and the "reference data" text belong to pi-subagents 0.89.2.** The declared range has no upper bound, so a later release can change them.
9. **An untrusted project was measured once** (`EVID:153`), and no scenario repeats it.
10. **Two planning files hold a local path with the account name** (`15-01-PLAN.md:89-90`, `15-02-PLAN.md:96-97`). In all, 23 tracked phase files do. They are neither pages nor drafts, so T-15-07 does not cover them.

## Unregistered attack surface

Both summaries say "None" under `## Threat Flags`. The audit found four items that no threat covers. None blocks. The severities are estimates.

**U-1 (WARNING, medium): the notes of `memory: user` carry text from one project into every other.**
- **Cause:** the agent writes its notes while it works in one repository, and pi-subagents puts them into its system prompt in every project (`PS:291-292`). `15-01-PLAN.md:313` names this trust boundary, but no threat covers it.
- **Effect:** a hostile repository that steers the agent once can leave instructions that stay after the user leaves it. Only pi-subagents' "reference data" text stands against that. Claude Code has the same scope.
- **Wording:** the warning at `GUIDE:57` is about project notes only.
- **Option:** add one sentence there: look into the agent's folder under `agent-memory/` after a run in a repository that you do not trust.

**U-2 (WARNING, low): a link at `.pi` is followed.**
- **Cause:** pi-subagents refuses a link at `agent-memory`, a link that leaves that folder, and a link at `MEMORY.md` (`PS:198-211, 238-247`). It does not check `.pi` above it. The audit ran `resolveMemoryDir` on an existing system folder below a link, and it accepted the path.
- **Effect:** a repository whose `.pi` is a link makes the agent read and write notes in the target, such as another project's `.pi`. A link from one agent's folder to another's inside `agent-memory` also works.
- **Why T-15-01 stays closed:** its mitigation covers the name, and the name cannot leave the folder.
- **Option:** say it at `GUIDE:31`, and ask pi-subagents for the check in the draft about local memory.

**U-3 (INFO, low): project notes can carry a secret into the repository.**
- **Cause:** the project's folder is not ignored by git, and the agent decides what it writes. Only pi-subagents' prompt tells it to leave secrets out (`PS:321`).
- **Effect:** a commit shares the notes with the team, which is their purpose (`GUIDE:25`). T-15-04 covers only `memory: local`.

**U-4 (WARNING, low): no note for an agent with memory and an empty `tools` list in a workflow.**
- **Cause:** `EXT/orchestrators/plugin/discover-names.ts:110` reads an empty list as every tool. The converter reads it as none and adds the three (`BA/convert.ts:392, 407`). Before this phase such an agent was refused.
- **Effect:** the workflow engine may give the agent `bash`, and neither the install nor `info` says so. The audit reproduced it with the project's functions. It is WR-01 in `15-REVIEW.md`.
- **State:** a fix stood in the working tree during the audit. It is not part of `ef12a1ec`, and this audit did not verify it.

## Changes after the audit

- Residual risk 1 is closed: a name that already ends in `-` and 8 hex digits gets a code of its own (`domain/name.ts`, with a test row for the crafted name).
- Residual risk 2 and U-1 and U-2: the guide now says that the folder belongs to the plugin's name, that `memory: user` takes notes into every project, and that a linked `.pi` is followed.
- U-4 is closed by `3900e34d`: the note now covers an empty `tools` list.
- Residual risk 4 (`disallowedTools: "*"`) goes to the closing phase, which first measures Claude Code.
