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
