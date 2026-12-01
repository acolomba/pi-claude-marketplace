# Phase 7: Submodules and Marketplace Pins - Research

**Researched:** 2026-11-29
**Domain:** system git submodules (plugin mirror plus per-commit copy, selective marketplace step), SHA-ref marketplace clone, git hardening and operand rules, cucumber git-host fixtures
**Confidence:** HIGH for the git mechanics (each was run on git 2.43.0 under Pi's hardened argv against the cucumber HTTPS host), HIGH for the upstream port (2.1.332 source read this session), LOW for the November 2026 CVE batch (no primary source was reachable)

## Summary

This research builds on `07-UPSTREAM-ANALYSIS.md` and does not redo it. It settles what that analysis left open for planning: how D-SG-36 works on real git, which Pi hardening rules help or get in the way, how the selective rule (D-SG-39) and the SHA path (D-SG-40) map onto Pi's modules, which typed failures and reasons the new refusals take, and how the cucumber host can serve submodule repositories. Every git claim below comes from an experiment under `/tmp/claude-0/-home-user-pi-claude-marketplace/f641c099-e3f5-563d-9ac5-9922f1b9e06a/scratchpad/p7-research/`. A bash helper there (`scripts/env.sh`, `pigit`) rebuilds Pi's `-c` pairs, lanes, and environment from `platform/git-process.ts`. The repositories were real bare repositories that the project's own `HttpsGitHost` served over loopback HTTPS. No real remote host and no real ssh was used.

D-SG-36 works without a file transport. The per-commit copy already copies the mirror's whole `.git` (`copyGitDir`), so it copies `.git/modules/**` too. After the copy's `checkout`, `git submodule update --init --recursive` on Pi's **local lane** fills every submodule, nested ones included, from the copied module stores. That lane has `GIT_ALLOW_PROTOCOL=/` and `protocol.file.allow=never`, and the host saw 0 new requests. When a module store lacks a commit, for example in a mirror an earlier version made, the local run fails with `fatal: transport 'https' not allowed`, which `classifyGitExit` reads as `protocol-refused`. That failure is the trigger for the network fallback, `submodule update --init --recursive --depth 1` on the network lane. No `protocol.file.allow=always`, no `--reference`, and no alternates are needed, so the approach does not conflict with D-SG-38. Pi's global `-c submodule.recurse=false` blocks neither `clone --recurse-submodules --shallow-submodules` nor `submodule update --recursive`, nested levels included. Keep it on every command.

Planning must handle five findings the analysis did not have:

1. In a `--filter=blob:none` clone, `read-tree -u --reset HEAD` needs git's lazy fetch. Pi sets `GIT_NO_LAZY_FETCH=1` by default on **every** lane, so the D-SG-40 checkout fails on both lanes today. The SHA path needs a lazy-fetch form of the network lane.
2. `for-each-ref --contains=<sha>` exits 129 for an unknown or malformed commit, and Pi reads every 129 as `git-too-old`. The request must allow exit 129 and treat it as the upstream refusal.
3. A `GitCommandError` of kind `protocol-refused` or `failed` classifies to *no reason*. A standalone `marketplace add` then rethrows past its row grammar. A refused submodule URL is exactly this kind.
4. Per-commit copies are keyed by url and sha alone. With submodules, an unpinned github or url copy and a pinned or git-subdir copy of the same commit are no longer the same tree.
5. With a user `GIT_ALLOW_PROTOCOL` that names `file`, Pi's current network lane lets `file://` submodules through. Upstream's conversion, which D-SG-38 ports, refuses them.

**Primary recommendation:** Add the git verbs to `platform/git.ts` (`submodule`, `ls-files`, `grep`, `read-tree`, plus the existing `update-ref` and `for-each-ref`). Put the selection rule in a pure `domain/` module and the commit check (`o9e`) in one shared step. Fill the copy's submodules from its copied module stores on the local lane, with a `protocol-refused` fallback to the network lane. Run the SHA path and the submodule step inside the clone attempt that `cloneOverGitHubTransports` retries. Make `clone-swap.ts` take a clone-shape callback so all three refresh sites (`marketplace update`, the PUP-2 sync, and the plugin mirror) reach the same shape.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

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
- **Pi's global `-c submodule.recurse=false`** (`platform/git-process.ts`) stays on every command except the submodule-fetching ones, where it would block what upstream does. The research must confirm this on real git.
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

### Claude's Discretion

- The module layout for the selection rule and the commit check, the mirror's submodule store layout, the order of the new subcommands' operand rules, and the test layout.
- The reason tokens for the new failure kinds, from the closed D-PL7-01 set (no new token unless research shows none fits; then ask).
- The managed-marketplace `heldBy` branch-following form (Pi has no managed settings): port only the plain containment form.

### Deferred Ideas (OUT OF SCOPE)

None.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SG-SUB-01 | A plugin clone fetches its submodules shallowly (`--recurse-submodules --shallow-submodules`, and `--no-recurse-submodules` where upstream uses it), with submodule URLs held to the same protocol and containment rules as the parent. | E-P7-01..05, E-P7-08..10; Pattern 1 (mirror plus local update with a network fallback); Pattern 5 (`o9e` and containment); Pattern 6 (`GIT_ALLOW_PROTOCOL` conversion); Pitfalls 4, 5, 7 |
| SG-SUB-02 | A marketplace clone skips submodules, then fetches only the submodules that hold plugin files, as Claude Code 2.1.295 and later do. | E-P7-11, E-P7-12; Pattern 3 (the `H1o`/`xvi`/`Pvi`/`Ovi`/`Ivi`/`Mvi` port plan); Pitfall 3 (add rethrow) |
| SG-PIN-01 | A marketplace source pinned to a SHA ref clones and updates through the SHA path upstream uses for it. | E-P7-13..16; Pattern 4 (SHA sequence on Pi's lanes); Pitfalls 1, 2, 8 |
</phase_requirements>

## Project Constraints (from AGENTS.md)

The repository has no `CLAUDE.md`; `AGENTS.md` and its three included codebase docs carry the directives.

- **Upstream parity** is the default for every user-visible decision. A divergence needs a recorded decision ID or a Pi capability gap. "Upstream looks wrong" and "our way is simpler" go to the user as a question.
- **NFR-1:** all disk writes are atomic (tmp plus rename, or `atomicWriteJson`/`atomicWriteText`). **NFR-3:** every operation is idempotent or fails clean. **NFR-2:** no fix needs a Pi restart.
- **NFR-5:** the network is allowed only in the listed commands. D-SG-36 needs an amendment (draft below). `list`, `info` without `--fetch`, `uninstall`, `marketplace remove`, and a load without `autoapply` must not touch the network.
- **NFR-10:** never write outside `<scopeRoot>/pi-claude-marketplace/` (plus the agents, `mcp-adapter.json`, and `mcp.json` exceptions). A plugin root must resolve inside its owning clone root.
- **NFR-6 quality bar:** `npm run check` stays green: typecheck, ESLint (`--max-warnings 0`), fallow (dead code, health with `maxCognitive: 15`/`maxCyclomatic: 20`, dupes, boundaries, rule pack), Prettier, source/test pairing, unit, integration, cucumber under both profiles, and 100% direct coverage for every source-test pair.
- **D-SG-01:** every git process comes from `platform/git-process.ts`, and only `platform/git.ts` may import it (`GIT_PROCESS_IMPORTERS`, BLOCK C). Each subcommand has an operand rule. The `child-process-chokepoint` rule bans spawns elsewhere.
- **ESLint BLOCK F (NFR-5):** every `orchestrators/` and `domain/` module outside `NETWORK_SEAMS` must not import `platform/git` or name `gitOps`/`DEFAULT_GIT_OPS`/`DEFAULT_GITHUB_SSH_OPS`/`refreshCloneBySwap`. A new module that names them joins `NETWORK_SEAMS` with a one-line reason, in the same commit (ROADMAP "gates change in the same commit": `gate-targets.ts`, `no-shell-out.test.ts`, `hermetic-git-environment.test.ts`, `CREDENTIAL_LEAK_TARGETS`).
- **fallow boundaries:** `domain/` imports only `shared/`; `platform/` imports only `shared/`. A cross-bridge import is forbidden.
- **Output:** only `shared/notification-dispatch.ts` calls `ctx.ui.notify`. No stdout or stderr writes. No telemetry.
- **Errors:** typed classes that extend `Error`, set `this.name`, carry readonly fields, and are narrowed by `instanceof`. A decision or requirement ID goes in a doc comment, never a phase or plan number.
- **Behavioral tests:** a user-visible change ships with a cucumber scenario under `features/` that fails without the change, under both the `adapter` and the `builtin` profile (DUAL-01). The `cucumber` skill rules decide file names: `features/<function>/<capability>.feature`, verb step modules, and `features/lib/<thing>.ts` fixtures.
- **Writing:** remedy and warning text in the Plain mode of `simple-english`, then through `humanizer` (D-SG-33). README.md and README.es.md change together (`readme` skill).
- **Git process rules:** never commit to `main`, merge and never rebase, commit through the `committing` skill. GSD gates run `npm run check` on the combined tree (`local-verification`).
- **Every plan `SUMMARY.md`** carries `## Threat Flags`.

## Architectural Responsibility Map

The "tiers" here are the extension's layers (ARCHITECTURE.md), not web tiers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| New git subcommands, operand rules, per-subcommand env (literal pathspecs), lazy-fetch lane form, `GIT_ALLOW_PROTOCOL` conversion | `platform/git-process.ts` | — | D-SG-01: the one process builder and the one operand table |
| Git verbs (`submodule update`, gitlink and symlink listings, `.gitmodules` path read, `grep --cached`, SHA pin steps, gitlink commit read) | `platform/git.ts` | `orchestrators/marketplace/shared.ts` (`GitOps`, `DEFAULT_GIT_OPS`) | Only `git.ts` imports the process module; `GitOps` is the injectable port that orchestrators and fakes use |
| Selection rule (`xvi`, `Pvi`, `Ovi`, `Ivi`, the root-plugin rule, caps, path normalization) | `domain/` (new pure module) | — | Pure inputs (manifest texts, path lists), no I/O, network-free, and unit-testable without git |
| Submodule step runner (`H1o`: read, select, run, check) | `orchestrators/marketplace/` (new module, joins `NETWORK_SEAMS`) | `platform/git.ts` | It names `gitOps` and reaches the network |
| Commit check (`o9e`/`A1o`) plus NFR-10 containment | `orchestrators/` shared step (joins `NETWORK_SEAMS`), or a `platform/git.ts` verb | `shared/path-safety.ts` | Runs after the plugin copy and after the marketplace step; local only, but it names git ops |
| Plugin mirror recursion, copy-time local update, network fallback | `orchestrators/plugin/clone-cache.ts` (already a seam) | — | D-SG-36 extends the mirror and copy |
| SHA-ref marketplace clone | the marketplace clone-shape function used by `add.ts` and `clone-swap.ts` | `domain/name.ts` (the reserved-name SHA refusal) | One shape for add, `marketplace update`, the PUP-2 sync, and autoupdate |
| Failure types and reasons | `shared/errors.ts`, `shared/git-failure-classifiers.ts` | `orchestrators/*/messaging` | D-PL7-01 closed set, D-SG-31..35 cause lines |
| Hermetic submodule fixtures and planted bad submodules | `features/lib/` (fixture writer) plus `features/step_definitions/` | `features/lib/https-git-host/cgi.ts` (optional `uploadpack.allowFilter`) | `cucumber` skill: stand-ins, no network |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| system git | 2.43.0 here (`1:2.43.0-1ubuntu7.4`); any git the user has | every submodule and SHA-pin command | D-SG-01: the only transport [VERIFIED: `git --version` this session] |
| Node.js | v24.22.3 here | runtime | engines `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0` [VERIFIED: `node --version`] |

No new npm package. The phase adds code only.

## Package Legitimacy Audit

The phase installs no external package. **Packages removed:** none. **Packages flagged:** none.

## Evidence (experiments run this session)

The experiment argv is Pi's from `platform/git-process.ts`, rebuilt in `scripts/env.sh`. It has the `configPairs` list (with `"submodule.recurse=false"`, line 319), `PIN_PAIRS`, the local lane's `LOCAL_LANE_PAIRS` (with `"protocol.file.allow=never"`, line 422), the local lane's variables `GIT_ALLOW_PROTOCOL: NO_PROTOCOL` / `GIT_NO_LAZY_FETCH: "1"` / `GIT_LFS_SKIP_SMUDGE: "1"` (lines 481-489), the network lane's `removed: ["GIT_ALLOW_PROTOCOL"]` / `derived: userProtocolList` (lines 494-496), and `DEFAULT_VARIABLES = { GIT_NO_LAZY_FETCH: "1", ... }` (lines 695-696) [VERIFIED: platform/git-process.ts:312-339, 416-423, 481-498, 685-699]. The repositories were bare repositories that `features/lib/https-git-host/server.ts` served from `127.0.0.1`.

| ID | Experiment | Result |
|----|-----------|--------|
| E-P7-01 | Network lane `clone --depth 1 --recurse-submodules --shallow-submodules` of a plugin with a submodule that has a nested submodule, **with** `-c submodule.recurse=false` | exit 0; `libs/sub` and `libs/sub/deep` populated; `.git/modules/libs/sub/modules/deep` present; each submodule shallow (`--is-shallow-repository` = `true`). An explicit `--recurse-submodules` beats the config [VERIFIED: run this session] |
| E-P7-02 | Copy the mirror's `.git` (with `modules/`), drop the index **and** each `.git/modules/**/index`, local lane `checkout -f --quiet <sha> --`, then local lane `submodule update --init --recursive` (with `submodule.recurse=false`) | exit 0; both levels checked out at their recorded commits; the host log was unchanged (104 requests before, 104 after) [VERIFIED] |
| E-P7-03 | The same from a mirror an earlier version made (`--no-recurse-submodules`, no `.git/modules`) | local lane: `fatal: transport 'https' not allowed` twice ("Retry scheduled"), exit 1, which reads as `protocol-refused`. Then network lane `submodule update --init --recursive --depth 1`: exit 0, both levels filled [VERIFIED] |
| E-P7-04 | `.gitmodules` URL `file:///…/sub.git` and a bare absolute path, network lane, no user `GIT_ALLOW_PROTOCOL` | `fatal: transport 'file' not allowed`, exit 1; the superproject clone directory **stays** on disk with an empty submodule dir [VERIFIED] |
| E-P7-05 | The same with the user's `GIT_ALLOW_PROTOCOL=https:file` passed through, as Pi's network lane does today | **file submodule cloned**, exit 0 (the D-SG-38 gap). With upstream's conversion (variable removed, `-c protocol.http.allow=never -c protocol.ssh.allow=never`), `file` stays at git's `user` policy and is refused [VERIFIED] |
| E-P7-06 | `ext::sh -c touch% <marker>` submodule URL, no user list | `fatal: transport 'ext' not allowed`; marker absent. With a raw `GIT_ALLOW_PROTOCOL=https:ext` (unfiltered), the marker **was written**: the variable beats `-c protocol.ext.allow=never`. Pi's filter today, and upstream's removal, both close this [VERIFIED] |
| E-P7-07 | `submodule foreach` under Pi's pairs; a `post-checkout` hook planted in a copied `.git/modules/libs/sub/hooks/` | the nested processes report `core.hooksPath=/dev/null` and `protocol.ext.allow=never` from "command line" (they inherit `GIT_CONFIG_PARAMETERS`). The planted hook did **not** run under Pi's pairs and **did** run in the unhardened control [VERIFIED] |
| E-P7-08 | Gitlink to a commit the submodule remote does not hold (a branch named after the SHA exists) | the recursive clone fails, exit 128, `fatal: remote error: upload-pack: not our ref …` then `Fetched in submodule path … did not contain …`. The left-over submodule sits at the wrong commit: the clone fails loudly, and the `o9e` mismatch is defense in depth [VERIFIED] |
| E-P7-09 | A gitlink to a non-tip commit of the submodule, `--shallow-submodules`, host policy `allow-reachable` | exit 0 at the recorded commit; per repository the host saw `GET info/refs` + `POST` + `POST` [VERIFIED] |
| E-P7-10 | A missing submodule repository (`../missing.git`) | `fatal: repository '…/missing.git/' not found` (reads as `repository-not-found`, 404); the host saw **two** `GET …/missing.git/info/refs` 404s (git's own retry) [VERIFIED] |
| E-P7-11 | A marketplace with `./plugins/a` (a submodule) and an unrelated `vendor/big`: `clone --no-recurse-submodules`, then `submodule update --init --recursive --depth 1 -- plugins/a` with `GIT_LITERAL_PATHSPECS=1` | only `plugins/a` filled; `vendor/big` empty. "All" case: `-c submodule.active=.` and no paths fills both [VERIFIED] |
| E-P7-12 | `.gitmodules` as a symlink | `git add` refuses it (`fatal: adding files failed`); git keeps `.gitmodules` a regular file [VERIFIED] |
| E-P7-13 | SHA sequence: `clone --filter=blob:none --no-recurse-submodules --no-checkout --origin origin`, `fetch --upload-pack=git-upload-pack --no-tags --no-recurse-submodules --end-of-options origin +refs/heads/*:refs/marketplace-pin/heads/* +refs/tags/*:refs/marketplace-pin/tags/*`, `for-each-ref --count=1 --contains=<sha> --end-of-options refs/marketplace-pin/`, `update-ref --no-deref --end-of-options HEAD <sha>`, `rev-parse --verify -q --end-of-options HEAD`, `read-tree -u --reset --end-of-options HEAD` | each step works. The cucumber host prints `warning: filtering not recognized by server, ignoring` (no `uploadpack.allowFilter`), yet the clone still records `remote.origin.promisor=true` and `partialclonefilter=blob:none` [VERIFIED] |
| E-P7-14 | A filter-honoring server (`uploadpack.allowFilter=true`, file transport for the test only): `read-tree -u --reset HEAD` | **fails on both lanes**: `warning: lazy fetching disabled` then `fatal: could not fetch <blob> from promisor remote`, exit 128, because Pi's default `GIT_NO_LAZY_FETCH=1`. Works on the network lane with the variable unset. A `.git` copy checked out at another commit (the D-SG-09 tag copy) fails the same way [VERIFIED] |
| E-P7-15 | `for-each-ref --contains=<unknown 40-hex>` and `--contains=<64-hex>` in a SHA-1 repository | exit **129** (`error: no such commit` / `error: malformed object name`). `update-ref` of a 64-hex: exit 128 `not a valid SHA1` [VERIFIED] |
| E-P7-16 | `ref` = an annotated tag **object** id | `--contains` passes (it peels), then `update-ref --no-deref HEAD <tag-oid>` exits 128 `trying to write non-commit object` [VERIFIED] |
| E-P7-17 | Operand placement on 2.43 | `read-tree`, `ls-files`, `update-ref`, `for-each-ref`, and `config --blob=… --get-regexp` accept `--end-of-options`. `git submodule` does **not** (it prints the usage text); paths go after `--`. `grep` takes patterns through `-e <p>` (a pattern that starts with `-` is safe) and paths after `--`; `grep --end-of-options` misreads its operand as a revision [VERIFIED] |
| E-P7-18 | `config --blob=HEAD:.gitmodules --no-includes -z --get-regexp '^submodule\..*\.path$'` | prints `submodule.libs/sub.path\nlibs/sub\0`; works without stdin (D-SG-27 keeps git's stdin closed). `--blob=:.gitmodules` reads the index form [VERIFIED] |
| E-P7-19 | `clone --recurse-submodules --shallow-submodules --no-checkout`, then `checkout <sha>` | no submodule is cloned and the directories stay empty; the only trace is `submodule.active=.` in `.git/config`. Upstream's SHA path therefore gives the same tree as Pi's `cloneAtPin` with `--no-recurse-submodules` [VERIFIED] |

## Architecture Patterns

### System Architecture Diagram

```text
 install / update / reinstall / enable / import / apply   marketplace add / update / PUP-2 sync / autoupdate
              │                                                         │
              ▼                                                         ▼
   isPinnedSource(source)?                                 source.ref is a lowercase 40/64-hex SHA?
    │yes (sha entry)          │no (github/url, git-subdir)        │no                          │yes
    ▼                         ▼                                    ▼                            ▼
 cloneAtPin                mirror: clone/refresh            clone --depth 1             clone --filter=blob:none*
 (--no-checkout,           github/url: --recurse-           --no-recurse-submodules     --no-checkout --origin origin
  --no-recurse-submodules,   submodules --shallow-          [--branch=<ref>]            → fetch heads+tags → pin refs
  no submodule step:          submodules                         │                      → for-each-ref --contains (129=refuse)
  D-SG-36 SHA rule,         git-subdir: no recursion             │                      → update-ref --no-deref HEAD
  D-SG-37 by construction)       │                               │                      → rev-parse == sha?
    │                            ▼                               │                      → read-tree -u --reset HEAD (lazy-fetch lane)
    │                  per-commit copy: cp .git (+modules),       │                            │
    │                  drop indexes, checkout <sha>               └───────────┬────────────────┘
    │                            │                                            ▼
    │              tree has .gitmodules and source is github/url?   .gitmodules? → read paths (config --blob) ∩ gitlinks (ls-files -s -z)
    │                    │yes                                        → selection (domain, pure): manifest paths, link targets,
    │                    ▼                                              root-plugin all-or-none, caps → [] | paths | "all"
    │      local lane: submodule update --init --recursive           → network: [-c submodule.active=.] submodule update
    │        │ok                     │protocol-refused                  --init --recursive --depth 1 [-- <paths>]
    │        │                       ▼                                         │
    │        │       network lane: submodule update --init                     │ fail → add fails / update keeps the old checkout
    │        │       --recursive --depth 1 (D-SG-36 fallback)                  │
    │        ▼                       ▼                                         ▼
    │   o9e walk (ls-files 160000, symlink/file/untracked, HEAD:<path> vs submodule HEAD, recurse)
    │   + assertPathInside(cloneRoot, each submodule path)  ── refusal → typed error → staging removed
    ▼                                  ▼                                       ▼
  promote copy (rename)          promote copy (rename)         ownership marker → manifest read (reserved name + SHA refusal) → swap/place
```

`*` `--filter=blob:none` only for `https` and `ssh` URLs (upstream `uTs`).

### Recommended module layout (Claude's discretion; this is a recommendation)

```text
extensions/pi-claude-marketplace/
├── platform/git-process.ts            # + "submodule" | "ls-files" | "grep" | "read-tree" subcommands, rules, per-rule env, lazy-fetch option
├── platform/git.ts                    # + updateSubmodules, listIndexEntries(mode), readSubmodulePaths, grepCached,
│                                      #   fetchPinRefs, refsContainCommit, setDetachedHead, readTreeHead, readGitlinkCommit
├── domain/submodule-selection.ts      # pure port of Pvi/Ovi-normalization/Ivi/M1o/caps -> [] | string[] | "all"
├── domain/directory-pin.ts            # (optional) cwe(): id ends "@anthropic-plugin-directory" && non-empty sha
├── domain/name.ts                     # + reservedShaRefRefusal (Gmt) beside reservedMarketplaceNameRefusal
├── orchestrators/submodule-check.ts   # o9e/A1o walk + NFR-10 assertPathInside   (NETWORK_SEAMS: names gitOps)
├── orchestrators/marketplace/submodule-step.ts   # H1o runner                    (NETWORK_SEAMS)
├── orchestrators/marketplace/commit-pin-clone.ts # bqo+Bxn SHA shape            (NETWORK_SEAMS)
├── orchestrators/marketplace/clone-swap.ts       # cloneIntoStaging takes a clone-shape callback
├── orchestrators/marketplace/add.ts              # gitStagingSteps uses the shape; showsAddCause/classifyAddError additions
└── orchestrators/plugin/clone-cache.ts           # mirror recursion, copy-time local update + fallback, o9e
```

### Pattern 1: D-SG-36, the mirror plus a local submodule update in the copy

**What:** the mirror is a recursive, shallow clone. The per-commit copy fills its submodules from the copied module stores with no network, and reaches the network only when a store lacks a commit.

**How it works (E-P7-01..03):**
1. A mirror clone and its re-clone (`refreshMirrorBySwap` → `refreshCloneBySwap` → `cloneIntoStaging`) of a **github or url** source pass `--recurse-submodules --shallow-submodules` in place of `--no-recurse-submodules`. A **git-subdir** source keeps `--no-recurse-submodules` (upstream `QHi`). `GitOps.clone` needs an option for this. Today `platform/git.ts:430` always passes `"--no-recurse-submodules",` [VERIFIED: platform/git.ts:427-436]. A repository without `.gitmodules` sees the same traffic and the same tree with either flag. The only difference is a `submodule.active=.` line in the mirror's config (E-P7-19).
2. `copyGitDir` already copies all of `.git`, `modules/` included. Also delete every `.git/modules/**/index` before the checkout, as D-SG-11 does for the top-level index. E-P7-02 passed with them deleted.
3. After `checkout`, when the source is github or url and the copy's tree has a regular `.gitmodules` (lstat), run `submodule update --init --recursive` on the **local** lane in the copy. Upstream's plugin clone passes `--shallow-submodules`, and the copied stores are already shallow, so the local run needs no `--depth`.
4. When that run fails with `kind === "protocol-refused"`, a store lacks a commit (E-P7-03). Run `submodule update --init --recursive --depth 1` on the **network** lane in the same copy. This is the D-SG-36 fallback. A bad URL (`file`, a local path, `ext`) is refused on the network lane too (E-P7-04, E-P7-06), so the fallback opens no hole. Any other local failure propagates.
5. Run the `o9e` walk and the containment check (Pattern 5). A refusal removes the staging copy, so nothing is promoted.
6. Run the same check on the mirror after its recursive clone, for parity: upstream runs `o9e` after every `GHi`.

**Network fallback scope:** the copy step runs only in install, update, reinstall, enable, import, and apply, through `materializeUnpinnedSource`, which `install-clone-probe.ts` and `update-preflight.ts` call. `fetch` and `info --fetch` refresh only the mirror, and that refresh now also fetches submodules (it is already a network command).

**Detection alternatives considered:** pre-checking each gitlink commit with `cat-file -e` in each nested module store means re-implementing git's name-to-module mapping and recursion. Rewriting `submodule.<name>.url` to the mirror's module directory needs `protocol.file.allow=always` and a `GIT_ALLOW_PROTOCOL` that names `file` for that one command. That contradicts the spirit of D-SG-38 and the local lane's `NO_PROTOCOL`. `--reference` or alternates make the copy depend on a mirror that the D-SG-10 swap replaces. **Use local-then-network.**

### Pattern 2: one clone "shape" for add and all three refresh sites

`clone-swap.ts::cloneIntoStaging` builds its clone inline (`args.gitOps.clone({ dir, url, ref, singleBranch, auth })`) [VERIFIED: orchestrators/marketplace/clone-swap.ts cloneIntoStaging, read this session]. The SHA path cannot use `--branch=<sha>`, and the marketplace submodule step must run after the re-clone. Give `CloneSwapArgs` one callback, for example `cloneShape(stagingDir, attempt) => Promise<void>`, used inside the `attempt` of `cloneOverGitHubTransports`, and build it in one place for marketplaces:
- `add.ts::gitStagingSteps.stage`, `update.ts::refreshGitSource`, and `update-flow.ts::syncMarketplaceBySwap` (PUP-2) pass the marketplace shape: plain or SHA clone, then the submodule step and `o9e`.
- `clone-cache.ts::refreshMirrorBySwap` passes the plugin mirror shape: a recursive clone for github or url.

Upstream runs the SHA steps and the submodule step inside `bqo`, the unit its per-URL loop repeats. One loop, `iIi`, visibly retries `bqo` per URL. So put them inside the attempt callback [CITED: cc332 `bqo`, `iIi`; MEDIUM that the main marketplace clone loop retries the whole `bqo`]. Keep the ownership marker after the shape, as now.

### Pattern 3: D-SG-39 port plan (`H1o` → `xvi` → `Pvi`, `Ovi`, `Ivi`, `Mvi`)

Upstream 2.1.332 code read this session [VERIFIED: cc332-strings.txt]:
- `H1o`: `bVi` (paths from `.gitmodules`; absent gives `[]`, a directory or other file gives `"unreadable"`), then `nqt` (`ls-files -s -z`, mode `160000`); candidates = the intersection; a failed read gives `"all"`. `Y = z===void 0 ? "all" : z.length===0 ? [] : await xvi(...)`, and `Q = Y!=="all" && Y.join(" ").length <= 24000 ? Y : "all"`. Zero selected runs nothing. The command is `[...o, ...(Q==="all" ? ["-c","submodule.active=."] : []), "submodule","update","--init","--recursive","--depth","1", ...(Q==="all" ? [] : ["--", ...Q])]` with `env: {...g, ...GRt}`, then `o9e` on success.
- `GRt = {GIT_LITERAL_PATHSPECS:"1", GIT_GLOB_PATHSPECS:"0", GIT_NOGLOB_PATHSPECS:"0", GIT_ICASE_PATHSPECS:"0"}`.
- `xvi`: `k = await Pvi(checkoutDir, manifestPath)` (any throw: warn, `"all"`); `C = k && await Ovi(...)`; undefined gives `"all"`; `H = Ivi(submodules, [...k.paths, ...C])`; with no root plugin, or when every submodule is selected, return `H`; else `(H.length>0 || await Mvi(...)) === false ? [] : "all"` (a grep hit or a grep error gives `"all"`).
- `Pvi`: read `[n||MVe, MVe]` unique (`MVe = ".claude-plugin/marketplace.json"`), each capped at `RVn = 5242880` bytes. The second may be absent, and an absent or unparseable first gives `undefined` (so `"all"`). The schema is lenient: `{plugins: array}`, each `{source: string}` passthrough. `source === "."` is a root plugin. A `./x` source goes through `i9e`, where `""` is root and `undefined` is dropped. Any other spelling (`plugins/a` without `./`, objects) adds nothing. A root plugin with a non-absent root `SKILL.md` gives `undefined`. `M1o` walks every string of each root entry for `Cvi` matches. An exact `.` or `./` value gives `false`, so `"all"`, but only for the entry itself and the two plugin.json files. Then it reads `x1o = [".claude-plugin/plugin.json", "plugin.json"]` and `Rvi = [".mcp.json", ".lsp.json", "hooks/hooks.json", "monitors/monitors.json"]`: unparseable gives `undefined`. Paths add `vvi = ["commands","skills","agents","hooks","themes","output-styles","monitors","workflows","bin","hljs"]`. More than `tjt = 10000` paths gives `undefined`. `rootPluginFiles` = the manifest paths, the config files, and every candidate path, each normalized.
- `Cvi = /(?:(?:^|[^.\w])\.|(?:\$(?:env:)?\{?|%)CLAUDE_PLUGIN_ROOT[}%]?["']?)[/\\]([^\s"'`$,;:()[\]{}\\]+)/g`.
- `i9e(e)`: `posix.normalize(e.replaceAll("\\","/")).replace(/^\/+|\/+$/g,"").toLowerCase()`; `"."`/`""` gives `""`; `".."` or a `"../…"` prefix gives `undefined`.
- `Ovi`: tracked symlinks (`ls-files -s -z`, mode `120000`). A link whose parent is not a real directory gives a warn and `"all"`. An absolute target (posix or win32) is ignored. A relative target gives `i9e(join(dirname(link), target))`.
- `Ivi(subs, paths)`: `o = paths.map(p => p==="" ? "" : p + "/")`; select `g` when `(g.toLowerCase()+"/").startsWith(y)` or `y.startsWith(that)`.
- `Mvi`: patterns are each submodule path in three spellings (`/`, `\`, `\\`). More than 24000 characters, patterns plus files, gives `undefined`. The command is `grep --cached -q -a -i -F -e <p>… -- :(literal,icase)<file>…` with all four `GIT_*_PATHSPECS` variables `"0"` and a timeout of `min(remaining, 10000)`. Exit 0 is `true`, a clean exit 1 is `false`, anything else is `undefined`.
- The marketplace `o9e` runs only after a successful update.

**Mapping onto Pi:**
- Pi reads a marketplace manifest only at `.claude-plugin/marketplace.json` (`MARKETPLACE_MANIFEST_MARKER`) [VERIFIED: orchestrators/marketplace/clone-swap.ts `export const MARKETPLACE_MANIFEST_MARKER = path.join(".claude-plugin", "marketplace.json");`], so `n || MVe` collapses to `MVe`.
- Use upstream's **string** rule on the raw JSON, not `parsePluginSource` or the strict typebox manifest loader. Pi's parser accepts more path forms (`../`, `/abs`, `~`) and would select differently.
- Read `.gitmodules` paths with `config --blob=HEAD:.gitmodules --no-includes -z --get-regexp ^submodule\..*\.path$` (E-P7-18), after an lstat of the work-tree file: absent is `[]`, non-regular is `"all"`. Pi's existing `configValues` keeps one value per key and drops empty ones. Write a parser that keeps every record.
- Read the work-tree files the rule needs with lstat-guarded fs reads inside the staging root (`assertPathInside`), as upstream's `P1o` refuses a path through a non-directory. Use the same size caps.
- `ls-files -s -z`: Pi's 8 MiB stdout capture rejects a larger output (WR-04). Treat that rejection, like every listing failure, as `"all"`.
- Keep the selection as a pure domain function with an injected grep answer, so the 10,000 and 24,000 caps and the root-plugin branches get exhaustive unit tables. Keep the git and fs reads in the orchestrator step.
- The deadline: upstream gives the step whatever remains of the clone budget. Pi's D-SG-13 gives each command its own `gitTimeoutMs()`. Recommend per-command limits [ASSUMED], see A3.

### Pattern 4: D-SG-40 on Pi's lanes

| Step | Pi request | Lane / notes |
|------|-----------|--------------|
| 1 clone | `clone` options `["--no-recurse-submodules","--no-checkout","--origin","origin", …("--filter=blob:none" for https/ssh)]`, no `--depth`, no `--branch` | network, through `runRemote`; the attempt URL follows the transport plan |
| 2 fetch | `fetch` options `["--upload-pack=git-upload-pack","--no-tags","--no-recurse-submodules"]`, operands `["origin","+refs/heads/*:refs/marketplace-pin/heads/*","+refs/tags/*:refs/marketplace-pin/tags/*"]` | network; `url` = the recorded origin (as `fetchCommit` reads it), so the D-SG-16 pair applies |
| 3 contains | `for-each-ref` options `["--count=1","--contains=<sha>"]`, operands `["refs/marketplace-pin/"]`, `allowExit: [129]` | local. The SHA has already passed `LOWER_CASE_COMMIT_ID_RE`, so `--contains=<sha>` is one Pi-checked word. **Exit 129 or empty stdout is the refusal** (E-P7-15) |
| 4 head | `update-ref` options `["--no-deref"]`, operands `["HEAD", sha]`; then `rev-parse --verify --quiet --end-of-options HEAD` (no `^{commit}`) must equal `sha` | local. A failed `update-ref` (E-P7-16: a tag object) returns git's error upstream |
| 5 tree | `read-tree` options `["-u","--reset"]`, operands `["HEAD"]` | **network lane with lazy fetch allowed** (Pitfall 1); upstream runs it through `FCt`, its work-tree lane, which allows lazy fetch unless the user set `GIT_NO_LAZY_FETCH` |
| 6 submodules | Pattern 3 | network |

- **Update:** `checkFreshness` already returns `local === ref.toLowerCase() ? CURRENT : STALE` with no network for a full SHA [VERIFIED: orchestrators/marketplace/clone-swap.ts:389]. A stale or unreadable HEAD re-clones through the shape from Pattern 2. In Pi a changed `ref` is a changed source (`samePlannedSource` is ref-aware), so `apply` re-adds the marketplace through `add.ts` rather than `marketplace update` [VERIFIED: domain/source.ts samePlannedSource, read this session].
- **Refusals and reworded text (D-SG-33):**
  - Not contained, or exit 129. Upstream: ``Refusing to use commit ${n}, set as this marketplace's `ref`: no branch or tag of this repository holds it. Check that the id is right and that the commit is still on a branch or tag. If your organization manages this marketplace, ask your administrator.`` Drop the administrator sentence: Pi has no managed settings (capability gap).
  - HEAD differs. Upstream: ``Refusing to use this repository: git did not read ${n}, set as this marketplace's `ref`, as a commit id here. Check that the id has the right length for this repository (40 or 64 digits).``
  - Reserved name. Upstream `Gmt(e,n)`: ``J6.has(e.toLowerCase()) && Uvt(n?.toLowerCase()) !== void 0 ? `The name '${e}' is reserved for official Anthropic marketplaces, which follow a branch or tag. Remove \`ref\`, or use a branch or tag.` : null``. It runs through `Z_r(e,n){return z4s(e,n) ?? Gmt(e,n.ref)}` after the download, so the anthropics exception of `z4s` does not exempt it, and the ref is lower-cased first [VERIFIED: cc332 `Gmt`, `Z_r`]. In Pi, add the rule to `addedMarketplaceNameRefusal` (add) and to `refuseReservedRefreshName` (update) as a `ReservedMarketplaceNameError`. The reserved set is `RESERVED_MARKETPLACE_NAMES`, which includes `"anthropic-plugin-directory",` [VERIFIED: domain/name.ts:80-90]. Note that MKT-01 shows upstream's reserved-name sentence verbatim, while D-SG-40 says reword. See Open Question 4.
  - Uppercase: `CapitalLetterCommitRefError` already exists [VERIFIED: orchestrators/marketplace/add.ts:762-792].

### Pattern 5: the commit check (`o9e`/`A1o`) plus NFR-10

Upstream [VERIFIED: cc332 `o9e`, `A1o`, `sPs`, `_vi`, `T1o`]:
- Skip when `.git/modules` is absent.
- For each gitlink (`ls-files -s -z`, `160000`), `sPs` walks each component with stat. A non-directory gives `blocked`, a missing one `absent`, a directory with `.git` gives `repository`, else an empty directory is `absent` and a non-empty one `untracked`.
- Recorded: `rev-parse --verify -q HEAD:<path>` in the parent. Actual: `rev-parse --verify -q HEAD` in the submodule. Recurse into each submodule with the prefix `n + h + "/"`. The per-command timeout is `C1o = 60000`.
- Texts: `_vi = {blocked:"is, or sits under, a symlink or file", untracked:"holds files but no .git entry", unreadable:"could not be read"}`. The generic `Svi` refusal (errorKind `other`) and the mismatch message (errorKind `sha_pin_mismatch`) are quoted in the analysis.

In Pi:
- `HEAD:<path>` must not go through `resolveRef` (which appends `^{commit}` and would ask the parent's object store for the submodule commit). Add a raw verb: `rev-parse --verify --quiet --end-of-options HEAD:<path>`.
- After the walk, call `assertPathInside(cloneRoot, path.join(cloneRoot, p), "submodule path")` for each gitlink with a populated directory. It refuses any symlink segment, which overlaps `blocked`, and it is the NFR-10 record [VERIFIED: shared/path-containment.ts:106-143].
- Map the refusals to typed errors (see the failure table).
- Reword `Run with --debug` as `PI_CLAUDE_MARKETPLACE_DEBUG=1` (D-SG-33). Write the detail line (`Could not check a clone's submodules: …`) through `hookDebugLog`, which redacts it.
- A stock git produces the mismatch only on a failed command (E-P7-08). Test the walk with planted states in unit tests: re-checkout a submodule to another commit, swap a parent directory for a symlink, delete a submodule's `.git` file.

### Pattern 6: hardening changes in `platform/git-process.ts`

- **Keep `submodule.recurse=false` on every command** (E-P7-01, E-P7-02, E-P7-11). This contradicts the CONTEXT bullet ("…stays on every command except the submodule-fetching ones, where it would block…"), whose condition the experiment disproves: it blocks nothing. Keeping it also keeps the in-checkout commands of the SHA path and the copy from recursing. Record the finding with the decision.
- **`GIT_ALLOW_PROTOCOL` conversion (D-SG-38):** on the network lane, remove the variable and add `protocol.<p>.allow=never` for each of `https`, `http`, `ssh`, `file` that the user's list leaves out. An unset variable adds nothing. Today the network lane has `removed: ["GIT_ALLOW_PROTOCOL"]` and `derived: userProtocolList`, which re-exports a filtered list [VERIFIED: platform/git-process.ts:481-498], so a list that names `file` lets `file://` submodules through (E-P7-05). Upstream's `nn` sits in `pinArgs`, which **every** upstream command carries. Recommend the lane-wide change (one rule, parity) and record it as an amendment of D-SG-05's lane rule (WR-02) [ASSUMED scope, A1]. Windows keeps the "every spelling" rule. The pairs go in the module's own pairs, after the request's `config`. LaneRules `pairs` is static today, so it needs a derived form.
- **No `protocol.file.allow=never` on the submodule step** (D-SG-38). The offline copy update runs on the local lane, which already carries `"protocol.file.allow=never"` [VERIFIED: platform/git-process.ts:416-423]. No transport runs there, so there is nothing to reconcile.
- **Lazy fetch:** add an opt-in request flag, for `read-tree` on the SHA path and any checkout of a promisor clone, that skips the `GIT_NO_LAZY_FETCH` default and keeps a user's own value. Only network-lane requests may set it [ASSUMED design; needs decision A2].
- **New `GitSubcommand` members:** today the union is `"clone" | "fetch" | "ls-remote" | "checkout" | "rev-parse" | "config" | "tag" | "update-ref" | "for-each-ref" | "version"` [VERIFIED: platform/git-process.ts:149-159]. `update-ref` and `for-each-ref` already exist with `MARKER_RULE`.

| Subcommand | Operand rule (E-P7-17) | ssh | Env |
|-----------|-------------------------|-----|-----|
| `submodule` | `[...options, "--", ...operands]` when operands exist; `--end-of-options` is unsupported | **true** (submodule URLs may be ssh; `sshChange` runs only when the rule's `ssh` is true) | `GIT_LITERAL_PATHSPECS=1`, `GIT_GLOB_PATHSPECS=0`, `GIT_NOGLOB_PATHSPECS=0`, `GIT_ICASE_PATHSPECS=0` |
| `ls-files` | `NO_OPERANDS_RULE` (`-s -z` are Pi's options) | false | — |
| `grep` | needs two marketplace lists. Recommend a `patterns` request field accepted only by `grep`: `[...options, ...patterns.flatMap(p => ["-e", p]), "--", ...operands]` | false | all four `GIT_*_PATHSPECS=0` (it uses `:(literal,icase)` magic) |
| `read-tree` | `MARKER_RULE` (`HEAD` after `--end-of-options`) | false | — |
| `update-ref`, `for-each-ref` | existing `MARKER_RULE`; the SHA goes in `--contains=<sha>` (checked) | false | — |
| `config` | existing `MARKER_RULE`; `--blob=HEAD:.gitmodules` is a Pi-owned option word | false | — |

- `operationOf` gives `submodule update`, `ls-files -s`, and `grep --cached`, so the `[git]` debug line names no operand (AUTH-09).

### Anti-Patterns to Avoid

- **`--branch=<sha>` for a SHA ref:** today it fails as a missing ref. Every clone of a SHA ref (add and re-clone) goes through the SHA shape.
- **Running a submodule step after `cloneAtPin`** for an entry `sha`: that breaks parity (A2) and D-SG-37.
- **Reading `.gitmodules` through stdin (`config --file -`)**: D-SG-27 keeps git's stdin closed. Use `--blob`.
- **`resolveRef` for `HEAD:<path>`**: its `^{commit}` peel asks the wrong repository.
- **Trusting a clone's exit 0 alone** after a recursive clone: run `o9e` and the containment check as well.
- **A file URL rewrite to the mirror** to keep the copy offline: unnecessary (E-P7-02), and it needs `file` allowed.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Parsing `.gitmodules` | an INI parser | `git config --blob=HEAD:.gitmodules --no-includes -z --get-regexp` | git's quoting, includes, and suspicious-name rules |
| Moving submodule objects into the copy | per-module fetches, alternates, or file URLs | the existing `.git` copy (it carries `modules/`) plus a local-lane `submodule update` | offline, already part of the copy model |
| Submodule URL validation | a URL allow-list | git's `protocol.file.allow=user` default plus the `-c` bans (D-SG-38) | upstream does none of its own; git's checks track the CVEs |
| Symlink containment of submodule paths | new realpath code | `assertPathInside` | already refuses every symlink segment (NFR-10) |
| Branch/tag containment of a commit | walking the history | `for-each-ref --contains` | upstream's exact rule |
| Literal pathspec quoting | escaping `*?[` | `GIT_LITERAL_PATHSPECS=1` (submodule) or `:(literal,icase)` (grep) | upstream's exact env |

## Runtime State Inventory

The phase changes on-disk shapes, so these are the states that already exist on users' machines.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | **Plugin mirrors made before Phase 7** (`plugin-clones/<url12>/`, cloned `--no-recurse-submodules`, no `.git/modules`). A current mirror is never re-cloned (`checkFreshness` says current), so it keeps no module store until its remote moves. | Code: the copy step's network fallback (Pattern 1.4) covers it, and each new copy then fetches its submodules once. Optional: treat a mirror whose HEAD tree has `.gitmodules` but no `.git/modules` as stale [ASSUMED; A6]. |
| Stored data | **Per-commit copies made before Phase 7** (`plugin-clones/<url12>-<sha12>/`): `materializePluginCommitCopy` returns a present copy as it is, so an installed plugin keeps empty submodule directories, and a new install at the same commit reuses that copy. | Decision needed (Pitfall 4): fill a present copy that lacks its submodules, or move submodule-filled copies to a new key, or leave old copies until the next update. |
| Stored data | **Marketplace clones made before Phase 7** (`sources/<name>/`, no submodules). Upstream behaves the same way: a current checkout is not re-cloned. | None for parity. Document the `marketplace update` (after a remote move) or remove-and-add remedy. |
| Stored data | **SHA-ref marketplace records:** none can exist. A lowercase SHA failed as a missing ref (D-SG-10 note), and an uppercase one was refused. | None. |
| Live service config | None. The extension has no external service config. Verified by the architecture: state lives under `<scopeRoot>/pi-claude-marketplace/`. | None |
| OS-registered state | None. No scheduler, daemon, or service registration exists in the extension. | None |
| Secrets/env vars | A user `GIT_ALLOW_PROTOCOL` changes meaning on the network lane: it becomes `-c` bans, so `file` submodules stay refused even if the list names `file`. No variable is renamed. | Code change plus a README line; no data migration. |
| Build artifacts | None. TypeScript runs from source with no build step. | None |

## Common Pitfalls

### Pitfall 1: `read-tree` in a blob:none clone needs lazy fetch, and Pi turns it off everywhere
**What goes wrong:** `fatal: could not fetch <blob> from promisor remote` on GitHub, which honors `--filter`. **Why:** `DEFAULT_VARIABLES` sets `GIT_NO_LAZY_FETCH: "1"` when the user has none [VERIFIED: platform/git-process.ts:695-699], and the local lane forces it. **How to avoid:** a lazy-fetch flag on the network lane for `read-tree` (Pattern 6), with the D-SG-16 pair from the recorded origin. **Warning signs:** the cucumber host ignores `--filter` (E-P7-13), so scenarios pass while GitHub fails. Enable `uploadpack.allowFilter=true` in `features/lib/https-git-host/cgi.ts` `httpBackendArguments` for the SHA scenarios, or add an integration test that uses a filtering server.

### Pitfall 2: exit 129 means "not contained" here, not "git too old"
**What goes wrong:** `classifyGitExit` maps `[129, { kind: "git-too-old" }]` [VERIFIED: platform/git-failure-kind.ts:83], and D-SG-06 then reads `git version`. **How to avoid:** `allowExit: [129]` on the contains request, and treat it as the refusal, as upstream's `C.code===129||!H` does.

### Pitfall 3: a refused submodule URL leaves `marketplace add` without a reason
**What goes wrong:** `GIT_FAILURE_ANSWERS` maps `"protocol-refused": "unknown rule"` and `failed: "unknown rule"` [VERIFIED: shared/git-failure-classifiers.ts:150-180]. Neither the add rule nor the plugin rule has an `unknown`, so both classify to undefined. A probe confirmed it: `protocol-refused add: undefined plugin: undefined`. `handleAddFailure` then rethrows a standalone add (`if (!orchestrated) { throw err; }`) [VERIFIED: orchestrators/marketplace/add.ts:1628-1654]. A plugin install shows a row with an empty reason brace and its cause. **How to avoid:** the plan must give these kinds a closed-set reason on the submodule surfaces. Recommend `protocol-refused` → `unsupported source` (the source names a transport Pi refuses), and ask the maintainer, because it changes a reason across surfaces (Open Question 1). The same gap hits an `update-ref` failure on the SHA path (E-P7-16, kind `failed`).

### Pitfall 4: per-commit copy keys no longer name one tree
**What goes wrong:** `pluginCloneKey(url, sha)` keys the copy of an unpinned github or url source, now with submodules. The same key serves the pinned SHA ladder copy (no submodules, parity) and a git-subdir source of the same repository (no submodules, parity). The mirror is keyed by url only, so a url source and a git-subdir source share it as well. Whichever materializes first decides what the others get. `clone-gc` protects a copy by the first path segment of `resolvedSource` and matches `PER_COMMIT_KEY = /^([0-9a-f]{12})-[0-9a-f]{12}$/` to keep its mirror [VERIFIED: orchestrators/plugin/clone-gc.ts:32, 50-70]. **How to avoid:** recommend a distinct key for submodule-filled copies (for example a suffix), with `PER_COMMIT_KEY` widened in the same change. The mirror may stay shared, because a copy refills missing modules through the fallback. Record the choice (Open Question 2). **Warning signs:** a git-subdir plugin shows files inside a submodule directory, or a url plugin installed after a pinned one has empty submodule directories.

### Pitfall 5: a failed recursive clone leaves its directory
**What goes wrong:** when only a submodule fails, git exits 1 or 128 and keeps the superproject clone (E-P7-04, E-P7-08). The `platform/git.ts` clone comment says a failed clone removes what git made, which is wrong for this case. **How to avoid:** the existing staging cleanup (`cleanupStaging`, MA-9) must run on every failure of the shape. Correct that doc comment.

### Pitfall 6: request tables double on a failed submodule clone
git retries a failed submodule clone once ("Retry scheduled"), so a missing submodule repository shows two 404 `info/refs` rows (E-P7-10). A successful recursive clone shows `GET info/refs`, `POST`, `POST` for each repository (E-P7-09). Scenario tables must list exactly these rows.

### Pitfall 7: the GitHub base override and submodule URLs
`gitHubInsteadOfPairs(url)` returns a pair only when the **request's** URL is a GitHub URL [VERIFIED: shared/github-base-url.ts:335-355]. A relative `../sub.git` under a `github` source resolves to `https://github.com/acme/sub.git` and is rewritten through `-c` (which reaches the children, E-P7-07). An absolute `https://github.com/...` submodule of a non-GitHub parent gets no pair and would go to the real github.com. The harness `github-redirect` CONNECT proxy would catch that in tests. Recommend that submodule-fetching requests carry the pairs for every GitHub spelling whenever the variable is set [ASSUMED; A5].

### Pitfall 8: the D-SG-09 tag copy of a SHA-pinned marketplace
A path-source plugin with a version constraint is checked out of a copy of the marketplace `.git` (`materializeMarketplaceTagClone`). For a blob:none (promisor) clone, a checkout at another commit fails on the local lane (E-P7-14), and the copy gets no submodules. Upstream's behavior for this path was not traced. **How to avoid:** run that checkout on the lazy-fetch lane when the clone is a promisor, and decide whether the tag copy runs the submodule step (Open Question 5).

### Pitfall 9: what `classifyGitExit` reads after a submodule step
Submodule failures end with lines such as `Failed to clone 'x' a second time, aborting`. The anchored rows still find the earlier line (`fatal: transport '…' not allowed`, `fatal: repository '…' not found`, `fatal: remote error: upload-pack: not our ref`), so the kinds are `protocol-refused`, `repository-not-found` (404), and `commit-missing` (verified by reading the rows against E-P7-04, E-P7-08, E-P7-10). The 64 KiB stderr tail keeps them.

## Failure kinds and reasons (recommendation; the reasons are Claude's discretion and need confirmation)

| Failure | Typed form | Reason (D-PL7-01 closed set) | Cause line |
|---------|-----------|------------------------------|-----------|
| `o9e` mismatch | new `SubmoduleCommitMismatchError` (path, actual, recorded) | `source missing`, the same answer as `"pin-mismatch": "source missing"` [VERIFIED: shared/git-failure-classifiers.ts:173] and upstream's `sha_pin_mismatch` | reworded mismatch text |
| `o9e` blocked / untracked / unreadable / listing failed | new `SubmoduleCheckError` (`detail`) | `unreadable` [ASSUMED] | reworded `Svi` text with `PI_CLAUDE_MARKETPLACE_DEBUG=1` |
| NFR-10 submodule escape | `PathContainmentError` / `SymlinkRefusedError` (existing) | as today (PI-14 propagates loudly) | existing |
| Submodule URL refused (`file`, a path, `ext`) | `GitCommandError` `protocol-refused` | **gap**: see Pitfall 3 | typed line + `git printed:` (D-SG-34: no remedy) |
| Submodule repository missing / commit missing | `GitCommandError` `repository-not-found` / `commit-missing` | `source missing` (existing) | existing |
| SHA not on a branch or tag (incl. exit 129) | new `MarketplaceCommitRefusedError` (`not-contained`) | `source missing` (add: `missingRef` rule; update: same) [ASSUMED] | reworded refusal; `showsAddCause` must include the class |
| SHA not read as a commit id | same class (`not-a-commit`) | `source missing` [ASSUMED] | reworded refusal |
| Reserved name + SHA ref | `ReservedMarketplaceNameError` (existing class → `invalid manifest`) | `invalid manifest` | refusal sentence (wording: Open Question 4) |
| A failed marketplace submodule step | the step's `GitCommandError` | the existing add and update ladders | an update keeps the live checkout (the swap never runs) |

Every new class gets a rung in `classifyGitFailure` and the `classifyAddError` and update ladders, plus rows in `docs/output-catalog.md` and `docs/json-output.md` (architecture tests `closed-set-enrollment`, `json-output-docs`, `catalog-uat`). Upstream has no warning to reword: the repair-path warning has no Pi call site (Open Question 3).

## Code Examples

### The copy's submodule fill (shape only; verified argv)
```typescript
// Source: E-P7-02/03 on git 2.43.0 under Pi's hardening; names illustrative.
await gitOps.checkout({ dir: staging, ref: sha, fromCopiedGitDir: true });
if (wantsSubmodules(source) && (await isRegularFile(path.join(staging, ".gitmodules")))) {
  try {
    await gitOps.updateSubmodules({ dir: staging, lane: "local" });          // submodule update --init --recursive
  } catch (err) {
    if (!(err instanceof GitCommandError && err.kind === "protocol-refused")) throw err;
    await gitOps.updateSubmodules({ dir: staging, lane: "network", depth: 1, auth }); // D-SG-36 fallback
  }
  await checkSubmoduleCommits(gitOps, staging);                               // o9e + assertPathInside
}
```

### Marketplace submodule command (upstream H1o, verified on 2.43)
```text
git <Pi pairs> [-c submodule.active=.] submodule update --init --recursive --depth 1 [-- <path>...]
env: GIT_LITERAL_PATHSPECS=1 GIT_GLOB_PATHSPECS=0 GIT_NOGLOB_PATHSPECS=0 GIT_ICASE_PATHSPECS=0
```

### Selection grep (upstream Mvi)
```text
git <Pi pairs> grep --cached -q -a -i -F -e <sub> -e <sub with \> -e <sub with \\> ... -- ':(literal,icase)<file>' ...
env: GIT_LITERAL_PATHSPECS=0 GIT_GLOB_PATHSPECS=0 GIT_NOGLOB_PATHSPECS=0 GIT_ICASE_PATHSPECS=0
exit 0 -> "all"; clean exit 1 -> []; anything else -> "all"
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Marketplace fetches every submodule (or none) | Only the submodules that hold plugin files | Claude Code 2.1.295 [CITED: upstream CHANGELOG] | port `H1o` exactly (D-SG-39) |
| A submodule at the wrong commit is accepted | Installs fail when a submodule is not on its recorded commit | 2.1.323 [CITED: CHANGELOG] | `o9e` always on |
| Marketplace `ref` = branch or tag only | `ref` may be the full lowercase SHA of a commit on a branch or tag | 2.1.324/2.1.325 [CITED: docs/CHANGELOG] | D-SG-40 |
| Pi: every clone `--no-recurse-submodules` | plugin mirror recursive and shallow; marketplace selective | this phase | NFR-5 amendment |

## Draft text for the planner

### NFR-5 amendment (D-SG-36, D-SG-39, D-SG-40)

> When a git-source plugin's repository has submodules, the clone and the refresh of its plugin mirror fetch them, shallowly, in the commands that clone or refresh that mirror. The per-commit copy that an install, update, reinstall, enable, import, or apply makes fills its submodules from the mirror with no network. When the mirror lacks a submodule commit the copy needs, that command fetches the missing submodules from their own remotes with `git submodule update --init --recursive --depth 1` (D-SG-36). A submodule's remote can be on another host than the plugin's. A marketplace add, update, autoupdate pass, PUP-2 sync, or apply that clones a marketplace also fetches the submodules that hold its plugin files (D-SG-39). A marketplace pinned to a commit id is cloned with its full history and its branch and tag refs, and its checkout may download the files of that commit on demand (D-SG-40). `list`, `info` without `--fetch`, `uninstall`, `marketplace remove`, and a load without `autoapply` run none of these.

### README note (both README.md and README.es.md; `readme` skill; the phase to land it is Open Question 6)

> Plugin and marketplace clones fetch git submodules. git releases before these versions have published flaws in recursive clones: CVE-2024-32002 (fixed in 2.39.4, 2.40.2, 2.41.1, 2.42.2, 2.43.4, 2.44.1, 2.45.1) and CVE-2025-48384 (fixed in 2.43.7, 2.44.4, 2.45.4, 2.46.4, 2.47.3, 2.48.2, 2.49.1, 2.50.1). Distributions often backport these fixes without changing the version number, so check your package's changelog rather than `git --version`. [The November 2026 batch line goes here once verified.]

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The `GIT_ALLOW_PROTOCOL` conversion applies lane-wide, to every network command, as upstream's `pinArgs` does, rather than only to submodule commands | Pattern 6 | Two network-lane policies, or a wider D-SG-05 amendment than the maintainer meant |
| A2 | A lazy-fetch flag on the network lane is acceptable, and dropping `--filter=blob:none` (a parity divergence) is not wanted | Pattern 4, Pitfall 1 | The SHA path fails on GitHub, or a divergence lands without a license |
| A3 | Each submodule-step command gets its own `gitTimeoutMs()` instead of upstream's remaining clone budget | Pattern 3 | Slightly longer worst-case total time than upstream |
| A4 | Reasons: o9e mismatch `source missing`, other o9e refusals `unreadable`, SHA refusals `source missing` | Failure table | A reason a user reads differently; the maintainer may pick other tokens |
| A5 | Submodule-fetching requests carry the GitHub `insteadOf` pairs for every spelling while the base override is set | Pitfall 7 | A github.com submodule of a non-GitHub parent bypasses the override |
| A6 | A legacy mirror without `.git/modules` stays until stale, and the copy fallback covers it | Runtime State | One network fetch per new copy until the remote moves |
| A7 | Upstream's marketplace transport retry repeats the whole `bqo` (SHA steps and submodule step included) | Pattern 2 | The retry boundary differs from upstream in a both-transports failure |
| A8 | The November 2026 git batch: fixes in 2.50.2, 2.51.3, 2.52.1, 2.53.1, 2.54.1, 2.55.1, 2.56.1, headline CVE-2026-111760 (recursive-submodule clone overwriting a submodule's gitfile) | README note | Wrong versions or ids printed in the README. Web search snippets only; github.blog, openwall.com, and nvd.nist.gov did not resolve in this session |
| A9 | `r9e` in `i9e` is `path.posix` and `bvi` is `path.win32` | Pattern 3 | Path normalization differs on Windows |

## Open Questions

1. **The reason for `protocol-refused` (and `failed`) on the submodule surfaces.**
   - What we know: both classify to no reason today, and a standalone `marketplace add` then rethrows (Pitfall 3).
   - Recommendation: map `protocol-refused` → `unsupported source` in `GIT_FAILURE_ANSWERS`, and give an `update-ref` failure on the SHA path the "not a commit id" refusal. Ask the maintainer, because it changes a reason across surfaces.
2. **Copy keying with submodules (Pitfall 4).**
   - Recommendation: a distinct key for copies whose submodules are filled, and widen `PER_COMMIT_KEY`. The alternative, a shared key with "fill when a github or url source needs it", changes the files of installed git-subdir and pinned plugins.
3. **Upstream's repair-path discard has no Pi call site.**
   - What we know: upstream discards a copy fetched at an installed commit when it has `.gitmodules`, on its load-time cache repair. Pi changes nothing at load (APL-D1). Every unpinned re-materialization goes through the mirror at the listed ref. The only "fetch at a commit" for an unpinned source is `materializePluginCommitCopy`'s `cloneAtPin` fallback, which D-SG-36's network fallback can fill.
   - Recommendation: run the submodule step in that fallback for github and url sources, and record the upstream rule as having no Pi call site. Confirm with the maintainer.
4. **D-SG-37 is satisfied by construction.**
   - What we know: every entry `sha` already goes through `cloneAtPin` with `--no-recurse-submodules` and runs no submodule step. Upstream's non-directory SHA path gives the same tree (E-P7-19).
   - Recommendation: port `cwe` as a domain predicate only if the maintainer wants it visible; either way, pin with a unit test that a SHA entry runs no submodule step. Also confirm whether the reserved-name SHA refusal keeps upstream's sentence verbatim (MKT-01 precedent) or is reworded (D-SG-40 says reword).
5. **Does the D-SG-09 tag copy of a marketplace run the submodule step?** It was not traced upstream. Recommendation: trace `materializeMarketplaceTagClone`'s upstream analogue, else leave it without submodules and fix only the lazy-fetch checkout (Pitfall 8).
6. **Which phase writes the README note?** CONTEXT puts it here, and ROADMAP Phase 8 (SG-CLS-03) owns the READMEs. Recommendation: Phase 7 adds the note in both READMEs, and Phase 8 folds it in.
7. **The November 2026 advisory batch.** github.blog, openwall.com, and nvd.nist.gov must be allowed in the session network settings to verify A8. Until then, leave that README line out.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| git | everything | ✓ | 2.43.0 (Ubuntu, backports CVE-2024-32002/32004/32465 and CVE-2025-48384/48385/48386, per `/usr/share/doc/git/changelog.Debian.gz`) | — |
| Node.js | tests, harness | ✓ | v24.22.3 | — |
| openssl | HTTPS host certificate | ✓ (host started) | — | — |
| `git http-backend` | cucumber host | ✓ | 2.43.0 | — |
| network to advisory sites | README CVE line | ✗ | — | leave the 2026 line out until verified |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, integration) + `@cucumber/cucumber` (behavioral, `adapter` and `builtin` profiles) |
| Config file | `package.json` scripts, `cucumber.json`, `.fallowrc.json`, `eslint.config.js` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>`; one pair: `npm run test:coverage:direct -- <path>`; one scenario: `npx cucumber-js --profile adapter --name '<title>'` |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SG-SUB-01 | Installing a url (and a github) plugin whose repository has a submodule, with a nested one, offers a skill that lives inside the submodule; the host log shows each repository once | cucumber (fails today: submodule dirs empty) | `npm run test:cucumber:profile -- --profile adapter features/plugin/submodules.feature` | ❌ new `features/plugin/submodules.feature` |
| SG-SUB-01 | A second install or an update to a new commit fills the copy from the mirror: no second request for the submodule repositories | cucumber | same | ❌ |
| SG-SUB-01 | A submodule URL `file://…` or an absolute local path fails the install, records nothing, and leaves no clone | cucumber (today the install succeeds) | same | ❌ |
| SG-SUB-01 | An `ext::` submodule URL fails the install, and its marker file does not exist | cucumber | same | ❌ |
| SG-SUB-01 | With `GIT_ALLOW_PROTOCOL` naming `file`, a `file://` submodule is still refused (D-SG-38) | cucumber | same | ❌ (new env step) |
| SG-SUB-01 | A submodule whose recorded commit the host does not hold fails the install as `source missing` | cucumber | same | ❌ |
| SG-SUB-01 | A mirror an earlier version made (no submodules) gets them on the next install through the network fallback | cucumber (earlier-release writer, `features/lib/git-clones.ts`) | same | ❌ |
| SG-SUB-01 | A SHA-pinned entry and a git-subdir source install without submodules (regression guards, parity) | cucumber | same | ❌ |
| SG-SUB-01 | Local-then-network fill, fallback only on `protocol-refused`, o9e refusals (mismatch, symlink, untracked, unreadable), containment | unit (real git fixtures, no network) | `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts` and the `submodule-check` pair | ✅ clone-cache.test.ts / ❌ new pair |
| SG-SUB-01 | Operand rules, per-subcommand env, `GIT_ALLOW_PROTOCOL` conversion, lazy-fetch flag, `submodule.recurse=false` kept | unit | `npm run test:coverage:direct -- extensions/pi-claude-marketplace/platform/git-process.ts` | ✅ git-process.test.ts |
| SG-SUB-01 | New git verbs on real git | unit | `npm run test:coverage:direct -- extensions/pi-claude-marketplace/platform/git.ts` | ✅ git.test.ts (+ `git-ops-contract.ts`, `git-ops-fake.ts`, `system-git-ops.ts`) |
| SG-SUB-02 | Adding a marketplace whose plugin lives in a submodule fetches that submodule only (host log: no `vendor/big` requests), and the plugin installs | cucumber (fails today) | `npm run test:cucumber:profile -- --profile adapter features/marketplace/submodules.feature` | ❌ new `features/marketplace/submodules.feature` |
| SG-SUB-02 | A root plugin whose `plugin.json` names a submodule path fetches every submodule; one that names none fetches none | cucumber | same | ❌ |
| SG-SUB-02 | A tracked symlink into a submodule selects it | cucumber | same | ❌ |
| SG-SUB-02 | `marketplace update` after the marketplace moves a plugin into another submodule fetches the new selection | cucumber | same | ❌ |
| SG-SUB-02 | A failing submodule step fails the add (no record, no clone); a failing one on update keeps the old checkout | cucumber | same | ❌ |
| SG-SUB-02 | Every selection branch: caps, `"."`/`"./"`, root `SKILL.md`, unparseable files, grep hit/miss/error, link rules, normalization | unit (pure) | `npm run test:coverage:direct -- extensions/pi-claude-marketplace/domain/submodule-selection.ts` | ❌ new pair |
| SG-SUB-02 | The step runner (`H1o` reads, intersection, the command, `o9e`) | unit | the `orchestrators/marketplace/submodule-step.ts` pair | ❌ new pair |
| SG-PIN-01 | Adding a marketplace whose ref is the full lowercase SHA of an older commit on `main` ends at that commit (its plugin list is that commit's) | cucumber (fails today as a missing ref) | `npm run test:cucumber:profile -- --profile adapter features/marketplace/commit-pins.feature` | ❌ new `features/marketplace/commit-pins.feature` |
| SG-PIN-01 | `marketplace update` of that marketplace sends no request | cucumber (`the git host receives no request`) | same | ❌ |
| SG-PIN-01 | A config `ref` changed to another SHA, then `apply`, moves the marketplace to the new commit | cucumber | same | ❌ |
| SG-PIN-01 | A SHA that no branch or tag holds is refused as `source missing` with the reworded cause line | cucumber | same | ❌ |
| SG-PIN-01 | A reserved marketplace name with a SHA ref is refused as `invalid manifest`, even from `anthropics/*` | cucumber | same | ❌ |
| SG-PIN-01 | Sequence, exit 129, update-ref failure, HEAD mismatch, lazy-fetch read-tree, re-clone through the swap | unit | the `commit-pin-clone.ts` and `clone-swap.ts` pairs; `domain/name.ts` pair | ✅ clone-swap.test.ts, name.test.ts / ❌ new pair |
| all | The NETWORK_SEAMS entries, gate targets, no-shell-out and hermetic-environment tests, credential-leak targets for the new interpolations | architecture | `npm run test:unpaired` | ✅ (to update) |

### Sampling Rate
- **Per task commit:** the pre-commit hook's `npm run check:commit` (static checks, unpaired tests, direct coverage for the staged pairs), plus the owner test and the new scenarios under one profile while editing.
- **Per wave merge:** `npm run check` on the combined tree.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`; CI adds e2e and an empty-cache lint.

### Wave 0 Gaps
- [ ] `features/lib/` fixture writer for submodules (for example `features/lib/git-submodules.ts`). It writes `.gitmodules` with `git config -f`, adds the gitlink with `git update-index --add --cacheinfo 160000,<sha>,<path>`, uses relative URLs `../<repo>.git` (which work under both url sources and the GitHub base override), and offers planted variants: a `file://` URL, an absolute path, an `ext::` marker URL, and a commit the submodule repository lacks. It goes through `runGit` (hermetic env) and needs no `protocol.file.allow`.
- [ ] Optional `uploadpack.allowFilter=true` in `features/lib/https-git-host/cgi.ts` (and its architecture test `https-git-host-cgi.test.ts`), so the SHA scenarios exercise the lazy fetch.
- [ ] Verb step modules for the three new features. The env-variable step for `GIT_ALLOW_PROTOCOL` belongs in `git-host.steps.ts` (a shared module: owned by the foundation work).
- [ ] New source-test pairs: `domain/submodule-selection`, `orchestrators/submodule-check`, `orchestrators/marketplace/submodule-step`, `orchestrators/marketplace/commit-pin-clone` (and `domain/directory-pin` if ported).
- [ ] Every new `GitOps` member added to `test/platform/git-ops-fake.ts`, `git-ops-contract.ts`, and `system-git-ops.ts`.

## Security Domain

`security_enforcement` is absent from `.planning/config.json`, so it is enabled.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes (submodule remotes may ask for credentials) | the user's own credential helpers, non-interactive (D-SG-05/D-SG-27); `GIT_TERMINAL_PROMPT=0` reaches the children |
| V3 Session Management | no | — |
| V4 Access Control | yes (writes stay in the clone root) | `assertPathInside` on each submodule path (NFR-10), the `o9e` walk, staging plus rename |
| V5 Input Validation | yes (`.gitmodules`, `marketplace.json`, `ref`) | git's own URL and name checks; operand rules; `LOWER_CASE_COMMIT_ID_RE`; literal pathspecs |
| V6 Cryptography | no (git's SHA identity only) | — |
| V12 Files and Resources | yes | `GIT_LFS_SKIP_SMUDGE=1`, size caps on the read files, an 8 MiB stdout cap |
| V14 Configuration | yes | the `-c` hardening that reaches nested submodules (E-P7-07) |

### Known Threat Patterns for system git submodules

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| `ext::` command URL in `.gitmodules` (RCE) | Elevation | `protocol.ext.allow=never` **and** no `GIT_ALLOW_PROTOCOL` in git's env (E-P7-06: the variable beats the `-c` ban) |
| `file://` or local-path submodule (reads local repos, CVE-2022-39253 class) | Information disclosure | git's `protocol.file.allow=user` default under `GIT_PROTOCOL_FROM_USER=0`; port upstream's variable removal (E-P7-05) |
| Hooks planted in a module directory or a module config `core.hooksPath` | Elevation | `-c core.hooksPath=/dev/null` plus `hook.*.enabled=false` reach the children; command line beats repository config (E-P7-07) |
| Symlinked submodule path (CVE-2024-32002 class, case-insensitive FS) | Tampering / Elevation | git's fix (version note), `o9e` `blocked`, `assertPathInside` |
| CR in config values (CVE-2025-48384 class) | Tampering | git's fix (version note); `core.hooksPath` defuses the hook payload |
| Submodule at another commit than recorded | Tampering | `o9e` mismatch refusal; git's own failure (E-P7-08) |
| Denial of service through huge submodule trees | DoS | `--depth 1`, the selective rule, the 10,000/24,000 caps, `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` |
| Credential echo in git output | Information disclosure | D-SG-35 `redactShownText` on stderr and debug lines; submodule URLs are not the request's `remote`, so they get the generic credential rules only |
| Lazy fetch from a repository-configured promisor | Elevation | lazy fetch only on Pi's own fresh clone, network lane, `--upload-pack=git-upload-pack`; never on the local lane |

## Sources

### Primary (HIGH confidence)
- Experiments E-P7-01..19 on git 2.43.0 in `/tmp/claude-0/-home-user-pi-claude-marketplace/f641c099-e3f5-563d-9ac5-9922f1b9e06a/scratchpad/p7-research/` (`scripts/env.sh`, `scripts/fix.sh`, `scripts/host.mts`, `scripts/probe-classify.mts`).
- Claude Code 2.1.332 binary strings (`cc332-strings.txt` in the scratchpad): `H1o`, `xvi`, `Pvi`, `P1o`, `M1o`, `Ovi`, `Ivi`, `i9e`, `Mvi`, `bVi`, `nqt`/`ae`, `o9e`, `A1o`, `sPs`, `_vi`, `T1o`, `GRt`, `Cvi`, `vvi`, `x1o`, `Rvi`, `bqo`, `Bxn`, `Gmt`, `Z_r`, `FCt`, `Ser`, the constants `C1o`, `tjt`, `$1o`, `Avi`, `RVn`, `Lxt`, `om`, `lIe`, `MVe`, `PVn`.
- Repository source read this session: `platform/git-process.ts`, `platform/git.ts`, `platform/git-failure-kind.ts`, `shared/git-failure-classifiers.ts`, `shared/errors.ts`, `shared/notification-types.ts`, `shared/path-containment.ts`, `shared/github-base-url.ts`, `orchestrators/plugin/clone-cache.ts`, `orchestrators/plugin/clone-gc.ts`, `orchestrators/plugin/install-clone-probe.ts`, `orchestrators/plugin/update-preflight.ts`, `orchestrators/plugin/git-source-probe.ts`, `orchestrators/plugin/update-flow.ts`, `orchestrators/marketplace/{add,clone-swap,update,shared}.ts`, `domain/name.ts`, `domain/source.ts`, `features/lib/{https-git-host/server.ts,https-git-host/cgi.ts,hermetic-git.ts,git-marketplace.ts,git-plugin.ts}`, `eslint.config.js` `NETWORK_SEAMS`.

### Secondary (MEDIUM confidence)
- `07-UPSTREAM-ANALYSIS.md` (docs and CHANGELOG readings, the 2024/2025 CVE fix lines).
- `/usr/share/doc/git/changelog.Debian.gz` (Ubuntu backports).

### Tertiary (LOW confidence)
- Web search snippets only for the November 2026 batch: [github.blog "Git security vulnerabilities announced"](https://github.blog/security/vulnerability-research/git-security-vulnerabilities-announced-7/), [openwall oss-security 2026/11/11/10](https://www.openwall.com/lists/oss-security/2026/11/11/10), [The Hacker News](https://thehackernews.com/2026/11/git-patches-flaw-that-lets-malicious.html), [Help Net Security](https://www.helpnetsecurity.com/?p=390990), [Rapid7 CVE-2026-111760](https://www.rapid7.com/db/vulnerabilities/cve-2026-111760/). None could be fetched (github.blog, openwall.com, nvd.nist.gov unresolvable in this session).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, no new dependency.
- Architecture: HIGH for the git mechanics (run), MEDIUM for the module layout (a recommendation).
- Pitfalls: HIGH; each was reproduced or read from code.
- CVE batch: LOW.

**Research date:** 2026-11-29
**Valid until:** 2026-12-29 (stable git behavior). Re-check the advisory batch before the README line lands.
