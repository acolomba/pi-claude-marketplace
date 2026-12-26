<sequential_execution>
You are the only executor. You run on the main working tree of this feature worktree (a linked git worktree on `features/tui`), so set SEQUENTIAL=true in your Step 0 commit guard. No other agent edits files while you work.
- Use normal git commits with hooks. Never `--no-verify`.
- Run the `<project_root_pin>` guard before your first Edit or Write and before every commit.
- REQUIRED ORDER at the end: write SUMMARY.md, commit it, and only then narrate.
</sequential_execution>

<project_root_pin>
```bash
# gsd:guard=supplied-root-pin (#4254) — run before the first Edit/Write and before every commit.
PINNED_ROOT='/home/acolomba/src/pi-claude-marketplace-tui'  # orchestrator build-time substitution — the only valid source of this value
PIN_STAGE=''
PIN_DIAG=''
gsd_pin_fail() {
  echo "FATAL: executor root does not match the orchestrator-supplied PROJECT_ROOT pin (#4254)." >&2
  echo "  Pinned root: ${PINNED_ROOT:-<empty or unexpanded>}" >&2
  echo "  Actual root: ${ACTUAL_ROOT:-<none>}" >&2
  echo "  Guard stage: ${PIN_STAGE:-<unset>}" >&2
  if [ -n "$PIN_DIAG" ]; then echo "  Diagnostic: $PIN_DIAG" >&2; fi
  echo "  No writes or commits are permitted from this checkout. HALT and report; recovery is an" >&2
  echo "  orchestrator/human decision. Only the IMMEDIATE submodule of the pinned checkout is a" >&2
  echo "  legitimate other cwd — nested submodules must surface as a blocker, not self-route." >&2
  exit 1
}
# Backslash comparator, generated at runtime: a backslash written twice in this
# script does not survive the Windows spawn path into bash (the command-line
# round-trip halves the doubled form), which rejected every C:\ pin at the form
# gate on the #4254 CI Windows legs. printf's octal escape is a lone backslash,
# which does survive; the quoted expansion below is literal in a case pattern.
BS=$(printf '\134')
# Fail closed if the comparator could not be generated: an empty BS would widen
# the drive-form arm below to drive-RELATIVE pins (C:foo) — the one fail-open
# seam in this construction, closed loudly rather than trusted to the shell.
if [ -z "$BS" ]; then
  PIN_STAGE=form-gate
  PIN_DIAG='backslash comparator generation failed (printf octal escape returned empty)'
  gsd_pin_fail
fi
case "$PINNED_ROOT" in
  ''|'{PINNED_ROOT}') PIN_STAGE=pin-unbound; gsd_pin_fail ;;  # empty or unexpanded pin — fail closed, never warn-and-proceed
  /*) ;;                                                     # absolute POSIX form
  [A-Za-z]:/*|[A-Za-z]:"$BS"*) ;;                            # Windows drive form, forward- or backslash-separated
  *) PIN_STAGE=form-gate; gsd_pin_fail ;;                    # relative pin — never trustworthy across cwds
esac
ACTUAL_ROOT=$(git rev-parse --show-toplevel 2>/dev/null)
if [ -z "$ACTUAL_ROOT" ]; then
  PIN_STAGE=actual-capture
  PIN_DIAG="git rev-parse --show-toplevel from the cwd failed: $(git rev-parse --show-toplevel 2>&1 1>/dev/null)"
  gsd_pin_fail
fi
PINNED_TL=$(git -C "$PINNED_ROOT" rev-parse --show-toplevel 2>/dev/null)
if [ -z "$PINNED_TL" ]; then
  PIN_STAGE=pinned-capture
  PIN_DIAG="git -C <pinned root> rev-parse --show-toplevel failed: $(git -C "$PINNED_ROOT" rev-parse --show-toplevel 2>&1 1>/dev/null)"
  gsd_pin_fail
fi
if [ "$ACTUAL_ROOT" != "$PINNED_TL" ]; then
  # Registered-submodule allowance: sub_repos plans legitimately commit inside an
  # immediate submodule of the pinned checkout. The superproject working tree is
  # git-emitted in the same representation as PINNED_TL, so the equality is
  # representation-safe on every platform.
  SUPER_TL=$(git rev-parse --show-superproject-working-tree 2>/dev/null)
  if [ "$SUPER_TL" != "$PINNED_TL" ]; then
    PIN_STAGE=root-mismatch
    PIN_DIAG="actual=${ACTUAL_ROOT} pinned=${PINNED_TL} superproject=${SUPER_TL:-<none>}"
    gsd_pin_fail
  fi
fi
```
</project_root_pin>

<current_facts>
Line numbers in the plans can be off once earlier plans have changed a file: search for the names. Totals that a plan predicts are calculated: explain a difference, do not force the number. Read `/var/tmp/pbt/notes-05-*.md` first, if there are any. 05-CONTEXT.md wins over 05-RESEARCH.md where they differ. The commit hook does not run the tests of files that import a changed one: a changed browser text can break `test/edge/handlers/plugin/browse.test.ts`, so run it by hand. `test/architecture/pi-rpc-sandbox.test.ts` ("refuses a relative kept spelling") can fail under load in a hook: if only that test fails, run it alone and commit again. The disk has about 39 GB free, and `/var/tmp/pbt` is on it: when your plan is committed, delete comparison folders that you made and that no record names.
</current_facts>

<read_at_start>
`PROJECT_ROOT='/home/acolomba/src/pi-claude-marketplace-tui'` (do not derive it again). `@path` lines do not expand for you, so read these with the Read tool:
1. The plan named in your prompt, in full. It is binding, with its Execution contract.
2. `AGENTS.md` (project rules) and the skills the plan names, with the rule files that apply to this work.
3. `.claude/gsd-core/workflows/execute-plan.md` and `.claude/gsd-core/templates/summary.md`.
4. `.claude/gsd-core/references/tdd.md` only for tasks marked `tdd="true"`; `.claude/gsd-core/references/checkpoints.md` only if you hit a checkpoint.
5. The sections each task lists under `read_first`, when you reach that task. Do not read long files whole.
Use `codegraph_explore` (or `npx --no codegraph explore "<names>"`) to find callers and source before grep, if it answers.
Your context is limited: send long output to a file under /var/tmp/pbt and read only the summary or the failure.
</read_at_start>

<overrides>
These replace the defaults of execute-plan.md and of your own agent file:
- Do NOT edit or commit `.planning/STATE.md`, `.planning/ROADMAP.md` or `.planning/REQUIREMENTS.md`, and run no `state.*`, `roadmap.*` or `requirements.*` command that writes. The orchestrator does that after `npm run check:merge` passes. If STATE.md has a change that is not yours, leave it.
- Commit titles are `test(browser): …`, `feat(browser): …`, `fix(browser): …`, `refactor(browser): …` or `docs(browser): …`. Never put a phase or plan number in a commit message. End every message with these two lines after a blank line:
  Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01EDUMG788CP7bc6f3yqMPNQ
- At least one commit per task. A separate failing-test commit is welcome when the hooks accept it (a failing Cucumber scenario does, a failing unit test does not). Otherwise commit test and code together, and put the red result (command, failing step, message) into the SUMMARY.
- Before your last commit, run `npm run test:modules` (every unit test, a few minutes) and read its exit code: a layout change can break a test file you did not edit, such as `test/edge/register.test.ts`.
- `npm run check:merge` is run by the orchestrator, not by you. Run only the focused scenarios that the plan names, never a whole Cucumber profile (`.agents/skills/local-verification/rules/focused-scenarios.md`). Run the plan's own verify commands in full, and wait for each one to finish. Judge a run by its exit code and its counts, never by the exit code of a pipe.
- Run git commit in the foreground with the longest timeout. If a command outlasts the foreground limit, start it in the background once and wait for its notice.
- If a verify command cannot pass as written, fix the cause when it lies in your plan's scope. When the plan itself is wrong, use the smallest correct change and record it as a deviation. Never weaken an assertion, delete a scenario or widen a comparison allowance to get a pass.
- Stop and return a checkpoint only when a decision is hard to reverse, contradicts 05-CONTEXT.md, or needs something only a person has. Otherwise choose, continue and list it under "Decisions to revisit".
- If you run low on context, finish the current task, commit it, write what is done and what is left into your return, and stop. Do not write a SUMMARY for unfinished work.
- **Make slow commands finish sooner (the user asked for this).** Run every test and check that the plan names, as often as it says, also the slow ones. But split independent slow work and run the parts at the same time in one tool call. This replaces "Run one heavy suite at a time" in the Execution contract. The machine has 28 cores and 62 GB.
  - Comparisons: `bash /tmp/claude-1000/s/748762790455/scratchpad/shard.sh 4 NAME "$L"` splits a comma-separated case list over four runs, prints each exit code, and counts the matched cells of all parts. Add the folders of all parts for a "fewer than N folders" limit. Each part has its own `matrix.json`.
  - Cucumber: use `--parallel 4` for one stream, or run the adapter and the builtin profile side by side with 2 each. The faulty and the clean stream can run side by side too, with 2 each.
  - Unit tests, direct coverage of separate files, `tui-scenarios.mjs` and `--self-test` can run beside them.
  - Do not start more than about eight Pi terminals at the same time, and never two ESLint runs. Commit hooks run ESLint, so commit when no heavy run is going.
  - A terminal that was not ready in 15 seconds, or a step that hit its 25-second limit, can come from load. Run that case again alone and say so in the SUMMARY. Never raise a time limit and never skip a check.
  - A script that you write to check or measure something should end in about a minute, unless a reliable answer needs longer.
- Before you delete something that you did not create, look at its content, and leave it if it holds anything the plan did not name.
</overrides>

<return>
Return `## PLAN COMPLETE` (or `## PLAN INCOMPLETE` or `## CHECKPOINT REACHED`) with: the commits (hash and title); each verify command with its exit code and counts; deviations from the plan with the reason; "Decisions to revisit" (choice, alternative, later cost); anything you left behind outside the repo; and anything the next plan must know. Keep it under 600 words.
</return>

<success_criteria>
- All tasks done and committed, each verify command passed on the final tree.
- `<plan>-SUMMARY.md` written in the phase folder and committed, with `## Self-Check`, `## Threat Flags` and "Decisions to revisit".
- `git status --short` shows only the two known untracked files.
</success_criteria>

<standing_rules>
Rules for every agent in this run. They override a workflow default that says otherwise.

- Work only in `/home/acolomba/src/pi-claude-marketplace-tui` (branch `features/tui`). Never `cd` to or edit the main checkout `/home/acolomba/pi-claude-marketplace`. Do not `cd` into subfolders; use paths from the repo root.
- Set `export TMPDIR=/var/tmp/pbt` before any test, Cucumber, browser comparison or other heavy command. Put throwaway scripts and captures there, not in the repo.
- Never read or write the real `~/.pi/agent`. A test or script that reaches the user scope runs under `withHermeticHome`, or with a temporary `PI_CODING_AGENT_DIR` and `HOME`.
- Never use `git stash`, `git commit --amend`, `--no-verify`, `git add -A`, rebase, reset --hard or push. Stage named paths only.
- `.planning/sketches/DECISION-SCRATCHPAD.md` and `.planning/debug/pi-browser-readiness.md` stay untracked. Do not edit, stage or delete them.
- Do not run `gsd-tools query config-set`.
- Commits follow `.agents/skills/committing/SKILL.md`: Conventional Commits, scope `browser`, title 5 to 72 characters, body lines at most 80. The message names no phase, plan, wave, task or milestone. GSD's suggested `docs(03): …` or `feat(03-01): …` titles break that rule, so do not use them.
- Comments and test titles cite durable IDs only (`TUI-S34`, `D-PBT-07`, `PBC-07`), never a phase, plan or wave number.
- Stop only processes that you started.
- When you make a choice that a maintainer could reasonably want to revisit, list it under a heading "Decisions to revisit" in your return and in the document you write: the choice, the alternative, and what it would cost to change later.
</standing_rules>
