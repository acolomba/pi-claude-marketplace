# Skill hooks: two reports that were missing

Two reports covered a plugin's own hooks but not the hooks in the frontmatter of its skills. Both now cover the skills too (HEVT-02, HMAT-01, HMAT-02, FMRUN-06, D-RG3-02, D-RG4-01).

## What changed

**The matcher mismatch.** `matcherMismatchedHooks` had one caller, `domain/hooks-composition.ts`, for the plugin's own hooks. `resolveSkillHooks` (`domain/skill-hooks-resolution.ts`) now collects the `PostModelSwitch` groups of all skills and calls it once. It appends what it finds to `resolution.hookMatcherMismatches`, after the plugin's own. Every row, the debug line, and the `info` note already read that field, so nothing else changed.

- The skills share one run of at most 500 ms. The plugin's own hooks keep their own run, so a plugin has two runs at most.
- A `Notification` hook never runs from a skill (D-RG10-03), and `readSkillHooks` removes it. So only `PostModelSwitch` is collected.
- `distinctMatchers` in `info` keys on the event and the matcher. A matcher that the plugin and a skill share gives one note. The sentence is true for a skill's hook, because dispatch tests both by the same rule.

**The companion marker.** `recordAgentHook` (`domain/components/hooks/pi-subagents-need.ts`) now also sets `skillAgentHook` for a skill's tool hook whose matcher is an exact list of only `Agent` and `Task`. The state file has no new field, and the state generation stays.

- A search found these readers of the flag: `needsPiSubagents` and `agentHookFlagsOf` in `info`, which feeds the same function. The install and update code only copies the flag to the record.
- A skill runs no `SubagentStart` and no `SubagentStop` hook (D-RG10-03), so the code does not test for them.
- For the plugin's own hooks, nothing is set. `needsPiSubagents` reads their matchers from the recorded entries, as before.

A skill that forks, that another skill shadows, or whose `hooks` map the parser refuses adds nothing to either report.

A plugin that an earlier build installed has no flag for such a skill hook. Its `list` and `info` rows show the marker after a reinstall, an update to a new version, or a disable and enable.

## Evidence

The new tests ran against a copy of the source at `5b4ab53c`.

| Test                                                                                                                                                                                        | Old source | New source |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------- |
| `skill-hooks-resolution.test.ts`: "HEVT-02: appends the matcher mismatches of the skills to those of the plugin"                                                                            | fails      | passes     |
| `skill-hooks-resolution.test.ts`: "D-RG3-02: the regular expressions of all skills share one time limit"                                                                                    | fails      | passes     |
| `skill-hooks-resolution.test.ts`: "HMAT-02: records a command hook on Agent of one skill beside the flag of the plugin"                                                                     | fails      | passes     |
| `pi-subagents-need.test.ts`: "HMAT-02: records the skill requirement for ...", the two rows that expect the flag                                                                            | fails      | passes     |
| `features/skill/hooks.feature`: "A plugin whose skill has a PostModelSwitch matcher that matches no Claude Code model name reports a hook matcher mismatch"                                 | fails      | passes     |
| `features/skill/hooks.feature`: "Info shows one note for a PostModelSwitch matcher that a plugin and its skill share"                                                                       | fails      | passes     |
| `features/skill/hooks.feature`: "A plugin whose skill has a command hook on Agent alone names the missing pi-subagents after the install and in the list"                                   | fails      | passes     |
| Guards that must hold on both: a skill that forks, is shadowed, or is refused; a matcher on a real model name; `Agent\|Bash`, `^Agent$`, no matcher; the plugin's own command hook on Agent | passes     | passes     |

A copy that gave each skill its own run failed "the regular expressions of all skills share one time limit". So that test holds the shared limit.

## Self-check

- The plugin's own hooks take the same path as before: `domain/hooks-composition.ts` and `domain/components/hooks/partition.ts` are unchanged.
- `resolution.hookMatcherMismatches` is appended to and never replaced. The unit test starts with a mismatch of the plugin.
- `docs/hooks-compatibility.md`, `docs/output-catalog.md`, and `.planning/codebase/ARCHITECTURE.md` say what the code does now.

## Threat Flags

None -- no new security-relevant surface was introduced. The patterns of a plugin's skills now run in the resolver, in the sandbox and under the time limit that the plugin's own patterns already have (D-RG3-02). One resolve can take at most 500 ms more for them, however many skills the plugin has.
