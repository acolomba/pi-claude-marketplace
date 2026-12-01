# Phase 7 (Submodules and Marketplace Pins): upstream evidence and gray areas

Scope check: this phase touches the install lifecycle and marketplace add/update, which a Claude Code user
recognizes, so upstream parity applies (AGENTS.md "Upstream parity").

Evidence base, observed 2026-11-29:

- Claude Code 2.1.332 binary, strings dump `cc332-strings.txt` (scratchpad). Minified names below are 2.1.332's.
- Docs: `code.claude.com/docs/en/plugin-marketplaces` ("Keep unused submodules out of the clone") and
  `code.claude.com/docs/en/plugins/marketplace-reference.md` ("Git submodules in the marketplace repository",
  marketplace source `ref` row).
- Upstream CHANGELOG (raw.githubusercontent.com, main): 2.1.7 "Fixed plugins with git submodules not being fully
  initialized when installed"; 2.1.74 "Fixed marketplace update not syncing git submodules"; 2.1.295 "only the
  submodules that hold plugin files are now fetched"; 2.1.323 "Changed marketplace and plugin installs to fail when a
  git submodule isn't on the commit its repository records"; 2.1.325 "Changed marketplace `ref` to accept the full ID
  of any commit on a branch or tag" (the docs say v2.1.324).
- Project code on `features/system-git`.

**Correction to earlier research.** The two feature flags take `he(flag,{safe:!0})`. `safe` is the value returned on
any failure or absence, so **both are ON by default**. The FEATURES.md E-SG-06/E-SG-07 notes ("behind a feature flag")
read them as off. Reader:

```js
function he(t,{safe:e}){try{let{value:n,source:r}=On(t,e),o=!xy();return Hqr({value:n,source:r,defaultHost:o},e)}catch{return e}}
function Hqr(o,t){return o.value===!t&&o.source==="payload"&&o.defaultHost?!t:t}
```

A flag differs from `safe` only when Anthropic's remote payload says so **and** the client uses the default API host
(`!hasUsedNonDefaultHost()`). It acts as a server-side kill switch. A user cannot turn it on or off: no env variable or
setting was found. Confidence HIGH.

---

## A. Plugin clones

### A1. Clone command (`GHi`, github and url sources)

```js
async function GHi(e,n,o,g,{isDirectoryPlugin:h,noSubmodules:y=!1,timeoutMs:k}={}){ ...
 Y=y?["-c","submodule.recurse=false"]:[], Q=[...C.inCheckoutArgs,...Y],
 _e=[...AHt,...H,...Y,"clone","--depth","1",...y?["--no-recurse-submodules"]:["--recurse-submodules","--shallow-submodules"]];
 if(o&&!g)_e.push("--branch",o); if(g)_e.push("--no-checkout"); _e.push("--",e,n);
```

- Default: `git <AHt> <pinArgs> clone --depth 1 --recurse-submodules --shallow-submodules [--branch <ref>] -- <url> <dir>`.
- `noSubmodules` (the directory pin, A4): `-c submodule.recurse=false` on the clone and on every in-checkout
  command, plus `clone --no-recurse-submodules`.
- `AHt` is `-c core.sshCommand=ssh -o BatchMode=yes -o StrictHostKeyChecking=yes`. `pinArgs` are the protocol bans,
  `init.defaultRefFormat=files`, and `core.longpaths=true` (C). The clone has no `core.hooksPath` pair: `Bn` is only
  in `inCheckoutArgs`.
- git-subdir (`QHi`): `clone --depth 1 [--filter=tree:0] --no-checkout [--branch]`, then sparse-checkout and
  `read-tree -u --reset`. It has no recursion flag and runs no submodule step, so **a git-subdir plugin never gets
  submodules**. Confidence HIGH.

### A2. SHA-pin path: no submodule update after checkout

With a `sha`: the clone is `--no-checkout` (still with `--recurse-submodules --shallow-submodules`), then
`fetch --upload-pack=git-upload-pack --depth 1 origin <sha>`, with the `--unshallow [origin <ref>]` fallback, then
`checkout <sha>` (through `FCt`, the work-tree lane), then `rev-parse HEAD` must equal the SHA. **No
`git submodule update` follows.** The binary has exactly one `"submodule","update"` call site: the marketplace step
(B). git's clone runs its submodule step only after its own checkout, and `checkout <sha>` does not recurse, because
`submodule.recurse` is unset. So a SHA-pinned plugin gets its `.gitmodules` but empty submodule directories.

Upstream knows this. The repair path that re-fetches a missing plugin at its installed commit throws such a copy away:

```js
Un=(Dn===void 0?void 0:await $Gt(Dn,co).then(async(uo)=>{let _o=Wp(uo.path,".gitmodules");if(await Yb(_o)==="gone")return uo;
 await fl(uo.path)...,t(`${g} has a .gitmodules file, and a fetch at its installed commit ${Dn.sha.substring(0,12)} brings no submodules;
 fetching its source as the marketplace lists it instead. \`claude plugin update\` records the commit then in use`,{level:"warn"})
```

Confidence HIGH that no submodule update runs. Whether a plugin entry that sets `sha` stays without submodules on
purpose, or by oversight, is unknown.

### A3. Update and re-clone

A plugin update or reinstall clones afresh into a temporary path through the same `$Gt` → `GHi` path, with the same
flags. Upstream has no plugin mirror and no in-place fetch. Confidence HIGH.

### A4. `directoryPin` (answers Q20)

```js
directoryPin:cwe(e,xt)??null            // e = plugin id, xt = source (install, update, and load-repair sites)
function cwe(e,n){{if(!e.endsWith(`@${rr}`))return;if(!je(n))return;let o=n.sha;return typeof o==="string"&&o!==""?o:void 0}return}
var rr="anthropic-plugin-directory"
case"github": ... zHi(e.repo,k,e.ref,e.sha,{noSubmodules:n.directoryPin!==null, ...})
```

`directoryPin` is the listed `sha` of a plugin whose id ends in `@anthropic-plugin-directory`, Anthropic's
reviewed-plugin directory (`Lge` / `UCo`: `e===rr` and a `nameRegistration` of `built-in` or `none`). Only then are
submodules off. A directory-pinned `url` source with a SHA also saves a "copy proof" of the reviewed tree (`Ppt`). For
every other marketplace, `directoryPin` is `null` and submodules are on. `je(n)` was not resolved. It most likely tests
for a git source object. Confidence HIGH for the marketplace-name gate, MEDIUM for `je`.

### A5. Submodule commit check (`o9e`), on by default

```js
var yvi="tengu_tidal_kestrel", Svi="Could not confirm that this repository's submodules are on their recorded commits. Refusing to use it. Run with --debug for the reason.";
async function o9e({checkoutDir:e,inCheckoutArgs:n,env:o}){if(!he(yvi,{safe:!0}))return;try{await hvi(R1o(e,".git","modules"))}catch(g){if(V(g))return}return A1o(e,"",{...})}
```

- It runs after every plugin clone (`GHi`) and after the marketplace submodule step. It is skipped when
  `.git/modules` is absent, which is always the case on the SHA path.
- `A1o` walks the gitlinks (`ls-files -s -z`, mode `160000`) and recurses into nested submodules. For each path:
  - It is refused if the path is, or sits under, a symlink or a file (`blocked`), if it holds files but has no `.git`
    entry (`untracked`), or if it cannot be read.
  - An empty or missing directory (`absent`) is skipped. That covers submodules the marketplace step did not select.
  - `rev-parse --verify -q HEAD:<path>` (the recorded commit) must equal `rev-parse --verify -q HEAD` inside the
    submodule, else: `SHA pin verification failed: submodule <p> is on commit <x>, but its parent repository records
    <y>. The submodule's remote may have removed the recorded commit, or have a branch named after it. Refusing to use
    this repository; ask the repository's maintainer to fix the submodule.` (errorKind `sha_pin_mismatch`).
  - Any listing or read problem gives the generic `Svi` refusal, plus a warn-level debug line
    `Could not check a clone's submodules: ...`.
- The gate is `tengu_tidal_kestrel` with `safe:true`, so it is ON (see the correction). Confidence HIGH.

---

## B. Marketplace clones

### B1. Clone (`bqo`)

```js
let H=g&&g.length>0, z=Uvt(o), ie=[...AHt,...Y,"clone",...z===void 0?["--depth","1"]:[]];
if((H||z!==void 0)&&uTs(e))ie.push("--filter=blob:none"); if(H)ie.push("--no-checkout"); else ie.push("--no-recurse-submodules");
if(z!==void 0)ie.push("--no-checkout","--origin","origin"); else if(o)ie.push("--branch",o); ie.push("--",e,n);
... Ge=He.code===0&&z!==void 0?await Bxn(...):void 0, ze=Ge??He,
Ke=ze.code===0&&!H?await H1o({checkoutDir:n,manifestPath:h,inCheckoutArgs:Q,env:_e,deadline:(Ge===void 0?Ae:performance.now())+Se}):void 0;
if(Ke?.pinRefusal!==void 0)return{code:1,stderr:Ke.pinRefusal.message,...}; let Ze={...Ke?.result??ze,...}
```

- Order: clone with `--no-recurse-submodules`, then the SHA steps if a SHA ref is set (D), then the submodule step
  (`H1o`). A sparse marketplace (`sparsePaths` or `--sparse`) skips the submodule step entirely.
- The submodule step's deadline is what remains of the clone timeout. It restarts after the SHA steps.
- `uTs`: `--filter=blob:none` only for `https` and `ssh` (`et=["https","ssh"]`).

### B2. Which submodules "hold plugin files" (`H1o` → `xvi` → `Pvi`, `Ovi`, `Ivi`, `Mvi`)

1. Recorded submodules: `bVi` reads `.gitmodules` through `git config --file - --no-includes -z --get-regexp
   '^submodule\..*\.path$'`. If `.gitmodules` is absent, the step is skipped. `nqt` lists the gitlinks with
   `ls-files -s -z` (mode 160000). The candidate set is the intersection of the two. If either read fails, the
   result is `"all"`.
2. `Pvi` reads the marketplace file at the source's `path` (default `.claude-plugin/marketplace.json`) and also the
   default path. For each entry with a string `source`, `"."` is a root plugin. A `./x` source is normalized (`\` to
   `/`, lower-cased, `..` dropped) into a plugin path. An unreadable file or a bad schema gives `"all"`, with the warn
   line `Could not read the marketplace clone's plugin paths, fetching every submodule: ...`. Object sources (github,
   url, ...) add nothing.
3. `Ovi`: every tracked symlink (mode 120000) with a relative target adds its target directory. A link under a
   non-directory gives `"all"` (`A tracked link in the marketplace clone is not under real directories...`).
4. `Ivi`: a submodule is selected when its path (lower-cased, with `/` appended) is a prefix of a plugin path, or a
   plugin path is a prefix of it. In words: the submodule contains the plugin, or the plugin contains the submodule.
5. A root plugin (`"source": "."` or `"./"`) works on an all-or-none basis:
   - A root `SKILL.md` gives `"all"`.
   - Otherwise the step collects candidate paths: the component directories
     `["commands","skills","agents","hooks","themes","output-styles","monitors","workflows","bin","hljs"]`, plus every
     `./x` or `${CLAUDE_PLUGIN_ROOT}/x` path (regex `Cvi`) in the root entry's fields, in `plugin.json` (two candidate
     locations, `x1o`), and in `.mcp.json`, `.lsp.json`, `hooks/hooks.json`, and `monitors/monitors.json`.
   - If any candidate path or link target points into a submodule, the result is `"all"`. Otherwise
     `git grep --cached -q -a -i -F -e <sub> -e <sub with \> ... -- :(literal,icase)<file>...` searches the root
     files and the root plugin's config files for submodule paths. A hit gives `"all"`, no hit gives `[]` (none), and
     a grep error gives `"all"`.
   - An entry string that is exactly `.` or `./` gives `"all"`.
6. Caps: more than 10,000 paths gives `"all"`, and a path list longer than 24,000 characters gives `"all"`.
7. Command:
   `git <inCheckoutArgs> [-c submodule.active=.] submodule update --init --recursive --depth 1 [-- <paths>]`, with env
   `GIT_LITERAL_PATHSPECS=1, GIT_GLOB_PATHSPECS=0, GIT_NOGLOB_PATHSPECS=0, GIT_ICASE_PATHSPECS=0` (`GRt`). The
   `-c submodule.active=.` pair and the empty path list appear only in the `"all"` case. Zero selected submodules
   means the command does not run. Debug line: `Marketplace clone: <n> submodules recorded, fetching <m|all>`.
8. After a successful update, `o9e` runs (A5). Its refusal fails the clone.

Docs match the rule ("The plugin is inside the submodule / The submodule is inside the plugin / A symbolic link points
into the submodule"; for a root plugin "every submodule in the repository or none"; a root `SKILL.md` or an unreadable
file gives every submodule; a sparse marketplace fetches no submodule). Confidence HIGH.

### B3. Update and failure

- Update: the freshness check `ejt` (`ls-remote`, or for a SHA ref a comparison with HEAD), then a re-clone through
  `bqo`, so the selection runs again on every re-clone, then the swap (D-SG-10 already ports the swap). Confidence
  HIGH.
- A submodule step that fails makes `Ze` the submodule command's result (`code !== 0`). That takes the
  `git clone failed` path, so **the add fails, and an update keeps the old checkout**. There is no warn-and-continue.
  A timeout gets the `Git clone timed out after <n>s ... CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` remedy. Confidence HIGH.

---

## C. Hardening on submodule commands

- `inCheckoutArgs = [...Bn, ...AHt, ...pinArgs]`:
  - `Bn = ["-c","core.hooksPath=/dev/null","-c","core.fsmonitor="]`.
  - `pinArgs = nn(env) + ["-c","init.defaultRefFormat=files"] + ["-c","core.longpaths=true"]`.
  - `nn = Qt + tn`, where `Qt = protocol.{ext,fd,git,ftp,ftps}.allow=never` and `tn` adds
    `protocol.<p>.allow=never` for each of `https, http, ssh, file` that a user `GIT_ALLOW_PROTOCOL` leaves out.
- Env:
  - `en()` **removes `GIT_ALLOW_PROTOCOL`** from git's environment. Upstream turns it into `-c` bans.
  - `dSt = {GIT_LFS_SKIP_SMUDGE:"1"}`, `GIT_DEFAULT_REF_FORMAT=files`, and `GIT_CEILING_DIRECTORIES=<parent>`.
  - Repo-pointer variables are stripped (`cSt`). The ssh variant is resolved.
  - The submodule update also gets the `GRt` literal-pathspec variables.
- `protocol.file.allow=never` appears only in upstream's read-only lane (`SE`). The network clone and submodule
  commands do not carry it. `submodule.recurse=false` appears only with `noSubmodules`.
- Submodule URLs: upstream does **no** URL check of its own. No `.gitmodules` `url` reads were found; the only
  `.gitmodules` reads are for `path` keys. It relies on git:
  - The `-c` bans reach the submodule clones through `GIT_CONFIG_PARAMETERS`.
  - git's default `protocol.file.allow=user` refuses `file://` and local paths for submodules, because git runs
    submodule operations with `GIT_PROTOCOL_FROM_USER=0`. This has held since git 2.38.1, CVE-2022-39253.
  - git's own name and path checks cover the rest.
- Upstream's own check is `o9e`'s path walk (symlink, file, untracked) and the commit compare.
- No git version check (D-SG-06 already records this). Confidence HIGH for the lists, MEDIUM for "no URL check"
  (absence of evidence).

---

## D. SHA-ref marketplace path

- Gate: `Uvt(e){return e!==void 0&&KL(e)&&he("tengu_tender_raven",{safe:!0})?e:void 0}`, with
  `KL = /^[0-9a-f]{40}$|^[0-9a-f]{64}$/` (lower case only). It is ON by default and changes only through the server
  kill switch. Docs: "the full lowercase SHA of a commit on a branch or tag ... A SHA requires Claude Code v2.1.324 or
  later and is refused for a marketplace with a reserved name". Confidence HIGH.
- Sequence, in `bqo` then `Bxn`:
  1. `clone [--filter=blob:none] --no-recurse-submodules --no-checkout --origin origin -- <url> <dir>`. No `--depth`
     (full history) and no `--branch`.
  2. `fetch --upload-pack=git-upload-pack --no-tags --no-recurse-submodules origin
     +refs/heads/*:refs/marketplace-pin/heads/* +refs/tags/*:refs/marketplace-pin/tags/*`.
  3. Containment: `for-each-ref --count=1 --contains <sha> refs/marketplace-pin/` must print something. With
     `heldBy` (a managed marketplace that follows a branch), the command is instead
     `for-each-ref --format=%(refname) --contains <sha> refs/marketplace-pin/heads/<ref> [refs/marketplace-pin/tags/<ref>]`.
     Exit 129 (old git) or no match fails with errorKind `sha_pin_mismatch`:
     ``Refusing to use commit <sha>, set as this marketplace's `ref`: no branch or tag of this repository holds it. Check that the id is right and that the commit is still on a branch or tag. If your organization manages this marketplace, ask your administrator.``
     The `heldBy` form says ``Refusing to use commit <sha>: `<ref>`, which this marketplace follows, does not hold it.``
  4. `update-ref --no-deref HEAD <sha>`, then `rev-parse --verify -q HEAD` must equal the SHA, else
     ``Refusing to use this repository: git did not read <sha>, set as this marketplace's `ref`, as a commit id here. Check that the id has the right length for this repository (40 or 64 digits).``
  5. `read-tree -u --reset HEAD`, through the work-tree lane. A sparse marketplace runs its sparse steps instead.
  6. The submodule step (B2), with a fresh deadline.
- Freshness (`ejt`): `if(o!==void 0&&KL(o))return o===z?"current":"stale"`. The same SHA means no network and nothing
  done. A changed SHA (the user edited `ref`) means stale, then the full SHA re-clone and the swap. This compare is
  not flag-gated.
- Refusals:
  - Uppercase:
    ``Refusing to clone: this marketplace's `ref` (<ref>) looks like a commit id with capital letters, which git would read as a branch name that can move. Write the id in lowercase. If your organization manages this marketplace, ask your administrator.``
    (`Hxn`, reached through `Uvt`, so in 2.1.332 it carries the same flag.)
  - Reserved name (`Gmt`, checked on the marketplace's own `name` after the download, through `Z_r`):
    `The name '<name>' is reserved for official Anthropic marketplaces, which follow a branch or tag. Remove \`ref\`, or use a branch or tag.`
    `J6` = the 14 official names, the community names, and the directory names. **There is no anthropics-owner
    exception for the SHA refusal.**
  - The SHA path also enables `$xn`/`glt` checks for links into `.git` when a plugin copy fails (that is plugin-copy
    hardening, outside this phase).

---

## E. Pi today (features/system-git, after phases 1 to 6)

| Area | Pi now | Gap |
|---|---|---|
| Plugin clone flags | `platform/git.ts:420-445` `clone()` always passes `--depth 1 --no-recurse-submodules`, plus `--branch=<ref> --single-branch` (clone-cache.ts:156-162). The header says "NOT exposed: submodules" (`git.ts:51`). | No `--recurse-submodules --shallow-submodules` and no `clone` option to select it. |
| Plugin SHA path | `clone-cache.ts:179-215` `cloneAtPin`: `clone --no-checkout`, `fetchCommit` (`git.ts:466`, depth 1 then unshallow), `checkout <pin> --`, then compare `rev-parse HEAD`. | Matches upstream, and upstream fetches no submodules here (A2). Missing: the `.gitmodules` discard in the repair path, and `o9e` (it no-ops here anyway). |
| Plugin storage model | Unpinned sources: URL-keyed **mirror** (`materializeOrRefreshPluginMirror`, clone-cache.ts:545) plus a **per-commit copy** made by copying `.git` and running a local checkout (`checkoutGitDirCopy` :334, `copyMirrorAtCommit` :360, `seedOnePluginMirror` :893). Mirror refresh goes through `refreshCloneBySwap` (clone-swap.ts:455-485, `--no-recurse-submodules`). | Upstream has no mirror or copy. A `.git` copy plus `checkout` brings no submodule work trees, so submodules need a separate design (G5). |
| Hardening | `git-process.ts:312-339` `configPairs` puts `-c submodule.recurse=false` on **every** command (upstream: only with `noSubmodules`), and adds hooks, fsmonitor, and the ext/fd/git/ftp/ftps bans. The network lane keeps the user's `GIT_ALLOW_PROTOCOL` minus the banned set (`:446-474`); upstream strips it and turns it into bans. `GIT_LFS_SKIP_SMUDGE=1` (`:689`). `protocol.file.allow=never` is on the local lane only (`:422`). | `GitSubcommand` (`:149-159`) has no `submodule`, `ls-files`, `grep`, or `read-tree`. Each needs an operand rule (E7). Check against real git that `-c submodule.recurse=false` leaves `clone --recurse-submodules` and `submodule update --recursive` working. |
| Marketplace clone | `add.ts:1018-1035` and `clone-swap.ts:467-480`: `clone --depth 1 --no-recurse-submodules [--branch=<ref> --single-branch]`. No submodule step. No sparse support. | SG-SUB-02 is missing entirely: the selection rule, `submodule update`, and `o9e`. |
| SHA marketplace ref | `add.ts:762-792, 874-880`: an uppercase SHA ref is refused (`CapitalLetterCommitRefError`). A lowercase SHA goes to `--branch=<sha>` and fails as a missing ref (D-SG-10 note). `clone-swap.ts:252, 388-390`: freshness already compares a SHA ref with HEAD (case-insensitive). | SG-PIN-01 is missing: the full-depth `--filter=blob:none --no-checkout --origin origin` clone, the `refs/marketplace-pin/*` fetch, `for-each-ref --contains`, `update-ref --no-deref`, `read-tree`, the three refusal messages, and the reserved-name SHA refusal (`domain/name.ts:83-120` has the names but no SHA rule). |
| Version floor | No probe (D-SG-06). | README note planned for Phase 8. |

---

## F. Security

- **CVE-2024-32002** (recursive clone, a symlinked submodule path on case-insensitive file systems, leads to a hook
  RCE), **CVE-2024-32004** (local clone of a crafted repository, dubious ownership), **CVE-2024-32465** (local clone
  from a crafted archive, lazy fetch). Fixed in 2.39.4, 2.40.2, 2.41.1, 2.42.2, 2.43.4, 2.44.1, and 2.45.1
  (May 2024). From memory, MEDIUM.
- **CVE-2025-48384** (CR in a config value, submodule hooks path, leads to a write and a hook run on a recursive
  clone), **CVE-2025-48385** (bundle-uri protocol injection), **CVE-2025-48386** (wincred overflow). Fixed in 2.43.7,
  2.44.4, 2.45.4, 2.46.4, 2.47.3, 2.48.2, 2.49.1, and 2.50.1 (July 2025). Web search plus the Ubuntu changelog,
  MEDIUM-HIGH.
- November 2026 batch: fixes in 2.50.2, 2.51.3, 2.52.1, 2.53.1, 2.54.1, 2.55.1, and 2.56.1, reportedly including a
  recursive-submodule code-execution CVE (GHSA-vp2w-7xxj-jvxr). This comes from a search-engine summary only, and
  the CVE ids it quoted look unreliable. openwall.com and github.blog are outside this session's network allowlist.
  **LOW: verify before citing.**
- What the settings mitigate:
  - `protocol.file.allow=never`: refuses `file://` and local-path submodule URLs even when the user config or
    `GIT_ALLOW_PROTOCOL` allows them. That closes the local-clone vectors (32004/32465 and CVE-2022-39253).
  - `protocol.ext.allow=never` (already set): blocks `ext::` command URLs in `.gitmodules`.
  - `core.hooksPath=/dev/null` plus the per-hook `hook.<name>.enabled=false` (already set): defuses the hook-run
    payload of 32002 and 48384 for hooks git runs in the **superproject**. Submodule hooks run in child processes
    that inherit `-c` through `GIT_CONFIG_PARAMETERS`, so they are covered too, unless a planted `core.hooksPath` in a
    module's own config wins. Command-line `-c` beats repository config, so the `-c` value should win. MEDIUM.
  - `--shallow-submodules`: limits the size of the download only. It is no security control.
  - `GIT_LFS_SKIP_SMUDGE=1`: no LFS filter download.
- Sandbox git: `git version 2.43.0`, package `1:2.43.0-1ubuntu7.4`, whose changelog backports CVE-2024-32002, 32004,
  32465, CVE-2025-48384, 48385, 48386, 27613, 27614, and 46835. No 2026 entries. So the upstream version number alone
  misstates the risk on distro gits.

---

## G. Gray areas for the maintainer

1. **SHA-ref marketplace path behind `tengu_tender_raven`.** Upstream: on by default; only Anthropic's server can turn
   it off. Options: (a) always on; (b) behind an env opt-out; (c) off. **Recommend (a)**: it is the default
   user-visible behavior, and Pi cannot read the payload, which is a capability gap.
2. **Submodule commit check `o9e` (`tengu_tidal_kestrel`).** It is on by default, so the same reasoning applies.
   **Recommend porting it always on**, with both messages, reworded under D-SG-33.
3. **Marketplace selection rule: exact port or "all".** Upstream applies the full B2 rule since 2.1.295, and the docs
   promise it. Options: (a) exact port, including the root-plugin text scan with `git grep --cached`, the caps, and
   the `"all"` fallbacks; (b) the subdirectory rule only, with `"all"` for a root plugin; (c) always `"all"` (the
   pre-2.1.295 behavior). **Recommend (a)**. (c) breaks the docs' contract and times out on large submodules, and (b)
   is a partial divergence with no license.
4. **`directoryPin` (Q20).** It keys on the `anthropic-plugin-directory` marketplace, Anthropic's reviewed catalog,
   which Pi cannot reach (capability gap). Pi reserves that name and lets only `anthropics/*` GitHub repositories use
   it. Options: (a) omit it and record a capability-gap decision; (b) port the condition literally (submodules off
   for a SHA-listed plugin of a marketplace with that name). **Recommend (a)**. (b) is close to dead code and has no
   copy-proof partner.
5. **Pi's mirror and per-commit copy model has no upstream analogue (biggest design question).** A `.git` copy plus
   `checkout` cannot fill submodule work trees. Options:
   - (a) after the copy's checkout, run `submodule update --init --recursive --depth 1` on the network lane. This
     breaks the warm-cache offline promise of NFR-5 whenever a plugin has submodules.
   - (b) also copy `.git/modules` and run the submodule update on the local lane, falling back to a fresh recursive
     clone when a commit is missing.
   - (c) give a source whose tree has `.gitmodules` no mirror: clone it fresh with recursion per install or update,
     as upstream does, keyed by commit.

   **Recommend (c)**, or (b) with the (c) fallback if the maintainer wants warm copies. Ask, because it touches
   D-SG-10's mirror swap and NFR-5's wording.
6. **SHA-pinned plugins get no submodules upstream (A2).** Options: (a) parity, with no submodule update after
   `checkout <sha>`, plus the repair-path `.gitmodules` discard; (b) run
   `submodule update --init --recursive --depth 1` after the checkout. "Upstream looks wrong" is no license, so this
   is the user's call. **Recommend (a)**. Record that such plugins are broken upstream too.
7. **Submodule URL strictness beyond upstream.** SG-SUB-01 asks for "the same protocol and containment rules as the
   parent". Upstream relies on git and the `-c` bans, plus `o9e`'s path walk, with no URL validation of its own.
   There is one real divergence today: Pi keeps a user `GIT_ALLOW_PROTOCOL` that names `file`, which lets `file://`
   submodules through, while upstream strips the variable and git's default `user` policy refuses them. Options:
   - (a) port upstream's `GIT_ALLOW_PROTOCOL`-to-`-c` conversion on the network lane. That is parity, and it changes
     D-SG-05's lane rule.
   - (b) add `-c protocol.file.allow=never` to `submodule update` and to the recursive plugin clone. This is stricter
     than upstream, and it would also refuse a `file://` plugin source that upstream accepts, so scope it to the
     submodule step: on the clone it applies to the parent URL as well.
   - (c) also pre-read `.gitmodules` URLs and refuse non-https/ssh or relative ones. No upstream analogue.

   **Recommend (a)**, and ask about (b) for the `submodule update` command only. Do not take (c).
8. **Containment of submodule paths (NFR-10).** Upstream's `o9e` refuses a submodule path under a symlink or a file,
   and git's 2.45.1+ fixes refuse symlinked submodule paths. Options: (a) `o9e` only; (b) also run `assertPathInside`
   (realpath) on each initialized submodule after the update. **Recommend (a) plus (b)**: (b) is NFR-10, a recorded
   project constraint, so the divergence is licensed and has no user-visible effect on good repositories.
9. **Git version floor for the submodule CVEs.** Upstream has no probe (D-SG-06). Options: (a) a README note naming
   the fix lines, with a reminder that distro backports exist; (b) a runtime warning below a version; (c) refuse
   recursion below a version. **Recommend (a)**, because (b) and (c) misfire on backported distro gits, as the sandbox
   shows. Re-verify the November 2026 batch first.
10. **Failure of the marketplace submodule step.** Upstream fails the add, and an update keeps the old checkout.
    There is no partial success. **Recommend parity.** The only choice left is which D-PL7-01 reason it maps to
    (probably the clone's failure reason, with git's output under D-SG-31/32).
11. **`-c submodule.recurse=false` on every Pi command.** Upstream sets it only with `noSubmodules`. Options: keep it
    (after a real-git test shows that the explicit `--recurse-submodules` and `submodule update --recursive` still
    work) or leave it off the submodule-bearing commands. **Recommend a test, then drop it from those commands if it
    interferes.**
12. **Reserved name plus SHA ref.** Upstream refuses a SHA ref for every reserved name, with no anthropics exception.
    **Recommend parity**: a new refusal next to `reservedMarketplaceNameRefusal`.
13. **`heldBy` (managed marketplaces following a branch).** Pi has no managed settings (capability gap). **Recommend
    porting only the no-`heldBy` containment form** ("no branch or tag of this repository holds it").
14. **Full-history download on the SHA path.** Upstream clones without `--depth`, using `--filter=blob:none` only over
    https/ssh. That costs more disk and network than the depth-1 clones. **Recommend parity**: containment needs the
    commit graph. A `file://` or local test host gets a full clone with no filter.
15. **Q21 (does the phase ship in this milestone?).** The maintainer said every optional item is in scope. Upstream
    has all three behaviors on by default, so **recommend shipping it**. A split is possible: SG-PIN-01 and SG-SUB-02
    are self-contained, and SG-SUB-01 carries the G5 design question.
