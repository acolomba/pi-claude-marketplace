# Comments and test titles

Part of the `typescript-style` skill: `.agents/skills/typescript-style/SKILL.md`.

Comments and test/describe titles describe **what the code does** and, when non-obvious, **why**. They do not record which planning milestone, phase, plan, wave, or task produced the code. Git history owns process history.

## Before you write

Load the `simple-english` skill in Plain mode and the `humanizer` skill. Apply both to every comment and test title you add or change, then run their self-checks.

## Forbidden in comments and test titles

- `Phase NN`, `Plan NN`, `Plan NN-NN`, `Wave N`, `Task N` references to planning steps.

- `milestone vX.Y`, `vX.Y milestone`, and UAT-decision parentheticals such as `(v1.12 milestone UAT decision 2026-06-11)`.

- Parentheticals like `(Phase 56 review)`, `(Phase 54 frozen)`, `(Phase 55 Plan 01)`.

- Bare `Pitfall N` and `Pattern N` references (where N is a single digit) that cite per-phase RESEARCH.md numbered hazard lists. Per-phase numbering restarts per RESEARCH document, so the same `Pitfall N` token means different things in different files, the earliest source docs no longer exist, and the underlying hazards are gate-enforced by tests. Drop the token and let the surrounding comment's rationale (or surviving requirement/decision IDs) carry the anchor. Phase-qualified forms (`Pitfall NN-N`, `RESEARCH Pitfall N`) are already covered by the planning-artifact clause above.

- Any other phrasing whose only purpose is to record which planning artifact authored the line.

- Narration of code that no longer exists. A comment describes the code as it stands, not the shape it replaced. Git history owns the diff, so drop `the former X`, `X used to ...`, `X no longer ...`, `Pre-fix, X ...`, `replacing the former X`, `byte-identical to the former X`, and `superseding the former X`.

  Where the removed shape carried the rationale, restate the rationale as a present-tense fact about the current code. A claim of the form "this is byte-identical to what came before" is not a fact about the current code at all -- the gate that pins the bytes is, so name the gate or say nothing.

Forbidden -> Allowed:

```text
// The D-03 stamps map `failed` rows to `error`, exactly the rows the former
// status-based counter matched, so the count is byte-identical.
```

becomes

```text
// The D-03 stamps map `failed` rows to `error`.
```

```text
// ATTR-09: the former `"not in manifest"` lied that the plugin was gone from
// the manifest; `"source mismatch"` is the truthful existing member.
```

becomes

```text
// ATTR-09: a content/ownership mismatch leaves the plugin in the manifest,
// so the truthful member is `"source mismatch"`.
```

## Details that the code or its history already holds

A comment stays true for as long as the behavior it describes stays the same. Before you write a detail, ask whether a refactor, a new release of a dependency, or a later measurement makes it wrong while the behavior stays the same. If it does, leave the detail out. The code, the configuration, the decision record, or git history already holds it.

Leave out of comments and test titles:

- The date of a decision, an amendment, a verification, or a measurement: `amended 2026-11-02`, `verified 2026-07-11`.
- A measurement and its arithmetic: a run time, a count of tests or scenarios, a CI run id, a commit id. State the rule that the value follows.
- How a fact was learned: `probed`, `static read`, `read from the 2.1.316 binary`, `measured by spike S5`.
- The version of a tool or of Claude Code, when it only records what you checked against. Write `Claude Code treats ...`, not `Claude Code 2.1.323 treats ...`.
- A position or an inventory: a line number, a line count, the number of call sites, rules, or files, or a list of the files that use or test something. Name the one symbol or file that the reader must open. A search finds the others.
- A copy of a value that lives in configuration or in another file, such as a timeout, a limit, or a dependency version. Name the place that holds it.

Keep:

- The decision or requirement ID. It leads to the record that holds the date, the evidence, and the measurement.
- A version that is the rule: a floor or a range that the code enforces, or a difference between versions that the code handles.
- A number that is part of the contract the code implements, such as a cap that the code enforces.

Put the evidence in the decision record (`.planning/PROJECT.md`), the commit message, or the pull request description.

Forbidden -> Allowed:

```text
// Each timeout is at least 1.5 times the job's run (D-CF1-16): the slowest
// job ran for 757 seconds at most, and 1.5 times 757 seconds is 19 minutes.
```

becomes

```text
// Each timeout is at least 1.5 times the job's run (D-CF1-16).
```

```text
// Claude Code 2.1.316 (probed; static read 2026-11-02) treats four outcomes
// of a hook as failures.
```

becomes

```text
// Claude Code treats four outcomes of a hook as failures.
```

## Prose

Use the domain word the code uses. Define a term at first use only when a reader of this file could not infer it.

## Allowed (and encouraged) as traceability anchors

- Decision IDs: `D-01`, `D-21`, `D-54-01`, `D-15-11`, `D-17.1-01`, etc.
- Requirement and finding IDs: `PRL-NN`, `AUTH-NN`, `DIFF-NN`, `ATTR-NN`, `RECON-NN`, `ENBL-NN`, `SPLIT-NN`, `WR-NN`, `CR-NN`, `UAT-NN`, `SNM-NN`, `TYPE-NN`, `SC-N`, `NFR-N`, `Mxx` matrix IDs.
- GitHub issue/PR references like `#2916`, in comments only. Test titles state behavior and carry no ticket references.

These anchors link the code to a specification row, not to a planning step.

## Domain language is not planning history

Words like `phase` that name domain concepts in the code itself are **not** planning references and must be preserved unchanged. Examples:

- The two-phase commit narration in `bridges/agents/stage.ts` (`Phase 2: remove old target files ...`).
- The `phase ledger` transaction concept and any body text under `test/transaction/phase-ledger.test.ts` that talks about the ledger's own phases (e.g. `4 phases, phase 3 throws`).
- Fixture strings such as `plugin update phase 3 failed`.
- Version pins inside URLs such as `#v1.0`.

## Examples

Forbidden -> Allowed:

```text
// Phase 56 Plan 01 Task 2 -- shared edge-handler helpers ...
```

becomes

```text
// Shared edge-handler helpers ...
```

```text
// WB-01 / Phase 56 Plan 02: extract `--local` BEFORE positional parsing
```

becomes

```text
// WB-01: extract `--local` BEFORE positional parsing
```

```text
test("Phase 8 / PRL-10 replacePreparedSkills can rollback ...", ...)
```

becomes

```text
test("PRL-10 replacePreparedSkills can rollback ...", ...)
```

Forbidden -> Allowed:

```text
// WB-01 / Pitfall 2: target-path selection happens ONCE
```

becomes

```text
// WB-01: target-path selection happens ONCE
```

```text
test("Pitfall 9 loadState on missing state.json returns DEFAULT_STATE", ...)
```

becomes

```text
test("loadState on missing state.json returns DEFAULT_STATE", ...)
```
