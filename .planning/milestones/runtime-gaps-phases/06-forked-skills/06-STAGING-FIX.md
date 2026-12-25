# Fix: the staged file keeps the author's tool limits and agent

This closes CR-01 and CR-02 of the staging review (`06-STAGING-REVIEW.md`, judged at 57b64762). It also covers IN-01 and IN-02. The decisions are D-RG17-09, D-RG5-04 and D-RG6-03.

## The rule

The staged file of a skill or command limits exactly the author's `disallowed-tools` entries, each filled once, and names the author's `agent`, filled. Install compares both by the value that Pi reads, so the rule names no YAML form.

1. `parseSkillSourceFrontmatter` reads a lone CR as a line end. Discovery, `info` and the hooks check read the source through the same function. The skills bridge also applies it to the text that it stages.
2. `fillSkillSource` takes the author's limits and agent as a new argument. It tries the filled text first. If Pi would read other limits or another agent there, it writes the author's value, filled, as one line of JSON in place of that field. If no such text holds, the install is refused.
3. `assertLimitsAndAgent` checks the final frontmatter of both bridges once more. In the skills bridge this comes after the record is written.
4. `rewriteSourceReferences` tests `description`, `when_to_use` and `argument-hint` one at a time. A text field keeps the author's names when its rewrite would change what Pi reads in any field that is not text.

Two special cases are gone: the anchor test on the key line (`ANCHORED_VALUE`), and the lone CR split in `mapBodyAndNodes`.

## Each finding

| Finding | Base 57b64762 | Now |
| --- | --- | --- |
| CR-01 A, B: a lone CR line end | A skill installs with no limit, no fork and no agent | Installs with the author's limit and agent |
| CR-01 C, D: the limit is an alias of `name` or `description` | A skill limits `Read`, not `Bash` | Limits `Bash` |
| CR-01 E: the agent is an alias of `name` | A skill forks as another agent | Forks as `Explore` |
| CR-01 F: the limit is an alias of the record key | A skill limits `Read`, not `Bash` | Limits `Bash`. With the explicit key `? disallowed-tools`, which no line can replace, it is refused |
| CR-02, three rows | The limit or the agent gets a Pi name, in both bridges | Keeps the author's name, in both bridges |
| IN-01: a limit with an anchor and a variable, aliased later | Refused with a raw YAML error | Installs when the filled line reads right. Else refused |
| IN-02: an option value with a line break inside a comment | `agent` changes | The author's agent stays |

The review's prototype refuses C, D, E and F. They install here, because the author's value is known and one line of JSON can hold it.

The refusal text now ends with `would change its keys, its tool limits or its agent`. The paragraph in `docs/output-catalog.md` and the tests changed with it.

## Claude Code and a lone CR

I read the strings of the installed Claude Code 2.1.357 and ran nothing. Its frontmatter pattern is `^---\s*\n([\s\S]*?)---\s*\n?`. The program also holds the message `the frontmatter parsed only after a retry that changed its line endings and quoted values`. The code around both is compiled, so I could not read whether the text is normalized first.

- When the opening `---` ends in LF or CRLF, a lone CR inside the block is a YAML line break. The fields hold, as they do here (row A).
- When every line ends in a lone CR, the pattern alone finds no frontmatter, so Claude Code may set no limit (row B). This extension reads the block. Pi and the commands bridge already did, and a limit must not fail open (D-RG5-04). Whether Claude Code really differs here is not verified.

## Red output

The final test files against the source of 57b64762: 254 tests, 232 pass, 22 fail. The failures are 14 skill rows, 5 command rows and 3 rows of `rewriteSourceReferences`. Row A:

```text
✖ D-RG17-09 keeps the tool limits and the agent of a skill whose last line ends in a lone CR
    '---\n' +
      'name: acme-caller\n' +
      'description: "Helps Now"\n' +
  +   '---\n' +
  +   '\n' +
  +   '---\n' +
  +   'description: Helps\n' +
      'when_to_use: Now\n' +
      'context: fork\n' +
      'agent: acme:helper\n' +
  +   'disallowed-tools: Bash\r---\n' +
  -   'disallowed-tools: Bash\n' +
  -   '---\n' +
```

Row C staged `disallowed-tools: *x` with `a: &x Read` still above it, where the test wants `disallowed-tools: "Bash"`. CR-02 for a command staged `"disallowed-tools": "Skill(/acme:lint)"`, where the test wants `"Skill(acme:lint)"`.

One of the 14 skill rows is not a fault of the base: the PG-SKILL-04 row. A limit that reads right now keeps its plain line, where the base wrote it as quoted JSON. Pi reads the same value from both.

## Generator

I widened the reviewer's generator with tagged anchors, anchors in lists and anchors on `name`, `context` and the record key. I then staged each source with the base code and with the new code: 8 seeds, 16,000 sources, of which 10,051 are readable.

| Result | Skill, base | Skill, now | Command, base | Command, now |
| --- | --- | --- | --- | --- |
| Limits changed without a refusal | 489 | **0** | 232 | **0** |
| Agent changed without a refusal | 391 | **0** | 239 | **0** |
| Other fields lost without a refusal | 272 | 0 | 101 | 0 |
| Installed right | 6,294 | 7,100 | 8,148 | 8,653 |
| Refused | 2,784 | 2,951 | 1,424 | 1,398 |
| Installed right on the base, refused now | | **0** | | **0** |

The skill refusals rose because files that lost their limits on the base are now refused when no text holds. In 3 results (2 sources), a field that is neither a limit nor an agent reads another value than on the base: `name` or an unknown key was the alias of an anchor that is written twice.

The reviewer's generator with its own checks, 6 seeds and 15,000 sources: 0 changed limits and 0 changed keys. It counts 50 changed agents, and none is a text: each value is a list or empty, which names no agent.

## What stays

- `when_to_use: *d` with `description: &d ...`, and a field other than a limit or the agent that is the only alias of `name`, are still refused with the YAML error `Unresolved alias`, as on the base.
- `context`, `model`, `effort` and the other fields are not compared after the name and the description are written. Such a field can still take the first copy of an anchor that is written twice, as on the base. For example, a skill with `a: &x none`, `name: &x fork` and `context: *x` runs in the main session and does not fork.
- The agents bridge still does not repair an agent file whose lines end in a lone CR (D-PG7-02). `docs/mcp-compatibility.md` now says that this holds for agent files only.

I wrote no scenario. Each case needs a lone CR line end, an anchor that is written twice, or an alias of a text field, and a normal plugin has none of them.

## Checks

| Check | Result |
| --- | --- |
| `npm run check:commit` in the commit hook (static checks, unpaired tests, direct coverage of the staged pairs) | exit 0 |
| Direct coverage of the 6 changed modules | exit 0, 100% |
| Unit tests of `test/bridges`, `test/domain`, `test/orchestrators`, `test/edge`, `test/shared` (474 named files) | exit 0, 25,675 pass |
| Adapter scenarios of `features/skill`, `features/slash-command`, `features/agent` | exit 0, 481 pass |

Not run: the integration tests, the `builtin` profile, and the full `npm run check`.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. This work had a prompt and no plan file. The change narrows what a staged file can do.

## Self-Check: PASSED

The code commit 6303b5e1 is on the branch, and each file that this record names exists.
