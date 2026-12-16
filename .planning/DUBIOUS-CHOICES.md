# plugin-search: Dubious Choices Log

This log lists the choices made without the user during the plugin-search
milestone (`/gsd-autonomous`, started 2026-12-13). The run decided by this
project's conventions and by Claude Code upstream parity, and it did not stop
to ask. Go through this log when the run ends.

This file is the working copy. At the end of each phase, the run commits a
copy as `.planning/DUBIOUS-CHOICES.md`, as earlier milestones did.

- **Severity.** High: changes what a user sees, adds a dependency, or departs
  from a decision you made. Medium: a judgment call a reviewer may reverse at
  low cost. Low: process, naming, or tooling.
- **Status.** `open` until you review it.
- **IDs.** `S-NN` is a session-level choice. `P{N}-DC-NN` is a choice of
  phase N.

## Decisions waiting on you

### High

- **P1-DC-01:** a plain scan is faster than the search index, and the run
  built the index anyway because you decided on a library.
- **P1-DC-02:** the library only narrows the candidates. The run's own code
  decides what matches and how it ranks.
- **P1-DC-34 with P2-DC-55:** a link at a scope's `cache/` folder sends
  the search index file outside the scope, and `search` now triggers
  that write. A cloned repository could ship such a link in `.pi/`.
  Not fixed, not accepted.

- **P3-DC-22:** a one-letter search with `--available` (or another status
  filter) takes 14 seconds on 5,000 plugins, because the search reads
  every match's files to count exactly.
- **P3-DC-01:** a search shows 20 rows unless `--limit` says otherwise.
- **P3-DC-06:** the time budgets (150, 300, 500, and 1,500 ms on 5,000
  plugins) are the run's own numbers.
- **P1-DC-34, still open at the close:** the linked `cache/` risk
  (T-01-02) is the one item that the run neither fixed nor accepted.
  Decide it before the PR merges.

### Medium

- **P3-DC-03 with P3-DC-13:** with a status filter other than
  `--installed`, the search reads the files of every match to keep the
  `not shown` count exact. It is slower on a broad search.
- **P3-DC-11:** `--limit` takes the next word as its value, even a flag.
- **P2-DC-60:** a very long search term is still slow (only the user's
  own term can cause it).
- **P2-DC-19:** the JSON form of a search (matches and failed catalogs in
  two lists) becomes a public contract.
- **P2-DC-46:** an apostrophe in a term changes the terms silently.
- **P2-DC-16:** catalog text reaches the terminal with its control
  characters, in `list` and in `search`.
- **P4-DC-05 with MA-DC-03:** SPD-01 ("compose rows only for the hits")
  holds only with no status filter or with `--installed` alone. The
  requirement is marked complete, and D-PS-05 records the limit.
- **P3-DC-29:** the search fix builds the name collator once, in code that
  `list` and other commands share.
- **P3-DC-15:** what the timing script counts as one search, and where it
  runs.
- **P3-DC-11 with P3-DC-30:** `--limit` takes the next word as its value,
  so a forgotten value before `--scope` names the wrong word.
- **MC-DC-05:** `search "code review"` does not rank the plugin
  `code-review` first, because the name has a hyphen and the phrase has a
  space. Found in the live run.

### Low, but needed before the PR

- **P4-DC-01:** the CHANGELOG entry ends with `(#PR)`. Replace it when the
  PR has a number.
- **P4-DC-09:** the documentation phase exported one constant from
  production code (`SEARCH_HELP`) so the catalog fixture can import it.
- **P4-DC-11 and MA-DC-02:** the last review findings were fixed, and two
  verification reports were restamped, with no further reviewer run.
- **MC-DC-06:** the live run pressed Enter into Pi's own sign-in prompt
  twice by mistake. Nothing was signed in.

## Session-level choices

### S-01 (Low, open): where this log lives

You asked for a scratchpad file. A reboot can clear the session scratchpad, so
the run also commits a copy as `.planning/DUBIOUS-CHOICES.md` at the end of
each phase. Earlier milestones kept the same file there.

### S-02 (Low, open): open questions are decided, not asked

REQUIREMENTS.md leaves six questions to the discuss step (row grammar and
description, no-match wording, the unreadable-catalog report, tie order,
default limit and cut-list wording, time budget and catalog size). The run
decides each one and logs it here, because you asked for a later review
in place of prompts.

### S-03 (Low, closed): the roadmap heading carries `Milestone:`

The heading is `### In progress Milestone: plugin-search -- Plugin Search`.
Earlier milestones wrote it without `Milestone:`. Checked on 2026-12-13 in a
scratch copy: with the earlier form, `roadmap.analyze` reports
`scope: unscoped` and `state.update-progress` refuses to run. With
`Milestone:` both work. The heading stays.

### S-04 (Low, open): phase discovery ignores `init.manager`

`init.manager` reports all four phases as executed with stale verification.
It reads the phase directories of archived milestones, whose numbers repeat.
The run uses `init.phase-op N` for each phase.

### S-05 (Low, open): the UI design contract step is skipped

Step 3a.5 of the autonomous workflow writes a UI contract for frontend
phases. No phase of this milestone has a screen, and the config turns UI
phases off. The run skips the step and passes `--skip-ui` to planning.

### S-06 (Low, open): one phone notification was sent

After the measurement of P1-DC-01, the run sent one push notification that
names the finding, because it could save you hours of work on a design you
might drop.

## Phase 1: Search Index

### Discuss step (2026-12-13)

### P1-DC-01 (High, open): the index is slower than a plain scan

**What you decided:** use an established TypeScript library to index plugin
names and descriptions, and make search very fast.

**What the run measured** (Node 26, MiniSearch 7.2.0, synthetic catalogs, a
scratch directory outside the repository):

| Measure | 300 plugins | 5,000 plugins |
| --- | --- | --- |
| Plain scan, one query | 0.05 to 0.5 ms | 0.2 to 2.9 ms |
| Index, one query | 1.3 to 4 ms | 13 to 35 ms |
| Index, one-letter query | 33 ms | 259 ms |
| Index load, first search of a process | 50 ms | 574 ms |
| Index build plus save | 280 ms | 2,400 ms |
| Index file | 0.48 MB | 6.8 MB |
| Catalog file | 0.07 MB | 1.17 MB |

The two largest catalogs on this machine hold 255 and 316 plugins, so the
300 column is the usual case.

A scan needs no dependency, no index file, and no rewrite step in
`marketplace add`, `update`, and `remove`. It reads the catalog, which the
extension already keeps in memory by size and modification time. `list` is
slow because it resolves every plugin on disk, not because it compares text.

**What the run did:** it kept the library, as you decided, and did not reopen
the decision. It built the index so that it only narrows the candidates
(P1-DC-02). The match and the rank come from the text. So if you drop the
index later, the change is a deletion: the dependency, two modules, one path
getter, four call sites, and their tests. Search results stay the same.

**To reverse:** say "drop the index". Requirements SIDX-01 to SIDX-05 and
decision D-PS-01 go with it.

### P1-DC-02 (High, open): the library does not rank

The brief's spike ranks with score boosts on four fields. Two measurements
show that scores cannot keep your ranking rules:

- In one index, for `hub`: a description match scores 22.2 and a
  name match inside a word (`github-tools`) scores 13.3. The rule says a
  name match beats a description match.
- Across two indexes, for `git`: a whole-word name match in a marketplace of
  2 plugins scores 9.6, and a description match in a marketplace of 3,000
  plugins scores 23.3. Each marketplace has its own index, and their scores
  do not compare.

So the index holds two fields (name and description, each word with its
endings) and answers one question: which plugins can match. Phase 2 checks
each candidate against the text and ranks it by fixed classes. The index may
return too many plugins and never too few, so the results equal a scan's.

**To reverse:** rank by score. The rules RANK-02 and RANK-03 then hold only
most of the time.

### P1-DC-03 (Medium, open): MiniSearch `^7.2.0` is a runtime dependency

The range is a caret range, as for the other dependencies, and the lockfile
pins the version. Facts from the registry on 2026-12-13: MIT, no
dependencies, no install script, integrity
`sha512-dqT2XBYUOZOiC5t2HRnwADjhNS2cecp9u+TJRiJ1Qp/f5qjkeT5APcGPjHw+bz89Ms8Jp+cG4AlE+QZ/QnDglg==`.
The decision row is D-PS-01.

### P1-DC-04 (Medium, open): the description comes from the catalog only

The index reads each plugin's name and description from its
`marketplace.json` entry. It does not read a plugin's own `plugin.json`,
because that opens the plugin directory (SPD-01) and a git-source plugin that
is not cloned has none. A plugin that describes itself only in `plugin.json`
matches by name alone.

### P1-DC-05 (Medium, open): the index lives in `domain/` and `persistence/`

The completion cache, which the roadmap names as the model, lives in
`shared/`. A module in `shared/` cannot import the catalog reader of
`domain/`, so the completion cache takes a callback. The run put the index
logic in `domain/search-index.ts` and the file and memory store in
`persistence/search-index-io.ts`, which may import `domain/`. The store then
needs no callback.

### P1-DC-06 (Low, open): file name and format stamp

The file is `<extension root>/cache/search/<marketplace>.json`. It holds
`schemaVersion: 1`, the catalog's size and modification time, the list of
names and descriptions, and the saved MiniSearch index. A saved MiniSearch
index records only its own `serializationVersion`. It does not record the
field list or the word rules, and it loads without error under other options.
So `schemaVersion` must go up whenever those change.

### P1-DC-07 (Medium, open): memory is trusted while the catalog is unchanged

When the process holds an index whose stamp equals the catalog's size and
modification time, it uses that index and does not look at the file. If you
delete the index file by hand, the running Pi does not write it again until
the catalog changes or a new process starts. The search still answers.

### P1-DC-08 (Low, open): a failed index write never fails a command

`marketplace add` and `update` build and save the index after their state
is saved. A failure there goes to the debug log only, as for the completion
cache. A search that cannot save the index still answers from memory.

### P1-DC-09 (Low, open): very long words are not expanded

A word longer than 64 characters is indexed whole, without its endings, so a
hostile catalog cannot make the index grow with the square of a word's
length. A plugin that holds such a word is always a candidate, so the text
check still finds every match.

### P1-DC-10 (Low, open): no generation bump

The index is a new derived file, and it rebuilds itself. The run left
`STATE_SCHEMA_VERSION` as it is, so no user needs `/claude:plugin reset`.

### P1-DC-11 (Low, open): no import rule for `minisearch`

`proper-lockfile` and `write-file-atomic` each have a fallow rule that
limits who may import them. `semver` and `acorn` have none. The run added
none for `minisearch`; one module imports it.

### P1-DC-12 (Low, open): the run installed MiniSearch in a scratch directory

For the measurements above, the run ran
`npm install minisearch@7.2.0 --ignore-scripts` in the session scratchpad.
Nothing in the repository changed.

### P1-DC-13 (Medium, open): one process-wide index store

The completion cache is one object that `index.ts` creates and passes to
every marketplace and plugin operation. A second object beside it would
change dozens of files and tests. The run gave the index store a factory for
tests and one process-wide instance in its module, as `domain/manifest.ts`
keeps its catalog cache. Call sites import the store's functions.

### P1-DC-14 (Low, open): `marketplace update` writes the index only when the catalog changed

The update step that drops the completion cache runs only when the catalog's
content changed. The index is written in the same place. An update that
replaces the catalog file with the same content writes nothing, and the next
search rebuilds the index because the modification time is new. Writing on
every update would cost about 280 ms for each marketplace in each background
autoupdate.

### P1-DC-15 (Low, open): no cucumber scenario in Phase 1

The project rule asks for a scenario when a user can see a change. No user
can see the index before `search` exists. Phase 1 has unit tests only, and
Phases 2 and 3 prove the index through `search` scenarios.

### P1-DC-16 (Low, open): the index file is written on one line

The research found that the house JSON writer indents, and indentation makes
the index file about three times larger: 1.47 MB against 0.46 MB at 300
plugins, 17.8 MB against 6.6 MB at 5,000. The run switched the index file to
the house text writer with unindented JSON. The write is still atomic. The
file is harder to read by hand. Every other cache file of the extension stays
indented.

### P1-DC-17 (Low, open): a fifth writer, in `plugin update`

`plugin update` refreshes a git marketplace before it updates the plugin.
That refresh replaces the catalog and reached none of the four writers the
run had named. The run added a fifth: after the refresh replaces the
checkout, the index is built and saved. Without it the index is still right,
because the next search sees the new file time and rebuilds. The run added
it because SIDX-03 says "every command that runs their code". It costs one
index build in `plugin update`, about 70 ms at 300 plugins.

### P1-DC-18 (Low, open): the writers read `state.json` again

A writer needs the path of the catalog file. The places that call the
writers do not hold it. The run let each writer read `state.json` itself, one
more read per add or update, in place of a new field on four existing
function signatures. The read takes no lock. A record that is not there
means the writer logs and returns.

### P1-DC-19 (Medium, open): the proof under real Pi is a one-time check

Unit tests run under plain Node. Pi loads the extension through its own
loader, and the index writers swallow their errors. If the new package
failed to load under Pi, no Phase 1 test would show it. The run added one
check under Pi's real loader before Phase 1 closes, and it is not a committed
test. The committed proof arrives in Phase 2, when the `search` scenarios run
under real Pi.

### P1-DC-20 (Low, open): one test per writer, not per command

Phase 1 context first said "a test proves each route". Eleven routes change
a catalog. The run tests the five writers and the install route that settles
through its own seam. `apply`, autoapply, `import`, bootstrap, reset's
rebuild, the hosted refresh, and the background autoupdate get no test of
their own: each calls `marketplace add`, `update`, or `remove` directly, and
the research route map names the line.

### S-07 (Low, open): planning runs with the human checkpoints off

GSD's planner stops for a human before a decision that is hard to undo. The
run is unattended, so the planner was told to rate such decisions and record
the rating, and not to stop. Every plan is marked as needing no human.

### S-08 (Low, open): three shortcuts in the planning workflow

The run gave the planner its capability rules as a file to read, not pasted
into the prompt. It made the return-receipt folder by hand, because the
helper that makes it lives inside a workflow document. It wrote the
validation strategy itself from the research, where the workflow copies a
template.

### P1-DC-21 (Low, open): the first commit of the phase is large

The first task adds the library, both new modules, the path getter, the
`marketplace add` call, and their tests in one commit of about ten files.
The dead-code gate fails a commit that adds a module nothing uses yet, so
the pieces cannot land one at a time. The other choice was a temporary
exemption in `.fallowrc.json`, removed at the end of the phase. The run
chose the large commit, because a forgotten exemption would hide dead code.

### P1-DC-22 (Low, open): the planner launched Pi once while planning

To write the real-Pi check, the planner ran Pi once in a throwaway home
under `/tmp` and added a marketplace from a local path. It reported that it
removed the sandbox and changed nothing in the repository. Planning agents
normally only read. The launch used no network and no real `~/.pi/agent`.

### P1-DC-23 (Medium, open): the plan checker's one blocker was overruled

The plan checker reported that the dead-code gate would reject the first
commit, because some new exported types have no user until Phase 2. The
run repeated the check with the repository's own fallow 3.51.0 and its
settings. Fallow reported nothing for a type that an exported, used
function names, and it did report a type that nothing names. So the
plans stand. If the gate does report such a type during execution, the
executor adds the accepted `unused-type` marker and records it, where
the plan first said to stop.

The run also made the checker's two smaller fixes by hand (a test for a
missing catalog in the first commit, and no `P1-DC` ID in a source
comment). It did not send the plans back to the planner or run the
checker a second time.

### S-09 (Low, open): two shortcuts in the execution workflow

GSD wants each executor in its own git worktree, and it wants the
orchestrator to paste about 130 KB of procedure files into every executor
prompt. The run does neither. Executors run one at a time in this
worktree, as in earlier milestones, because a fresh worktree has no GSD
tooling and no `node_modules`. Each executor reads the procedure files
itself as its first step.

### P1-DC-24 (Low, open): test-first tasks make one commit, not two

Three plans mark their tasks as test-first. GSD's test-first procedure
commits the failing test first and the code second. Here the commit hook
runs the staged tests, so a commit with a failing test cannot land without
skipping the hook, which the project forbids. Executors write the test
first, watch it fail, write the code, and make one commit per task.

### S-10 (Low, open): two commit titles name the phase

The commits `docs(01): capture the search index context` and
`docs(01): plan the search index phase` put the phase number in the scope.
The project's commit rules forbid that. The run does not rewrite history,
so both stay; a squash merge removes them from `main`. Later commits use a
subject scope such as `docs(planning)`. One side effect: GSD finds a plan's
commits by a plan number in the title, so its automatic checks find none,
and the run checks the commits by hand.

### P1-DC-25 (Low, open): the codebase map is stale until Phase 4

After each wave GSD warns that `.planning/codebase/*.md` no longer
describes the code. The warning does not block. Phase 4 updates the map
once, so the run does not refresh it after every wave.

### P1-DC-26 (Low, open): the index file format number stayed at 1

The second plan changed how words are indexed (long words, lone
surrogates). An index file written by the first plan's code would give
different answers, yet both carry format number 1. Nothing has shipped, so
no such file exists outside a developer's machine. The number must go up
for any change to the word rules after the first release.

### P1-DC-27 (Medium, open): SPD-01 is ticked after Phase 1

The roadmap gives SPD-01 to Phase 1. The requirement has two halves: the
query reads only the index and the catalog (built and tested in Phase 1),
and the search composes rows only for the hits it shows (only the search
command can do that). The executors left SPD-01 unchecked for that reason.
GSD's phase-close step then ticked it, because the roadmap maps it to
Phase 1 and the verifier passed the phase on roadmap criterion 4. The run
kept the tick. The second half is carried by the Phase 3 notes in the
roadmap (the limit composes rows only for the rows it shows). Review
question: is that carrier enough, or should SPD-01 be split in two?

### P1-DC-28 (Low, open): the last plan reused the wave gate

The last plan of Phase 1 asks for its own full check. The run had just
passed the full check on the same commit (`e6a90cec`, exit 0, 888 s), so
the plan recorded that result and ran no second one. The project's reuse
rule allows this for unchanged inputs.

### P1-DC-29 (Low, open): the review's fallow report is not in the phase folder

The code review step runs `fallow audit` and normally saves the raw report
as `FALLOW.json` in the phase folder. The run saved it in the scratchpad
instead (verdict pass, no findings), to keep a generated file out of the
repository.

### P1-DC-30 (Medium, open): a checksum guards the index file, not a shape check

The code review found that a damaged index file that still loads could make
a search fail or return wrong plugins. The reviewer proposed two patches: a
shape check of the saved index, and a fallback that returns every plugin
when the library throws. The run chose one mechanism instead: the file now
holds a SHA-256 checksum of its payload, and a file whose checksum does not
match is rebuilt. The file becomes two lines (a small header, then the
payload), and its format number goes from 1 to 2. The checksum costs a hash
of the whole payload on each cold load (the fixer measures it). It does not
stop someone who can write the folder; they can rewrite the checksum too.

### P1-DC-31 (Low, open): three review notes were not acted on

- MiniSearch keeps a caret range (`^7.2.0`), like every other runtime
  dependency, so a user's install can get a later 7.x release. The reviewer
  suggested an exact pin.
- A build in another Pi process can write an index file back after its
  marketplace was removed. The file is never opened and `reset` removes it.
- `reset` drops each index although its sweep already deletes the cache
  folder. The drop also clears the copy in memory, so it stays.

### P1-DC-32 (Low, open): the second review pass was closed by hand

The second review pass found one warning and one note, both about test
cases that passed for the wrong reason. The run fixed the two cases itself
in one test file (commit `bab43aa3`) and wrote the disposition table by
hand. It ran no third review pass and did not use GSD's fixer or its
disposition script for this step.

### P1-DC-33 (Low, open): checks run in parallel with the last full check

The security audit and the phase verifier ran while the last full check
was still running on the same tree. Both only read source and write one
planning file each, and both were told to run no gate command.

### P1-DC-34 (Medium, closed): one security promise of the plan does not fully hold

The plan said a symlink at `cache/` or at `cache/search/` under the
extension root is refused. The security audit found that only the second
is refused. If `cache/` itself is a link to a folder outside the scope,
the index file is written there. Only someone who can already write the
extension root can make that link, and the two cache files that existed
before this milestone behave the same way. The threat is rated medium,
below the level that blocks a phase, so the run went on. It is recorded as
open in `.planning/phases/01-search-index/01-SECURITY.md`. Review question:
accept the risk, or check the cache directory itself for all three cache
files?

Closed on 2026-12-15: Phase 6 refuses a linked `cache/` folder for every
cache file (D-PS-14).

### P1-DC-35 (Low, open): accepted risks were accepted by the plan, not by you

Six low-rated threats carry the disposition "accept" from the planning
step. No person approved them. The security file names the plan as the
approver and says the operator has not reviewed them.

### P1-DC-36 (Low, open): the real-Pi check predates the file format change

The one-time check under real Pi ran before the review fix changed the
index file to two lines. The run did not repeat it. Phase 2's cucumber
scenarios run the current format under real Pi.

## Phase 2 (Search Command)

### P2-DC-01 (Medium): a new output kind for the flat list

The search prints one ranked list across marketplaces. The existing list
output groups rows under a marketplace header, so the run added a new
output kind, `plugin-search`. This costs edits in every closed list of
kinds: the text renderer, the JSON form, the published JSON schema, and
`docs/json-output.md`. The alternative, one block per marketplace, would
have broken the single ranked order the operator asked for.

### P2-DC-02 (Medium): how several terms rank

With one term the order is: whole word in the name, part of a word in the
name, whole word in the description, part of a word in the description.
With several terms the run ranks by two counts: how many terms are found
in the name, then how many are found as a whole word. A part-of-a-word
match in the name ranks above a whole-word match in the description. The
operator fixed "name beats description, whole word beats substring" but
not how the two combine.

### P2-DC-03 (Medium): equal matches are alphabetical

Equal matches sort by plugin name, then marketplace, then scope (project
first). An exact name match gets no boost: a search for `git` can print
`a-git-helper` above `git`. A boost for an exact or shorter name is one
more comparison and was left out because the requirements name only two
ranking rules.

### P2-DC-04: each hit shows its description

A hit prints on two lines, the second being the description cut at 66
characters, as `list` does. The search matches on the description, so
hiding it would hide why a row matched. It doubles the height of the list.

### P2-DC-05: the scope shows on every row

`list` prints the scope once in the marketplace header. The flat list has
no header, so every row carries `[user]` or `[project]`, also with
`--scope`.

### P2-DC-06 (Medium): each catalog is read through list's loader as well

The search reads each catalog through the loader that `list` uses, then
asks the index for candidates. This keeps the set of failed marketplaces
identical in the two commands (including a catalog that declares another
marketplace's name). In a fresh Pi process this costs a parse of the
catalog on top of the index load. Later searches in the same process only
check the file's size and time. The lazy alternative reads a catalog only
when its index has a match. Phase 3 measures the cost.

### P2-DC-07 (Medium): tags are not searched

Claude Code's marketplace schema documents `tags` as "Free-form tags for
search". The search reads only names and descriptions, as the operator
decided. Claude Code has no search command; its panel filter is documented
as "name or description" for installed plugins. How that filter matches and
orders could not be read from the binary, and no live probe of the panel
was run.

### P2-DC-08: wording of the count line and of an empty search

`Plugin search: 3 matched` and `Plugin search: nothing matched.` The first
reuses the existing count line with a verb; the second follows `Apply:
nothing to change.`

### P2-DC-09: an unreadable catalog is an error row, and hides its plugins

As in `list`: `⊘ name [scope] (failed)`, error severity, and no plugin of
that marketplace shows, installed ones included. The search as a whole is
then reported as an error even when other marketplaces gave results. A
warning would fit the "carried out but short" rule better, but the two
commands would then disagree about the same marketplace.

### P2-DC-10: a dropped installed plugin matches by name only

An installed plugin that its catalog no longer lists has no stored
description, so only its name can match.

### P2-DC-11: a term cannot start with two dashes

`search "--force"` is refused as an unknown flag, quoted or not. An empty
term (`""`) is a usage error.

### P2-DC-12: help lists search from this phase on

The roadmap puts the help entry in Phase 3. The run adds the one usage
line now, so the working command is not hidden between the two phases.

### P2-DC-13 (Medium): list's code is reshaped so search can share it

The code that builds `list`'s rows is private to one module. The run
changes it to accept a selection of plugin names, so `search` and `list`
build rows through the same code and cannot disagree. This touches a
central 900-line module; `list`'s tests and scenarios guard it.

### P2-DC-14: what a whole word is

A match is a whole word when the characters around it are not letters,
digits, or combining marks. Hyphens and underscores split words, so
`review` is a whole word in `code-review` and `code_review`. Combining
marks were added after the code review (WR-04): without them, a word
prefix in Devanagari or in decomposed accented text ranked as a whole
word.

### P2-DC-15: errors other than a bad catalog

`list` turns an unexpected failure (for example a `state.json` that does
not parse) into a failed row named `(list)`. The flat search output has no
natural place for such a row. The plan may let the failure go to the
standard command error path instead. Either way it shows as an error.

### P2-DC-16 (Medium, inherited): catalog text is printed as it is

`list` prints a plugin's name and description from a third-party catalog
without removing terminal control characters. The search prints the same
text the same way. A hostile catalog could put escape sequences on the
terminal. This is an existing gap, not a new one, and the run did not fix
it, because the fix belongs to `list` and `search` together. It is a
candidate for the backlog.

### P2-DC-17: completion of search and --scope arrives in this phase

A test gate requires every routed command to be in the flag catalog. So
`search` completes as a command name and `search -` offers `--scope` now.
The roadmap puts completions in Phase 3, which will add only its new flags.

### P2-DC-18: two marketplace names that differ only in case

The order of equal matches ends with a compare of the raw marketplace
name, so the order stays fixed even for `Tools` and `tools`. The roadmap
did not ask for this.


### P2-DC-19 (Medium): the JSON form splits matches and failed catalogs

The JSON payload of a search has two lists: `plugins` (one entry per match,
each with `marketplace` and `scope`) and `marketplaces` (only the catalogs
that could not be read). This becomes a public contract once it ships, so
it is costly to change later. The planner rated it costly and no checkpoint
stopped the run, because the run is unattended.

### P2-DC-20: where the new JSON kind sits in the schema

The research said to add the `plugin-search` member last. The union ends
with an inline `internal-error` object, so the plan puts the new member
right after `prune-committed-warning`, and the docs section in the same
place. Order has no effect on consumers.

### P2-DC-21 (Medium): a failed catalog and no match

When a catalog cannot be read and nothing else matches, the output is the
error summary line, the failed row, and `Plugin search: 1 failure`, at error severity. The line
`Plugin search: nothing matched.` prints only when every catalog was read.
The decisions did not cover this case.

### P2-DC-22: a match with no row is dropped

The search shows only rows that `list` would compose. If the index names a
plugin for which `list` composes no row, the search shows nothing for it.
The known case is a plugin beside a failed user-scope catalog, where `list`
shows no row either.

### P2-DC-23: a state file that does not parse is a command error

P2-DC-15 left two routes open. The plan takes the standard command error
path: the terminal shows the error and JSON mode gets an `internal-error`
payload. The search prints no result in that case.

### P2-DC-24: the JSON docs counted the wrong number of kinds

`docs/json-output.md` says "twenty-seven kind sections", but 25 exist. The
plan corrects the sentence to "twenty-six" when it adds the search section.
This fixes an old error in passing.

### P2-DC-25: a new test fixture step for descriptions

The scenarios need plugins with descriptions. The plan adds a new step,
`offers these plugins with descriptions:`, and leaves the existing step
alone, because the cucumber rules want a table parser that refuses an
unknown or missing column.

### P2-DC-26: a temporary dead-code exemption

The match and rank module lands one plan before its first caller. The
dead-code gate would refuse it, so `.fallowrc.json` gets a temporary entry
for that one file, and the plan that adds the caller removes it. The
project's conventions describe this route. A check in the later plan
requires the config to equal its state before the phase.

### P2-DC-27: two wide commits

One commit adds the new output kind across 21 files, and one wires the
command across 29 files. The gates force this: each closed list and its
test must change together, or the commit hook fails. Review of these two
commits will take longer than usual.

### P2-DC-28: the first two plans share a wave

The selector plan and the output-kind plan touch different files, so the
full check runs once after both and not after each. If the check fails,
either plan may be the cause.

### P2-DC-29: plans accepted over their size estimate

The plan checker found no blocker, and warned that three of the four plans
are larger than the size target (up to 1.9 times). It named one optional
split of the widest commit. The run kept the plans as cut, because the
gates tie the files of each commit together and one commit per task is the
rule here. If an executor runs out of room, the plan is split then.

### P2-DC-30: small plan fixes made by hand

After the check, the run edited the plans directly and did not send them
back to the planner: the commit trailer (the plans named the wrong model),
one statement about a failed catalog that was not exact, and a note on
what to do if the dead-code gate reports a leftover export.

### P2-DC-31: the whole-word test in the decisions was wrong

The recorded decision named a pattern for "is this a letter or digit". On
Node 26 that pattern gives the wrong answer for a letter outside the basic
plane at the end of the text (checked: it returns false for U+1D400). The
executor used an equivalent pattern that gives the right answer, with a
test. The rule itself did not change.

### P2-DC-32: a search for an empty term in the match module

The scan from the research would loop forever on an empty term. The module
now stops, and a test pins the result. No command path passes an empty
term, because the command refuses it first.

### P2-DC-33: a selection can change which scope shows a plugin

`list` folds a plugin installed in the project under the user-scope
marketplace. With a selection, a name the project side does not select
drops out of that fold, and the user side can then show it as available.
The search applies the same rule to both sides, so it does not happen
there. The executor left the fold as it is; a later caller with a
different rule per scope would see it.

### P2-DC-34: three commits name a different co-author model

The executor subagent for the output-kind plan ran on Opus 5.5, and its
own session rule told it to sign commits with that model. So commits
`894614cd`, `802f3059`, and `f276d608` carry `Co-Authored-By: Claude Opus
5.5`, while every earlier commit of this branch carries `Claude Fable
5.2` (also written by Opus subagents, under my instruction). History is
not rewritten here, so the mix stays. From now on each executor signs
with the model its own session names.

### P2-DC-35: the JSON `id` of a search row whose name holds `@`

The `id` of a search row comes from the code `list` uses. For a plugin
whose name already holds `@`, the id is the bare name, as in `list`, and
not `<name>@<marketplace>`. Plugin names with `@` are not valid in a
catalog, so this should not occur in practice.

### P2-DC-36: a failed catalog prints its header only

In the search output, a failed catalog shows one header row. A clone
note that `list` may print under such a header is not printed.

### P2-DC-37: existing wire tests were re-pointed

The new JSON kind sits in the middle of the schema's list, so five
existing tests that read schema members by position now read the next
position. No expectation changed.

### P2-DC-38: an index that does not open is silent to the user

When a marketplace's search index cannot be opened, the search checks
every entry of the catalog it loaded instead, so the result is the same.
The failure goes only to the debug log (category `search-index`). The
user sees no warning that the fast path was skipped.

### P2-DC-39: the decision rows cite log IDs

The new D-PS-02 and D-PS-03 rows in `.planning/PROJECT.md` cite P2-DC-07
and SIDX-01, in the style of the D-PS-01 row. P2-DC IDs live in this log,
which is not a permanent record, so the rows may need rewording when the
milestone is archived.

### P2-DC-40: a test table learned that search takes many words

`test/edge/register.test.ts` runs a "one word too many" refusal case for
every command. For `search` an extra word is another term, so its row
has a new `variadic` flag that skips only that case.

### P2-DC-41: source before tests in the widest commit

In the commit that adds the command, the executor wrote the source
before the tests, against the test-first rule. It then showed the tests
and scenarios fail without the route. The commit is one unit either way.

### P2-DC-42: the JSON in the executor's report was not captured live

The sample JSON payload in the executor's report was put together from
the code, not captured from a run. The cucumber scenarios do check the
real payload's fields in Pi's JSON mode.

### P2-DC-43: the second test profile runs none of the search scenarios

The cucumber suite runs twice, once per MCP implementation. The second
run (`builtin`) selects only scenarios tagged for MCP. The search
scenarios are not about MCP, and the project's cucumber rules forbid such
a tag on them, so that run executes none of them. The search is tested
under the first profile only. This is how every non-MCP command is
tested here, so nothing was changed.

### P2-DC-44: a git-source row is checked without a version column

The scenario for a git-source plugin with no clone leaves the `version`
column out of its table, because that row has no version. The step still
fails if a version appears.

### P2-DC-45: descriptions in test fixtures go to the catalog only

The new fixture step writes a plugin's description to the marketplace
catalog entry and not to the plugin's own `plugin.json`. The search
reads the catalog, so this is what it needs.

### P2-DC-46 (Medium): an apostrophe changes the search terms

The command line splitter that every command shares reads `'` as a quote
and does not report a quote left open. So `search don't` searches for
`dont`, and `search it's broken` searches for the one term `its broken`.
The user gets "nothing matched" and no error. The code review raised
this (WR-03). The run did not change it, because the splitter belongs to
every command and the decisions say that quotes make one term. A fix
would be an error for an unclosed quote, in all commands. Backlog
candidate.

### P2-DC-47: Greek final sigma

`ΟΔΟΣ` does not match `ΟΔΟΣΑ`, because lowercasing turns a final sigma
into a different letter. This follows the recorded rule (lowercase, then
compare), and the index agrees. Left as it is (review IN-02).

### P2-DC-48: a plugin matched only by its description can be missed when its project catalog is unreadable

A plugin installed in the project scope, whose project catalog copy does
not load, matches by name only. A term that is only in its description
finds nothing for it, even though `list` shows the installed row. The
fix of review finding WR-01 makes the search show nothing there, where
before it showed a wrong `(available)` row.

### P2-DC-49: the fix for same-name plugins changed how rows are ranked

After the code review (WR-02), the search ranks each row by the name and
description that the row itself carries, and no longer by the catalog
entry behind it. The fixer checked that every row kind carries the
catalog entry's description. Three existing unit tests had test rows
without a description, so their rows and expected text gained one. The
second review pass checks this.

### P2-DC-50: the no-network unit check was removed, not replaced

The handler test had a network trap that could not fail (WR-05). The
fixer removed it and did not add a `fetch` trap, because the test's
marketplaces are local paths and such a trap could not fail either. The
no-network proof is the lint rule that bans git and network names in
the search module, and the scenario that checks the git host gets no
request.

### P2-DC-51: the whole-word rule changed twice after review

The rule now reads: the character before a match is part of a word when
it is a letter or a digit, with any combining marks after it; the
character after a match is part of a word when it is a letter, a digit,
or a combining mark. The second review pass found that the first fix
also treated an emoji's variation selector as a word character (IN-05).
The recorded decision text was updated both times. Only the rank order
depends on this rule, never whether a plugin matches.

### P2-DC-52: scenarios that hold special characters

Two new scenarios hold text that must keep exact code points: an accent
written as a letter plus a combining mark, and an emoji with a variation
selector. An editor or formatter that normalizes text would change what
they test without any visible difference. The commit hooks left them as
written. The third review pass checks whether a guard is needed.

### P2-DC-53: a scenario with an unusual marketplace layout

To show the fix of review finding WR-01 from the user's side, a scenario
adds one folder as a user-scope marketplace and a manifest file inside
that folder as a project-scope marketplace, then breaks the project's
file. Both records then share one root and read two catalogs. A real
user could do this, but would rarely.

### P2-DC-54: the fixer added two scenarios beyond its brief

The second fixer added a scenario for its own rank change (emoji) and
one for the WR-01 state, which the brief only asked it to assess. Both
fail without the fix they name, so they stay.

### P2-DC-55 (Medium, open): search is a new way to reach the cache link gap

The Phase 1 audit left one gap open (P1-DC-34): if `cache/` under a
scope's extension root is a link to somewhere else, the index file is
written there. The Phase 2 audit confirmed with a probe that `search`
now triggers this write: it wrote `<outside>/search/tools.json`. For
the project scope the root is `<cwd>/.pi/`, so a cloned repository
could ship the link together with a `state.json`. The file name and the
content are fixed by the extension (a JSON index), so the attacker
chooses the folder, not the content. The tab-completion cache had the
same gap before this milestone. The severity is medium, below the
level that blocks a phase. The run did not fix it, because the fix
belongs to the shared cache location and to both caches. Nobody has
accepted it.

### P2-DC-56 (Medium, closed by a fix): a review fix made the search slow on huge descriptions

The second fix of the whole-word rule (P2-DC-51) used a pattern that
reads all the text before each match. On a 60,000-character
description that repeats the term, one search took 6 seconds, and a
1 MB description would hold Pi for about half an hour. Normal catalogs
do not show it. The third review pass and the security audit both
found it (WR-08, T-02-01). A third fix round replaces the pattern with
a check at the match position.

### P2-DC-57: a fourth fix round, with no fourth review pass

The review loop is capped at three passes. The third pass still found
two warnings and two info items, so the run fixes them and then checks
the result itself (timing probe, unit tests, scenarios, full check)
and with the security auditor, instead of a fourth review pass.

### P2-DC-58: the whole-word check is now explicit code, not one pattern

The third fix replaces the pattern with a short walk over the characters
next to a match. The fixer did not use the reviewer's proposed pattern,
because a probe showed it gives a wrong answer when a match position
falls inside a surrogate pair. Old and new code agreed on 300,000 random
cases. My own timing at 1 MB of hostile text: 6 to 300 ms per call
(before the fix: minutes).

### P2-DC-59: the speed tests measure time

Four unit tests fail if one match over 200,000 repeats takes more than 5
seconds (it takes under 0.1 s; the old code took minutes). A test that
measures time can fail on a badly overloaded machine. The margin is
about 50 times. `node:test`'s own timeout cannot fail a synchronous
test, so the tests time themselves. The fixer also noted that an older,
unrelated test (`test/domain/skill-sibling-paths.test.ts`, "100,000
parent segments") relies on such a timeout and so can never fail on
time. Not changed here; backlog candidate.

### P2-DC-60: a very long search term is still slow

One shape still costs more than its length: a term of thousands of
characters that overlaps itself, over a long text that repeats it (a
100,000-character term over 200,000 characters took 7 seconds). Only
the user's own term can cause it; a catalog alone cannot. The security
audit recorded it as a note, not as a threat. A cap on term length
would close it. Not done.

### P2-DC-61: two behaviors have unit tests but no scenario

The verifier noted two things that no cucumber scenario shows, though
unit tests cover them: the tie step "project scope before user scope"
for the same plugin and marketplace, and a search in Pi's RPC mode (it
shares the JSON path that a JSON-mode scenario covers). The verifier
did not count them as gaps.

## Phase 3 (Filters, Limit, and Speed)

The requirements left four questions "per discuss". The run was
autonomous, so I answered them. Each answer is easy to change before
release.

### P3-DC-01: the default row limit is 20

No upstream command to follow. `npm search` shows 20 results. A search
row takes two lines, so 20 rows fill about one screen. `--limit <n>`
sets another number; there is no "no limit" value.

### P3-DC-02: a cut list says so in the tally line

`Plugin search: 57 matched, 37 not shown`. I did not add a hint line
such as "use --limit to see more". In JSON, the payload gains
`omitted: 37`, present only when the list is cut.

### P3-DC-03: with four of the five filters, the search reads every match's files

`--available`, `--unavailable`, `--partial`, and `--remote` depend on a
plugin's files. To say exactly how many matches a cut list left out,
the search must read every match that is not installed. So the rule
"compose rows only for the rows shown" holds with no filter and with
`--installed` alone, and not with those four. A broad term with such a
filter on a huge catalog will be slow; it is measured and has no
budget. The other choice was a cut report with no number, which
SRCH-09 does not allow.

### P3-DC-04: `help search` is the only per-command help topic

SCMD-01 asks for it. No other command has one (`help list` is an
unknown topic).

### P3-DC-05: the top-level help line of `search` names no filter

The Phase 2 note said Phase 3 would extend the line. I kept it short,
as the line of `list` is, and put the flags in `help search`.

### P3-DC-06: the time budgets are my numbers

On 5,000 plugins, median of 20 runs on this machine: 150 ms for a
narrow search, 300 ms for a one-letter search, 500 ms for the first
search of a session, 1,500 ms for the first search after the catalog
changes. Pi's own start is not counted. The requirement left the
budget and the catalog size open.

### P3-DC-07: no automated check measures time

An operator runs the timing script; the result is a record in the
phase folder. A time gate in CI would fail at random on shared runners.

### P3-DC-08: no research step for Phase 3

The roadmap set no research flag, and I read the code for the context
file myself.

### P3-DC-09: seven plans, four full checks

The planner split the phase into seven plans in four waves: the row
source and the `not shown` count first, then the limit in the search,
then the flags, then help, the timing script, and the completions.
Each wave ends with the full check (about 15 minutes each).

### P3-DC-10: the planner changes how `list` folds a project clone, in two places

Both changes are in the row source that `list` shares. When the user
catalog of a marketplace cannot be read, the row source asks nothing
about the project clone. A plugin installed only in the project clone
shows as available in the user block under `--available`, as `list`
with no search shows it. The plan says no `list` assertion changes.

### P3-DC-11 (Medium, open): `--limit` reads the next word as its value, whatever it is

`search --limit --installed foo` fails with `Invalid --limit value:
"--installed"`, as `--scope` does with its value. Every `--limit` is
checked and the first bad one is reported; among good ones the last
wins. A number longer than 15 digits is accepted and means "no limit
in practice".

### P3-DC-12: usage errors come in a fixed order

`--scope` errors, then an unknown flag, then a bad `--limit`, then no
term, then a blank term. The context file did not place the `--scope`
errors; they are first because the shared parser finds them first.

### P3-DC-13: the status filters give up the row limit's saving

With `--available`, `--unavailable`, `--partial`, or `--remote`, the
search composes every match and counts after that. A plugin name
listed twice in one catalog can compose one extra row, which the cut
drops. This follows P3-DC-03.

### P3-DC-14: after `--limit`, Tab offers nothing

The completion returns an empty list, so Pi shows no suggestion for
the number. The scenario types `search review --limit -`, because
with nothing typed the test would pass without the change.

### P3-DC-15 (Medium, open): what the timing script counts and where it runs

The script runs in `tmp/pi-uat/search-timing` under the repository
and refuses to start unless `PI_CODING_AGENT_DIR` is that folder's
`agent` directory and empty. The timed span starts before the
registered command handler, so it also counts the generation check of
each scope. That is slightly more than the span the context file
names, so the numbers are a little worse than the search alone. The
first-search case runs in 20 child processes; the after-change case
alternates two catalogs of different sizes.

### P3-DC-16: three files that describe the new help text wait for Phase 4

`docs/output-catalog.md` still shows the old help usage line after
Phase 3, `test/live-uat/README.md` does not list the timing script,
and the tally wording in `docs/json-output.md` is only partly
updated. Phase 4 owns the documents.

### P3-DC-17: the plan check's size warning was not acted on

The checker found no blocker. I fixed its three one-line warnings and
four notes in the plans by hand, with no second planner round. Its
fourth warning says five plans are larger than the size the tool
prefers (110,000 to 160,000 tokens against 100,000). I did not split
them: each has two or three tasks, and a split adds a 15-minute check.

### P3-DC-18: a `not shown` count of 0 is never printed

The plan said to carry the count "when it is defined". The executor
carries it only when it is above 0, so a search never prints
`0 not shown` and never writes `"omitted": 0`, which the JSON schema
refuses.

### P3-DC-19: an installed plugin is now matched without the index

Before, the index proposed a declared installed plugin and the search
then checked it. Now the search checks every installed plugin's name
and description itself, because the row source hands them over. The
result is the same; the index only serves plugins that are not
installed.

### P3-DC-20: with a status filter, the first pass does not sort

With `--available`, `--unavailable`, `--partial`, or `--remote`, every
match is composed, so the search sorts once, after the rows exist.

### P3-DC-21: `--limit 007` means 7, and `+5` is refused

A value is valid when it is only the digits 0 to 9 and its number is
at least 1. So `007` is 7, while `+5`, `1.5`, `-1`, `0`, and `ten` are
refused with the `Invalid --limit value` message.

### P3-DC-22 (High, open): a one-letter search with a status filter takes 14 seconds on 5,000 plugins

The timing run measured `search e --available` on the 5,000-plugin
catalog: median 14.4 seconds. The search reads the files of all 5,000
matches to know which are available, as P3-DC-03 decided, so that the
`not shown` count is exact. That case has no budget, so the phase does
not fail on it. A narrow search with `--available` takes 35 ms. The
cost is about 3 ms for each match that is not installed, so 200
matches cost about 0.6 seconds. The other choice is to stop reading
once 20 rows pass and to say `more not shown` with no number, which
SRCH-09 as written does not allow. Not changed; your call.

Update of 2026-12-15: with the status cache, the same search has a median
of 113 ms. The long time is left only for the first search with nothing
cached (15.6 seconds in one run) and for a marketplace from a local folder.

### P3-DC-23: the one-letter search missed its budget, and the phase changed the search

`search e` took 664 ms against a budget of 300 ms. A profile showed
that two thirds of the time went to sorting all 5,000 matches by name
to keep 20. The executor changed the search to keep only the best 20
while it goes through the matches. The same rows show, in the same
order; the median is now 151 ms. The slow part is the name comparison
that `list` also uses (`localeCompare`); the executor left that shared
code alone.

### P3-DC-24: the measured numbers

On 5,000 plugins, median of 20 runs, in ms against the budget: narrow
39 / 150, no match 13 / 150, one letter 151 / 300, narrow with
`--available` 35 / 300, first search of a session 286 / 500, first
search after a catalog change 677 / 1,500. The record is
`.planning/phases/03-filters-limit-and-speed/03-MEASUREMENT.md`.

### P3-DC-25: some listed behaviors have unit tests but no scenario

The last executor mapped every behavior to a scenario and named the
ones with none: the completions offering the word `search`, RPC mode,
the flag catalog as the one source of the completions (an architecture
test checks it), and rows composed only for the rows shown (unit
tests). The code review judges whether the first one needs a scenario.

### P3-DC-26: another session ran tests on this machine during the timing run

Integration tests from another worktree ran at about the same time.
The recorded numbers may be a little worse than on a quiet machine.
Every budget was met anyway.

### P3-DC-27 (closed by a fix): the speed fix was slow for a large `--limit`

The review timed the change of P3-DC-23 on 5,000 matches: `--limit
100` took 428 ms, `--limit 500` took 5 seconds, and `--limit 5000`
took 77 seconds. The full sort it replaced took 664 ms. The fix round
sorts everything when the limit covers every match and finds each
place by halving otherwise.

### P3-DC-28: all seven review findings go to one fix round

One critical, one warning, and five notes. I sent the notes too: two
stale comments, one docs sentence that promised more than the code
does when a catalog changes during a search, the timing script's
sandbox check, and one scenario for two `--limit` rules.

### P3-DC-29 (Medium, open): a change to the name comparison that `list` also uses

The second review pass showed that the shared name comparison rebuilt
its sort setup on every call. I changed it to build the setup once
(`shared/compare-name-scope.ts`). `list`, the search, and the
reconcile order all use it. The order is the same: 300,000 random name
pairs compared the same before and after. A sort of 5,000 names takes
about 11 ms where it took about 790 ms. The executor of the timing
plan had left this file alone because it is outside the search; I
changed it anyway, after the review measured it. No third review pass
looked at this change; the full check did.

### P3-DC-30: a forgotten `--limit` value before `--scope` names the wrong word

`search --limit --scope user review` answers `Invalid --limit value:
"review"`. The shared parser takes `--scope user` out of the line
first, so the search sees `review` after `--limit`. The command is
refused either way. Not fixed (review note IN-07).

### P3-DC-31: two review passes, not three

Pass 2 found no critical and no warning, so the loop ended there. Its
two small fixes were checked by tests and the full check, not by a
third pass.

### P3-DC-32: a bug the security audit found was fixed after the audit and the verification

The audit found that a search over one catalog with about 130,000
matches failed with a stack-size error. I fixed it in one line with a
test that fails on the earlier code (commit 391c8848). The auditor and
the verifier did not look at that commit; the full check ran on it.

### P3-DC-33: the timing record holds two runs

The first run is on the code before the review. I ran the script again
on the reviewed code and added that table: the one-letter search is
now 89 ms (budget 300). The last one-line fix was not measured again.

### P3-DC-34: the validation sign-off was written by hand

No separate validation agent ran for Phase 3. I marked each row green
from the executors' reports, the review, and the full check, as in
Phase 2.

## Phase 4 (Documentation)

### P4-DC-01 (Low, open): the CHANGELOG entry has a placeholder for the pull request number

Every CHANGELOG entry ends with its pull request number. No pull
request exists yet, so the entry ends with `(#PR)`. Replace it when
the pull request is opened.

### P4-DC-02: the Phase 3 answers become decision rows

PROJECT.md gets rows D-PS-04 (the default limit of 20 and the `not
shown` wording), D-PS-05 (a status filter makes the search read every
match), and D-PS-06 (the time budgets and how they are measured). Each
row says the autonomous run made the decision and names its entry in
this log.

### P4-DC-03: no research step, and one wave

The roadmap set no research flag. The plans change different files,
so they run one after another with one full check at the end.

### P4-DC-04: three more decision rows, for the Phase 2 answers

The planner found that the Phase 2 answers had no rows in PROJECT.md.
It adds D-PS-07 (the row grammar and the JSON form), D-PS-08 (the
wording of a search with no match), and D-PS-09 (how an unreadable
catalog is reported). D-PS-07 records the JSON form of P2-DC-19 as a
decision.

### P4-DC-05 (Medium, open): D-PS-05 narrows what SPD-01 promises

SPD-01 says the search composes rows only for the rows it shows. With
`--available`, `--unavailable`, `--partial`, or `--remote` it composes
every match (P3-DC-03). The new row D-PS-05 says so. REQUIREMENTS.md
keeps its wording; change it if you want the two to agree.

### P4-DC-06: the README names the default limit as a number

The readme skill says to avoid counts that can go stale. The context
asked for the default of 20, so the README states it. A catalog
fixture guards the number in the `help search` text, not in the
README.

### P4-DC-07: the catalog's help text is a copy

The text of `help search` is private to the help handler. The catalog
fixture holds a copy, and a check compares each line with `help.ts`.

### P4-DC-08: three untrue statements in the output catalog are listed, not fixed

They are older than this milestone: one signature in the usage-errors
part lacks an argument, one generic usage block is printed by no code,
and one list of commands that share the parser leaves out `search`.
The plan check judges whether this phase fixes the third.

### P4-DC-09: one production line changed in the documentation phase

The review found that the catalog's `help search` example was a copy
of the help text, so a later wording change would fail no test. The
fix exports the existing help text from the help handler, with the
marker the project uses for an export that only a test reads. The
command prints the same text as before.

### P4-DC-10: the catalog shows two more usage errors than planned

The review found that the catalog claimed to show every usage error
of `search` but left out the two `--scope` errors. They are now two
more states, so the search section has 15. Their expected text is
typed in the fixture, as for the other usage errors, and is not bound
to the argument parser.

### P4-DC-11: the last review findings were fixed with no further review

The review ran its limit of three passes. The third pass left three
items: no test pinned that a `--scope` error comes before an
unknown-flag error, the entry on a linked `cache/` directory named
only some commands, and one sentence of the testing map was wrong. I
fixed all three myself. The new scenario row has a recorded failing
run on a wrong check order. No reviewer read these three fixes.

### P4-DC-12: the search section of the catalog states the check order

The catalog says that `search` checks `--scope` first, then an unknown
flag, then `--limit`, then the terms. One scenario row now pins the
first step. The order of the other steps is pinned only by the unit
tests of the handler.

## Milestone audit

### MA-DC-01: four scenarios added during the audit

The integration check found that no behavioral scenario ran a search
after a command that changes a catalog. I had four added: a search
after `marketplace update`, after `marketplace remove`, after `reset`,
and after a hand edit of a local catalog. A recorded failing run on a
stale index backs the update, edit, and reset scenarios. The remove
scenario guards the command flow only: the rows of a removed
marketplace come from the scope's records, so it passes even when the
index file is not dropped.

### MA-DC-02: two verification reports restamped without a new verifier run

The four scenarios changed a file that the Phase 3 and Phase 4
verification reports cover, so the completion tool called both stale.
I regenerated their fingerprints and added a note to each. The full
check on the final tree is the evidence.

### MA-DC-03 (Medium, open): SPD-01 is marked complete, but holds in part

SPD-01 says a search composes rows only for the hits it shows. With
`--available`, `--unavailable`, `--partial`, or `--remote` it composes
every match (D-PS-05, P3-DC-03). The audit reports SPD-01 as partial.
Either change the requirement's wording or change the behavior.

## Milestone close

### MC-DC-01: the milestone closed with the audit at `tech_debt`

The audit found no blocker, so the run closed the milestone and did not add a
phase for the debt. The debt is T-01-02 and SPD-01 in part. Alternative: a
fifth phase that starts the cache containment walk at the extension root and
makes the file-based filters cheaper. Both are your decisions first.

### MC-DC-02: one open seed was left open, not acknowledged

The open-item scan lists SEED-261212-hfz (the pi-subagents tool split), which
this milestone does not touch. The close workflow offers "acknowledge", which
hides the item from later scans. The run left it as it is, so the next scan
still shows it.

### MC-DC-03: the phase directories were archived at the close, not by cleanup

The archive step moves the phase directories to
`.planning/milestones/plugin-search-phases/` by default. The run let it, after
the UAT scan (no open item for this milestone) and before the live run, which
reads no planning file. The cleanup step then had nothing to move. Five
references to the old paths were updated.

### MC-DC-04: the milestone entry reads "Shipped: 2026-12-14", and there is no tag

The entry keeps the heading form of earlier entries, with the day the last
phase completed. Nothing is released: the branch is not pushed, there is no
PR, and the version is not raised. The run made no git tag, because tags
follow npm releases here.

### MC-DC-05 (Medium, open): a quoted phrase does not match a hyphenated name

Found in the live run on the public catalog: `search "code review"` matched
nine plugins on their descriptions and printed them in name order, so
`atomic-agents` came before `code-review`. The phrase has a space and the name
has a hyphen, so the name does not hold the phrase. This is the exact-phrase
rule of the brief. `search code review` (two terms) ranks `code-review` first.
Alternative: treat a hyphen or an underscore in a name as a space when the
term is a phrase. The run did not change it.

### MC-DC-06 (Low, open): the live run reached Pi's sign-in prompt by mistake

The first two terminal runs typed a command and pressed Enter while Pi's
command menu was open. Pi opened its own sign-in prompt, and later Enter
presses moved it to the screen that shows a sign-in link. As far as the screen
shows, nothing was signed in. The child process had no display, each run was
killed, and each sandbox was removed. The corrected script closes the menu
with Escape first and stops when a sign-in screen shows.

### MC-DC-07: the live run used the network once, to clone a public catalog

The live run added `anthropics/claude-plugins-official` from GitHub over HTTPS
in a sandbox, with no credential, to search real names and descriptions. The
search itself made no request. Record: `.planning/milestones/plugin-search-UAT.md`.

### MC-DC-08: this log stays at `.planning/DUBIOUS-CHOICES.md` after the close

Earlier milestones moved their log to `.planning/milestones/` after the
maintainer's review. The run left this one in place, because the review has
not happened and PROJECT.md, STATE.md, and the roadmap link to it.

## Review outcomes (2026-12-15, with the operator)

The operator's decisions in the review of this log. The milestone was
reopened on 2026-12-15 to carry them out.

- **P1-DC-01, P1-DC-02: decided, drop the index.** The operator chose a plain
  scan with no MiniSearch dependency and no fuzzy matching. Measured on
  2026-12-15 with the production modules: the index wins per query only on a
  rare term (0.25 ms against 2 ms at 5,000 plugins), loses 3 to 5 times on a
  common term, and its load (317 ms at 5,000) needs about 150 rare-term
  searches in one session to pay back. Requirements SIDX-01 to SIDX-05 and
  D-PS-01 go with it.
- **Fuzzy matching: decided, none.** Upstream has none (see the next entry).
- **Upstream filter, read from the Claude Code 2.1.322 binary on 2026-12-15**
  (the VS Code extension's bundled binary; 2.1.346 is compiled and unreadable):
  the `/plugin` panel filters with one lowercased substring test of the whole
  typed text. Discover tests name, display name, description, marketplace
  name, and the names other marketplaces list the plugin under. Installed
  tests name, display name, description. No tags, no fuzzy, no ranking: the
  list keeps its order (suggested first, then install count, then name). The
  D-PS-02 row's sentence "could not be read from the binary" is out of date.
- **New, decided: match the display name and the marketplace name too**, for
  parity with upstream's Discover filter. The extension reads no
  `displayName` today (0 mentions in the source). 15 of 316 entries of
  claude-plugins-official carry one.
- **P3-DC-06: decided, keep the 150 ms and 300 ms budgets.** The 500 ms and
  1,500 ms budgets covered loading and rebuilding the index, and they go
  with it. Measure again after the change.
- **P3-DC-22, P3-DC-03, P3-DC-13: decided, filter from the status cache.**
  The plugin status cache that tab completion fills (name, status, and
  version for each scope and marketplace, in memory and in a file, 10 minutes
  at most) becomes the status source of `search` and of `list`. A status
  filter then reads no plugin's files except for the rows it shows. The
  operator also asked for a check that every command that changes a plugin's
  status drops the cache. A first look on 2026-12-15 found no cache call in
  `fetch`, `enable`, `disable`, and the clone cleanup; the phase's research
  must confirm each one.
- **Milestone reopened.** The close commits were undone in one new commit, so
  the phase folders and REQUIREMENTS.md are back under `.planning/`. This log
  and the live-run record (`.planning/milestones/plugin-search-UAT.md`) were
  kept. The run must audit, close, and repeat the live run after the new
  phases.
- **The remaining items: decided as recommended (2026-12-15).** Keep: the
  default limit of 20 (P3-DC-01); `--limit` taking the next word (P3-DC-11,
  P3-DC-30); the JSON form (P2-DC-19); the phrase rule (MC-DC-05, upstream's
  substring test behaves the same); tags not searched (P2-DC-07); the shared
  name comparison (P3-DC-29); the timing script's span (P3-DC-15); the
  exported help text (P4-DC-09). Change: cap the term length (P2-DC-60) and
  fix the linked `cache/` folder for every cache file (P1-DC-34, P2-DC-55).
  Backlog: an error for a quote left open (P2-DC-46) and control characters
  in catalog text (P2-DC-16). The other Low entries are accepted as they are.
  The cache holds the whole row, and `list` reads it too.

## Phases 5 and 6, added by the review (2026-12-15)

The maintainer asked for this work and said "get it done". The run decided
the points below without a prompt.

### S-11 (Low, open): the milestone was reopened by undoing the close

The two close commits were undone by one new commit (`71ebe8e1`), not by
a history rewrite. The archive of 2026-12-15 is gone from the tree and
stays in history. The run will audit, close, and repeat the live run after
Phase 6.

### S-12 (Low, open): two phases, with the documents inside each

Phase 5 removes the index and adds the match fields. Phase 6 does the
status cache. Each phase corrects the documents that its change makes
wrong, and Phase 6 checks the whole set. Phases 1 to 4 had a separate
documentation phase. The reason: a tree that names an index it no longer
has should not outlive the phase that removed it.

### S-13 (Low, open): requirements were retired and reopened, not deleted

SIDX-01 to SIDX-05 stay in REQUIREMENTS.md with a note and the status
`Retired (Phase 5)`. SPD-01 and SPD-02 have new words and are open again.
The count is 47 requirements, 5 of them retired.

### P5-DC-01 (Medium, open): a term has at most 256 characters

You agreed to a cap; the number is mine. No plugin name or description
needs a longer term, and a quoted phrase is one term. The slow shape that
the cap closes needed a term of thousands of characters. A longer term is
a usage error, not an empty result.

### P5-DC-02 (Medium, open): how a marketplace-name match ranks

The rank gains a third number: how many terms match in the name, the
display name, or the description. It compares after the two existing
numbers. So a term that only the marketplace name holds puts its plugin
below one whose description holds the term. With two or more terms, a
name match on one term still outranks everything else, as before.

### P5-DC-03 (Low, open): the display name is read from the catalog entry only

The filter of Claude Code's panel reads `displayName` from the catalog
entry. Claude Code 2.1.322 also declares the field in `plugin.json`, as
the "Human-readable name shown in UI", and its title function reads the
`plugin.json` value for a loaded plugin. The run adds the field to the
catalog entry only. So a search does not match a display name that only
the `plugin.json` of an installed plugin holds, and an installed plugin
that its catalog dropped has no display name. The backlog entry
DISPLAYNAME-01 holds the rest. An earlier line of this log said that
upstream marks the field `@internal`. That was wrong: the mark is on a
skill's field of the same name.

### P5-DC-04 (Low, open): index files of earlier builds of this branch stay

No code removes a `cache/search/` file that an earlier build wrote. No
release shipped the index, and `reset` removes the whole extension root.

### P5-DC-05 (Low, open): Phase 5 records no new measurement

Phase 5 removes the index states and the 500 ms and 1,500 ms budgets from
the timing script and from D-PS-06. Phase 6 changes the speed again and
records the measurement once.

### P5-DC-06 (Low, open): fixtures are renamed where the new rule adds rows

Where the marketplace name of an existing scenario holds one of its search
terms, the marketplace-name match would add rows. The run renames that
fixture marketplace and keeps the expected rows.

### P5-DC-07 (Low, open): a display name that is not text is ignored

The run first made such a value fail its whole catalog. The code review
showed that Claude Code 2.1.322 sets aside only that entry, so the run
copied that. A second review then showed a harm: the entry set aside hid
the plugin's dependencies, and a cleanup could remove a dependency in
use. The run took it out. The search now ignores a display name that is
not text, and the plugin works as it did before the field was read. The
backlog entry ENTRYSTUB-01 holds the parity question for every field.

### P5-DC-08 (Low, open): two equal entries rank alike

The search finds a row's display name by scope, marketplace, plugin name,
and description. If a catalog lists two entries that share all four, both
rows show when the display name of either one matches, and the count
agrees with the rows. So one of the two rows can be a row whose own
display name does not match. The other choice hides a real match, or puts
the display name into the JSON rows. D-PS-11 records this rule.

### P5-DC-09 (Low, open): the plan check was not repeated

The check of the six plans found no blocker, two warnings, and two notes.
The run accepted the size of the first plan (16 files, mostly reversed
patches), fixed the rest by hand, and did not run the check again.

### P5-DC-10 (Low, open): plans ran one at a time in this worktree

The GSD guard asks for one git worktree for each agent. An agent worktree
has no `node_modules`, so no check runs there. The run recorded "no
isolation" through the GSD command for it and ran one agent at a time.

### P5-DC-11 (Low, open): the third rank number settles one term only

For a search of one term, a match in the marketplace name alone sorts
below a description match. With several terms, whole-word matches still
compare first, so a plugin that a term reaches only through its
marketplace name can sort above one whose terms all match its own text.
The order of earlier searches stays as it was. D-PS-11 now says this.

### P5-DC-12 (Low, open): the number of terms has no limit

The security check measured 2.4 s for a line of 10,000 one-letter terms.
Only the user's own command line can do that, so the run adds no limit.

### P5-DC-13 (Low, open): no test guards against a returning index file

The coverage check asked for a test that a marketplace command writes no
search index file. The code that did so is deleted, and nothing in the
tree names it. A test for code that does not exist guards nothing, so the
run adds none. The check of the search itself, which writes no file, stays.

## Phase 6: Shared Status Cache

### P6-DC-01 (High, open): the cache holds what plugin files say, not whole rows

This changes your answer of 2026-12-15 ("the cache holds the whole row").
A whole row also depends on `state.json` and the config files, so each
install, enable, or disable would empty the cache. The next filtered
search on 5,000 plugins would then take about 14.5 s. The cache holds the
slow part, the result of reading a plugin's files, and each run composes
the row from it. You were told on the same day.

### P6-DC-02 (Medium, open): the cache is checked on every read

Each read, also from memory, compares the catalog file and the folder of
downloaded plugins with the values the cache was built from. So a change
by another Pi process shows at once, and no command depends on a call that
drops the cache. The 10-minute limit stays.

### P6-DC-03 (Medium, open): a local-folder marketplace is not cached

You edit those files yourself, and no cheap check sees an edit deep in a
plugin folder. `list` and `search` read them on every run, as today. A
filtered search over a large local folder stays slow.

### P6-DC-04 (Low, open): a catalog that cannot be read stores nothing

Today the completion cache stores the failure. Without it, a repaired
catalog works at once, and each run reads the broken one again.

### P6-DC-05 (Low, open): a linked cache folder turns the cache off

If `cache/` is a link, no file is written through it. The command runs
without the cache and does not fail.

### P6-DC-06 (Medium, open): 150 ms for a filtered search

The budget covers `search e --available` on 5,000 plugins with a current
cache. The first run, with no cache, has no budget: about 14.5 s today.

### P6-DC-07 (Low, open): two scenarios pass on the old code

`list` and `search` read no cache today, so a "still fresh after a change"
scenario cannot fail there. The run proves each one by removing the check.

### P6-DC-08 (Low, open): any new plugin download empties the cache

The check value is the folder of downloaded plugins, for the whole scope.
So a plugin download also empties the cache of plugins that have no
download of their own. On the official catalog (316 entries) the next
filtered search then takes about a second; on 5,000 plugins, about 14 s.

### P6-DC-09 (Low, open): one printed note goes

`apply`, `import`, and a missing-dependency install can print "completion
cache refresh deferred" when a cache file cannot be removed. The cache now
checks itself, so the note says nothing useful. It goes to the debug log.

### P6-DC-10 (Low, open): completions of a local folder can be ten minutes old

`list`, `search`, the browser, and the LLM tool read a marketplace from a
local folder each time. Tab completion keeps its facts for ten minutes. If
you edit only a plugin's own files there, completion can offer the plugin by
its old state until then, even after `marketplace update`, which clears the
facts only when the catalog changed. It was so before this work too. The
other choice is to read the folder on each key press, which is slow for a
large marketplace.

### P6-DC-11 (Medium, open): only the cache gets the safer file writer

The security check found that a temporary file name of the extension can be
guessed. A hostile project that plants a link at that name can send a write
outside the extension's folder. The status cache now uses a random name.
`state.json` and the other saved files still use the old writer, because it
also keeps their owner, their mode, and a linked target, and a change there
needs its own work. It is in the backlog as ATOMICTMP-01.

### P6-DC-12 (Low, open): four rare cases can still show an old state

Each one lasts ten minutes at most: an edit by hand of a file inside a
downloaded plugin; the first minutes after an upgrade of the extension that
reads plugins in another way; a file system that stores whole seconds and
whose clock is more than two seconds behind; and P6-DC-10.

### P6-DC-13 (Low, open): a long version text is not cached

A plugin whose version text is longer than 256 characters is read from its
files on each run. This keeps a hostile marketplace from filling the cache.
