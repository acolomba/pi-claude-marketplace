# Phase 1: The Ledger and Its Gate - Pattern Map

**Mapped:** 2026-12-26
**Files analyzed:** 22 new or modified (5 scripts, 1 data file, 2 pages, 4 wiring files, 8 documents, 2 planning files)
**Analogs found:** 20 / 22

`01-RESEARCH.md` holds the prototype code and the exact wiring diff. This file does not repeat them. It adds what the existing scripts show, where the prototype differs from them, and one table that is missing in the research.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
| --- | --- | --- | --- | --- |
| `scripts/check-parity-ledger.mjs` | gate script | batch | `scripts/check-workflow-install-scripts.mjs` | exact |
| `scripts/parity-evidence.mjs` | utility | file-I/O, transform | `scripts/check-corresponding-tests.mjs` (syntax trees), `scripts/check-features.mjs` (gherkin) | role-match |
| `scripts/parity-ledger.mjs` | utility, schema | file-I/O, transform | `scripts/wire-schema.mjs` (a shared core module) | role-match |
| `scripts/parity-pages.mjs` | utility | transform | `scripts/wire-schema.mjs` | exact |
| `scripts/render-parity-ledger.mjs` | script | file-I/O | `scripts/generate-wire-schema.mjs` | exact |
| `parity/hook-events.json` | data | -- | none (see "No Analog Found") | -- |
| `docs/parity/hook-events.md`, `docs/parity/README.md` | generated page | -- | `schema/claude-plugin.schema.json` (a committed generated file with a drift check) | partial |
| `package.json` | config | -- | its own `check:features` and `schema:generate` entries | exact |
| `.github/workflows/ci.yml` | config | -- | its own `build_inputs` entries | exact |
| `.github/workflows/lint.yml` | config | -- | its own `SKIP` line | exact |
| `.pre-commit-config.yaml` | config | -- | its own `npm-check` hook | exact |
| `.planning/PROJECT.md` | document | -- | the other rows whose first cell starts with an ID | exact |
| `.planning/codebase/{STACK,CONVENTIONS,TESTING,STRUCTURE,CONCERNS}.md` | document | -- | the sentences that name `check:features` | exact |
| `.agents/skills/local-verification/SKILL.md`, `.../rules/commands.md`, `.agents/skills/committing/SKILL.md` | document | -- | the sentences that name `check:features` and `npm-check` | exact |
| `01-GAP-REVIEW.md` (another agent writes it) | document | -- | none | -- |

## Pattern Assignments

### `scripts/check-parity-ledger.mjs` (gate script, batch)

**Analog:** `scripts/check-workflow-install-scripts.mjs` (102 lines). The code to start from: RESEARCH.md, "Pattern 1" to "Pattern 3".

**Header** (lines 5-12): a block comment after the imports. It says what fails, why that matters, and why this is a local script. Put the three limits of the decision reader and the limit of the name check here (D-CPL1-03, D-CPL1-05).

```js
/**
 * Fails any workflow that installs npm packages without `--ignore-scripts`. Without the flag,
 * a dependency's install script runs arbitrary code inside the workflow job, with whatever
 * permissions and secrets that job holds.
```

**Project root** (line 14): every existing script finds the root from its own place, not from the working directory.

```js
const defaultProjectRoot = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
```

The prototype gate uses `root: { type: "string", default: "." }`, so it depends on the working directory. The prototype render script uses `path.join(import.meta.dirname, "..")`. Use one form in both, from the script's own place.

**Findings and exit** (lines 68-90):

```js
  if (violations.length === 0) {
    if (process.env.CI) {
      process.stdout.write("Workflow install-scripts gate passed.\n");
    }

    return;
  }

  for (const violation of violations) {
    process.stderr.write(
      `missing ${ignoreScriptsFlag}: ${violation.path}:${violation.line}: ${violation.text}\n`,
    );
  }

  process.stderr.write(
    `Workflow install-scripts gate failed with ${violations.length} violation(s).\n`,
  );
  process.exitCode = 1;
```

`scripts/check-features.mjs` line 655 uses "finding(s)", as the prototype does.

**Error handling** (lines 95-102):

```js
if (invokedPath === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
```

**Do not copy** `parseProjectRoot` (lines 55-66) or the `invokedPath` line (lines 92-93). They are a reviewed clone with a `fallow-ignore-next-line code-duplication` marker in each gate. Use `parseArgs`, and call `main()` directly in the `try`, as the prototype does: nothing imports the gate.

### `scripts/parity-evidence.mjs` (utility, file-I/O)

Code: RESEARCH.md, "The scenario reader", "The decision reader", "The code table reader".

**Analog for the syntax tree:** `scripts/check-corresponding-tests.mjs` lines 5 and 59-67. The default import is `import ts from "typescript";`. That gate passes `false` for `setParentNodes`; the prototype needs `true`, because it calls `getText()`.

**Analog for files below a folder:** the same file, lines 16-27. It throws when the folder is missing, and it sorts:

```js
  if (!existsSync(absoluteRoot)) {
    throw new Error(`Required directory does not exist: ${relativeRoot}`);
  }

  return readdirSync(absoluteRoot, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && predicate(entry.name))
    .map((entry) => toProjectPath(projectRoot, path.join(entry.parentPath, entry.name)))
    .sort();
```

`check-workflow-install-scripts.mjs` lines 20-35 has nearly the same code. A third copy can become a clone group, so run `npm run fallow` after each change here. The prototype passes.

**Analog for scenarios:** `scripts/check-features.mjs` lines 69-75 (`argumentValues`) and 108-116 (`gherkinScenarios`). They show the same walk: into `child.rule.children`, then `child.scenario`. Nothing can be imported from this file, because it ends with a top-level `await main()`.

### `scripts/parity-ledger.mjs` and `scripts/parity-pages.mjs` (utilities)

**Analog:** `scripts/wire-schema.mjs`. It is the core that both the writer and the drift check import. The pattern is: one exported path constant, one function that builds the content in memory, and no write.

```js
/** The committed schema file, relative to the project root. */
export const WIRE_SCHEMA_PATH = "schema/claude-plugin.schema.json";
```

- `PAGE_ROOT` in the prototype follows this. An export that only its own module uses fails `fallow dead-code`.
- The analog's doc comment (lines 20-25 of the file) says that its texts stay plain ASCII, because the pre-commit text fixers rewrite typographic punctuation. Keep the same rule for every constant text of the pages and for the texts in `parity/*.json`.
- **Difference:** the drift check of the analog is a test (`test/architecture/wire-schema.test.ts`). Here the gate compares (D-CPL1-07). Add no test.
- `typebox` in the extension: `import { Compile } from "typebox/compile"` with `import Type from "typebox"` (a default import). No script uses it yet.

### `scripts/render-parity-ledger.mjs` (script, file-I/O)

**Analog:** `scripts/generate-wire-schema.mjs` (36 lines). Its core is lines 19-25:

```js
async function main() {
  const schemaPath = path.join(projectRoot, WIRE_SCHEMA_PATH);
  const text = await formatWireSchemaDocument(buildWireSchemaDocument());
  mkdirSync(path.dirname(schemaPath), { recursive: true });
  writeFileSync(schemaPath, text, "utf8");
  process.stdout.write(`Wrote ${WIRE_SCHEMA_PATH}\n`);
}
```

Two differences in the prototype. It prints nothing, and the analog prints `Wrote <path>`; follow the analog, with one line for each page. It has no `catch`, so a ledger that is not JSON gives a stack trace; use the `try`/`catch` of the gate.

### `package.json`, `ci.yml`, `lint.yml`, `.pre-commit-config.yaml`

The exact diff is in RESEARCH.md, "Wiring". What the existing lines show:

- The scripts are in alphabetical order. `check:parity` stands between `check:merge` and `check:static`, and `parity:render` between `lint:workflows` and `schema:generate`.
- `scripts/run-parallel.mjs` takes script names. It needs no edit.
- The local hooks of `.pre-commit-config.yaml` (lines 107-112) have the form that the new `parity` hook copies: `id`, `name: npm run ...`, `entry`, `language: system`, `pass_filenames: false`, `files`.
- `ci.yml` line 13 says that the `npm-check` hook lists the same files as `build_inputs`. Change both in one commit.
- `lint.yml` has a comment above `SKIP` (two lines): "The CI workflow's static, integration, and direct-coverage jobs run the npm checks. These hooks remain enabled for local commits." It stays true with `parity` in the list.
- The top-level `exclude` of `.pre-commit-config.yaml` (line 1) does not match `parity/` or `docs/parity/`.
- `.gitattributes` has `* text auto`, so the pages need no entry.

### `.planning/PROJECT.md`

Line 2427, the row "Two scopes only (`user`, `project`); no Claude `local` scope". RESEARCH.md, "Decisions", has the form: `SC-1:` at the start of the first cell. Edit that one row only. The file is 3.3 MB.

### Documents

RESEARCH.md, "Documents to change", names each file and line. The sentences to extend, as they stand today:

| File | Text to extend |
| --- | --- |
| `.planning/codebase/TESTING.md:32` | `check:static (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features, in parallel)` |
| `.planning/codebase/CONVENTIONS.md:66` | "`test:corresponding`, and `check:features`, run in parallel by `scripts/run-parallel.mjs`" |
| `.planning/codebase/STRUCTURE.md:46` | the list of scripts after `scripts/` |
| `.planning/codebase/STRUCTURE.md:172-176` | the `docs/` block says "Generated: No". `docs/parity/` is generated, so this line needs its exception |
| `.planning/codebase/CONCERNS.md:78` | "Other `docs/**` files remain outside the build inputs." |
| `.agents/skills/local-verification/rules/commands.md:5` | "source/test pairing, and the feature-file check at the same time", then one sentence on the new check, as the one on `npm run check:features` |
| `.agents/skills/local-verification/SKILL.md:19` | "Keep the `npm-check` hook's `files` pattern in `.pre-commit-config.yaml` in sync with it." |
| `.agents/skills/committing/SKILL.md:20` | the paragraph that says when the hook skips a commit; the small hook also skips a commit that only deletes `REQUIREMENTS.md` |

## The scenarios of the shipped rows

RESEARCH.md, "Shipped: 14, and one with a limit", has a table with a header and no rows. These are the citations of the prototype ledger (`/tmp/claude-0/s/516178347256/scratchpad/phase1-research/clone/parity/hook-events.json`, a temporary folder). I checked that each title stands exactly once in its file in the real tree. I did not run the scenarios again; the research says that they passed.

| Event | Citation |
| --- | --- |
| `Notification` | `features/hook/idle-notification.feature :: A Notification hook for idle_prompt runs once after a run ends and the terminal stays idle` |
| | `features/hook/idle-notification.feature :: A Notification hook for idle_prompt runs once after a run that ends in an error` |
| `PostCompact` | `features/hook/compaction.feature :: A turn that fills the context window runs PostCompact with trigger auto` |
| | `features/hook/compaction.feature :: After a manual compaction one notice lists how each PostCompact hook ended` |
| `PostModelSwitch` | `features/hook/model-switch.feature :: A model switch runs the PostModelSwitch hook with the switch in its input` |
| | `features/hook/model-switch.feature :: Switching the model in the terminal runs the PostModelSwitch hook with source command and cycling runs it with source picker` |
| `PostToolUse` | `features/hook/tool-use.feature :: A PostToolUse block keeps the tool output and adds the hook's feedback` |
| | `features/hook/tool-use.feature :: A PostToolUse hook's updated tool output replaces what the model reads` |
| `PostToolUseFailure` | `features/hook/tool-failure.feature :: A failed read runs the PostToolUseFailure hooks its matchers select and no PostToolUse hook` |
| | `features/hook/tool-failure.feature :: A PostToolUseFailure hook's additional context reaches the model after the failed result` |
| `PreCompact` | `features/hook/session.feature :: A compaction with instructions gives the PreCompact hook the instructions` |
| | `features/hook/session.feature :: A PreCompact hook that exits 2 blocks the compaction` |
| `PreToolUse` | `features/hook/tool-use.feature :: A PreToolUse hook that exits 2 blocks the tool call with its command and stderr` |
| | `features/hook/tool-use.feature :: A PreToolUse hook runs once for a scripted bash call with Claude's tool name and input` |
| `SessionEnd` | `features/hook/session-end.feature :: Resuming a saved session runs SessionEnd with reason resume and SessionStart with source resume` |
| | `features/hook/session-end.feature :: A SessionEnd matcher selects only the clear run of a new session` |
| `SessionStart` | `features/hook/session.feature :: A new session runs SessionEnd with reason clear and SessionStart with source clear` |
| | `features/hook/session.feature :: Forking a session runs SessionEnd with reason resume and SessionStart with source fork` |
| `Stop` | `features/hook/prompt-and-stop.feature :: Every blocking stop hook's reason reaches the model in one feedback message` |
| `StopFailure` | `features/hook/stop-failure.feature :: A turn the model ends in an authentication error runs the StopFailure hook` |
| | `features/hook/stop-failure.feature :: An error turn of type <error type> runs only the StopFailure hook whose matcher names it` |
| `SubagentStart`, `SubagentStop` (both rows cite both) | `features/plugin/subagent-child.feature :: A real background child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more` |
| | `features/plugin/subagent-child.feature :: A real foreground child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more` |
| `UserPromptExpansion` | `features/hook/prompt-expansion.feature :: An expansion hook with the matcher demo:deploy blocks the typed command` |
| | `features/hook/prompt-expansion.feature :: An expansion hook records the typed plugin <typed kind>, and the model gets the expanded text` |
| `UserPromptSubmit` | `features/hook/messages.feature :: A blocked prompt shows the user why and does not reach the model` |

## Shared Patterns

### Output
**Source:** `scripts/check-workflow-install-scripts.mjs` lines 72-89
**Apply to:** both scripts that a person runs
`process.stdout.write` and `process.stderr.write`, never `console.*`: `no-console` is a warning in `scripts/`, and a warning fails `npm run lint`. Success is silent without `CI`, because `scripts/run-parallel.mjs` prints the status line of each step.

### Errors
**Source:** `scripts/check-workflow-install-scripts.mjs` lines 95-102
**Apply to:** both scripts that a person runs
A broken input throws an `Error` with a sentence for the maintainer. `main` prints the message without a stack and sets `process.exitCode = 1`. No script calls `process.exit`.

### Imports
**Source:** `scripts/check-corresponding-tests.mjs` lines 1-5, `scripts/generate-wire-schema.mjs` lines 1-9
**Apply to:** all five scripts
Groups in this order, with a blank line between them: `node:` modules, packages, sibling files. Named imports from `node:fs`, `path` as the default import, and the `.mjs` ending on a sibling.

### Function style
**Source:** all gate scripts
Small `function` declarations, a blank line after each block, braces on every `if`, and `return undefined` for "no problem" (`check-features.mjs`, `implementationTagProblem`). The rules of `check-features.mjs` stand in a list (`pickleRules`) that one loop runs; the rules of a ledger row fit the same form.

## No Analog Found

| File | Role | Reason |
| --- | --- | --- |
| `parity/hook-events.json` | data | No ledger exists. Use "The closed row shapes" and "The 35 rows" of RESEARCH.md |
| the decision reader in `scripts/parity-evidence.mjs` | parser | No script reads PROJECT.md. Use "The decision reader" of RESEARCH.md |

## Metadata

**Analog search scope:** `scripts/`, `test/architecture/`, `schema/`, `rule-packs/`, the workflow files, the hook configuration, `.planning/codebase/`, `.agents/skills/`
**Files read:** 6 scripts, 4 configuration files, 8 documents in part, and the prototype
**Pattern extraction date:** 2026-12-26
