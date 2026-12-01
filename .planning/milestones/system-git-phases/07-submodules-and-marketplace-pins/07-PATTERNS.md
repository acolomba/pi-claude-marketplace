# Phase 7: Submodules and Marketplace Pins - Pattern Map

**Mapped:** 2026-11-29
**Files analyzed:** 27 (new and modified, from 07-CONTEXT.md and 07-RESEARCH.md)
**Analogs found:** 25 / 27

All paths below are relative to the repository root. Extension paths are under
`extensions/pi-claude-marketplace/` (abbreviated `X/`). Every analog is a
git-tracked source file.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `X/platform/git-process.ts` (mod) | platform process builder | request-response (subprocess) | itself: `SUBCOMMAND_RULES`, `LANES` | exact (extend) |
| `X/platform/git.ts` (mod: new verbs) | platform verb module | request-response | `fetchCommit`, `resolveRef`, `checkout` in the same file | exact |
| `X/orchestrators/marketplace/shared.ts` (mod: `GitOps` members) | port + default impl | DI port | `GitOps` / `DEFAULT_GIT_OPS` (lines 155-235) | exact |
| `X/domain/submodule-selection.ts` (new) | pure domain rule | transform | `X/domain/github-transport.ts` | role-match |
| `X/domain/directory-pin.ts` (optional new) | pure predicate | transform | `X/domain/github-transport.ts` / `isPinnedSource` in clone-cache.ts:997 | role-match |
| `X/domain/name.ts` (mod: reserved name + SHA refusal) | domain rule | transform | `reservedMarketplaceNameRefusal` (name.ts:103-123), `addedMarketplaceNameRefusal` (:135-145) | exact |
| `X/orchestrators/submodule-check.ts` (new, NETWORK_SEAMS) | orchestrator step | file-I/O + local git | `X/orchestrators/plugin/marketplace-tag-probe.ts` (seam header + injected seam) | role-match |
| `X/orchestrators/marketplace/submodule-step.ts` (new, NETWORK_SEAMS) | orchestrator step | request-response (network git) | `marketplace-tag-probe.ts`; `gitStagingSteps` (add.ts:1003-1040) | role-match |
| `X/orchestrators/marketplace/commit-pin-clone.ts` (new, NETWORK_SEAMS) | clone shape | request-response (network git) | `gitStagingSteps.stage` (add.ts:1012-1036), `cloneAtPin` (clone-cache.ts:179-224) | role-match |
| `X/orchestrators/marketplace/clone-swap.ts` (mod: clone-shape callback) | refresh/swap | file-I/O + network | `cloneIntoStaging` (clone-swap.ts:464-498) | exact |
| `X/orchestrators/marketplace/add.ts` (mod) | orchestrator ledger | request-response | itself: `gitStagingSteps`, `classifyAddError` (:385), `showsAddCause` (:1524), `handleAddFailure` (:1628) | exact |
| `X/orchestrators/marketplace/update.ts` (mod: refresh shape, reserved SHA refusal) | orchestrator ledger | request-response | update.ts:546 `reservedMarketplaceNameRefusal` call | exact |
| `X/orchestrators/plugin/update-flow.ts` (mod: PUP-2 sync shape) | orchestrator | request-response | `syncMarketplaceBySwap` (same file) | exact |
| `X/orchestrators/plugin/clone-cache.ts` (mod: mirror recursion, copy fill, fallback, new key) | cache seam | file-I/O + network | `copyMirrorAtCommit` / `copyGitDir` / `materializePluginCommitCopy` (:334-433), `refreshMirrorBySwap` (:679) | exact |
| `X/orchestrators/plugin/clone-gc.ts` (mod: widen `PER_COMMIT_KEY`) | gc utility | batch | clone-gc.ts:32, :50-70 | exact |
| `X/domain/clone-key.ts` (mod: submodule copy key) | key derivation | transform | `pluginCloneKey` / `pluginMirrorKey` | exact |
| `X/shared/errors.ts` (mod: `SubmoduleCommitMismatchError`, `SubmoduleCheckError`, `MarketplaceCommitRefusedError`) | error types | n/a | `PathContainmentError` (shared/path-containment.ts:21-30), `CapitalLetterCommitRefError` (add.ts:784-795) | exact |
| `X/shared/git-failure-classifiers.ts` (mod: `protocol-refused` -> `unsupported source`) | classifier table | transform | `GIT_FAILURE_ANSWERS` (:161-185) | exact |
| `eslint.config.js` (mod: `NETWORK_SEAMS`) | config | n/a | eslint.config.js:60-100 | exact |
| `test/platform/git-ops-fake.ts`, `git-ops-contract.ts`, `system-git-ops.ts` (mod) | test doubles | n/a | existing members `clone`/`checkout` (git-ops-fake.ts:20-60, system-git-ops.ts:73+) | exact |
| new test pairs: `test/domain/submodule-selection.test.ts`, `test/orchestrators/submodule-check.test.ts`, `test/orchestrators/marketplace/submodule-step.test.ts`, `test/orchestrators/marketplace/commit-pin-clone.test.ts` | test | n/a | `test/platform/git.test.ts`, `test/orchestrators/plugin/clone-cache.test.ts` (real git via `test/platform/git-test-repository.ts`) | role-match |
| architecture gates: `gate-targets.ts`, `no-shell-out.test.ts`, `hermetic-git-environment.test.ts`, `CREDENTIAL_LEAK_TARGETS`, `closed-set-enrollment`, `json-output-docs`, `catalog-uat` | test | n/a | existing entries for `marketplace-tag-probe.ts` | exact |
| `features/lib/git-submodules.ts` (new fixture) | harness fixture | file-I/O | `features/lib/git-plugin.ts` (`publishPluginRepository` :179-202, `pushPluginRepository` :209-222) | role-match |
| `features/lib/https-git-host/cgi.ts` (mod: `uploadpack.allowFilter`) | harness | request-response | `httpBackendArguments` (cgi.ts:51-64) | exact |
| `features/plugin/submodules.feature`, `features/marketplace/submodules.feature`, `features/marketplace/commit-pins.feature` (new) | behavioral test | n/a | `features/plugin/git-source.feature` | exact |
| `README.md` + `README.es.md` (submodule security note) | docs | n/a | — | no code analog |
| `docs/output-catalog.md`, `docs/json-output.md` rows | docs | n/a | existing rows for `CapitalLetterCommitRefError` | exact |

## Pattern Assignments

### `X/platform/git-process.ts` (operand rules, lanes, env)

**Subcommand union** (lines 149-159) -- add `"submodule" | "ls-files" | "grep" | "read-tree"`:
```typescript
export type GitSubcommand =
  | "clone" | "fetch" | "ls-remote" | "checkout" | "rev-parse"
  | "config" | "tag" | "update-ref" | "for-each-ref" | "version";
```

**Operand rules** (lines 370-408). Copy the rule shapes; `submodule` needs a new rule (`[...options, "--", ...operands]`, no `--end-of-options`, E-P7-17), `grep` a patterns-aware rule, `read-tree` uses `MARKER_RULE`, `ls-files` uses `NO_OPERANDS_RULE`:
```typescript
function optionsThenMarker(options, operands) {
  return operands.length === 0 ? [...options] : [...options, "--end-of-options", ...operands];
}
const MARKER_RULE: OperandRule = { accepts: () => true, words: optionsThenMarker };
const DASH_REFUSED_RULE: OperandRule = {
  accepts: (_options, operands) => !operands.some((operand) => operand.startsWith("-")),
  words: (options, operands) =>
    operands.length === 0 ? [...options] : [...options, ...operands, "--"],
};
const NO_OPERANDS_RULE: OperandRule = {
  accepts: (_options, operands) => operands.length === 0,
  words: (options) => options,
};
const SUBCOMMAND_RULES: Readonly<Record<GitSubcommand, SubcommandRule>> = {
  clone: { operands: MARKER_RULE, ssh: true },
  ...
  "update-ref": { operands: MARKER_RULE, ssh: false },
  "for-each-ref": { operands: MARKER_RULE, ssh: false },
  checkout: { operands: DASH_REFUSED_RULE, ssh: false },
  version: { operands: NO_OPERANDS_RULE, ssh: false },
};
```
`submodule` gets `ssh: true` (research Pattern 6 table). Per-subcommand env (`GIT_LITERAL_PATHSPECS=1` etc.) needs a new field on `SubcommandRule`, applied like `EnvironmentChange.variables` (lines 426-433).

**Lanes** (lines 478-498). `GIT_ALLOW_PROTOCOL` conversion replaces `derived: userProtocolList` (lines 456-475) with derived `-c protocol.<p>.allow=never` pairs; `LaneRules.pairs` is static today and needs a derived form. Lazy-fetch opt-in must skip `GIT_NO_LAZY_FETCH` from `DEFAULT_VARIABLES` (line ~696) on the network lane only:
```typescript
const LANES = {
  local: {
    removed: [],
    variables: { GIT_ALLOW_PROTOCOL: NO_PROTOCOL, GIT_SSH_COMMAND: "false",
                 GIT_NO_LAZY_FETCH: "1", GIT_LFS_SKIP_SMUDGE: "1" },
    derived: () => ({}),
    pairs: LOCAL_LANE_PAIRS,
  },
  network: { removed: ["GIT_ALLOW_PROTOCOL"], variables: {}, derived: userProtocolList, pairs: [] },
};
```
Request-only flags follow `sshTail` (lines 189-197): documented field, "only a network-lane X accepts it; any other request that asks is refused before anything starts". Use the same for the lazy-fetch flag and a `patterns` field for `grep`.

**Debug operation name** (lines 1052-1054): `operationOf` already yields `submodule update`, `ls-files -s`, `grep --cached` if the first option is that word -- order options accordingly.

**Allowed exits** (line 1080): `allowExit` is the mechanism for `for-each-ref --contains` exit 129 (Pitfall 2), as `SSH_CONFIG_READ` does (lines 505-513).

---

### `X/platform/git.ts` (new verbs: `updateSubmodules`, `listIndexEntries`, `readSubmodulePaths`, `grepCached`, `fetchPinRefs`, `refsContainCommit`, `setDetachedHead`, `readTreeHead`, `readGitlinkCommit`; `clone` option for recursion / filter / origin)

**Clone verb to extend** (lines 420-441). Replace the fixed `"--no-recurse-submodules"` with an option; correct the doc comment above (lines 415-419) that claims a failed clone always removes its directory (Pitfall 5):
```typescript
export async function clone(opts: CloneOptions, gitProcess: GitProcess = NODE_GIT_PROCESS): Promise<void> {
  await runRemote(
    {
      subcommand: "clone",
      options: [
        "--depth", "1", "--no-recurse-submodules",
        ...(opts.noCheckout === true ? ["--no-checkout"] : []),
        ...(opts.ref === undefined ? [] : [`--branch=${opts.ref}`]),
        ...(opts.singleBranch === true ? ["--single-branch"] : []),
      ],
      operands: [opts.url, opts.dir],
      url: opts.url,
      auth: opts.auth,
    },
    gitProcess,
  );
}
```
Options-interface doc style: `CloneOptions` (lines 74-113), one JSDoc per field citing the decision ID.

**Network verb in a clone dir** (`fetchCommit`, lines 466-494): read `recordedOriginUrl` first so the D-SG-16 pair applies -- copy for `fetchPinRefs` and the network-lane `submodule update` fallback:
```typescript
const url = await recordedOriginUrl(opts.dir, gitProcess);
await runRemote({ subcommand: "fetch", cwd: opts.dir, options, operands, url, auth: opts.auth }, gitProcess);
```

**Local read with allowed exit** (`resolveRef`, lines 584-599) -- copy for `refsContainCommit` (allowExit [129]) and `readGitlinkCommit` (raw `HEAD:<path>`, no `^{commit}`):
```typescript
const read = await gitProcess.run({
  subcommand: "rev-parse", lane: "local", cwd: opts.dir,
  options: ["--verify", "--quiet"], operands: [`${opts.ref}^{commit}`],
  allowExit: [REF_ABSENT], timeoutMs: gitTimeoutMs(),
});
return read.exitCode === REF_ABSENT ? undefined : read.stdout.trim();
```

**Local write** (`checkout`, lines 546-576): `lane: "local"`, `timeoutMs: gitTimeoutMs()`, and the `// eslint-disable-next-line no-await-in-loop -- <reason>` form for sequential git runs.

---

### `X/orchestrators/marketplace/shared.ts` (`GitOps` port)

Lines 155-223 (interface) and 225-235 (default). Each new member: JSDoc with IDs, opts-object signature, optional `auth?: GitAuthBundle` on network members; default binds `defaultGit.<verb>`:
```typescript
export const DEFAULT_GIT_OPS: GitOps = {
  clone: defaultGit.clone,
  fetchCommit: defaultGit.fetchCommit,
  checkout: defaultGit.checkout,
  ...
};
```
Also update the header comment "Six primitives" (line 5) and `clone`'s "no submodules" doc (lines 157-160).

---

### `X/domain/submodule-selection.ts` (pure, new)

**Analog:** `X/domain/github-transport.ts`. Copy the header style (lines 1-22: path line, requirement IDs, "The module is pure: the probe is a function the caller passes"), imports only from `shared/` and sibling `domain/` (lines 24-32, fallow `domain` zone allows only `shared/`), `readonly` exported result types (lines 34-40). Inject the grep answer as a function (`Mvi` result), exactly as `planMarketplaceClone` takes `probe`. Return `readonly string[] | "all"`. Keep each function under cognitive 15 (both ESLint and fallow).

### `X/domain/name.ts` (reserved name + SHA ref)

Copy `reservedMarketplaceNameRefusal` (lines 103-123) for a sibling `reservedShaRefRefusal(name, ref)`; set `RESERVED_MARKETPLACE_NAMES` (lines 83-90) already holds the names. Chain it in `addedMarketplaceNameRefusal` (lines 135-145) with `??`, and at update.ts:546. Wording is upstream's sentence verbatim (CONTEXT follow-up), so carry the `// eslint-disable-next-line ... -- <reason>` comment form used at line 117 if a lint rule fires. No anthropics exemption (unlike line 111).

---

### `X/orchestrators/submodule-check.ts`, `X/orchestrators/marketplace/submodule-step.ts`, `X/orchestrators/marketplace/commit-pin-clone.ts` (new seams)

**Analog:** `X/orchestrators/plugin/marketplace-tag-probe.ts`.

**Header** (lines 1-33): purpose, NFR-5 amendment ID, a "Gate placement. This module is listed in `eslint.config.js`'s `NETWORK_SEAMS`" paragraph, AUTH-09 note.

**Injected seam with frozen default** (lines 48-56) -- or take `GitOps` as a parameter like clone-cache does:
```typescript
export interface MarketplaceTagListingSeam {
  readonly listRemoteTags: typeof listRemoteTags;
  readonly listLocalTags: typeof listLocalTags;
}
const REAL_MARKETPLACE_TAG_LISTING_SEAM: MarketplaceTagListingSeam = Object.freeze({
  listRemoteTags, listLocalTags,
});
```

**SHA clone shape** -- copy the attempt structure of `gitStagingSteps.stage` (add.ts:1012-1036) so the SHA steps and the submodule step run *inside* `attempt` (Pattern 2):
```typescript
await cloneOverGitHubTransports({
  plan, notes: cloneNotes, subject: source.raw, surface: "marketplace",
  beforeRetry: () => clearStagingDir(removalOps, stagingDir),
  attempt: (attempt) => gitOps.clone({ dir: stagingDir, url: attempt.url,
    ...(source.ref !== undefined && { ref: source.ref, singleBranch: true }),
    ...(attempt.transport === "https" && { auth }) }),
});
await writeOwnershipMarker(stagingDir);
```
Pin-ladder precedent for "no-checkout clone, then fetch, then checkout": `cloneAtPin` (clone-cache.ts:179-224) and `asPinnedCommitMissing` (:225) for mapping a failure to a typed refusal.

**Containment** in submodule-check: `assertPathInside(cloneRoot, path.join(cloneRoot, p), "submodule path")` from `X/shared/path-safety.ts` (implementation in `shared/path-containment.ts:106-143`). Debug detail through `hookDebugLog` (`X/shared/debug-log.ts`).

---

### `X/orchestrators/marketplace/clone-swap.ts` (clone-shape callback)

**`cloneIntoStaging`** (lines 464-498) -- replace the inline `args.gitOps.clone(...)` in `attempt` with `args.cloneShape(stagingDir, attempt)`; keep the `refreshFailure` + `cleanupStaging` catch (lines 488-497), which already removes staging on any shape failure (Pitfall 5):
```typescript
await cloneOverGitHubTransports({
  plan,
  attempt: (attempt) =>
    args.gitOps.clone({ dir: stagingDir, url: attempt.url,
      ...(args.ref !== undefined && { ref: args.ref, singleBranch: true }),
      ...attemptAuth(args, attempt) }),
  beforeRetry: () => removalOps.rm(stagingDir, { recursive: true, force: true }),
  ...
});
if (args.ownershipMarker) { await writeOwnershipMarker(stagingDir); }
```
Add the field to `CloneSwapArgs` (lines 197-257) with the same readonly + JSDoc style as `reclone: () => Promise<TransportPlan>`. Freshness for a SHA ref is already offline (`checkFreshness`, lines 381-398) -- no change needed there.

---

### `X/orchestrators/marketplace/add.ts`

- **Refusal class**: copy `CapitalLetterCommitRefError` (lines 784-795) for the SHA refusals (or put `MarketplaceCommitRefusedError` in `shared/errors.ts`); it extends a classified base so `classifyAddError` (line 385+) needs at most one rung.
- **Cause shown**: add the new classes to `showsAddCause` (lines 1524-1532).
- **Standalone rethrow gap** (Pitfall 3): `handleAddFailure` (lines 1628-1654) rethrows when `classifyAddError` returns undefined (`if (!orchestrated) { throw err; }`). The `GIT_FAILURE_ANSWERS` change below makes `protocol-refused` classify, so the row renders; the `update-ref` failure needs an explicit typed class or kind mapping.
- **SHA dispatch**: SHA detection reuses `LOWER_CASE_COMMIT_ID_RE` (line 762); route a lowercase SHA to the commit-pin shape in `gitStagingSteps` (line 952 caller, 1003 def) instead of `--branch=<sha>`.

### `X/shared/git-failure-classifiers.ts`

`GIT_FAILURE_ANSWERS` (lines 161-185): change `"protocol-refused": "unknown rule"` to `"unsupported source"`, and update the doc list above (lines 145-160). Check the `satisfies` type admits `"unsupported source"` in `GitFailureClassification["reason"]`.

### `X/shared/errors.ts` (new error classes)

Copy `PathContainmentError` (`shared/path-containment.ts:21-30`): `extends Error`, readonly fields, `this.name`, doc comment with decision IDs; pass `{ cause }` as in `GitHubTransportsFailedError` (errors.ts:1551-1566). Messages through D-SG-33 wording; `redactCredentials` on message text where a URL can appear (line 1560).

---

### `X/orchestrators/plugin/clone-cache.ts`

**Copy then checkout** (lines 334-352) -- extend `copyGitDir` to also delete every `.git/modules/**/index`, then after `checkout` run the local-lane `updateSubmodules`, fallback on `protocol-refused`, then the check:
```typescript
async function copyGitDir(gitDir: string, staging: string): Promise<void> {
  await mkdir(staging, { recursive: true });
  await cp(gitDir, path.join(staging, ".git"), { recursive: true, verbatimSymlinks: true });
  await rm(path.join(staging, ".git", "index"), { force: true });
}
```
**Failure-kind gate** (line 78 `isGitFailureOf`, used at line 382): use `isGitFailureOf(err, ["protocol-refused"])` for the D-SG-36 fallback trigger.
**Staging cleanup on failure** (lines 378-387): `cleanupStaging(ops, staging, "...")` then `appendLeakToError(err, leak)` -- every new failure (check refusal, containment) must go through this so nothing is promoted.
**Copy key** (`materializePluginCommitCopy`, lines 401-433, `pluginCloneKey(args.cloneUrl, args.sha)` at 411): submodule-filled copies take a distinct key; widen `PER_COMMIT_KEY` in clone-gc.ts in the same change.
**Mirror recursion**: `refreshMirrorBySwap` (line 679) and the cold mirror clone pass the recursive clone option for github/url only; git-subdir and `isPinnedSource` (line 997) keep `--no-recurse-submodules`.
**Tag copy** (`materializeMarketplaceTagClone`, lines 1100-1150, `copyGitDir` at 1140): same submodule step + lazy-fetch checkout (CONTEXT follow-up).

### `X/orchestrators/plugin/clone-gc.ts`

Line 32: `const PER_COMMIT_KEY = /^([0-9a-f]{12})-[0-9a-f]{12}$/;` -- widen to accept the submodule-copy suffix while keeping group 1 as the mirror key (used at line 62).

---

### `eslint.config.js` (`NETWORK_SEAMS`, lines 60-100)

One line per new seam, comment first:
```javascript
  // D-SG-09: lists a git marketplace's remote tags (ls-remote) and a directory's local tags.
  "extensions/pi-claude-marketplace/orchestrators/plugin/marketplace-tag-probe.ts",
```
Same commit: `gate-targets.ts`, `no-shell-out.test.ts`, `hermetic-git-environment.test.ts`, `CREDENTIAL_LEAK_TARGETS`.

### Test doubles (`test/platform/git-ops-fake.ts`, `git-ops-contract.ts`, `system-git-ops.ts`)

Each new `GitOps` member: a recorded-calls array in `GitOpsFakeCalls` and an optional `<verb>Error` option (git-ops-fake.ts:20-60), the failure built like `checkoutFailure` (line 86, a `GitCommandError` with `operation` and `exitCode`), a contract case in `git-ops-contract.ts`, and a binding in `systemGitOps` (system-git-ops.ts:73+, `clone: (options) => clone(options, systemGit)`). Type-only imports of production contracts in fakes (CONVENTIONS).

### `features/lib/git-submodules.ts` (new fixture)

Copy `publishPluginRepository` / `pushPluginRepository` (features/lib/git-plugin.ts:179-222): take a `GitRepositoryHost`, use `host.repositoryPath(name)`, `runGit(workTree, host.gitHome, ...)` (hermetic env), return a typed repository record with `revisions`. Gitlinks via `git update-index --add --cacheinfo 160000,<sha>,<path>`, `.gitmodules` via `git config -f`, relative `../<repo>.git` URLs; planted variants (`file://`, absolute path, `ext::` marker, missing commit). Earlier-release mirror writer: extend `features/lib/git-clones.ts`.

### `features/lib/https-git-host/cgi.ts`

`httpBackendArguments` (lines 51-64): add `-c uploadpack.allowFilter=true` (all policies or a new policy member); update `test/architecture/https-git-host-cgi.test.ts`.

### Feature files

Copy `features/plugin/git-source.feature` (lines 1-36): Feature blurb naming the loopback host; `Given the git repository ... holds these plugins`, `Given the marketplace ... offers these plugins from git repositories`, `When the user runs "/claude:plugin install ..."`, `Then the result lists these plugins` table, `Then the git host receives these requests` table (list exact rows; failed submodule clones show two 404 `info/refs`, Pitfall 6), `When the user reloads pi` / `Then the session offers these skills`. New env step for `GIT_ALLOW_PROTOCOL` belongs in `git-host.steps.ts`. Must pass under `adapter` and `builtin` profiles.

## Shared Patterns

### Git process discipline (D-SG-01)
**Source:** `X/platform/git-process.ts` `SUBCOMMAND_RULES` (lines 397-408). **Apply to:** every new subcommand. Only `platform/git.ts` imports the process module; orchestrators reach it through `GitOps`.

### Network seam gate (NFR-5, BLOCK F)
**Source:** `eslint.config.js:60-100`; seam header in `marketplace-tag-probe.ts:24-31`. **Apply to:** `submodule-check.ts`, `submodule-step.ts`, `commit-pin-clone.ts`. A pure `domain/` module never names `gitOps`.

### Staging cleanup (MA-9, NFR-3)
**Source:** `clone-swap.ts:488-497`, `clone-cache.ts:378-387` (`cleanupStaging` + `appendLeakToError`). **Apply to:** every failure of a clone shape, submodule step, and commit check.

### Typed errors and reasons (D-PL7-01, D-SG-31..35)
**Source:** `shared/path-containment.ts:21-30`, `add.ts:784-795`, `classifyAddError` (add.ts:385), `GIT_FAILURE_ANSWERS` (git-failure-classifiers.ts:161-185). **Apply to:** all new refusals; enroll in `docs/output-catalog.md`, `docs/json-output.md`.

### Containment (NFR-10)
**Source:** `assertPathInside` (`X/shared/path-safety.ts`, impl `shared/path-containment.ts:106-143`). **Apply to:** every submodule path after each update.

### Transport retry boundary (D-SG-18)
**Source:** `cloneOverGitHubTransports` usage in add.ts:1018-1034 and clone-swap.ts:468-484. **Apply to:** SHA path and marketplace submodule step run inside `attempt`; `beforeRetry` clears staging.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `README.md` / `README.es.md` submodule note | docs | n/a | Use the research draft text (07-RESEARCH.md "README note") and the `readme` skill; omit the unverified 2026 line |
| `grep` patterns operand rule in git-process.ts | operand rule | n/a | No existing rule takes repeated `-e <p>` before `--`; design from E-P7-17 |

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{platform,domain,orchestrators,shared}`, `features/lib`, `features/plugin`, `features/marketplace`, `test/platform`, `eslint.config.js`
**Files scanned:** ~25
**Pattern extraction date:** 2026-11-29
