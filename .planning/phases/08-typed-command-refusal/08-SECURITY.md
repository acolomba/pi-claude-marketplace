---
phase: "08"
slug: "typed-command-refusal"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-19"
---

# Phase 08 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| plugin author to the staged frontmatter | The author's values reach the rule through Pi's YAML parse of the staged file. | `user-invocable`, `disable-model-invocation`, `name` (aliases) |
| the user (terminal, RPC, steer) to Pi's `input` | Every entry point runs the input handlers before it expands a skill or template. A `handled` answer stops the chain. | the typed line, `source`, `streamingBehavior` |
| the staged file on disk to the refusal | Read when the line is typed. Only a file under the staged `resources/skills` or `resources/prompts` directory of the user scope or of `<cwd>/.pi` is judged. | the file text at `sourceInfo.path` |
| the plugin name table to the refusal and the menu | The table of the session names alias targets and hides refused aliases. | `aliases`, `notUserInvocable` |
| another extension to `input` | Passes with no check (`source: "extension"`). | the line |
| the refusal to the model's context and the terminal | One custom message, `triggerTurn: false`. | `/<typed name>`, the fixed text, `details.status` |
| a line typed during a run to that run | Refused at once. Pi appends the message at `turn_end`. | the refusal message |
| the model to the read tool and `run_plugin_command` | The model's starts are not refused. `disable-model-invocation: true` stops both kinds. | the read result, the tool call |
| probe notes and records to the docs and the maintainer | The docs must not leak machine details. Autonomous decisions say that they are. | docs text, the D-RG8 rows |

---

## Threat Register

Source paths are relative to `extensions/pi-claude-marketplace/`. "The page" is `docs/skills-commands-compatibility.md`. Two fix passes after the plans changed how T-08-02, T-08-05, T-08-08, and T-08-13 are mitigated; the rows state the code at `cb4c1bb2`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-08-01 | Tampering | the `user-invocable` value rule | low | mitigate | `isUserInvocable` (`domain/user-invocable.ts`) reads an own key only, and only `true`, 1, or one of four words in any case runs (its value table and the inherited-key case; scenario Outline of the values that refuse) | closed |
| T-08-02 | Elevation of privilege | a staged file that cannot be read | low | mitigate | the table gives such a file no alias; the refusal's own read refuses nothing, and the start aborts before any body is filled (`orchestrators/skill-invocation.ts`, `orchestrators/command-invocation.ts`, their unit cases). Residual: AR-08-03 | closed |
| T-08-03 | Spoofing | the alias menu | low | mitigate | `aliasProvider` (`edge/skill-aliases.ts`) leaves out an alias whose target is in `notUserInvocable` (two unit cases, two menu scenarios). Pi's own rows stay: AR-08-05 | closed |
| T-08-04 | Elevation of privilege | a typed form that escapes the refusal | medium | mitigate | the refusal and the expansion share one lookup (`namedItem`, `orchestrators/typed-expansion.ts`); an alias is judged by the command Pi lists for its target (unit cases for every form; two scenario Outlines of three forms each). Residual: AR-08-07 | closed |
| T-08-05 | Tampering | the order of the `input` handlers | medium | mitigate | `registerTypedRefusal` is the first `input` registration of the factory (`index.ts`), before the run settings boundary and the hooks bridge; the unit case "the first input listener is the typed refusal's" fails when the order changes, and the hook scenario shows the effect | closed |
| T-08-06 | Tampering | terminal control text in the typed name | low | mitigate | the renderer passes the text through `terminalSafeHookNotice` before it draws (`edge/fork-output.ts`; unit case with an escape sequence; terminal scenario) | closed |
| T-08-07 | Information disclosure | debug lines and the refusal text | low | mitigate | every debug line goes through `hookDebugLog`, which redacts and writes only with the debug variable set; the refusal text holds only the typed token | closed |
| T-08-08 | Elevation of privilege | states in which the refusal does not know the item | low | mitigate (the plan said accept) | `stagedFileRefuses` reads the staged file when the line is typed, so a file that no record lists, a file that update rewrote, a table that cannot be loaded, and a scope of another generation are all judged; `isPathInside` (`shared/path-containment.ts`) decides what is a plugin's file (unit cases for each state, a prefix sibling, another Windows drive; GEN-02 scenario). Residual: AR-08-03, AR-08-04 | closed |
| T-08-09 | Spoofing | a line that another extension sends | low | accept | AR-08-02 | closed |
| T-08-10 | Denial of service | a resolver or a post that throws inside the handler | low | mitigate | a rejecting resolver gives `continue` and one debug line; a post that throws still answers `handled` (`edge/typed-refusal.ts`, `edge/fork-output.ts`, their unit cases). Residual: AR-08-06 | closed |
| T-08-11 | Elevation of privilege | a refusal typed during a run | low | accept | AR-08-01 | closed |
| T-08-12 | Elevation of privilege | a command with both fields | low | mitigate | the typed refusal, and `run_plugin_command` refuses a command with `disable-model-invocation: true` (scenario of the both-fields command) | closed |
| T-08-13 | Elevation of privilege | a skill with both fields, read by path | low | mitigate (the plan said accept; D-RG8-06) | `modelMayStart` (`orchestrators/skill-invocation.ts`) guards the fill, the run settings, and the fork of a model's read; a typed start does not pass through it (unit cases; scenario of the plain read) | closed |
| T-08-14 | Tampering | a red-run change of `index.ts` left in the tree | low | mitigate | one `registerTypedRefusal(` call at HEAD, and the file is clean | closed |
| T-08-15 | Information disclosure | machine paths in the docs | low | mitigate | no home, temp, or user path in the docs lines and the evidence page that the phase added (checked at the audit; no committed gate holds it) | closed |
| T-08-16 | Repudiation | autonomous decisions that read as accepted | low | mitigate | all six D-RG8 rows say "settled autonomously" and "pending the maintainer's review" | closed |
| T-08-17 | Spoofing | docs that claim more than the code does | low | mitigate | the page names Pi's own rows, print mode, the difference during a run, the four states in which a refused line still runs, and the menu until `/reload` | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-08-01 | T-08-11 | A refusal typed during a run is read by that run's later model calls; in Claude Code the model reads it at the next prompt. It grants nothing new, because the model may start the item anyway, and `deliverAs: "nextTurn"` would hide the refusal from the user until then. The page and the D-RG8-01 row say so. | Autonomous run, pending the maintainer's review | 2026-12-19 |
| AR-08-02 | T-08-09 | A line that another extension sends is not refused. It is not a typed call, and Claude Code has no such source. The page and the D-RG8-02 row say so. | Autonomous run, pending the maintainer's review | 2026-12-19 |
| AR-08-03 | T-08-08, T-08-02 | Race 1: the refusal's read of the staged file fails, and the start's read of the same file a moment later succeeds. Refusing on a file that cannot be read would refuse with no evidence. The page and the D-RG8-02 row name it. | Autonomous run, pending the maintainer's review | 2026-12-19 |
| AR-08-04 | T-08-08 | Race 2: the file is rewritten to "not user-invocable" between the refusal's read and the start's read, by an update in another Pi process or by a hook. To close it, the start must apply the rule again, which needs its own decision. The page and the D-RG8-02 row name it. | Autonomous run, pending the maintainer's review | 2026-12-19 |
| AR-08-05 | T-08-03 | Pi's own `/skill:` and template rows stay in its menu, and the alias menu follows the table of the session until `/reload`. Both lines are refused when typed. Pi cannot hide a loaded skill or template. The page and the D-RG8-04 row say so. | Autonomous run, pending the maintainer's review | 2026-12-19 |
| AR-08-06 | T-08-10 | A resolver that rejects passes the line on (NFR-2), so the line runs. It can reject only when Pi's own `getCommands()` or `ctx.cwd` throws. The page and the D-RG8-02 row record it. | Autonomous run, pending the maintainer's review | 2026-12-19 |
| AR-08-07 | T-08-04 | The audit's flag UF-08-01: when the user or a Pi package supplies a prompt template whose file is named `skill:<plugin>-<name>.md`, the shared lookup judges that template, which is the user's own, and Pi then expands the skill of the same name. The refused skill's body reaches the model, not filled, with no `!` command, run setting, or fork. The template-first order is that of D-PG6-18 and is older than this phase. A colon in a file name is not possible on Windows. The page and the evidence page name it. | Autonomous run, pending the maintainer's review | 2026-12-19 |

Notes from the audit that are not risks of their own:

- The refusal reads a project's staged file whether or not Pi trusts the project (UF-08-02). Pi lists such a file only when it was found while the project was trusted. The only effect is a YAML parse, and the user can get the refusal in place of the untrusted-project message. No body reaches the model.
- A staged file whose listed path is spelled in another way than the scope root counts as the user's own, for the refusal and for the start alike. Discovery builds the paths from the same roots, so the audit found no way to reach that state.
- No unit case runs real Windows path parsing (UNC paths, the case of a drive letter). The case for another drive stubs `path.relative`.

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-19 | 17 | 17 | 0 | gsd-security-auditor (ASVS level 1, block on high) at `cb4c1bb2`, after the second review fix pass |
| 2026-12-19 | 17 | 17 | 0 | orchestrator, after the verification: the page and the evidence page now name the two states of AR-08-06 and AR-08-07; no code changed |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-19 by an autonomous run; seven accepted risks wait for the maintainer.
