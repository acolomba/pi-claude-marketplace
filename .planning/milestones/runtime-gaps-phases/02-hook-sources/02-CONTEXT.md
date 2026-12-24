# Phase 2: Hook Sources - Context

**Gathered:** 2026-12-14
**Status:** Ready for planning

<domain>
## Phase Boundary

A plugin's hooks come from every source that Claude Code 2.1.346 reads:

- `hooks/hooks.json`, the standard file;
- the `hooks` field of `plugin.json`: a path, an inline object, or an array of either;
- the inline `hooks` object of the marketplace entry.

One pure composer builds one composed value from these sources, in Claude Code's order. Install, update, reinstall, enable, `info`, and `list` all read that value, so they agree on which hooks a plugin has. The staged copy holds the composed, supported subset, and a load reads only the staged copy, as today.

Out of this phase:

- The heal for a plugin that an earlier release installed without these hooks (HSRC-06, Phase 17).
- Hooks in skill frontmatter (Phase 10). That phase reuses the value parser of this phase.
- Any new handler type or event.
- Any change to what the bridge does when a hook runs.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision below that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md` for the maintainer's review.

### Upstream evidence

- `02-UPSTREAM-PROBE.md` in this directory holds the probe of Claude Code 2.1.346 for this phase: the merge rules, each error text, and the state of the plugin in each case. The planner and the researcher read it first. It answers the open point of the roadmap: an entry's event replaces the composed matchers of that event at run time.
- One plan task copies it to `docs/research/claude-hook-sources.md` as the evidence file that the code and the documents cite, with the Claude Code version and the date.
- Section 9 of that file is a second probe, run after the research: an empty component value starts the `strict: false` conflict; an entry `strict` of another type sets the entry aside; Claude Code follows a symbolic link in a hooks path; two spellings of one file load once.
- Not found upstream: the run-time order of the merged groups (handlers run in parallel), and the value shape of `syntaxHighlighting` that starts the `strict: false` conflict. No scenario pins either.

### The composed value

- For each event, the matcher groups of `hooks/hooks.json` come first. Then come the groups of each element of the `plugin.json` `hooks` field, in the order the manifest declares them. A path element gives the groups of its file, and an inline element gives its own groups. This order is the routing order (D-CF5-09).
- Nothing removes a duplicate handler at compose time. The run-time dedupe (D-CF5-10) stays as it is.
- A manifest path that resolves to `hooks/hooks.json` is skipped with one debug line, and the plugin stays installable (D-CF5-27 holds). "Resolves" means the path that `path.resolve` gives: `./hooks/hooks.json`, `hooks/hooks.json`, and `./hooks/../hooks/hooks.json` are one file. A path with a symbolic link in it is refused (see A source that is refused).
- Any other file that the manifest names twice (the same text or another spelling that `path.resolve` folds) loads once. The plugin stays installable, and a debug line records the fact with Claude Code's text. It gets no `info` note: the notes of an installable plugin do not reach `info` today, and this case adds no channel.
- With a `plugin.json` present, the entry's inline `hooks` object overrides the composed value per event. For each event key of the entry, the entry's groups replace the groups of every other source, `hooks/hooks.json` included. An empty array clears the event. An event the entry does not name keeps the groups of every other source. An entry `{}` changes nothing.
- With no `plugin.json`, the entry is the manifest. When its inline `hooks` object has at least one event key, the entry's hooks are the plugin's hooks, and the hooks of `hooks/hooks.json` are left out. `hooks/hooks.json` is still read and checked, so a broken one still counts. When the entry has no `hooks`, or `hooks: {}`, the hooks of `hooks/hooks.json` are the plugin's hooks.
- An inline object, in `plugin.json` or in the entry, is a bare event map. It is never unwrapped. A `hooks` key in it is read as an event name: with an array value it drops as an unknown event, and with an object value it fails the hook schema, so the source is malformed (see A source that is refused). A file that a manifest path names must hold the `hooks` wrapper.
- A named file may hold `description` and `modules` beside `hooks`, as the standard file may today. A hooks module in any source keeps the meaning it has today (`declaresHookModule`).

### A source that is refused

- **The entry's path or array form** (with or without a `plugin.json`): the plugin is `partially-available` with `{unsupported hooks}`, as today, and `--partial` installs it with the hooks of its other sources. Claude Code's text is the note that `info` shows: `hooks: the file-path and array forms are not yet supported in a marketplace entry. Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), or inline them here as an object mapping hook event names to matcher arrays.` This is the one case that D-CF5-20 still covers. Claude Code calls these forms "not yet supported" and loads the rest of the plugin.
- **A malformed source** makes the plugin `unavailable`, as a malformed `hooks/hooks.json` does today, and the note holds Claude Code's text for the case. The cases: a named file that is missing; a named file that is not valid JSON; a named file that lacks the `hooks` wrapper (``hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both``); a named file that is not an object; an inline object or a file that fails the hook schema; a path that is absolute or leaves the plugin root (`Path escapes plugin directory: <path> (hooks)`); a path with a symbolic link in any segment, even one that points inside the plugin root, because `assertPathInside` refuses every link (D-14, NFR-10). Claude Code follows such a link, and for a directory marketplace its boundary is the marketplace directory (`02-UPSTREAM-PROBE.md`, section 9): a recorded divergence (BACKLOG `HOOKSRCSYMLINK-01`). This follows the project's rule that corrupt data refuses the command. Claude Code keeps such a plugin `partly loaded` and runs the hooks of its other sources: a recorded divergence (D-RG2-02).
- **A path form.** A manifest path goes through `resolveContainedComponentPath`, the rule of every other component path: relative and inside the plugin root. A relative path with no `./` prefix is accepted, as for the other components, though Claude Code refuses it at install. The decision row records this.
- **The `strict: false` conflict.** With a `plugin.json` present and `strict: false` in the entry, an entry that declares any of `hooks`, `commands`, `agents`, `skills`, `outputStyles`, or `themes` makes the plugin `unavailable`. No component of it installs, and no hook of any source runs. The note is Claude Code's text: `Plugin <name> has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.` The row reason is an existing member of the closed set (see Claude's Discretion). An entry declares a component when it holds the key, whatever the value: the probe shows that `"hooks": {}`, `"skills": []`, `"commands": []`, and `"agents": []` each start the conflict. `mcpServers`, `lspServers`, `userConfig`, and `workflows` in the entry start no conflict. `syntaxHighlighting` starts none here, because the probe found no value that starts one upstream. With no `plugin.json`, `strict` changes nothing. This amends the rule that `strict` is validated and never read (the comment in `domain/manifest.ts`, MM-5). The `strict` that counts is the entry's own field. The schema validates only the marketplace's top-level `strict`, which stays validated and unread. The resolver reads the entry's `strict` with a narrow check and does not add it to `PLUGIN_ENTRY_SCHEMA`, so an entry whose `strict` has another type does not make the whole `marketplace.json` invalid. Such a value is ignored, as today. Claude Code sets that one entry aside and refuses its install (BACKLOG `ENTRYSTRICTTYPE-01`); this phase does not change that.
- No hook of a refused source ever reaches the staged copy.

### One reader

- A new pure module in `domain/` composes the sources: it takes the plugin root, the entry, and the manifest, with injected reads, as `domain/hooks-resolution.ts` does. It returns the composed value, the dropped and mismatched hooks, the notes, and whether any source failed.
- `parseHooksConfig` splits into a value parser (`parseHooksValue`, for an object that is already parsed) and the text wrapper that exists today. The value parser knows whether its input is a file body or an inline event map. Phase 10 reuses it.
- `resolveStrict` is the one resolver (`list` calls it too), and `resolveHooks` has one call site. The resolver and the readers of install, update, reinstall, enable, and `info` all take the composed value. No reader joins `pluginRoot` and `hooksConfigPath` to read `hooks/hooks.json` itself any more. `declaresUnloadedHooks` and `elementDeclaresOtherHooks` go away. `hooksConfigPath` becomes a signal that the plugin has hooks, or goes away.
- The readers that fill the router after the state commit (install, enable, and update's `refreshHooksCacheAfterUpdate`) read the staged copy, not the source files.
- The staged file keeps its shape, and the installation record gets no new field, so `STATE_SCHEMA_VERSION` does not change (GEN-01). The planner confirms this against `PERSISTED_HOOK_ENTRY_SCHEMA` before any plan adds a field. A plan that needs a new persisted field stops and reports it.
- Every file that a path names goes through the containment check at resolve time, and through the symlink walk of `bridges/hooks/stage.ts` at stage time (NFR-10). The walk covers each named file, not only `<pluginRoot>/hooks/`.
- Reasons agree across the resolver, `list`, `info`, install, update, and autoupdate. The plan names each classifier that maps a resolver note to a row reason (`shared/probe-classifiers.ts`, `orchestrators/plugin/install.messaging.ts`) and covers it with a test.

### What the user sees

- A plugin whose `plugin.json` declares `hooks` installs without `--partial` and without `{unsupported hooks}` for that field. Its hooks run.
- Claude Code's sentence for a refused source reaches the user as an `info` `note:` line: for a malformed source, for the `strict: false` conflict, and for the entry's path or array form. A resolver note never reaches `info` or a row, so the resolver arm carries the text in a typed field that is never saved, as Phase 1's `hookTypeMismatches` does. Rows carry the reason token only. Each new note is a state in `docs/output-catalog.md`.
- `info` shows one `hooks:` line with the events of the composed value, as today. A plugin whose hooks all drop or mismatch still gets its hooks line from the composed value, whatever source holds them. It names no source, as `claude plugin details` names none. HSRC-05's "the hooks of every source" means that the composed set holds them all.
- An installed row still takes its component lines from the installation record (RMV-04).
- `list` shows the same state and reasons as `info` and install.
- Cucumber scenarios, each proven to fail without the change, cover at least: a manifest path, an inline object, and an array of both; the order of the groups of one event (`hooks/hooks.json` first, then the manifest in order); the standard file named by the manifest and loaded once; a named file without the wrapper; a path that leaves the plugin root; a named file that is a symbolic link; an entry that replaces one event, `hooks/hooks.json` included, and keeps another; an entry with no `plugin.json`; the entry's path form with and without `--partial`; the `strict: false` conflict; and one plugin for which install, update, reinstall, enable, and `info` report the same hooks. Each scenario pins what `02-UPSTREAM-PROBE.md` verified, and nothing that it lists as not found.

### Documents and records

- `docs/hooks-compatibility.md`: the three sources, the order, the override by the entry, and each refused case with its state.
- `docs/output-catalog.md`: every new or changed `info` note and row.
- `.planning/PROJECT.md`: the decision rows below, with the amended decisions named on their rows (D-CF5-20, MM-5).
- `.planning/BACKLOG.md`: HOOKMERGE-01 closed, with what stays open. Four new entries. `HOOKSRCSYMLINK-01`: Claude Code follows a symbolic link in a hooks path, and this project refuses it. `ENTRYSTRICTTYPE-01`: Claude Code sets aside an entry whose `strict` is not a boolean and refuses its install, and this project ignores the value. `HOOKSRCLENIENT-01`: Claude Code keeps a plugin `partly loaded` when one hook source is malformed, and ignores one bad entry of an inline object, where this project refuses the plugin. `HOOKBAREFILE-01`: Claude Code refuses a `hooks/hooks.json` that is a bare event map, and this project still accepts it.
- The codebase maps (`.planning/codebase/ARCHITECTURE.md` and its siblings) follow the new module.

### Decisions with an ID

The sections above hold the detail. All three are settled autonomously and wait for the maintainer's review.

- **D-RG2-01:** A plugin's hooks are the composed value of `hooks/hooks.json`, the `plugin.json` `hooks` field, and the entry's inline `hooks`, in Claude Code's order. It amends D-CF5-20, which now covers only the entry's path and array forms. D-CF5-27 holds.
- **D-RG2-02:** A malformed hook source makes the plugin `unavailable`, where Claude Code loads the other sources. A hooks path with a symbolic link in it counts as malformed (D-14), where Claude Code follows the link. A manifest path follows the component path rule, so a relative path with no `./` prefix is accepted. A bare event map is still accepted in `hooks/hooks.json` and refused in a file that a path names.
- **D-RG2-03:** `strict: false` in an entry beside a `plugin.json` makes the plugin `unavailable` when the entry declares `hooks`, `commands`, `agents`, `skills`, `outputStyles`, or `themes`. It amends MM-5.

### Decided autonomously

- [Compose] Q: "Where does the composer live?" → Selected: "A new pure module in domain/, with injected reads" — one module, and the resolver is its only caller in the domain layer.
- [Compose] Q: "How does the parser take an inline object?" → Selected: "parseHooksConfig splits into a value parser and the text wrapper of today" — the wrapper keeps every caller of today working.
- [Compose] Q: "Are duplicate handlers removed when the sources merge?" → Selected: "No. The run-time dedupe stays the only one" — Claude Code removes none at load, and the run-time rule is unchanged.
- [Compose] Q: "How is 'the same file' decided?" → Selected: "By the path that resolveContainedComponentPath returns, which is path.resolve of the text" — it is what namesConventionFile does today. Amended after research: that path is lexical, and a symbolic link is refused, not followed.
- [Readers] Q: "From which file do install and enable fill the router after the state commit?" → Selected: "From the staged copy" — the staged copy is the composed subset, and the load already reads it.
- [Readers] Q: "Does the installation record get a field for the sources?" → Selected: "No" — a new field raises the generation, and nothing needs it.
- [Display] Q: "Does info name the source of a hook?" → Selected: "No. One hooks line with the events of the composed value" — Claude Code names no source, and a later phase can add a line in one place.
- [Records] Q: "Where is the evidence file?" → Selected: "docs/research/claude-hook-sources.md" — a file move.

### Claude's Discretion

- The names of the new module, its types, and its functions, and how the code splits into files, within the fallow zones and the complexity gates.
- Which existing member of the closed reason set the `strict: false` conflict row and each malformed source row carry. Add no new member unless no existing one fits. The planner states the choice and why. The research recommends `unsupported hooks` for a malformed source (through the existing `malformed hooks.json:` note prefix) and `invalid manifest` for the conflict, with the conflict arm ahead of every substring arm in both classifiers.
- The exact text of each note, within the grammar of `docs/output-catalog.md`, with Claude Code's sentence kept word for word where this file quotes one.
- Whether `hooksConfigPath` stays as a signal or is replaced, as long as no reader reads the standard file through it.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets

- `domain/hooks-resolution.ts`: `resolveHooks` reads only `hooks/hooks.json`. `hooksFieldPaths` and `referencedFilesDeclareModule` already walk the entry and manifest `hooks` fields for a hooks module, each file once. `namesConventionFile` already decides "the same file" through `resolveContainedComponentPath`.
- `domain/component-paths.ts`: `resolveContainedComponentPath` refuses an absolute path and a path that leaves the plugin root (`cause: "absolute" | "escape"`). It returns the `path.resolve` path, and it refuses a symbolic link in any segment (`assertPathInside`, D-14).
- `domain/components/hooks.ts`: `parseHooksConfig(raw, ctx, compileIf, options)` parses text, unwraps the plugin wrapper (`hooksCandidate`, `isModuleWrapper`), checks the schema, and calls `partitionHooks`, which gives `supported`, `dropped`, and `mismatched`.
- `bridges/hooks/stage.ts`: `writeHookConfig` writes the staged copy and walks `<pluginRoot>/hooks/` for symlinks that escape (`assertNoSymlinkEscapeInHooksSubtree`).
- `domain/components/plugin.ts`: the manifest schema holds `hooks: Type.Optional(Type.Unknown())`. `domain/manifest.ts` validates the marketplace's top-level `strict` and never reads it. `PLUGIN_ENTRY_SCHEMA` has no `strict`; an entry's `strict` passes through as an unknown property.

### Established Patterns

- A structural failure returns `true` from `resolveHooks` with a note (`malformed hooks.json: ...`), and the plugin is `unavailable`. `shared/probe-classifiers.ts` and `orchestrators/plugin/install.messaging.ts` map the note prefix to the row reason.
- A hook that this extension cannot run goes to `dropped` and makes the plugin `partially-available` with `{unsupported hooks}`. A hook that Claude Code never runs on its event goes to `mismatched` and keeps the plugin installable (D-RG1-02).
- The domain layer is pure: reads are injected (`statKind`, `readFileText`).
- A closed set (the reasons, the output catalog) has architecture tests that pin its size. Phase 1 added one reason and had to move those pins.

### Integration Points

- The readers that join `pluginRoot` and `hooksConfigPath` today: `orchestrators/plugin/install-outcome.ts` (`hooksPhase`), `update-swap.ts` (`commitUpdateHooks`), `enable-disable.ts` (two sites), `install-flow-ledger.ts` (`hydrateInstalledHooks`), `install-cascade.ts`, `install-flow-results.ts`, and `info.ts` (`readHookSummaryEntries`, `readLenientHooksFile`).
- `bridges/hooks/event-router.ts` parses the staged copy at two sites. They do not change.
- `domain/plugin-resolver.ts` calls `resolveHooks` at one site. There is no loose resolver: `list` calls `resolveStrict`.
- `update-swap.ts` (`refreshHooksCacheAfterUpdate`) is a third site that fills the router from the source file.
- `02-RESEARCH.md` maps all 16 reader sites (R1 to R16) with file and line. Where it and this file differ about the code as it is today, the research is right.
- The cucumber harness builds plugins and marketplaces under `features/lib/`. This phase needs a fixture form for a `plugin.json` `hooks` field, for an entry with inline `hooks`, for an entry with no `plugin.json`, and for `strict: false`.

</code_context>

<specifics>
## Specific Ideas

- Keep Claude Code's sentences word for word in the notes. A user who knows the upstream text finds it here.
- The override by the entry replaces the event in the whole composed value, `hooks/hooks.json` included. HSRC-03 was reworded on 2026-12-14 to say so, and HSRC-04 to say that the conflict needs no component in `plugin.json`.
- Do not report a project rule as "cannot". The refusal of a malformed source is a project decision (D-RG2-02), not a Pi gap.
- Propose no change to Pi itself (D-RG-02).

</specifics>

<deferred>
## Deferred Ideas

- The heal for plugins that an earlier release installed with `--partial` and without these hooks (HSRC-06, Phase 17). This phase writes no advice about it.
- A plugin that stays usable when one hook source is malformed, and an inline object whose bad entry alone is ignored, as in Claude Code (BACKLOG `HOOKSRCLENIENT-01`).
- The refusal of a bare event map in `hooks/hooks.json` (BACKLOG `HOOKBAREFILE-01`).
- The refusal of a manifest path with no `./` prefix, for hooks and for the other component paths.
- A line in `info` that names the source of each hook.
- A hooks path that is a symbolic link, followed as Claude Code follows it (BACKLOG `HOOKSRCSYMLINK-01`). It would relax D-14 for one component kind, so it needs the maintainer.
- The refusal of an entry whose `strict` is not a boolean (BACKLOG `ENTRYSTRICTTYPE-01`).

</deferred>
