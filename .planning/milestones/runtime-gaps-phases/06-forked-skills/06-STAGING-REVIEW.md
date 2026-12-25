---
phase: 06-forked-skills
reviewed: 2026-12-24T09:41:11Z
depth: deep
review_range: 1f96d986, f4480939 (judged at 57b64762); 6303b5e1 (second pass, judged at ed2064a1)
files_reviewed: 15
files_reviewed_list:
  - extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/skill-tokens.ts
  - extensions/pi-claude-marketplace/domain/tool-list.ts
  - extensions/pi-claude-marketplace/shared/frontmatter-repair.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
  - test/domain/skill-source-frontmatter.test.ts
  - test/domain/skill-tokens.test.ts
  - test/domain/tool-list.test.ts
  - test/shared/frontmatter-repair.test.ts
  - test/bridges/skills/stage.test.ts
  - test/bridges/commands/staged-command.test.ts
  - extensions/pi-claude-marketplace/bridges/skills/skill-names.ts
  - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
  - test/bridges/skills/skill-names.test.ts
findings:
  critical: 0
  warning: 1
  info: 1
  total: 2
  necessity: 0
status: resolved
---

# Phase 06: Review of the staging changes 1f96d986 and f4480939

## Summary

This part and the findings CR-01 to IN-02 describe the first pass, at 57b64762. All four are fixed. See [Second pass](#second-pass) for what is open.

Both commits do what they say for ordinary files. But a skill can still install with fewer tool limits than its author wrote, with no refusal and no report. 1f96d986 had closed most of these cases, and f4480939 opened them again: it removed the comparison with the author's own limits.

The files that trigger the two Critical findings are unusual: a lone CR line end, or a YAML anchor that is written twice or that sits inside a text field. They are Critical because a limit must not fail open (D-RG5-04), and because D-RG17-09 says that the staged limits are exactly the author's.

| Question | Answer |
| --- | --- |
| Fewer limits, no refusal, no report? | Yes. CR-01 (skills) and CR-02 (skills and commands). |
| A fork as another agent than its file names? | Yes. CR-01 (another named agent, or no fork at all) and CR-02 (`general-purpose`). |
| A filled option value that changes a key, a limit, or a hook with no refusal? | No case found for keys or limits. The staged `hooks` copy can change its value (a matcher `[x]` becomes a list), but no code reads that copy: a start reads the record, which holds the author's text. See IN-02 for `agent`. |
| Does a normal plugin now get refused, or lose a rewrite? | No normal file found. IN-01 is one new refusal of an unusual file. |

## Narrative Findings (AI reviewer)

Each reproduction ran the real staging code (`prepareStageSkills` and `buildStagedCommand`). The plugin is `acme`, with the skills `helper` and `x` and the command `reviewer`.

## Critical Issues

### CR-01: A skill can lose or swap its tool limits and its agent, because nothing compares the staged file with the author's

**File:** `extensions/pi-claude-marketplace/bridges/skills/stage.ts:379-396`, `extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts:148-149`

**Issue:** `fillSkillSource` takes the "author's" limits from the text it receives. In the skills bridge, that text is no longer the author's: the reference rewrite, the name rewrite, and the description rewrite have already run. 1f96d986 passed the limits of the source file as the parameter `limit`. f4480939 removed the parameter with the reason that references in limits are no longer rewritten. The parameter also caught damage by the other two rewrites. The record writer (`writeSkillRecord`) runs after the check, so no version caught its damage (row F). Rows A to D are a regression of f4480939.

**Reproduction:** `Bash` and `acme:reviewer` below are what Pi reads from the author's file. The command bridge keeps them in every row.

| `SKILL.md` | Before f4480939 | HEAD, skill |
| --- | --- | --- |
| A. `---\ndescription: d\nwhen_to_use: w\ncontext: fork\nagent: acme:reviewer\ndisallowed-tools: Bash\r---\nbody\n` | Refused | Installs with no limit, no fork, no agent |
| B. The same kind of file with a lone CR at every line end | Refused | Installs with no limit |
| C. `---\na: &x Read\nname: &x Bash\ndescription: d\ndisallowed-tools: *x\n---\n` | Limits `Bash` | Limits `Read` |
| D. `---\na: &x Read\ndescription: &x Bash\nwhen_to_use: w\ndisallowed-tools: *x\n---\n` | Limits `Bash` | Limits `Read` |
| E. `---\na: &x acme:reviewer\nname: &x Explore\ndescription: d\ncontext: fork\nagent: *x\n---\n` | Forks as `general-purpose` | Forks as `acme:reviewer`, not as the read-only `Explore` |
| F. `---\ndescription: d\na: &x Read\npi-claude-marketplace: &x Bash\ndisallowed-tools: *x\n---\n` | Limits `Read` | Limits `Read` |

In A and B, `rewriteFrontmatterName` (`rewrite-frontmatter.ts:60`) finds no `\n---`, although Pi reads a lone CR as a line end. It writes a new block, and the author's whole block becomes body text. `hooks`, `user-invocable`, and `disable-model-invocation` are lost in the same way. The degraded list and the warnings are both empty. Without `when_to_use` or a variable in the description, the staged skill has no `description`, and Pi does not load such a skill. In C to F, a rewritten line held the second copy of an anchor, so the alias now takes the first.

I did not check what Claude Code does with a lone CR.

**Fix:** Two small changes in `stage.ts`. The first makes files with a lone CR work:

```ts
stripBom(await readFile(skillMdPath, "utf8")).replaceAll(/\r(?!\n)/g, "\n"),
```

The second compares the final bytes with the author's, at the parse that is already there (line 396), and refuses:

```ts
const stagedFields = parseFrontmatter(content).frontmatter;
const forks = forkFrontmatterOf(stagedFields) !== undefined;
if (parsed !== undefined) {
  const authored = (text: string): string => fill(rewriteSiblingPaths(text, stagedDir)).trim();
  const limits = toolListEntries(parsed.frontmatter["disallowed-tools"]).map(authored).filter((entry) => entry !== "");
  // Throw a BridgeStagingError when toolListEntries(stagedFields["disallowed-tools"]) differs
  // from `limits`, or when a string `agent` with no variable differs from the author's.
}
```

I tried the second change on a scratch copy: rows A to F are all refused, and the paired unit tests pass. I tried the first change on its own copy, with the old `limit` parameter: rows A and B install with the author's limit and agent.

Add unit rows for A, C, E, and F in `test/bridges/skills/stage.test.ts`. No test there has a lone CR or a repeated anchor. The commands test has a lone CR row, which is why commands are right.

### CR-02: An anchor inside a text field carries a rewritten name into `agent` and `disallowed-tools`

**File:** `extensions/pi-claude-marketplace/shared/frontmatter-repair.ts:256,362`, `extensions/pi-claude-marketplace/domain/skill-tokens.ts:169`

**Issue:** `mapBodyAndNodes` leaves a text field alone only when its value starts with `&` on the key line. An anchor after a tag, on a later line, or inside a list is not seen. The text is rewritten, and each alias of it gets the Pi name. `06-NAMESAKE-FIX.md` names the "later line" gap for the text field, but not that a tool limit then stops working. `Skill(/acme:reviewer)` matches no skill (`limit-rules.ts`, `skillNameMatcher`), and `/acme:reviewer` is no agent. For the limit this is a regression in both bridges: before f4480939, both wrote the author's limit back.

**Reproduction:** Both bridges give the same result.

| Frontmatter | Author | HEAD | Before f4480939 |
| --- | --- | --- | --- |
| `description: d` / `argument-hint: !!str &x Skill(acme:reviewer)` / `disallowed-tools: *x` | `Skill(acme:reviewer)` | `Skill(/acme:reviewer)`, refuses nothing | `Skill(acme:reviewer)` |
| `description:` / `  &x acme:reviewer` / `context: fork` / `agent: *x` | `acme:reviewer` | `/acme:reviewer`, runs as `general-purpose` | The same fault |
| `argument-hint:` / `  - &x acme:reviewer` / `context: fork` / `agent: *x` | `acme:reviewer` | `/acme:reviewer`, runs as `general-purpose` | The same fault |

The check of CR-01 refuses these skills. The command bridge has no such check.

**Fix:** In `rewriteSourceReferences`, compare what Pi reads before and after, and rewrite only the body when `agent` or a limit entry changed:

```ts
const change = referenceRewrite(pluginName, names);
const rewritten = mapBodyAndNodes(content, PROSE_FIELDS, change);
return keptFields(rewritten) === keptFields(content)
  ? rewritten
  : mapBodyAndNodes(content, new Set(), change);
```

`keptFields` parses with `parseSkillSourceFrontmatter` and gives JSON of `agent` (when it is a string) and `toolListEntries` of `disallowed-tools`. Do not compare every field as JSON: `hooks` can hold itself, and a test pins that case. `ANCHORED_VALUE` is then not needed. On a scratch copy, all three rows keep the author's names in both bridges, and the 396 tests of the five source pairs pass together with the check of CR-01.

## Info

### IN-01: A limit with an anchor and a variable now refuses the install with a raw YAML error

**File:** `extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts:156-163`

**Issue:** `disallowed-tools: &n Edit(${user_config.t}/x)` with a later `allowed-tools: *n` is refused with `Unresolved alias (the anchor must be set before the alias): n`, for every value of the option. The rewritten line drops the anchor. Before 1f96d986, the file installed with the right limit. The refusal is safe, but the text does not help the user.

**Fix:** Wrap the parse of the filled text, so the refusal names the skill or command as the other refusals do. Or leave it, and record it beside AGTREPAIRSET-01.

### IN-02: A line break in an option value that the author put in a comment can change `agent`

**File:** `extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts:171-175`

**Issue:** For `agent: # ${user_config.t}` with `  acme:reviewer` on the next line, the value `a\n  b` gives the agent `b acme:reviewer`, so the fork runs as `general-purpose`. D-RG17-09 allows a value to change the inside of a field, and the user types the value, so this is a note only. The same trick in `disallowed-tools` is refused.

**Fix:** None is needed. If the check of CR-01 also compares the filled `agent`, it covers this case for skills.

## What I checked

- About 24,000 random frontmatters, of which about two thirds are readable, each staged as a skill and as a command, with harmless and hostile option values: quoted keys, `? key`, block and flow lists, block scalars, comments, blank lines, repeated keys, broken values, LF, CRLF, lone CR, and anchors. With LF or CRLF and no anchors, no limit, key, or agent changed without a refusal, except in the comment case of IN-02. All limit losses had a lone CR or an anchor.
- 1,500 of the same frontmatters with harmless values on the code before 1f96d986 and on HEAD: the same number of refusals for the same reasons.
- By hand: BOM, CRLF, block scalars in `description`, a nested `description` under `metadata`, repeated keys beside a broken value, and sibling paths in every field. All are right. Sibling paths in a tool limit follow the folder.
- A text field behind `? description` or with an anchor on its key line keeps the author's names. `06-NAMESAKE-FIX.md` records this.
- `disallowed-tools: ${user_config.tools}` with the value `Bash, Write` is refused since 1f96d986. The docs and D-RG17-09 record this, so it is not a finding.
- The six paired unit test files at HEAD: 447 pass, 0 fail. They cover none of the rows above.

Not run: cucumber scenarios, integration tests, and the full check. I read the test rules for whether a case would catch a wrong result, not for style.

The scripts are in `/var/tmp/rg/review-staging/`: `b.ts` and `h.ts` (CR-01), `b.ts` and `e.ts` (CR-02), `c.ts` (the rest), `fuzz.ts`, and `prototype.diff` (the check of CR-01 and the fix of CR-02). Run one from the repository with `node --import "$PWD/scripts/isolated-pi-home.mjs" /var/tmp/rg/review-staging/b.ts`. `TREE=<folder>` picks another copy of the code: `pre1f96`, `pref448`, or `fixed`.

## Second pass

**Judged at:** ed2064a1 (code commit 6303b5e1), 2026-12-24. The counts and the status in the frontmatter are the findings that are open after this pass.

**Result:** CR-01, CR-02, IN-01 and IN-02 are fixed. I found no skill or command that installs with other tool limits, or with another `agent` text, than its author wrote. Two findings are open: WR-01 (Warning) and IN-03 (Info).

| Finding | Now |
| --- | --- |
| CR-01, rows A to F | All six install with the author's limits, agent and fork. |
| CR-02 | All three rows keep the author's names in both bridges. |
| IN-01 | The file installs with the right limit, because the limit keeps its own line and its anchor. |
| IN-02 | The author's agent stays. |

### WR-01: A second copy of an anchor on `name` or `description` still changes how a skill runs

**File:** `extensions/pi-claude-marketplace/bridges/skills/stage.ts:362-396`

**Issue:** This is the executor's leftover 2. The new check compares `disallowed-tools` and `agent` only. When install writes the `name`, `description` or record line of a skill, an alias in another field can take an older value. If that field is `context`, the staged file still names the author's agent, but no fork starts. The body then runs in the main session, with the main session's tools and not the tools of the agent. Nothing refuses it and nothing reports it. The skill's own tool limits still hold.

**Reproduction:** `m.ts` and `k.ts`. The command bridge keeps the author's value in every row, because it writes the frontmatter from parsed values.

| `SKILL.md` | Author | Staged skill |
| --- | --- | --- |
| `a: &x none` / `name: &x fork` / `description: d` / `context: *x` / `agent: Explore` | Forks as `Explore`, which only reads | `context: none`, runs in the main session |
| `a: &x fork` / `name: &x none` / `context: *x` | Runs in the main session | Forks |
| `a: &x false` / `name: &x true` / `disable-model-invocation: *x` | The model cannot start it | The model can start it |
| `a: &x true` / `name: &x false` / `user-invocable: *x` | The user cannot type it | The user can type it |

It is a Warning and not Critical, because no tool limit is lost and the file must define one anchor twice. The code before 1f96d986 has the same fault.

**Fix:** Read the fields that decide how a skill runs before the name is written, and again after `withoutSkillRecord`. Refuse when they differ.

```ts
const RUN_FIELDS = [
  "context", "background", "model", "effort", "user-invocable", "disable-model-invocation",
];
const runFields = (content: string): readonly unknown[] => {
  const { frontmatter } = parseSkillSourceFrontmatter(content).parsed;
  return RUN_FIELDS.map((key) => frontmatter[key]);
};
// const before = runFields(staged.content);   above `if (parsed !== undefined)`
// after withoutSkillRecord:
// if (parsed !== undefined && !isDeepStrictEqual(runFields(staged.content), before)) throw new BridgeStagingError(...)
```

I tried this on a scratch copy (`fixed2/`). It refuses all the rows above, the 102 real files below stage to the same bytes, and the 155 tests of `stage.test.ts` and `skill-names.test.ts` pass. In 3,000 generated sources it also refused 12 unusual files that install today. Six hold a `pi-claude-marketplace` key whose value is a list, four start with two byte-order marks, and two have an anchor in the `name` value that `model` or `context` uses.

### IN-03: An agent file with a lone CR and a broken value loses `tools` and `disallowedTools`

**File:** `extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts:158-173`

**Issue:** This is leftover 3. `readAgentFrontmatter` of `---\rname: reviewer\rdescription: Use this: when\rtools: Read\rdisallowedTools: Bash\r---\rb\r` gives no fields. With LF, the repair quotes the description and both tool fields stay. So the installed agent has no tool list, and a fork that names it gets more tools than its file allows. Install shows a note that the agent loaded with no fields, so the loss is not silent. A lone CR file that YAML can read keeps its fields. The commits of this review did not cause it.

**Fix:** Pass `withoutLoneCr(stripBom(text))` to `repairFrontmatter`.

### The three leftovers

1. **An alias of `name` or `description` can give a raw YAML error.** This cannot lose a limit or change the agent. The install is refused. Only the text is unhelpful.
2. **`context` and the other fields are not compared.** No limit is lost. The author's agent can be left out, because the fork does not start. See WR-01.
3. **Agent files with a lone CR are not repaired.** This can lose the tool lists of an agent, with a note at install. See IN-03.

### Ordinary files

- 102 `SKILL.md` and command files from this repository and its packages, each in four forms (as is, CRLF, with references in the description, with options and limits), staged as a skill and as a command. None is refused. 782 of 816 results have the same bytes as at 57b64762. The other 34 differ only in the limit line, which is now plain and not quoted, and Pi reads the same value.
- 6,000 generated sources with no anchors, no lone CR and harmless values: one new refusal, of a file with its own `pi-claude-marketplace` list that got a wrong limit at 57b64762, and 23 skills that were refused then and install now. The others have the same `description`, `argument-hint` and `when_to_use` as at 57b64762.
- `withoutSkillRecord` changes only a file that has its own `pi-claude-marketplace` key. When that key holds a list whose dashes are not indented, it leaves the dashes behind. The result was a refusal or a file with the right limits in every case. The record writer had the same fault before.
- `withNodes` runs only when the filled text does not hold. I saw no neighbor field change.
- The alias test for each text field keeps the names only in a field that another field reads through an alias.

### What I ran

- A new generator (`gen2.ts`, compared by `cmp.ts`): 36,000 sources, about 11,000 of them readable, each in both bridges. It adds tags (`!!str`, unknown tags), anchors and aliases on keys, escaped key names, `? key`, repeated keys, multi-line flow lists, indented blocks, `...`, fences such as `---x` and `----`, a second block in the body, one or two byte-order marks, mixed line ends, U+2028, and option values with line breaks, fences, anchors or quotes. No limit changed. Two `agent` differences are the sibling path rewrite of a text that is no agent name.
- My first generator with anchors, explicit keys and lone CR: 6,000 sources, no limit or key change.
- Every source that Pi cannot read was refused or reported.
- A skill with two byte-order marks loses its whole frontmatter, as before 1f96d986. The new check refuses it when it has a limit or an agent. Without one it still installs, without `context`, `user-invocable` or `disable-model-invocation`, and with no report.
- The seven paired unit files at HEAD: 541 pass, 0 fail.

Not run: cucumber scenarios, integration tests, the full check, and a live fork. I judged the effect of WR-01 from `forkFrontmatterOf`, and the effect of IN-03 from `readAgentFrontmatter` and the agent converter.

---

_Reviewed: 2026-12-24T08:40:46Z, second pass 2026-12-24T09:41:11Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_

## Resolution

- CR-01, CR-02, IN-01 and IN-02: fixed in `6303b5e1` and confirmed in the second pass.
- WR-01 and IN-03: not fixed. Both are older than the reviewed commits and need a file that nobody writes by hand. `RUNFIELDALIAS-01` in `.planning/BACKLOG.md` holds them, and they wait for the maintainer's review.
