# Fix: a fork runs under the agent that its file names

This closes the two gaps of `06-VERIFICATION.md`, which have one cause (FMRUN-04, D-RG6-03).

## The fault

Install rewrites a plugin's references to its own skills and commands into Pi names. The rewrite read every frontmatter field of a skill or command except `disallowed-tools`. So `agent: demo:reviewer` became `/demo:reviewer` or `/skill:demo-reviewer` when the plugin also had a command or skill `reviewer`. No agent has that name, so the fork ran as `general-purpose`, without the agent's prompt and tool list.

## The rule

In the frontmatter of a skill or command, install rewrites references in `description`, `when_to_use`, and `argument-hint` only. A model or a user reads these three as text. Every other field keeps the names that the author wrote. The body is rewritten as before.

- `rewriteSourceReferences` in `domain/skill-tokens.ts` holds the rule. `mapBodyAndNodes` in `shared/frontmatter-repair.ts` finds the lines.
- A field in a form that the line reader does not know is kept: an explicit key (`? agent`), a key with an escape, an indented block, or a flow mapping. A text field in such a form is no longer rewritten.
- A text field whose value starts with a YAML anchor on the key line is kept too, because another field can take that value through an alias. An anchor on a later line of a text field is not seen.
- The special handling of `disallowed-tools` is gone from both bridges: `withFilledLimit` in the commands bridge, and the `limit` value that the skills bridge passed to `fillSkillSource`, with its parameter.
- `rewriteMarkdownReferences` did not change. It still serves the Markdown files beside a skill, agent bodies, and single values, and it still leaves a leading `disallowed-tools` alone, so those files keep their bytes.

## The fields

I staged one skill and one command with every field, once beside a command of the same name and once beside a skill. "Before" is the base commit bed8b0a9.

| Field | Who reads the staged value | Before | Now |
| --- | --- | --- | --- |
| body | The model | Rewritten | Rewritten |
| `description` | The model and the user | Rewritten | Rewritten |
| `when_to_use` | The model, in a skill's description and in the command tool's list | Rewritten | Rewritten |
| `argument-hint` | The user, in the menu | Rewritten | Rewritten |
| `agent` | The fork compares it with agent names | **Rewritten: the fork lost its agent** | Kept |
| `disallowed-tools` | The limit judge compares Claude Code names | Kept, by special handling | Kept, by the rule |
| `hooks` of a skill | Nobody. A start reads the `hooks` in the record | Copy rewritten, record kept | Both kept |
| `hooks` of a command | Nobody (Claude Code ignores it too) | Rewritten | Kept |
| `allowed-tools` | Nobody. Pi runs every tool without asking | Rewritten, no effect | Kept |
| `model` | Compared with model names | Rewritten. Such a value names no model in either form | Kept |
| `arguments` | Compared with the `$name` words of the body | Rewritten. Such a name fills nothing in either form | Kept |
| `name` | Install writes a skill's own name over it. A command's Claude Code name is in the record | A skill's name replaced, a command's rewritten | A skill's name replaced, a command's kept |
| `context`, `background`, `effort`, `shell`, `user-invocable`, `disable-model-invocation` | Compared with fixed words | No fixed word is a reference | Kept |
| `paths`, `license`, `metadata`, others | Nobody | Rewritten, no effect | Kept |

A path to a sibling skill (PG-SKILL-04) is still rewritten in every field of a skill, so a path in a tool limit follows its folder.

**The agents bridge** had no fault. It rewrites references in the body only. I converted an agent whose `description`, `tools`, `disallowedTools`, `skills`, and `model` name `demo:lint` or `demo:reviewer`, beside a skill `lint` and commands `lint` and `reviewer`. `skills: demo:lint` became the skill `demo-lint` and not the command, `tools` became `read,subagent`, and the description kept its text.

**The hooks record** (input from the phase 10 recheck): confirmed. The record holds the author's `hooks`, so no armed hook changed. The copy in the staged `SKILL.md` was rewritten and is now kept. The new `D-RG10-02` row pins both, with a matcher, an `if`, a command, a prompt, and an MCP input.

One result changed for the better: a skill whose limit is written as `? disallowed-tools` and names a skill of the plugin was refused at install. It now installs with the author's name. A filled value that changes such a limit still refuses the install (D-RG17-09).

## Red output

The new scenario in `features/slash-command/fork.feature`, before the change:

```text
the system prompt of model call 1 does not hold "Read first, then answer." once:
<active_agent name="general-purpose-fork-b6a5a98d"/>
0 !== 1
3 scenarios (2 passed, 1 failed)
```

The new unit rows against the source of bed8b0a9: 15 of 166 failed, and each new row of a kept field is among them.

```text
+     '"agent": "/acme:lint"\n' +
+   'agent: /skill:acme-helper\n' +
```

The hooks row against the same source:

```text
+   '    - matcher: mcp__x|/skill:acme-helper\n' +
-   '    - matcher: mcp__x|acme:helper\n' +
```

## Checks

All on the final code, with isolated homes and no network.

| Check | Result |
| --- | --- |
| Unit tests of `test/bridges`, `test/domain`, `test/orchestrators`, `test/edge`, and `test/shared`, 474 named files | exit 0, 25631 pass, 0 fail |
| Adapter scenarios of `features/skill`, `features/slash-command`, and `features/agent` | exit 0, 481 of 481 |
| Commit hook of f4480939 (`check:commit`: static checks, unpaired tests, and 100% direct coverage of the five changed pairs) | passed |

Not run here: the integration tests, the builtin profile, and the other scenario folders. The full `npm run check` after the merge runs them.

## Installed plugins

An installed plugin keeps the rewritten `agent` until `/claude:plugin reinstall`, an update to a new version, or `/claude:plugin reset`. The release notes already ask for that.

## Open

The body is still rewritten, also where it names an agent. In a plugin with an agent and a command `reviewer`, the body text "use the `demo:reviewer` agent" becomes "use the `/demo:reviewer` agent". The text alone does not say which one the author means. This was so before, and it is outside this gap.

## Threat Flags

None -- no security-relevant surface was introduced. A fork no longer gets more tools than the agent that its file names.

## Self-Check

PASSED. The commit f4480939 exists on the branch, the scenario and each unit row are in it, and the files named above exist.
