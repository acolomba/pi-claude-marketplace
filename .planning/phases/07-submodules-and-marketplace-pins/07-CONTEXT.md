# Phase 7: Submodules and Marketplace Pins - Context

**Gathered:** 2026-11-29
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase ports Claude Code's submodule and SHA-pin behavior to Pi's system-git transport:

- **SG-SUB-01:** a git-source plugin whose repository has submodules gets them, shallowly, and a submodule cannot run code or write outside its clone root.
- **SG-SUB-02:** a marketplace clone fetches only the submodules that hold plugin files, as Claude Code 2.1.295 and later do.
- **SG-PIN-01:** a marketplace source pinned to a SHA ref adds and updates through upstream's SHA path and ends at the pinned commit.

All three ship in this milestone (Q21, maintainer 2026-11-29, confirming the 2026-11-22 choice).

Upstream evidence is in `07-UPSTREAM-ANALYSIS.md` (Claude Code 2.1.332 binary, docs, CHANGELOG). It corrects `.planning/research/FEATURES.md` E-SG-06 and E-SG-07: both feature flags, `tengu_tender_raven` (the SHA marketplace path) and `tengu_tidal_kestrel` (the submodule commit check), are **on by default**. They are read as `he(flag, {safe: true})`, and only Anthropic's server payload can turn them off. No user setting changes them.

This phase adds no new transport and changes no retry rule (D-SG-18, D-SG-22) and no failure wording beyond what new failure kinds need (D-SG-31..35 apply to every new git failure).

</domain>

<decisions>
## Implementation Decisions

### Plugin submodules (SG-SUB-01)

- **D-SG-36 (maintainer, 2026-11-29): keep the mirror and update submodules locally.** Upstream keeps no plugin mirror: every install, update, and reinstall is a fresh `clone --depth 1 --recurse-submodules --shallow-submodules`. Pi keeps its mirror plus per-commit copy (`orchestrators/plugin/clone-cache.ts`). For a repository with a `.gitmodules` file:
  - The mirror clone and its refresh fetch the submodules shallowly, as upstream's clone does (`--recurse-submodules --shallow-submodules`).
  - After the per-commit copy is checked out, Pi runs `git submodule update --init --recursive` in the copy against the mirror's own submodule clones, so a warm cache stays offline (NFR-5).
  - When the mirror lacks a submodule commit the copy needs, Pi falls back to fetching it over the network, inside commands NFR-5 already lets reach the network (install, update, reinstall, enable, import, apply on a cache miss). This needs an NFR-5 amendment recorded with this decision.
  - This is a recorded divergence from upstream's fresh-clone model. The user-visible result must match upstream: the plugin's submodules are present at their recorded commits.
  - **Reversibility:** costly. Undoing it means moving submodule repositories to the fresh-clone model and dropping the mirror's submodule store.
- **Repositories without `.gitmodules`** keep today's mirror behavior unchanged.
- **SHA-pinned plugins (`sha` in the entry) get no submodules**, as upstream (A2): upstream's SHA path runs no `submodule update` after `checkout <sha>`. Port upstream's repair-path rule too: a re-fetch of a missing plugin at its installed commit whose copy has a `.gitmodules` file is thrown away, and the plugin is fetched as the marketplace lists it, with upstream's warning reworded per D-SG-33.
- **git-subdir sources never get submodules**, as upstream.
- **D-SG-37 (maintainer, 2026-11-29): port `directoryPin`.** A plugin whose id ends in `@anthropic-plugin-directory` and whose entry lists a non-empty `sha` clones with `--no-recurse-submodules`, and every in-checkout command carries `-c submodule.recurse=false` (A4). Every other marketplace gets submodules.
- **Submodule commit check (`o9e`), always on.** After every plugin materialization that fetched submodules, and after the marketplace submodule step, walk the gitlinks recursively and refuse:
  - a submodule path that is, or sits under, a symlink or a file;
  - a path that holds files but has no `.git` entry;
  - a submodule whose `HEAD` differs from the commit its parent records.

  An empty or missing submodule directory is skipped. Messages follow D-SG-33 (reworded, never verbatim), and each refusal is a typed failure kind with a reason from the closed D-PL7-01 set.

### Submodule hardening

- **D-SG-38 (maintainer, 2026-11-29): match upstream's submodule settings.**
  - Submodule commands carry upstream's settings: `core.hooksPath=/dev/null`, `core.fsmonitor=`, the ssh BatchMode command, `protocol.{ext,fd,git,ftp,ftps}.allow=never`, `init.defaultRefFormat=files`, `core.longpaths=true`, `GIT_LFS_SKIP_SMUDGE=1`, and the ceiling directories (C).
  - Port upstream's `GIT_ALLOW_PROTOCOL` handling: remove it from git's environment and turn it into `-c protocol.X.allow=never` pairs.
  - Pi adds no `protocol.file.allow=never` override: git's own default already refuses `file://` submodules.
  - Pi does not pre-validate `.gitmodules` URLs.
- **Containment (NFR-10):** after each submodule update, every submodule path must resolve inside the owning clone root (`assertPathInside`), in addition to the `o9e` walk. Nothing from a refused submodule is used.
- **Pi's global `-c submodule.recurse=false`** (`platform/git-process.ts`) stays on every command (see the follow-up decisions: research showed it blocks nothing).
- **No git version floor in code** (upstream has none, and distro builds backport fixes, so a version check misjudges them). The README gets a note naming the submodule CVE fix versions, after the research re-checks the November 2026 advisories.

### Marketplace submodules (SG-SUB-02)

- **D-SG-39: port upstream's selective rule exactly** (B2), rather than fetching every submodule.
  - **What is fetched:** only submodules recorded in both `.gitmodules` and the index. A submodule is selected when it contains a `./` plugin path from `marketplace.json`, when a plugin path contains it, or when a tracked symlink points into it.
  - **A root plugin (`"."`)** gets all submodules or none, by upstream's checks.
  - **The command:** `submodule update --init --recursive --depth 1 -- <paths>` with literal pathspecs. The "all" case uses `-c submodule.active=.` and passes no paths.
  - **Sparse marketplaces** fetch no submodules.
  - **Failure:** a failed submodule step fails the add, and an update keeps the old checkout (D-SG-10, D-SG-26). Nothing continues with a warning.
  - **Update:** the selection runs again on every re-clone and swap.

### SHA-ref marketplace path (SG-PIN-01)

- **D-SG-40: port the SHA-ref marketplace path, always on.** Upstream's gate is on by default and no user can turn it off, so Pi has no flag. The sequence (D):
  1. Clone with full history, `--filter=blob:none` where the protocol supports it, `--no-recurse-submodules --no-checkout --origin origin`.
  2. Fetch `+refs/heads/*` and `+refs/tags/*` into `refs/marketplace-pin/*`.
  3. Check that a branch or tag contains the commit.
  4. Run `update-ref --no-deref HEAD <sha>` and confirm it.
  5. Run `read-tree -u --reset HEAD`, then the D-SG-39 submodule step.
- **Update:** a SHA equal to the checkout's HEAD is current, with no network. A changed SHA re-clones.
- **Refusals:**
  - a commit no branch or tag contains;
  - a value git does not read as a commit id;
  - an uppercase SHA (already refused);
  - a SHA ref on a reserved marketplace name, with no anthropics exception.

  Messages follow D-SG-33.
- **Full-history download** on this path stays, as upstream: the containment check needs the commit history.
- New git subcommands (`submodule`, `ls-files`, `grep`, `read-tree`, `update-ref`, `for-each-ref`) each get an operand rule in `platform/git-process.ts`, as every subcommand does (D-SG-01).

### Follow-up decisions after research (2026-11-29)

- **Reason for refused submodule URLs and `update-ref` failures (maintainer):** a `protocol-refused` git failure (a submodule URL git refuses, such as `file://` or `ext::`) and an `update-ref` failure on the SHA marketplace path read `{unsupported source}` on every surface: add, install, update, reinstall, enable, apply, import, and autoupdate. These failures had no reason before, so no existing row changes. A standalone `marketplace add` must render its row instead of rethrowing.
- **Reserved-name SHA refusal wording (maintainer):** keep upstream's sentence word for word, as MKT-01 does for the existing reserved-name refusal. This is the one exception to D-SG-33's rewording.
- **`submodule.recurse=false` stays on every command (research, 07-RESEARCH.md):** it does not block `clone --recurse-submodules --shallow-submodules` or `submodule update --recursive` on git 2.43. This replaces the earlier bullet's premise that it had to be dropped.
- **Claude's calls (logged in the decisions record):**
  - Per-commit copies that carry submodules get a distinct copy key, and `clone-gc.ts`'s `PER_COMMIT_KEY` widens to match, so a submodule copy and a pinned or git-subdir copy of the same commit never collide.
  - Upstream's repair-path discard has no Pi call site: Pi changes nothing at load (APL-D1), and its own missing-copy repair already re-materializes through the clone cache. Recorded, not ported.
  - The D-SG-09 tag copy of a marketplace gets the same D-SG-39 submodule step as any marketplace checkout, and the lazy-fetch fix below.
  - `GIT_NO_LAZY_FETCH=1` is lifted only for the `read-tree` (and checkout) steps of a `--filter=blob:none` clone, on the network lane, so the SHA path works against a filtering server; the test host turns on `uploadpack.allowFilter` so scenarios exercise it.
  - `for-each-ref --contains` exit 129 is allowed on that request and reads as the "no branch or tag contains the commit" refusal, not `git-too-old`.
  - The README submodule-security note lands in this phase, without the unverified November 2026 advisory line; an open window records that line for Phase 8 or the PR.

### Claude's Discretion

- The module layout for the selection rule and the commit check, the mirror's submodule store layout, the order of the new subcommands' operand rules, and the test layout.
- The reason tokens for the new failure kinds, from the closed D-PL7-01 set (no new token unless research shows none fits; then ask).
- The managed-marketplace `heldBy` branch-following form (Pi has no managed settings): port only the plain containment form.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Upstream evidence
- `.planning/phases/07-submodules-and-marketplace-pins/07-UPSTREAM-ANALYSIS.md` — Claude Code 2.1.332 binary evidence for A (plugin clones), B (marketplace selection), C (hardening), D (SHA-ref path), E (Pi today), F (security), G (gray areas).
- `.planning/research/FEATURES.md` E-SG-06, E-SG-07 — earlier research. Its flag readings are corrected by the analysis above.
- `.planning/research/PITFALLS.md` — submodule and CVE notes.

### Scope and requirements
- `.planning/ROADMAP.md` Phase 7 — goal and success criteria.
- `.planning/REQUIREMENTS.md` — SG-SUB-01, SG-SUB-02, SG-PIN-01.
- `.planning/PROJECT.md` — NFR-5 (network, amended by D-SG-36), NFR-10 (containment), D-SG-01 (system git, operand rules), D-SG-10 and D-SG-26 (re-clone and swap, KEEP), D-SG-31..35 (failure messages), D-PL7-01 (reason set).

### Writing
- `.agents/skills/simple-english/SKILL.md` and `.agents/skills/humanizer/SKILL.md` — remedy and warning wording (D-SG-33).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `platform/git.ts:420-445`: every clone passes `--no-recurse-submodules`. The module has no submodule subcommand.
- `orchestrators/plugin/clone-cache.ts:179-215`: the plugin SHA path already matches upstream. `:334-400` is the mirror plus per-commit copy, which D-SG-36 extends.
- `orchestrators/marketplace/add.ts:1018-1035` and `clone-swap.ts:467-480`: the marketplace clone and swap, where the D-SG-39 step goes.
- `orchestrators/marketplace/add.ts:762-880`: SHA ref handling. Uppercase is refused, a lowercase SHA goes to `--branch=<sha>` and fails. `clone-swap.ts:388` already compares a SHA ref with HEAD for freshness.
- `shared/path-safety.ts` `assertPathInside`: NFR-10 containment.
- `features/lib/` git host stand-in and the ssh stand-in: the harness for hermetic submodule scenarios (no real remote host, no real ssh).

### Established Patterns
- Every git subcommand has an operand rule and runs through `platform/git-process.ts`'s local or network lane (D-SG-01).
- Failures are typed `GitCommandError` kinds whose reason comes from the closed set (D-PL7-01) and whose cause line follows D-SG-31..35.

### Integration Points
- The plugin install, update, reinstall, enable, import, and apply paths all materialize through `clone-cache.ts`.
- Marketplace add, update, and the background autoupdate pass all clone through `add.ts` and `clone-swap.ts`.

</code_context>

<specifics>
## Specific Ideas

- The maintainer wants the mirror and its offline warm cache kept even for submodule repositories (D-SG-36).

</specifics>

<deferred>
## Deferred Ideas

None.

</deferred>
