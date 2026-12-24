# Phase 11: HTTP Hooks - Research

**Researched:** 2026-12-16
**Domain:** Pi extension hooks bridge: a new `http` hook executor, one sanctioned request module, an address guard, a URL allowlist in the extension's own config files
**Confidence:** HIGH for the module choice, the guard, the allowlist rules, and where the executor joins (measured on Claude Code 2.1.348 and on Node 22.22.2 and 26.15.0, and read from the source at `e75d5380`). MEDIUM for Node 24 (documents only) and for the failure-notice wording. LOW for the items listed in the Assumptions Log.

## Path placeholders

| Placeholder | Meaning |
|---|---|
| `<ROOT>` | the repository root (this worktree) |
| `<EXT>` | `<ROOT>/extensions/pi-claude-marketplace` |
| `<SCRATCH>` | the session scratch directory that holds the probe rigs (`11-probe/` from the discuss step, `11-research/` from this step) |
| `<claude-binary>` | the installed Claude Code 2.1.348 executable that the probes ran |
| `<node22>`, `<node26>` | the system Node 22.22.2 and a Homebrew Node 26.15.0 on the probe machine |

## Evidence tags

- `[VERIFIED: <path>:<lines>]`: read this session with `git show e75d5380:<path>`; values are quoted verbatim beside the claim.
- `[PROBE]`: measured this session in `<SCRATCH>/11-research/`, Claude Code 2.1.348 in a network namespace with a loopback-only stand-in, or Node in `unshare -rn`/`unshare -rnm`. All traffic stayed in the namespace.
- `[UPSTREAM-PROBE]`: measured in the discuss step and recorded in `11-UPSTREAM-PROBE.md`. Not measured again.
- `[CITED: <doc>]`: read from a document (Claude Code's hooks reference as saved in `<SCRATCH>/11-probe/docs/hooks.md`, or nodejs.org).
- `[ASSUMED]`: not verified this session.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run, so the decisions that the roadmap leaves to the maintainer are settled here and wait for their review. This phase adds a use of the network, so the first plan writes the decision row and the NFR-5 amendment before any code.

#### Upstream evidence

- `11-UPSTREAM-PROBE.md`, Claude Code 2.1.348, measured on the wire. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

#### The network rule (D-RG11-01, amends NFR-5; HTYP-03, HTYP-04)

- During a session, an `http` hook of an installed plugin sends one `POST` of the hook's JSON input to its `url`, from one new module in `platform/`. It sends only to a URL that the allowlist lets through, follows no redirect, and adds no credential except the header values that `allowedEnvVars` names. No command that NFR-5 keeps off the network runs a hook.
- The same rules hold in each mode and in a child. The gate for an untrusted project stays.

#### The allowlist (D-RG11-02)

- Two keys, `allowedHttpHookUrls` and `httpHookAllowedEnvVars`, in the config files `claude-plugins.json` and `claude-plugins.local.json` of both scopes. The lists of all files add up, as in Claude Code.
- No list means that every URL is allowed. An empty list blocks every `http` hook. `*` is a wildcard, the host in any case, the path as written.
- A config file that does not parse blocks every `http` hook. It never reads as "no list".

#### Addresses (D-RG11-03)

- The guard as measured: an IP address in the URL is refused only when it is link-local, metadata, or reserved. A host name is refused when it resolves to a private or a link-local address. Loopback is allowed.
- The connection goes to the address that the guard checked, so a second lookup cannot change it. Node's `fetch` gives no such control without a banned package. The research compares `node:http` and `node:https` with their own `lookup`, which needs the one new exemption in `no-network-modules` and not in `fetch-chokepoint`.

#### Answers (D-RG11-04)

- The table of the probe, with `onFailure`, the timeout of 600 seconds, and the saved file for a large context. The result reader of Phase 1 reads the JSON.
- `SessionStart` skips the type. `async` and `once` have no effect. `if` acts as measured.
- The variables that Claude Code never fills in headers (its own API keys) are never filled here either.
- Every shown URL goes through `redactShownText`. `info` lists each host that a plugin's hooks call, with no query and no path.

#### Proxy and certificates (D-RG11-05)

- `NODE_EXTRA_CA_CERTS` works with no code. A proxy variable is honored only if the chosen module can do it without a package. Else it is a named difference, and a request goes out directly.

#### Install (D-RG11-06)

- The type leaves the list of unsupported hook types on the events that take it, and a plugin with only such hooks installs without `--partial`. Install does not ask a question, as in Claude Code. `info` shows the hosts before an install.

#### Questions for the research

- The module question of D-RG11-03, with a test server, TLS, timeouts, a streamed body over the limit, and cancellation.
- Where each of the 14 admitted events maps a failure, as a table.
- What other code of ours parses the config files, and whether an older version drops or keeps the two new keys.

### Claude's Discretion

CONTEXT.md has no "Claude's Discretion" section. The research prompt adds one design rule: the maintainer may still change the default of the allowlist (no list: allow all, or block all), so the design keeps that default in one place.

### Deferred Ideas (OUT OF SCOPE)

CONTEXT.md has no "Deferred Ideas" section. Its phase boundary puts these out of the phase: managed settings (Pi has no such layer, a named Pi limit); reading Claude Code's own settings files; any change to Pi (D-RG-02).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| HTYP-03 | An `http` hook sends its input as a JSON `POST` to its `url` and reads the response as Claude Code does (an empty 2xx, a JSON 2xx, any other body, a non-2xx status, a failed connection, a timeout, and `onFailure`). Header values take only the variables in `allowedEnvVars`. **[decision]** | Request module (Q1), answer table and event table (Q3), header interpolation and the credential list, which matches the existing `REMOTE_SINK_DENIED_NAMES` exactly (Q3, Pattern 5), failure mapping into `HookFailure` (Pattern 4) |
| HTYP-04 | The network use of an `http` hook has a decision row under NFR-5, and one sanctioned request module under the `fetch-chokepoint` rule. The URL allowlist has a recorded home, a recorded default when it is absent, and a recorded rule for redirects, for private and loopback addresses, and for a run with no user present. A refused request names the reason. **[decision]** | Rule-pack change (Q1: the exemption belongs in `no-network-modules`, so HTYP-04's wording and ROADMAP success criterion 4 need a one-word fix, see Open Question 1), guard table (Q2), allowlist matcher and config keys (Q4), refusal sentences (Pattern 3) |
</phase_requirements>

## Project Constraints (from AGENTS.md)

- Upstream parity is the default for every user-visible decision. A divergence needs a recorded decision with an ID or a Pi capability gap.
- NFR-5: every use of the network needs a decision row under Key Decisions in `.planning/PROJECT.md`. `list`, `info` without `--fetch`, `uninstall`, `marketplace remove`, and a load without `autoapply` must not touch the network.
- IL-4: no telemetry. IL-2: all output through `shared/notification-dispatch.ts`; no `process.stdout`/`process.stderr`; no `console.*` except `shared/debug-log.ts`.
- NFR-1: disk writes atomic. NFR-10: containment roots. NFR-2: no fix needs a Pi restart. NFR-3: retry-safe.
- Rule-pack chokepoints (`rule-packs/architecture.json`): `no-network-modules` and `fetch-chokepoint` are the two that this phase touches. `child-process-chokepoint` is not touched.
- Fallow zones: `bridges-hooks` may import `domain`, `persistence`, `shared`, `platform`; `platform` may import `shared` only; `domain` may import `shared` and `platform`.
- ESLint BLOCK F (`NETWORK_SEAMS`) covers only `orchestrators/` and `domain/`. A new `platform/` module and a `bridges/hooks/` caller are outside it.
- Quality bar: `npm run check` green, including fallow (dead code, dupes, health with cognitive 15 and cyclomatic 20), 100% direct coverage per source-test pair, source/test pairing.
- A user-visible change to `/claude:plugin` behavior ships with a cucumber scenario that fails without the change.
- Comments and test titles cite decision and requirement IDs, never phases or plans. No comments on trivial code.
- No new npm package (also a constraint of this research). No change to Pi (D-RG-02).
- Tests use a hermetic home (`scripts/isolated-pi-home.mjs`); never touch the real `~/.pi`.
- Commit format per `.agents/skills/committing/SKILL.md`; no `--no-verify`.

## Summary

An `http` hook fits into the handler router that Phase 1 built with one table entry, one executor module in `bridges/hooks/`, and one request module in `platform/`. The router already has the slot: `HANDLER_SPECS` maps each runnable type to `{ execute, dedupeKey }`, and `RUNNABLE_HANDLER_TYPES` is the single list that makes a type run. Adding `"http"` there flips the partition from "not-yet" (dropped, `--partial`) to "runs" for every event except `SessionStart`, which the event table already marks as a type mismatch, as Claude Code does. That one flip is D-RG11-06, and it breaks a known set of unit tests that pin http as dropped.

The request module must be `node:http`/`node:https`, not `fetch`. Only the `http.request` family takes a `lookup` function, and a `lookup` of our own is the only way to check every address a name resolves to and then connect to that checked address while TLS keeps the host name for SNI and the certificate check. `fetch` needs an undici dispatcher for that, and `undici` is banned. The Node probes on 22.22.2 and 26.15.0 show every property the decision needs: the pinned connection, the kept TLS name, no redirect, an abort signal for the whole exchange, a body that can be cut while it streams, `NODE_EXTRA_CA_CERTS` with no code, and proxy variables through `http.Agent({ proxyEnv })` with no package. In proxied requests Node never calls our `lookup`, and in direct ones it does, which reproduces Claude Code's "a proxied request is not guard-checked" with no extra code. The rule-pack change is one `exclude` on `no-network-modules` (plus, recommended, `node:dns`/`dns` added to its list so the resolver stays in the same file); `fetch-chokepoint` does not change.

The guard, the allowlist matcher, the credential name list, and the answer table are measured precisely enough to port. The credential list for headers is already in the tree: the 32 names Claude Code refused and the 22 it filled match `REMOTE_SINK_DENIED_NAMES` in `domain/claude-credential-denylist.ts` exactly, and its pattern rules (`OTEL_*`, Bundler hosts, `GIT_CONFIG_*`, `CARGO_REGISTRIES_*_TOKEN`, `INPUT_` variants) matched every extra name probed. The config keys fit the `autoapply` precedent in `persistence/config-io.ts`, and every writer spreads the old file, so an older extension keeps the keys.

**Primary recommendation:** Build `platform/http-hook-request.ts` on `node:http`/`node:https` with a guarded `lookup` and a per-request agent, put the pure guard and allowlist rules in `domain/components/hooks/`, add `bridges/hooks/http-exec.ts` as the router's second executor, and keep the allowlist default in one exported constant beside the matcher.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Send one POST, pin the address, TLS, proxy agent, timeout, body bound | `platform/` (new `http-hook-request.ts`) | `shared/` | The only module that may import `node:http`/`node:https`/`node:dns`; mirrors `platform/hosted-manifest-fetch.ts` as the one `fetch` site |
| Address rules (which IP is refused, which sentence) | `domain/components/hooks/` (new, pure) | -- | Pure data and predicates, unit-testable with no socket; `platform/` cannot import `domain/`, so the request module takes the rule as a function argument |
| Allowlist pattern match, default when absent | `domain/components/hooks/` (new, pure) | -- | One constant for the default, one matcher; used by the executor and by `info` |
| Header interpolation and the credential list | `domain/` (existing `claude-credential-denylist.ts`) + `bridges/hooks/http-exec.ts` | -- | The list exists; the executor fills headers |
| Read the four config files for the two keys | `persistence/` (`config-io.ts` schema, `config-merge.ts` reader) | `bridges/hooks/` caller | Same home as `autoapply` and its four-file reader |
| Run an http hook for an event (translate input, call module, read answer, cap context, onFailure) | `bridges/hooks/` (new `http-exec.ts`, router entry) | `bridges/hooks/wire-protocol.ts` | The router and the command executor live here |
| Failure notice text and dedupe key | `bridges/hooks/` (`hook-labels.ts`, `dispatch.ts`, `on-failure.ts`, `handler-router.ts`) | `shared/redact-*` | Existing notice code keys on `handlerDecl.command` and needs a display identity |
| Hosts in `info` and install | `orchestrators/plugin/info.ts` | `domain/hooks-resolution.ts` | `info` already renders the hooks line from `hooksValue` with no file read |
| NFR-5 row, AGENTS.md constraint line | `.planning/PROJECT.md`, `AGENTS.md` | `docs/research/` | Decision first, per CONTEXT |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `node:http`, `node:https` | built in; floor `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0` | One POST with `lookup`, `signal`, `agent`, `ca` from `NODE_EXTRA_CA_CERTS` | Only Node API that takes a custom `lookup` per request [PROBE], [CITED: nodejs.org/api/http.html] |
| `node:dns` (`dns.lookup`) | built in | The resolver the guarded `lookup` wraps; `getaddrinfo`, so `/etc/hosts` and the system resolver apply, as in Claude Code (its unresolved name fails as `getaddrinfo ENOTFOUND nx.test`) | [PROBE] |
| `http.Agent({ proxyEnv })` | built in since v22.21.0 and v24.5.0, Stability 1.1 | Honors `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY` (and lower-case) with no package | [CITED: nodejs.org/api/http.html "Built-in Proxy Support", "Added in: v24.5.0, v22.21.0"], [PROBE] |
| `typebox` | existing | Two new optional keys in `CONFIG_SCHEMA` | [VERIFIED: persistence/config-io.ts:74-79] |
| `AbortSignal.timeout`, `AbortSignal.any` | built in | Whole-exchange timeout combined with Pi's `ctx.signal` | [PROBE] |

### Supporting (existing in-repo modules to reuse)

| Module | Purpose | When to Use |
|---------|---------|-------------|
| `domain/claude-credential-denylist.ts` (`REMOTE_SINK_DENIED_NAMES`, `matchesRemoteSinkNamePattern`) | Names never filled into a header | Every `$VAR` in a header [PROBE: names match exactly, see Pattern 5] |
| `bridges/hooks/wire-protocol.ts` (`normalizeClaudeStdout`, now private) | JSON answer reader | Export it (Phase 1 deferred the export to "the phase that first needs it") |
| `bridges/hooks/stream-text.ts` (`ceilingBound`) | One bound for hook output | Body bound, same rule as stdout (EXEC-02) |
| `bridges/hooks/timeout.ts` (`resolveTimeoutSeconds`, takes `handlerType`) | 600 s default, event defaults, SessionEnd cap | `handlerType: "http"` [VERIFIED: bridges/hooks/timeout.ts:143-155] |
| `bridges/hooks/context-cap.ts` (`capHookContext`) | 10,000-char cap and saved file | `additionalContext`/`systemMessage` of an http answer |
| `bridges/hooks/on-failure.ts` (`onFailureBlock`) | `onFailure: "block"` | Failure of an http hook |
| `shared/redact-absolute-paths.ts` (`redactShownText(text, urls)`) | URL redaction | Every shown URL and every debug line |
| `persistence/config-merge.ts` (`loadAutoapplyFiles` pattern) | Read the four config files most specific first | Template for the allowlist reader |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `node:http` + own `lookup` | global `fetch` | No `lookup` and no pinned address without an undici dispatcher (`undici` is banned); `Host` is a forbidden header in `fetch`, so the request cannot be sent to an IP with the name kept. Rejected. |
| Own IP rules | `net.BlockList` | `BlockList` matches `::ffff:`-mapped IPv4 against IPv4 subnets, but does not unwrap NAT64 (`64:ff9b::/96`), 6to4 (`2002::/16`), or IPv4-compatible (`::/96`) forms, which Claude Code unwraps [PROBE]. Use it, if at all, only after own unwrapping; own code is simpler and is needed anyway for the two message classes. |
| `proxyEnv` agent | ignore proxy variables (named difference) | Node at the floor supports it with no package, so D-RG11-05 says honor it. Stability 1.1 is the risk (Pitfall 9). |

**Installation:** none. No npm package is added.

**Version verification:** Node 22.22.2 (`<node22>`) and 26.15.0 (`<node26>`) probed. Node 24.15 is not installed on the probe machine; its claims rest on nodejs.org (proxy support added v24.5.0) [CITED].

## Package Legitimacy Audit

This phase installs no external package. The request module uses Node built-ins only.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | -- | -- | -- | -- | -- | -- |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Q1. The request module

### Comparison (Node 22.22.2 and 26.15.0 measured; 24.15 from documents)

| Need | `fetch` | `node:http`/`node:https` |
|---|---|---|
| Connect to exactly the checked address | Not possible without an undici `Agent` with `connect.lookup` (banned) | `lookup` option; Node calls it with `{ hints: 32, all: true }`, so it must answer an array `[{ address, family }]`. The connection goes to the answered address, and the `Host` header keeps the name [PROBE] |
| TLS with the host name kept | n/a | `https.request` keeps `hostname` for SNI and the certificate check: a pinned `localhost` passed with `NODE_EXTRA_CA_CERTS`; a pinned `pin.invalid` failed `ERR_TLS_CERT_ALTNAME_INVALID` [PROBE] |
| No redirect | `redirect: "manual"` | Never follows; a 302 comes back as a 302 [PROBE] |
| Whole-exchange timeout and abort | `signal` | `signal` option (since v15.3.0/v14.17.0): abort gives `AbortError`, code `ABORT_ERR`, message "The operation was aborted", with the reason as `cause` (`TimeoutError` for `AbortSignal.timeout`) [PROBE], [CITED] |
| Streamed body with a limit | `res.body` reader | `res.on("data")` plus `res.destroy()` past the limit; a 40 MiB stream stopped within ~100 ms [PROBE] |
| `NODE_EXTRA_CA_CERTS` | yes | yes, read at process start, no code [PROBE] |
| Self-signed, no CA | -- | `DEPTH_ZERO_SELF_SIGNED_CERT`, message `self-signed certificate` (26 appends "; if the root CA is installed locally, try running Node.js with --use-system-ca") [PROBE]. Claude Code prints `HTTP hook error: self signed certificate` [UPSTREAM-PROBE] |
| Proxy variables, no package | `NODE_USE_ENV_PROXY=1` changes the global dispatcher (Node 22 prints `[UNDICI-EHPA] Warning: EnvHttpProxyAgent is experimental`) | `new http.Agent({ proxyEnv })` / `new https.Agent({ proxyEnv, ca })`: HTTP proxy by absolute-form GET, HTTPS by CONNECT tunnel, lower-case variables, `NO_PROXY` [PROBE] |
| Guard and proxy together | -- | With a `proxyEnv` agent, Node **does not call** the request's `lookup` when it proxies (the proxy host is resolved by Node's default lookup), and **does call** it with the target host when `NO_PROXY` sends it direct, on both 22.22.2 and 26.15.0 [PROBE: proxy3.mjs]. That is Claude Code's rule (a proxied request is not guard-checked) with no code of ours |
| Refused connection | -- | `connect ECONNREFUSED 127.0.0.1:1` [PROBE]; Claude Code shows `connect ECONNREFUSED 127.0.0.1:18081` [PROBE] |
| Server drops the socket | -- | `socket hang up`, code `ECONNRESET` [PROBE], same text upstream [UPSTREAM-PROBE] |
| Error from our `lookup` | -- | Surfaces as the request's `error` with our own code and message (probed with `ERR_HTTP_HOOK_BLOCKED_ADDRESS`) [PROBE] |
| `NODE_USE_ENV_PROXY=1` in the environment | -- | The **global** agent then proxies even with a custom `lookup` [PROBE]. Always pass our own agent, never `agent: undefined` |
| Header value with CR or LF | -- | Throws synchronously `ERR_INVALID_CHAR` "Invalid character in header content [\"x-c\"]" [PROBE]. Claude Code strips them (`aInjected: yes`) [PROBE]. Strip CR/LF before the call |
| `Host` header in the hook's `headers` | forbidden | Honored, overrides [PROBE]; Claude Code also sends it (`host: evil.test`) [PROBE] |
| URL userinfo | -- | Node sends `Authorization: Basic` from `user:pass@` automatically, as Claude Code (axios) does [PROBE] (see Open Question 3) |

**Recommendation:** `node:http`/`node:https`, one request per hook, a fresh agent per request (`keepAlive: false`), `lookup` of our own, `signal` = `AbortSignal.any([AbortSignal.timeout(ms), ctxSignal])` when Pi gives a signal.

### Exact change of `rule-packs/architecture.json`

Today [VERIFIED: rule-packs/architecture.json:109-136]:

```json
{
  "id": "no-network-modules",
  "kind": "banned-import",
  "specifiers": [
    "node:http", "node:https", "http", "https", "node:net", "net", "node:tls", "tls",
    "node:dgram", "dgram", "node:http2", "http2", "undici"
  ],
  "files": ["extensions/pi-claude-marketplace/**"],
  "message": "IL-4 / NFR-5: the extension opens no network connection of its own. Git traffic goes through platform/git.ts and the git subprocesses platform/git-process.ts starts, and a hosted marketplace catalog is downloaded through platform/hosted-manifest-fetch.ts."
},
{
  "id": "fetch-chokepoint",
  "kind": "banned-call",
  "callees": ["fetch", "globalThis.fetch"],
  "files": ["extensions/pi-claude-marketplace/**"],
  "exclude": ["extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts"],
  "message": "IL-4 / NFR-5 / D-PL5-07 / D-SG-27: only platform/hosted-manifest-fetch.ts, for a hosted marketplace catalog, calls fetch."
}
```

Change only `no-network-modules`:

```json
{
  "id": "no-network-modules",
  "kind": "banned-import",
  "specifiers": [
    "node:http", "node:https", "http", "https", "node:net", "net", "node:tls", "tls",
    "node:dgram", "dgram", "node:http2", "http2", "node:dns", "dns", "undici"
  ],
  "files": ["extensions/pi-claude-marketplace/**"],
  "exclude": ["extensions/pi-claude-marketplace/platform/http-hook-request.ts"],
  "message": "IL-4 / NFR-5 / D-RG11-01: the extension opens no network connection of its own. Git traffic goes through platform/git.ts and the git subprocesses platform/git-process.ts starts, a hosted marketplace catalog is downloaded through platform/hosted-manifest-fetch.ts, and an http hook sends its request through platform/http-hook-request.ts."
}
```

Notes:
- `node:dns`/`dns` are not in the list today [VERIFIED: rule-packs/architecture.json:112-126, no `dns`], although `platform/hosted-manifest-fetch.ts` says "Closing that gap needs a resolver, which `no-network-modules` bans." [VERIFIED: platform/hosted-manifest-fetch.ts:11-13]. Adding `dns` makes that comment true and keeps the resolver in the one exempted file. It is a tightening, so it cannot break a caller (no extension file imports `node:dns` [VERIFIED: `git grep node:dns e75d5380 -- extensions` found nothing]).
- The `fallow rule-pack test` WARN check fails on an `exclude` glob that matches no analyzed file only for `files` globs [ASSUMED]; the file must exist in the same commit as the `exclude`.
- `fetch-chokepoint` keeps its one exclusion. HTYP-04 and ROADMAP success criterion 4 say "under the `fetch-chokepoint` rule"; CONTEXT D-RG11-03 says `no-network-modules`. The evidence supports CONTEXT (Open Question 1).

### Request shape (as Claude Code sends it)

[UPSTREAM-PROBE]: method `POST`, body = the hook's JSON input, default headers `accept: application/json, text/plain, */*`, `content-type: application/json`, `user-agent: axios/1.15.2`, `content-length`, `accept-encoding: gzip, compress, deflate, br`, `connection: keep-alive`. Hook headers override defaults. A hook header `Content-Length` is dropped with `[WARN] Hooks: HTTP hook header Content-Length ignored: ...`.

Recommendation: send `accept` and `content-type` as Claude Code does, set `content-length` ourselves, drop a hook's `Content-Length` and `Transfer-Encoding` with one debug line, send no `accept-encoding` (so the answer is not compressed; gzip handling upstream is in the "Not verified" list), and send no `user-agent` (Open Question 5).

## Q2. The address guard

Two checks, at two moments, as measured [PROBE: guard2-guard5], [UPSTREAM-PROBE]:

1. **Literal check, before any connection** (it happens before Claude Code's "POST to" debug line). The URL's host, after WHATWG URL parsing, is an IP literal. Refused only when it is link-local or metadata or one of the embedded forms of those.
2. **Name check, at connect, inside the lookup**. Every address the name resolves to is checked; one bad address refuses the request, and the message names it.

WHATWG URL parsing normalizes octal, hex, short, and trailing-dot IPv4 (`0251.0376.0251.0376`, `0xa9fea9fe`, `169.254.43518`, `169.254.169.254.` all become `169.254.169.254`) and keeps brackets in `hostname` for IPv6 (`[::1]`), so the check must strip the brackets; `net.isIP("[::1]")` is 0 [PROBE].

### Embedded IPv4 that both checks unwrap

| Form | Unwrapped? | Evidence |
|---|---|---|
| `::ffff:0:0/96` (IPv4-mapped) | yes | `::ffff:169.254.169.254` refused [PROBE] |
| `::/96` (IPv4-compatible, deprecated) | yes | `::a9fe:a9fe` refused, printed `::a9fe:a9fe` (literal) or `::169.254.169.254` (name) [PROBE] |
| `64:ff9b::/96` (NAT64) | yes | `64:ff9b::a9fe:a9fe` refused [PROBE] |
| `2002::/16` (6to4, IPv4 in bits 16-47) | yes | `2002:a9fe:a9fe::1` refused [PROBE] |
| `::ffff:0:0:0/96` (IPv4-translated) | **no** | `::ffff:0:a9fe:a9fe` sent [PROBE] |

### Literal in the URL

Refused, sentence `HTTP hook blocked: <addr> is a link-local, cloud metadata or reserved address. Use 127.0.0.1 or ::1 for a local server.` (`<addr>` printed in the URL-normalized form, e.g. `::ffff:a83f:8110`) [PROBE]:

| Range or address | Note |
|---|---|
| `169.254.0.0/16` | IPv4 link-local, includes `169.254.169.254` |
| `fe80::/10` | `febf::1` refused too |
| `100.100.100.200` | Alibaba metadata |
| `168.63.129.16` | Azure wire server |
| `192.0.0.192` | Oracle metadata |
| `fd00:ec2::254`, `fd00:ec2::23` | AWS IPv6 metadata, EKS pod identity |
| `fd20:ce::254` | GCP IPv6 metadata |
| `fd00:a9fe:a9fe::1` | (measured refused) |
| the four embedded forms above of any of these | -- |

Sent (not refused) as literals [PROBE]: `0.0.0.0`, `0.0.0.1`, `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10` (other than `100.100.100.200`), `198.18.0.0/15`, `240.0.0.1`, `255.255.255.255`, `224.0.0.1`, `ff02::1`, `[::]`, the documentation nets `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`, `fec0::5`, `fd00::5`, `fd00:c1::a9fe`, `fd00:ec2::5`, `2001:db8::5`, `100::1`, `::ffff:0:a9fe:a9fe`, `64:ff9b::a00:5`, `::ffff:10.0.0.5`.

The binary also names `169.254.170.23` and `[fd00:ec2::23]` (EKS), `fd00:ec2::/32`, and `224.0.0.0/4`, the latter in a sandbox context [PROBE: strings]; `169.254.170.23` is inside `169.254/16` anyway.

### Name that resolves

Two message classes [PROBE]:

- Class A, `HTTP hook blocked: <name> resolves to <addr> (private/link-local address). Loopback (127.0.0.1, ::1) is allowed for local dev.`: `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10` (includes `100.100.100.200`), `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `fc00::/7` (includes `fd00:ec2::254`), `fe80::/10`, `::`, and `::ffff:`-mapped forms of these.
- Class B, `HTTP hook blocked: <name> resolves to <addr>, which HTTP hooks may not reach. Loopback (127.0.0.1, ::1) is allowed for local dev.`: `168.63.129.16`, `192.0.0.192`, and the NAT64, 6to4, and IPv4-compatible embeddings of link-local or metadata addresses (`64:ff9b::a9fe:a9fe`, `2002:a9fe:a9fe::1`, `::a9fe:a9fe` printed `::169.254.169.254`).

Sent: `127.0.0.0/8`, `::1`, `::ffff:127.0.0.1`, public addresses, broadcast, multicast, `192.0.0.8`, the documentation nets, `198.18/15`, `240/4`, `2001:db8::/32`, `fec0::/10`, `64:ff9b::a00:5` (NAT64 of a private address), `2002:a00:5::1`, `::ffff:0:a9fe:a9fe`. There is no name list: `metadata.google.internal` and `localhost.localdomain` resolving to a public address were sent [PROBE].

**Several addresses:** every address is checked. Public plus private refused; private first refused; the message names the bad address (`two.test`, `twor.test`) [PROBE]. Public plus loopback (`mixl.test`) sent, and connected to `127.0.0.1` [PROBE]. Recommendation: answer the lookup with the full checked list (Node's `all: true` callback) so Node's own address selection (`autoSelectFamily`) stays as it is; every entry has passed the check.

**Nothing resolves:** `getaddrinfo ENOTFOUND nx.test`, a non-blocking hook error [PROBE]. Our `dns.lookup` gives the same `ENOTFOUND` text.

### `net.BlockList` vs own code

Own code. `BlockList` handles `::ffff:` mapping against IPv4 subnets but not NAT64, 6to4, or `::/96` [PROBE], and the guard needs two different sentences (class A, class B) and two rule sets (literal, name), which `BlockList` does not express. `platform/hosted-manifest-fetch.ts` already holds an IPv6 expander (`expandIpv6`) and IPv4 rules for its stricter text-only check [VERIFIED: platform/hosted-manifest-fetch.ts, `IPV4_EMBEDDING_PREFIXES`, `METADATA_IPV4_ADDRESSES` `100.100.100.200`, `168.63.129.16`, `192.0.0.192`]. Fallow's dupes gate will flag a copy; move the expander to a shared leaf (`shared/` or `domain/`) that both import, rather than copying it (Don't Hand-Roll).

## Q3. Where it joins Phase 1's dispatch

### The functions that start a command hook today

| Step | Function | File | Shared by http? |
|---|---|---|---|
| Event entry, epoch check | `compositeHandlerFor`, `toolResultCompositeHandler` (dispatch-time `runtime.currentGeneration()` check) | `bridges/hooks/dispatch.ts` | yes, unchanged |
| Matching, `if` | `matchingHooks` (matcher, then `ifFires(entry.ifPredicate, event, ctx, entry.claudeEvent, tool)`) | `dispatch.ts`, `bridges/hooks/if-field/index.ts` | yes, unchanged. `ifFires` answers `false` for `tool-less-event`, so on Stop a hook with `if` does not run, as measured [UPSTREAM-PROBE] [VERIFIED: if-field/index.ts:535-548] |
| Dedupe | `dedupeHooks` keyed by `hookDedupeKey(entry)` | `dispatch.ts`, `bridges/hooks/handler-router.ts` | yes, needs an `http` key (below) |
| Concurrency | `runHooks` (`Promise.all` over the bucket) | `dispatch.ts` | yes, unchanged |
| Type dispatch | `routeHookHandler(entry, event, ctx, pi, runtime, executors?)` -> `HANDLER_SPECS[type].execute` | `handler-router.ts` | add `http: { execute: dispatchHttpHook, dedupeKey: httpDedupeKey }` |
| Input | `buildTranslationContext`, `buildPayload(entry.claudeEvent, event, transCtx)`, `serializeWithTruncation` (256 KB cap, `_truncated`) | `dispatch-exec.ts` | yes; extract the payload part of `dispatchHookExec` into a helper both call |
| Timeout | `resolveTimeoutSeconds({ raw, event, pluginId, lane: "blocking", handlerType })` | `bridges/hooks/timeout.ts` | yes, `handlerType: "http"` (600 s default already in the table [VERIFIED: test/bridges/hooks/timeout.test.ts:513 `{ handlerType: "http", seconds: 600 }`]) |
| Answer reader | `parseHookStdout(exitCode, stdout, stderr, claudeEvent)` -> private `normalizeClaudeStdout(parsed, claudeEvent)` | `bridges/hooks/wire-protocol.ts` | export `normalizeClaudeStdout` (the "JSON answer reader" Phase 1 deferred); http adds its own preamble (empty body -> `{}`; not a JSON object -> failure) |
| Large context | `withCappedContext` -> `capHookContext` + `saveHookOutput` | `dispatch-exec.ts`, `context-cap.ts` | yes; source `"additionalContext"` (an http body is never plain-text context) |
| `onFailure` | `onFailureBlock(entry, facts, answer)` with `HookExitFacts { startFailed, timedOut, exitCode, stdout, stderr }`; head `[${entry.handlerDecl.command ?? ""}]: ${outcome}; blocking because onFailure is "block"` | `bridges/hooks/on-failure.ts` | yes, but the head must name the URL (`[<url>]: failed; ...` [UPSTREAM-PROBE]) |
| Failure notices | `failureNotices` (`command: entry.handlerDecl.command ?? ""`), `startFailureKey`, `showsFailures`, `hookFailureText` / `failureMessage` over `HookFailure` kinds `exit`, `missing-script`, `spawn`, `run` | `dispatch.ts`, `hook-labels.ts`, `exec-result.ts` | needs a display identity and a new kind (Pattern 4) |
| Debug lines | `hookDebugLog("exec: stderr (plugin/event): ...")` | `dispatch-exec.ts`, `shared/debug-log.ts` | yes; every line through `hookDebugLog`, which already runs `redactShownText` |
| Trust gate | `readAndCachePluginHooksWith`: `if (opts.scope === "project" && !routingState.isProjectTrusted(opts.cwd))` skips the project's hooks file | `bridges/hooks/event-router.ts:320` | yes, unchanged: a project-scope http hook never routes in an untrusted project |
| Async lanes | `async`/`asyncRewake` -> `spawnAndRegister` | `dispatch-exec.ts` | no: `async` and `once` have no effect on http [UPSTREAM-PROBE]; the http executor never looks at them |
| `/claude:plugin` commands | Pi runs extension commands before input handlers [VERIFIED: pi-coding-agent dist/core/agent-session.js:1737-1746 "Handle extension commands first"] | -- | so no `/claude:plugin` command, `list`/`info` included, runs a hook (NFR-5 holds) |

`handler-router.ts` must not import `dispatch.ts` (cycle); the new executor module must not either.

### Dedupe key

Measured [PROBE: dedupe]: http hooks dedupe by URL, exact (query included: `/d1?x=1` is separate from `/d1`), plus `if`. Headers and `timeout` do not count. The merged copy uses the last copy's fields (`/d3` sent `x-b: two`). The command key today is `JSON.stringify([entry.resolvedSource, decl.type, decl.shell ?? "bash", decl.command, decl.args ?? null, decl.if ?? ""])` [VERIFIED: bridges/hooks/handler-router.ts:45-56]. Recommendation:

```ts
// D-RG11-04: Claude Code merges http hooks by url and if; headers and timeout do not count.
function httpDedupeKey(entry: RoutingEntry): string {
  const decl = entry.handlerDecl;
  return JSON.stringify([entry.resolvedSource, decl.type, decl.url, decl.if ?? ""]);
}
```

`dedupeHooks` already keeps the first position and the last copy's `handlerDecl`, which matches "the last copy's fields".

### The answer table (Claude Code 2.1.348) [UPSTREAM-PROBE], [CITED: hooks.md 1113-1124, 1022-1025]

| Answer | Upstream result | Our mapping |
|---|---|---|
| 2xx, empty or whitespace body | success, read as `{}` (debug: `HTTP hook returned empty body, treating as empty JSON object` [PROBE]) | `noop` |
| 2xx, body `{}` or 204 | success | `noop` |
| 2xx, JSON object with decision fields (deny, block, `additionalContext`, `updatedInput`, `continue: false`, `systemMessage`) | same as a command hook's JSON on exit 0 | `normalizeClaudeStdout(parsed, claudeEvent)` |
| 2xx, other body (`plain`) | non-blocking error `HTTP hook must return JSON, but got non-JSON response body: <body>`; not added to context | `noop` + failure; `onFailure: "block"` blocks |
| 2xx, JSON that fails the schema (`{"continue":"yes"}`) | non-blocking error `Hook JSON output validation failed — continue: expected boolean, received string` | our reader is permissive (BACKLOG HOOKSCHEMAFAIL-01); same as the command lane today (Open Question 6) |
| `content-type` | not read | do not read |
| non-2xx (500, 404, 3xx) | non-blocking error `HTTP <status> from <url>`; body not read; a 302 is not followed | `noop` + failure |
| connection refused, reset, TLS failure, unresolved name | non-blocking error with the Node message | `noop` + failure |
| guard or allowlist refusal | non-blocking error with the refusal sentence | `noop` + failure |
| timeout | cancelled, output discarded, no decision | `noop` + `timedOut` (an `onFailure` "timed out" head) |
| 12 MiB body | accepted, context saved to a file | `ceilingBound` + `capHookContext` |
| `onFailure: "block"` | `[<url>]: failed; blocking because onFailure is "block"` / `timed out` | `onFailureBlock` with the URL as display identity |

Redaction of the shown URL: Claude Code does **not** redact the URL in the hook error text the stream carries (`HTTP 500 from http://u:sekrit@127.0.0.1:18080/r500?key=sk-query-secret&x=1`), and **does** redact it in its debug line (`HTTP hook POST to http://[REDACTED]@127.0.0.1:18080/r500?key=sk-query-secret&x=1`, `...?api_key=[REDACTED]`) [PROBE: redact]. D-RG11-04 makes every shown URL go through `redactShownText` here, a deliberate tightening (see Q6).

### The 14 admitted events against each kind of answer

Columns: **Runs** (http admitted on the event); **Decision** (what a JSON answer can do, as the command lane's JSON path); **Failure shown** (`showsFailures` [VERIFIED: bridges/hooks/dispatch.ts:710-727]); **`onFailure: "block"`**; **Timeout default**.

| Event | Runs | Decision from a 2xx JSON | Failure shown | `onFailure: "block"` | Default timeout |
|---|---|---|---|---|---|
| `PreToolUse` | yes | deny / ask / allow, `updatedInput`, `additionalContext` [UPSTREAM-PROBE] | yes | blocks the call | 600 s |
| `PostToolUse` | yes | `decision: "block"` reason to the model (`PostToolUse:Bash hook blocking error from command: "<url>": post-block` [UPSTREAM-PROBE]), context | yes | as exit 2 | 600 s |
| `PostToolUseFailure` | yes | context | yes | as exit 2 | 600 s [ASSUMED parity with command JSON path; upstream not verified] |
| `UserPromptSubmit` | yes | block, context [UPSTREAM-PROBE] | yes | blocks the prompt | 30 s (event default) [CITED: hooks.md 936-940] |
| `UserPromptExpansion` | yes | as command JSON | yes | blocks | 600 s [ASSUMED: not verified upstream] |
| `Stop` | yes | block -> continue with feedback [UPSTREAM-PROBE] | yes | ignored (D-CF5-18) | 600 s |
| `SubagentStop` | yes | as Stop | yes | ignored | 600 s [ASSUMED] |
| `SubagentStart` | yes | context | yes | as command | 600 s [ASSUMED] |
| `SessionStart` | **no**: type mismatch, as upstream (`Skipping HTTP hook ... HTTP hooks are not supported for SessionStart` [UPSTREAM-PROBE]) [VERIFIED: domain/components/hooks/handler-types.ts:28-29 `SessionStart: ["command", "mcp_tool"]`] | -- | -- | -- | -- |
| `SessionEnd` | yes | none | no | n/a | shares the 1.5 s budget [UPSTREAM-PROBE] |
| `PreCompact` | yes | as command JSON | yes | blocks compaction | 600 s [ASSUMED] |
| `PostCompact` | yes | none shown | no | n/a | 600 s [ASSUMED] |
| `StopFailure` | yes | output ignored | no (not a `FailureNoticeEvent`) | n/a | 600 s [ASSUMED] |
| `PostModelSwitch` | yes | context | yes | as command | 30 s (event default) [CITED: hooks.md 936-940] |

`EVENT_HANDLER_TYPES` already admits `http` on all but `SessionStart` [VERIFIED: domain/components/hooks/handler-types.ts:28-43, `NO_MODEL_TYPES: ["command", "http", "mcp_tool"]`, `EVERY_TYPE`], so this table needs no new admission code. The "ASSUMED" rows are the probe's "Not verified" list; per CONTEXT no scenario pins them.

## Q4. The config keys

### Schema today

[VERIFIED: persistence/config-io.ts:74-79]:

```ts
const CONFIG_SCHEMA = Type.Object({
  schemaVersion: Type.Optional(Type.Literal(1)),
  marketplaces: Type.Optional(Type.Record(Type.String(), MARKETPLACE_CONFIG_ENTRY_SCHEMA)),
  plugins: Type.Optional(Type.Record(Type.String(), PLUGIN_CONFIG_ENTRY_SCHEMA)),
  autoapply: Type.Optional(Type.Boolean()),
});
```

The comment above it says a forward-compatible new key does not fail validation (D-09). `loadConfig` answers `absent | invalid | valid`, and a valid result keeps unknown keys. Recommendation: add `allowedHttpHookUrls: Type.Optional(Type.Array(Type.String()))` and `httpHookAllowedEnvVars: Type.Optional(Type.Array(Type.String()))`, as `autoapply` was added. A wrong type then makes the file `invalid` for every command, which is the project's fail-closed rule for corrupt data, and also "a file that does not parse blocks every http hook".

### Readers and writers of the four files

| Who | What | Effect of the new keys |
|---|---|---|
| `persistence/config-io.ts` `loadConfig` / `saveConfig` | parse, validate, atomic write, `assertPathInside` | schema change only |
| `persistence/config-merge.ts` `loadMergedScopeConfig`, `mergeScopeConfigs` | merges base + local of one scope for `marketplaces`/`plugins` | the merge ignores other keys; the http reader is separate |
| `persistence/config-merge.ts` `loadAutoapplyFiles(project, user)` | reads all four files most specific first (project local, project base, user local, user base) | the template: a `loadHttpHookLists(project, user)` beside it, or one generalized four-file reader both call |
| `persistence/config-write-back.ts` (`writeMarketplaceConfigEntry`, `deleteMarketplaceConfigEntryWithCascade`, `writePluginConfigEntry`, `writeAutoapplyConfig`, `deletePluginConfigEntries`, `writeBatchedConfigEntries`) | every writer spreads `...current` | the keys survive every write |
| `orchestrators/plugin/shared.ts` `loadTargetLayers` | install/uninstall target layers; `invalid` -> unreadable | a bad value refuses the command (fail closed) |
| `orchestrators/reconcile/load.ts`, `autoapply-setting.ts` | load and `autoapply` | a bad value makes `effectiveAutoapply` invalid -> the load stays read-only, as today for any invalid file |
| `orchestrators/import/execute.ts`, `marketplace/add.ts`, `autoupdate.ts`, `remove.ts`, `uninstall.ts` | `loadConfig` callers | no new behavior |
| `orchestrators/reset/sweep.ts:244-250` | writes the base config from the records only when it is absent | never writes the new keys; leaves an existing file alone |
| `edge/completions/provider.ts` | completes `autoapply on/off` only | no new completion (no command sets the keys; Claude Code has none either) |
| `/claude:plugin import` | imports plugin and marketplace declarations | does not read Claude Code's `allowedHttpHookUrls` (reading Claude Code's settings files is out of scope) |

**Older extension versions:** the lenient schema keeps unknown keys and every writer spreads the current object, so an older version **keeps** both keys through every write [VERIFIED: persistence/config-write-back.ts writers spread `...current`]. It ignores them, and it runs no http hook anyway.

**A file that does not parse, at a session event, today:** the load reports and stays read-only; the hook routing table is rebuilt from the staged hooks files and does not read the config. So hooks run today whatever the config says. The new reader must be called by the http executor itself.

### When to read

Read the four files when an event dispatches at least one http hook, once per event dispatch, not at load: an edited list then applies on the next event with no `/reload`, and an unparsable file blocks at once. Four small file reads per such event are cheap. Cache nothing across events (Pitfall 6).

### The resolved lists, with the default in one place

```ts
// domain/components/hooks/http-allowlist.ts
/** D-RG11-02: the URL list when no config file names one. `undefined` lets every URL through. */
export const HTTP_HOOK_URLS_WHEN_UNSET: readonly string[] | undefined = undefined;

export type HttpHookLists =
  | { readonly kind: "unreadable"; readonly file: string }         // blocks every http hook
  | { readonly kind: "read"; readonly urls?: readonly string[]; readonly envVars?: readonly string[] };
```

The lists of all readable files concatenate (D-RG11-02, "add up"). `urls` is `undefined` only when no file names the key; then `HTTP_HOOK_URLS_WHEN_UNSET` applies. Changing that one constant to `[]` is the whole of the "block all by default" alternative.

### Allowlist matching, as measured [PROBE: allow2], [UPSTREAM-PROBE]

- Match against the WHATWG-normalized URL (`new URL(url).href`); the refusal message shows the URL as written. `.../ok/../no2` normalizes to `.../no2` and is refused by `ok*`.
- Scheme and host compare in any case; the path compares as written (case-sensitive).
- A trailing dot on the host is ignored (`localhost.` matched `http://localhost:*`).
- The default port is dropped (`loop.test:80` matched `http://loop.test/*`).
- The pattern is not percent-decoded (`o%6B*` did not match `ok1`; it matched `o%6Bx`); a space in a pattern matches `%20` (the pattern is itself URL-encoded the way the URL is).
- `*` matches any run of characters, `/` and `:` included. `?`, `.`, `[ab]` are literal.
- The query takes part in the match.
- `[]` refuses every URL; absent allows every URL.
- Refusal: `HTTP hook blocked: <url> does not match any pattern in allowedHttpHookUrls`, a WARN plus a non-blocking hook error.

Implementation shape: normalize the URL; split pattern on `*`; escape each piece for a regex (or match pieces in order with `indexOf`); compare the scheme://host part case-insensitively after the same trailing-dot and default-port normalization of the pattern. Keep the pattern compile linear (no nested quantifiers) for Sonar's regex rules.

### `httpHookAllowedEnvVars`

Measured upstream: when set, a variable fills a header only if both the hook's `allowedEnvVars` and the config list name it (intersection) [UPSTREAM-PROBE]. When unset, the hook's own list applies.

## Q5. Resolver, install, `info`

### Which modules list the unsupported hook types

| Module | Role | Change |
|---|---|---|
| `domain/components/hooks/handler-types.ts` | `RUNNABLE_HANDLER_TYPES = ["command"]` [VERIFIED: :46]; `classifyHandler` -> `runs` / `not-yet` / `type-mismatch` / `unknown-type` | add `"http"`; its header says a runnable type joins this list and the router and no other module gains a branch |
| `domain/components/hooks/partition.ts` | `not-yet` -> `dropped.push({ kind: "handler", event, matcher, handlerType })` | none |
| `domain/hooks-resolution.ts` `recordHooksConfig` | a dropped hook pushes `"hooks"` into `unsupported` and sets `droppedHooks` [VERIFIED: domain/hooks-resolution.ts:83-86] | none |
| `orchestrators/plugin/info.ts` `projectDroppedHookEntries`, `hookSummaryEntriesOf` | the dropped block of the hooks line | none; http hooks move to the supported block |
| `domain/components/hooks/schema.ts` | `requiredStringFields("http", ["url"])`: `url` must be a string, nothing more | see Pitfall 4 (URL validity) |

### What a plugin with `http` hooks shows today

An http hook on any event but `SessionStart` is dropped: the plugin resolves `partially-available`, install needs `--partial`, and `info` lists the hook in the dropped block. On `SessionStart` it is a type mismatch, which installs without `--partial` and shows `hook on SessionStart of type "http" will not run: Claude Code does not run http hooks on SessionStart` [VERIFIED: test/orchestrators/plugin/shared.test.ts:3841-3848].

### What pins it (each must change in the plan that flips the type)

| Pin | Location |
|---|---|
| `http: "not-yet"` (twice), `http: "type-mismatch"` | `test/domain/components/hooks/handler-types.test.ts:16,23,31` |
| http handlers dropped (`{ kind: "handler", ..., handlerType: "http" }`) | `test/domain/components/hooks/partition.test.ts:439-611` (five cases, one titled "HTYP-01: drops an http handler on PreToolUse, which Claude Code runs and the bridge does not yet") |
| SessionStart http mismatch | `test/domain/components/hooks/partition.test.ts:647`, `test/orchestrators/plugin/shared.test.ts:3841-3848` (stay true) |
| `HTTP_PRE_TOOL_USE_GROUP` "Claude Code runs it, and this extension drops it" | `test/orchestrators/plugin/info.test.ts:12309-12340` and its users |
| executors given an http entry (doubles, unaffected by the flip but read them) | `test/bridges/hooks/settle.test.ts:1055`, `test/bridges/hooks/subagent-start.test.ts:157` |
| schema: http with url / without url / non-string url | `test/domain/components/hooks/schema.test.ts:75,161-166` |
| docs | `docs/hooks-compatibility.md:564` row `` `http` ... ✗ not run yet ``; lines 317 and 405 ("only a `command` hook runs") |
| scenarios | `features/hook/handler-types.feature` uses `prompt` only, so no scenario pins http today [VERIFIED: grep of the feature]. `features/lib/hook-files.ts` writes a `type` column (command, prompt); it needs `http` with a `url` |

Catalog note: the Phase 1 summaries mention a catalog of 348 hook states counted by type; the plan that flips the type must rerun that count [ASSUMED: catalog location not opened this session].

### Records installed before this phase

A plugin that was installed with `--partial` because of an http hook keeps a staged `hooks.json` without that hook (the router reads only the staged copy, HSRC-05). The convergence planner offers a `{components now supported}` move only when the supported kind set **strictly grows** [VERIFIED: orchestrators/reconcile/convergence.ts:304-311 `supportedSetGrew`]. A plugin whose only hooks were http had no `"hooks"` in `supported`, so it grows and `pending`/`apply` offer the move. A plugin with both command and http hooks already lists `"hooks"` in `supported`, so nothing is offered and its http hooks stay off until `update` or `reinstall` (Open Question 4).

### Where `info` lists the hosts

`info` builds the hooks line from the resolver's `hooksValue` with no file read (`hookSummaryEntriesOf`, `orchestrators/plugin/info.ts`). Add one `http hosts` field (or note) computed from `hooksValue`: for each http handler, `new URL(url).host` (host plus port, no userinfo, no path, no query), deduplicated and sorted; a URL that does not parse shows as `[redacted URL]` (the `safeUrlForm` rule). Both the installed and the not-installed arms carry `hooksValue`, so "before an install" needs nothing more. Pass the host through `forMessage` as event names are (D-RG2-02 escaping).

## Q6. Redaction

`redactShownText(text, urls)` runs, per line, `redactUrlSpellings` (each given URL's spellings replaced by its safe form: userinfo, query, and fragment cleared; `[redacted URL]` when it does not parse), then `redactCredentials` (userinfo -> `***@`, query and fragment pair values -> `***`, Basic and Bearer values, provider token shapes), then `redactAbsolutePaths` [VERIFIED: shared/redact-absolute-paths.ts:27-32; shared/redact-credentials.ts:128-150, 165-263].

| Where | What to pass | Result for `http://u:pw@h/p/SECRET123?key=v` |
|---|---|---|
| Failure text the model or the user reads (`HTTP 500 from <url>`, refusal sentences, `onFailure` head `[<url>]`) | `redactShownText(text, [decl.url])` | `http://h/p/SECRET123` (userinfo, query cleared) |
| Debug line | `hookDebugLog` already redacts with `redactShownText` (D-SG-35); pass the URL in the text | `http://***@h/p/SECRET123?key=***` without the `urls` argument; pass `[decl.url]` via the text formatter to get the safe form |
| `info` | host only (`URL.host`) | `h` |

A secret in the **path** (a Slack-style webhook `/services/T000/B000/<secret>`) is not removed by any of these passes: `redactCredentials` only hits path tokens with a known provider shape, and the safe form keeps the path [VERIFIED: redact-credentials.ts:247-260 `safeUrlForm` clears username, password, search, hash only]. Claude Code keeps the path too (`HTTP hook POST to http://127.0.0.1:18080/services/T000/B000/pathsecret123?token=[REDACTED]`) [PROBE: redact]. D-RG11-04 asks only for `redactShownText` and for host-only `info`, which hides the path where the user browses. Recommendation: in failure text, show the URL's safe form; do not invent a path rule (Open Question 7 names the residue).

## Q7. The harness

| Need | Existing | Recommendation |
|---|---|---|
| Plain HTTP stand-in | `features/lib/mcp-server-http.ts`: loopback `node:http` server on `127.0.0.1`, logs every request with headers to `<harness dir>/mcp-server-http-requests.jsonl` [VERIFIED: its header comment] | New `features/lib/http-hook-server.ts` in the same shape: binds `127.0.0.1`, logs method, path, headers, body to `<harness dir>/http-hook-requests.jsonl`, answers from an arm table per path (status, body, hold-open, destroy) |
| TLS | `features/lib/https-git-host/server.ts` makes its own certificate at start, binds `127.0.0.1`; `features/lib/pi-rpc.ts:55-62,328-331` sets `NODE_EXTRA_CA_CERTS` for Pi from the run's git host | Serve an https arm from the same run certificate, or add an https mode to the new stand-in that reuses that certificate; Pi already trusts it through `NODE_EXTRA_CA_CERTS` |
| Loopback under the guard | the guard allows `127.0.0.0/8` and `::1` [PROBE] | all scenarios use `127.0.0.1`; no guard bypass needed |
| Guard refusal in a scenario | a literal `169.254.169.254` URL is refused before any connection | one scenario with a literal metadata URL proves the refusal text with no traffic. Name-based refusals need a resolver the scenario controls: cover them in unit tests with an injected `dns.lookup` double, not in cucumber |
| Refused connection | `features/mcp-server/builtin-status.feature:77` uses `http://127.0.0.1:${PI_CM_UNSET_PORT}/mcp` | reuse `PI_CM_UNSET_PORT` |
| Slow answer, no sleep | -- | the stand-in holds the response open until its scenario release; the hook sets `"timeout": 0.5` (fractional seconds are honored upstream, 0.2 measured [UPSTREAM-PROBE]; `resolveTimeoutSeconds` accepts any finite positive number [VERIFIED: timeout.ts:151]); the step waits for the turn's `agent_settled` as every turn does |
| GitHub redirect harness | `features/lib/github-redirect/extension.ts` replaces `request`/`get` of `node:http`/`node:https` in Pi's process under some profiles; loopback passes unchanged, non-loopback is refused [VERIFIED: cucumber world-and-stand-ins rule] | keep every http hook URL on loopback; a literal-metadata refusal never reaches `request` |
| Network-namespace probes | `<SCRATCH>/11-research/rig/` (copy of the discuss-step rig with `hosts: files` NSS and extra loopback addresses) | for unit tests use real loopback servers on port 0 and an injected lookup; no namespace in CI |

Per the cucumber rule, stand-ins are `.ts` files under `features/lib/`, never `features/support/`; a stand-in listens on loopback only, records what it receives, and can be armed to fail.

## Architecture Patterns

### System Architecture Diagram

```
Pi event (tool_call, input, agent_before_settle, ...)
        |
        v
compositeHandlerFor / toolResultCompositeHandler    -- epoch guard
        |
matchingHooks (matcher, ifFires)  -> dedupeHooks (hookDedupeKey: command key | http key)
        |
runHooks (Promise.all)  -> routeHookHandler(entry) --HANDLER_SPECS[type]-->
        |                                  |
   command: dispatchHookExec          http: dispatchHttpHook (bridges/hooks/http-exec.ts)
                                           |
                       buildPayload + serializeWithTruncation (shared with command)
                                           |
                       loadHttpHookLists (4 config files, persistence)  --unreadable--> failure
                                           |
                       allowlist match (domain, HTTP_HOOK_URLS_WHEN_UNSET) --no match--> failure
                                           |
                       literal-address rule (domain) --refused--> failure
                                           |
                       headers: $VAR fill (allowedEnvVars ∩ httpHookAllowedEnvVars,
                                minus REMOTE_SINK_DENIED_NAMES), strip CR/LF, drop Content-Length
                                           |
                       sendHttpHookRequest (platform/http-hook-request.ts)
                         - agent: proxyEnv agent unless host is loopback
                         - lookup: dns.lookup(all) -> name rule (domain fn passed in) -> pinned list
                         - signal: timeout ∪ ctx.signal ; body bound (ceilingBound)
                                           |
                       status 2xx? --no--> failure "HTTP <status> from <safe url>"
                                           |
                       body: empty -> {} ; JSON object? --no--> failure "must return JSON"
                                           |
                       normalizeClaudeStdout(parsed, claudeEvent)  (exported reader)
                                           |
                       withCappedContext -> HookExecResult ; failure -> onFailureBlock / notice
```

### Recommended Project Structure

```
extensions/pi-claude-marketplace/
├── platform/http-hook-request.ts           # node:http/https/dns; the one exempted file
├── domain/components/hooks/http-address.ts  # literal and name rules, two sentences, IPv6 unwrap
├── domain/components/hooks/http-allowlist.ts# matcher, HTTP_HOOK_URLS_WHEN_UNSET
├── bridges/hooks/http-exec.ts               # the executor (dispatchHttpHook)
├── bridges/hooks/http-headers.ts            # $VAR fill, credential list, CR/LF strip (or inside http-exec)
├── bridges/hooks/abort.ts                   # Phase 1's deferred shared abort helper
└── persistence/config-merge.ts              # + loadHttpHookLists beside loadAutoapplyFiles
```

Each new source file needs its test pair under `test/` (source/test pairing gate).

### Pattern 1: Guarded, pinned lookup

**What:** a `lookup` that resolves all addresses, checks each, and answers the checked list.
**When to use:** every direct request; Node does not call it for a proxied request [PROBE].

```ts
// Source: probe in <SCRATCH>/11-research/node/probe.mjs and proxy3.mjs (Node 22.22.2, 26.15.0)
import dns from "node:dns";
import type { LookupFunction } from "node:net";

type AddressRule = (name: string, address: string) => string | undefined; // refusal sentence or undefined

function guardedLookup(rule: AddressRule, resolve = dns.lookup): LookupFunction {
  return (hostname, options, callback) => {
    resolve(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, "");
      for (const { address } of addresses) {
        const refusal = rule(hostname, address);
        if (refusal !== undefined) {
          return callback(Object.assign(new Error(refusal), { code: "ERR_HTTP_HOOK_BLOCKED_ADDRESS" }), "");
        }
      }
      callback(null, addresses);
    });
  };
}
```

Node calls the function with `{ hints: 32, all: true }` [PROBE], so the callback answers the array form; the exact callback typing must satisfy `LookupFunction` (overloads) under `strict` [ASSUMED: the TS overload shape needs a cast-free adapter; check against `@types/node`].

### Pattern 2: One request

```ts
// Source: probe (Node 22.22.2, 26.15.0); nodejs.org http.request options lookup, signal, agent
import http from "node:http";
import https from "node:https";

const isHttps = url.protocol === "https:";
const agent = proxyApplies
  ? new (isHttps ? https.Agent : http.Agent)({ proxyEnv: process.env, keepAlive: false })
  : new (isHttps ? https.Agent : http.Agent)({ keepAlive: false });
const request = (isHttps ? https : http).request(url, {
  method: "POST",
  headers,            // CR/LF stripped, content-length set, no hook Content-Length
  agent,              // never the global agent (NODE_USE_ENV_PROXY would proxy it)
  lookup: guardedLookup(nameRule),
  signal,             // AbortSignal.any([AbortSignal.timeout(ms), ctx.signal]) when ctx.signal exists
});
```

`proxyApplies` is simply "the host is not a loopback literal and not `localhost`": Claude Code sends loopback direct [UPSTREAM-PROBE], while Node's `proxyEnv` agent proxies `localhost` unless `NO_PROXY` names it [PROBE]. `NO_PROXY` for other hosts is left to Node; in that case Node calls our lookup and the guard runs [PROBE].

### Pattern 3: Refusal sentences in one place

Keep the four upstream sentences verbatim in the domain module (literal, name class A, name class B, allowlist) so the tests and the docs quote one source:

- `HTTP hook blocked: <addr> is a link-local, cloud metadata or reserved address. Use 127.0.0.1 or ::1 for a local server.`
- `HTTP hook blocked: <name> resolves to <addr> (private/link-local address). Loopback (127.0.0.1, ::1) is allowed for local dev.`
- `HTTP hook blocked: <name> resolves to <addr>, which HTTP hooks may not reach. Loopback (127.0.0.1, ::1) is allowed for local dev.`
- `HTTP hook blocked: <url> does not match any pattern in allowedHttpHookUrls`

Plus our own for D-RG11-02's unparsable file (no upstream counterpart): for example `HTTP hook blocked: <file name> does not parse, so no http hook runs` [ASSUMED wording].

### Pattern 4: Failure mapping

`HookFailure` today is `exit | missing-script | spawn | run` [VERIFIED: bridges/hooks/exec-result.ts]. Add `{ kind: "http"; error: string }` (one arm, with its own `failureMessage` case in `hook-labels.ts`, which `switch` exhaustiveness forces). Give `RoutingEntry` users a display identity: a helper `hookDisplayName(decl)` = `decl.command` for command, `redactShownText(decl.url, [decl.url])` safe form for http, used by `failureNotices`, `startFailureKey`, `blocks()`, `displayCommand`, and `onFailureBlock`'s head. Today all of these read `handlerDecl.command ?? ""` and would print an empty bracket for http.

Upstream shows non-blocking errors once per session as a `hook_no_verdict` warning ("A hook gave no usable answer, so it didn't check this action.") in its stream, while our command lane shows the D-PG5-10 `<label> hook error: ...` notice. Map http failures into the same notice as an `exit` failure (shown each time), so both lanes behave alike here; the upstream warning model is a command-lane question outside this phase [ASSUMED: notice cadence for http].

### Pattern 5: Header interpolation

- `$NAME` and `${NAME}` in header values; a backslash does not stop interpolation [UPSTREAM-PROBE].
- A name not in the effective list -> empty string and one debug line `env var $NAME not in allowedEnvVars, skipping interpolation`.
- A credential name -> empty string and one debug line `env var $NAME is a credential and is not interpolated into an HTTP hook header`.
- The credential test is `REMOTE_SINK_DENIED_NAMES.has(upper) || matchesRemoteSinkNamePattern(upper)` from `domain/claude-credential-denylist.ts`. Evidence: of the 32 names Claude Code 2.1.348 refused and the 22 it filled [PROBE: creds, creds2], `REMOTE_SINK_DENIED_NAMES` holds every refused name and no filled name [PROBE: denylist/check.mjs, "REMOTE_SINK_DENIED_NAMES size 275 refused-missing: | filled-present:"]; six more names that only the pattern rules cover (`OTEL_EXPORTER_OTLP_HEADERS`, `BUNDLE_GEMS__EXAMPLE__COM`, `GIT_CONFIG_PARAMETERS`, `CARGO_REGISTRIES_FOO_TOKEN`, `INPUT_ANTHROPIC_API_KEY`, `CLAUDE_CODE_ARTIFACT_X_BASE_URL`) were all refused upstream [PROBE: creds3]. Whether the upstream header rule also applies the value test `valueCarriesCredential` to `*_BASE_URL` names was not measured (setting `ANTHROPIC_BASE_URL` broke the probe's model connection) [ASSUMED].
- The list module's header says it is the AVAR-05 snapshot for plugin MCP variables; reusing it for http headers is one more caller, not a copy.

### Anti-Patterns to Avoid

- **Using the global agent or `agent: undefined`:** with `NODE_USE_ENV_PROXY=1` the global agent proxies even with a custom lookup [PROBE]; always pass a fresh agent.
- **Resolving the name in the executor, then passing an IP to `request`:** loses SNI and the certificate name, and splits the check from the connection. Pin through `lookup` only.
- **Reading the allowlist at load or caching it:** an unparsable file must block at once, and edits apply without `/reload`.
- **Calling `fetch`:** cannot pin; would also need a second `fetch-chokepoint` exemption.
- **Keying notices or dedupe on `handlerDecl.command`:** empty for http.
- **Putting the IPv4/IPv6 rules in `platform/`:** they are pure; `platform/` cannot import `domain/`, so pass the rule in as a function.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Credential names for headers | a new list | `domain/claude-credential-denylist.ts` | Matches upstream exactly on 60 probed names [PROBE] |
| URL redaction | a new URL scrubber | `redactShownText(text, [url])` | D-SG-35 pass, already Claude Code's rules |
| IPv6 expansion | a second expander | move `expandIpv6` out of `platform/hosted-manifest-fetch.ts` to a shared leaf | fallow dupes fails on a copy |
| Proxy support | CONNECT tunnelling, `NO_PROXY` parsing | `http.Agent({ proxyEnv })` | Built in at the floor [CITED], probed [PROBE] |
| Output bound | a new byte counter | `bridges/hooks/stream-text.ts` `ceilingBound` / collector | One rule for hook output (EXEC-02, NFR-2) |
| Large context | a new file writer | `capHookContext` + `saveHookOutput` | D-PG5-14/15 |
| Timeout defaults | a new table | `resolveTimeoutSeconds({ handlerType: "http" })` | Already holds 600 s |
| JSON answer semantics | a second reader | export `normalizeClaudeStdout` | Phase 1 decision |
| URL normalization | own parser | WHATWG `URL` | It is what Claude Code's matching uses (normalized `href`) [PROBE] |

**Key insight:** almost everything an http hook does after the bytes arrive already exists for command hooks; the new code is the request, the guard, the allowlist, and the header fill.

## Common Pitfalls

### Pitfall 1: The lookup callback shape
**What goes wrong:** answering `(null, address, family)` when Node asked with `all: true` throws `ERR_INVALID_IP_ADDRESS` or connects wrong.
**Why:** Node calls the lookup with `{ hints: 32, all: true }` [PROBE].
**How to avoid:** always resolve with `all: true` and answer the array.
**Warning signs:** a test that passes on IPv4 but fails on `localhost` with two addresses.

### Pitfall 2: Proxy agent and loopback
**What goes wrong:** with `HTTP_PROXY` set, a loopback hook goes to the proxy.
**Why:** `proxyEnv` proxies `localhost` and `127.0.0.1` unless `NO_PROXY` names them [PROBE]; Claude Code sends loopback direct [UPSTREAM-PROBE].
**How to avoid:** no proxy agent for a loopback literal or `localhost`.

### Pitfall 3: CR/LF in header values
**What goes wrong:** `http.request` throws synchronously (`ERR_INVALID_CHAR`) [PROBE], which escapes the promise if not wrapped.
**How to avoid:** strip `\r` and `\n` from every header value (Claude Code joins the pieces, `aInjected: yes` [PROBE]) and still wrap the call in `try`.

### Pitfall 4: An invalid `url` upstream skips the whole settings file
**What goes wrong:** Claude Code validates `url` as a URL; `"not a url"` or `http://[fe80::1%25lo]:18080/` made it skip the entire file with `Invalid setting skipped without dialog ... Invalid http hook (url: Invalid URL) — a PreToolUse/PermissionRequest hook that cannot be loaded may be what guards the permissions declared beside it, so nothing it sits in is applied` [PROBE: dedupe, guard3]. Our schema only requires a string [VERIFIED: domain/components/hooks/schema.ts `requiredStringFields("http", ["url"])`].
**How to avoid:** add a URL check (`URL.canParse`) to the http branch of the hooks schema so a bad URL makes `hooks.json` fail schema validation, which our resolver already reports as `unavailable` (closest to upstream's whole-file skip). Also refuse non-http(s) schemes at request time with Claude Code's text (`Unsupported protocol ftp:` [PROBE]). Update `test/domain/components/hooks/schema.test.ts`.

### Pitfall 5: The partial-install record does not converge
See Q5 "Records installed before this phase" and Open Question 4.

### Pitfall 6: Allowlist read at load
An unparsable file then would not block until `/reload`, against D-RG11-02. Read at dispatch.

### Pitfall 7: Timer keeps Pi alive / abort leak
`AbortSignal.timeout` timers are unref'd by Node; a `setTimeout` of our own must `unref()` (Phase 1's command lane already does). Combine with `ctx.signal`, which is `undefined` "when the agent is not streaming" [VERIFIED: node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/types.d.ts:265-266 "The current abort signal, or undefined when the agent is not streaming."], so the helper must accept `undefined`.

### Pitfall 8: Body bound and abort race
`res.destroy()` past the bound must settle the promise once; a later `error` (`aborted`) must not reject a settled promise.

### Pitfall 9: `proxyEnv` stability
Node marks built-in proxy support Stability 1.1 [CITED]. The canary workflow (`canary-pi.yml`) does not float Node. Pin proxy behavior with unit tests on loopback proxies (as in `<SCRATCH>/11-research/node/proxy2.mjs`, `proxy3.mjs`), so a Node change shows in `test:modules`.

### Pitfall 10: Complexity gates
`dispatchHttpHook` has many outcomes; fallow's cognitive 15 and Sonar's 15 both apply. Split: request facts -> answer classification -> `HookExecResult` as three small functions, mirroring `dispatchHookExec`/`spawnAndCollect`/`endedResult`.

### Pitfall 11: Tests that pinned http as dropped
Flipping `RUNNABLE_HANDLER_TYPES` breaks the pins listed in Q5 in the same commit; the pre-commit hook runs the staged pairs, so the flip and the test edits must land together.

### Pitfall 12: github-redirect harness
Under profiles that load it, the redirect replaces `node:http`/`node:https` `request` in Pi's process and refuses non-loopback requests [VERIFIED: cucumber rules, world-and-stand-ins.md]. Keep hook URLs on loopback.

## Code Examples

### Answer classification (http preamble to the shared reader)

```ts
// D-RG11-04: Claude Code's table. Status and body come from platform/http-hook-request.ts.
function classifyHttpAnswer(status: number, body: string, url: string): HttpAnswer {
  if (status < 200 || status > 299) {
    return { kind: "failure", message: `HTTP ${status} from ${shownUrl(url)}` };
  }
  if (body.trim() === "") {
    return { kind: "json", value: {} };
  }
  const parsed = parseJsonObject(body); // undefined unless a plain object
  return parsed === undefined
    ? { kind: "failure", message: `HTTP hook must return JSON, but got non-JSON response body: ${body}` }
    : { kind: "json", value: parsed };
}
```

The non-JSON message carries the body; Claude Code puts the body in the error and not in the context [UPSTREAM-PROBE]. Pass it through `failureLine` (first line, 200 characters) as other failures do, so a large body does not flood the notice.

### Router entry

```ts
// bridges/hooks/handler-router.ts
const HANDLER_SPECS: Readonly<Record<RunnableHandlerType, HandlerSpec>> = {
  command: { execute: dispatchHookExec, dedupeKey: commandDedupeKey },
  http: { execute: dispatchHttpHook, dedupeKey: httpDedupeKey },
};
```

and `RUNNABLE_HANDLER_TYPES = ["command", "http"]`. `routeHookHandler`'s optional `executors` parameter is typed `Readonly<Record<RunnableHandlerType, typeof dispatchHookExec>>`; `dispatchHttpHook` must have a compatible signature (its own dependencies as a defaulted last parameter, like `deps: SpawnDeps = {}`).

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Proxy support needs `undici`/an agent package | `http.Agent({ proxyEnv })`, `NODE_USE_ENV_PROXY` | Node v22.21.0, v24.5.0 | No package; the floor `^22.22.2 \|\| ^24.15.0` has it |
| http hooks dropped with `--partial` | http hooks run | this phase | D-RG11-06 |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Node 24.15 behaves as 22.22.2 and 26.15.0 for `lookup`, `signal`, `proxyEnv` | Q1 | A Node-24-only difference shows only in CI (which runs Node 24); low, CI catches it |
| A2 | The rows marked ASSUMED in the 14-event table follow the command lane's JSON path upstream | Q3 | A divergence on an unverified event; CONTEXT forbids pinning those rows in scenarios |
| A3 | Upstream's header credential rule also runs `valueCarriesCredential` on `*_BASE_URL` names | Pattern 5 | A `*_BASE_URL` with an embedded token is filled (or not) differently from upstream |
| A4 | Showing an http failure on every event (as `exit`) is right; upstream's once-per-session `hook_no_verdict` is out of scope | Pattern 4 | Notice cadence differs from upstream |
| A5 | Wording of the "config file does not parse" refusal | Pattern 3 | User-facing text; no upstream counterpart |
| A6 | `LookupFunction` overloads can be met without a cast | Pattern 1 | A type adapter is needed; no runtime risk |
| A7 | A fallow `exclude` that names a file is fine once the file exists in the same commit | Q1 | The rule-pack WARN check fails the commit if the order is wrong |
| A8 | The hook-state catalog (348 states) location and recount | Q5 | A stale count in docs |
| A9 | Body bound = the command lane's ceiling; upstream behavior above 12 MiB is unknown | Don't Hand-Roll | Memory use on a huge answer; upstream may cut earlier |

## Resolved research questions

The following rulings supersede the original recommendations below. They
remain subject to maintainer review.

1. R1 grants the request module the sole new exemption in `no-network-modules`.
2. R1 includes DNS imports in that rule.
3. R4 permits Basic authentication from the URL. Hide user information in diagnostics.
4. R9 requires update or reinstall to activate previously skipped HTTP hooks.
5. R8 does not impersonate the upstream HTTP client.
6. D-RG11-04 follows the measured HTTP response table in `11-UPSTREAM-PROBE.md` line 81. A string in `continue` is a validation error. Apply the HTTP failure policy. Leave command hook parsing unchanged.
7. R8 retains paths in error text. Document that secrets in paths may appear.
8. R5 ignores project lists until Pi trusts the project.

### Original questions and recommendations

1. **Which rule holds the exemption.**
   - What we know: `fetch` cannot pin the address (D-RG11-03), so the module imports `node:http`/`node:https`, which `no-network-modules` bans; `fetch-chokepoint` bans only calls of `fetch`.
   - What's unclear: HTYP-04 ("one sanctioned request module under the `fetch-chokepoint` rule") and ROADMAP success criterion 4 ("the only new exemption of the `fetch-chokepoint` rule") say the other rule.
   - Recommendation: the first plan amends HTYP-04 and success criterion 4 to name `no-network-modules`, citing D-RG11-03. The intent (one sanctioned module) is unchanged.

2. **Adding `node:dns` to `no-network-modules`.**
   - Recommendation: add it in the same edit; no current caller; makes the hosted-catalog comment true.

3. **URL userinfo sends Basic auth.**
   - What we know: Claude Code and Node both send `Authorization: Basic` from `http://user:pass@host` [PROBE]. D-RG11-01 says the module "adds no credential except the header values that `allowedEnvVars` names".
   - Recommendation: keep parity (the credential is written by the plugin in its own URL, not added from the user's environment) and record that reading in the decision row; the shown URL drops the userinfo through `redactShownText`. Alternative: strip userinfo before the request (a divergence that needs its own ID).

4. **Plugins installed with `--partial` for an http hook.**
   - What we know: a plugin that also had command hooks gets no `{components now supported}` move because `supportedSetGrew` needs a strictly larger set.
   - Recommendation: accept, and say in CHANGELOG and docs that such a plugin needs `/claude:plugin update` or `reinstall`; or widen the growth test to "an unsupported kind left the list". The second changes convergence for every kind; ask the maintainer.

5. **User-Agent.** Upstream sends `axios/1.15.2`. Recommendation: send none (or `pi-claude-marketplace/<version>`). Copying axios's string is not meaningful parity; a server that keys on it is unlikely.

6. **Schema-invalid JSON answers (`{"continue":"yes"}`).** Upstream: non-blocking error. Ours: permissive for command hooks (HOOKSCHEMAFAIL-01). Recommendation: same as command hooks in this phase; the backlog item covers both.

7. **A secret in the URL path.** Neither upstream nor `redactShownText` removes it from failure text; `info` shows the host only. Recommendation: accept (parity), note it in the docs.

8. **The allowlist and an untrusted project.** Lists add up across both scopes, so a project's `claude-plugins.json` can add patterns to a user's list, or unblock a user's `[]`. Project-scope hooks never run in an untrusted project, but user-scope plugin hooks do. AAP-D1 lets any config, project included, turn on `autoapply` with no trust gate, so there is a precedent for reading project config regardless of trust. The URLs still come from the user's own installed plugins. Recommendation: keep D-RG11-02 as written and record the reasoning; alternative: ignore project files for these keys while the project is untrusted.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node 22 | engines floor, probes | ✓ | 22.22.2 (`<node22>`) | -- |
| Node 24 | CI runs on 24 | ✗ locally | -- | CI; documents |
| Node 26 | engines, probes | ✓ | 26.15.0 (`<node26>`) | -- |
| `openssl` | test certificates (the harness makes its own) | ✓ | Homebrew | -- |
| `unshare` | probes only | ✓ | util-linux | not used by tests |
| Claude Code | upstream probes only | ✓ | 2.1.348 (`<claude-binary>`) | -- |

No blocking gaps. Unit tests need only loopback servers on port 0.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (built in) + cucumber-js under `features/` |
| Config file | `package.json` scripts; `scripts/cucumber.mjs` profiles `adapter`, `builtin` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>`; one pair's coverage `npm run test:coverage:direct -- <path>`; one scenario `npx cucumber-js --profile <profile> --name '<scenario title>'` |
| Full suite command | `npm run check` |

### Phase Requirements -> Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| HTYP-03 | POST of the JSON input; default headers; hook headers override; Content-Length dropped | unit | `node --import ... --test test/platform/http-hook-request.test.ts` | ❌ Wave 2 |
| HTYP-03 | answer table (empty, `{}`, decision JSON, non-JSON, non-2xx, refused, reset, timeout, abort) | unit | `--test test/bridges/hooks/http-exec.test.ts` | ❌ |
| HTYP-03 | `$VAR` fill, unlisted and credential names empty, intersection with `httpHookAllowedEnvVars`, CR/LF strip | unit | `--test test/bridges/hooks/http-headers.test.ts` (or http-exec) | ❌ |
| HTYP-03 | `onFailure: "block"` head names the safe URL; Stop ignores it | unit | `--test test/bridges/hooks/on-failure.test.ts` | ✅ (extend) |
| HTYP-03 | dedupe by url + if | unit | `--test test/bridges/hooks/handler-router.test.ts` | ✅ (extend) |
| HTYP-03 | a PreToolUse http hook denies a Bash call; a 500 shows a hook error and the call runs; `onFailure: "block"` blocks; a timeout with a held-open answer | cucumber | `npx cucumber-js --profile adapter --name '<title>'` | ❌ `features/hook/http.feature` |
| HTYP-03 | UserPromptSubmit context; PostToolUse block reason; Stop continuation (the measured events only) | cucumber | same | ❌ |
| HTYP-04 | literal and name rules, both sentences, embeddings, several addresses, ENOTFOUND | unit | `--test test/domain/components/hooks/http-address.test.ts` | ❌ |
| HTYP-04 | guarded lookup pins the connection; proxied request skips it; NO_PROXY direct runs it; loopback never proxied | unit (loopback servers) | `--test test/platform/http-hook-request.test.ts` | ❌ |
| HTYP-04 | allowlist rules (case, trailing dot, default port, `*`, no decode, query, `[]`, absent -> default constant) | unit | `--test test/domain/components/hooks/http-allowlist.test.ts` | ❌ |
| HTYP-04 | four-file reader: lists add up; any unreadable file -> blocks | unit | `--test test/persistence/config-merge.test.ts` | ✅ (extend) |
| HTYP-04 | config schema accepts the two keys; a wrong type is invalid; writers keep them | unit | `--test test/persistence/config-io.test.ts`, `config-write-back.test.ts` | ✅ (extend) |
| HTYP-04 | a refused URL (literal metadata) and an allowlist refusal name the reason; an unparsable config blocks | cucumber | `npx cucumber-js ... --name '<title>'` | ❌ |
| HTYP-04 | only `platform/http-hook-request.ts` imports `node:http`/`https`/`dns` | static | `npm run fallow` (rule pack) | ✅ (rule edit) |
| D-RG11-06 | a plugin with only http hooks installs without `--partial`; `info` lists hosts with no path or query | cucumber + unit | `--test test/orchestrators/plugin/info.test.ts`; scenario in `features/hook/handler-types.feature` or `http.feature` | ✅ (extend) / ❌ |
| D-RG11-04 | every shown URL redacted (userinfo, query) | unit | http-exec and hook-labels tests | ❌ / ✅ |

### Sampling Rate

- **Per task commit:** the touched pairs' owner tests and `npm run test:coverage:direct -- <path>`; the pre-commit hook runs `check:commit`.
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green, including both cucumber profiles, before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `features/lib/http-hook-server.ts`: loopback stand-in (arms: status, body, hold open, destroy; optional TLS with the run certificate), request log
- [ ] `features/lib/hook-files.ts`: an `http` row form with `url`, `headers`, `allowedEnvVars`, `onFailure`, `timeout`
- [ ] Step definitions for "the http hook server answers ..." and "the http hook server received ..." (`features/step_definitions/hook/`)
- [ ] A test helper for an injected `dns.lookup` double (name -> address list) for the name-rule tests

## Security Domain

Security enforcement is on (no `security_enforcement: false` in `.planning/config.json`); ASVS level 1, block on high.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | -- (no sign-in; headers carry only listed variables) |
| V3 Session Management | no | -- |
| V4 Access Control | yes | URL allowlist (D-RG11-02); untrusted-project gate for project hooks (D-LOC-01) |
| V5 Input Validation | yes | `url` validated with WHATWG `URL`; scheme `http`/`https` only; header values stripped of CR/LF; response parsed as a JSON object only; schema via typebox for the config keys |
| V6 Cryptography | yes (TLS) | Node's TLS with default verification; `NODE_EXTRA_CA_CERTS`; never `rejectUnauthorized: false` |
| V7 Errors and Logging | yes | `redactShownText` on every shown URL and debug line (D-SG-35) |
| V12/V13 (SSRF, ASVS 4 V12.6 / V5.2.6) | yes | address guard at literal and lookup time, pinned connection, no redirects |
| V14 Configuration | yes | one exempted module in the rule pack; no package added |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| SSRF to cloud metadata (literal or by name) | Information disclosure | Literal rule before connect; name rule inside `lookup`; all addresses checked [PROBE] |
| DNS rebinding (check one address, connect another) | Tampering | Connect only to the addresses the lookup checked (pinned list) |
| Redirect to an internal host | Tampering | No redirect followed; 3xx is a failure |
| Credential exfiltration through header variables | Information disclosure | Hook's `allowedEnvVars` ∩ config list; `REMOTE_SINK_DENIED_NAMES` + patterns never filled |
| Header injection (CR/LF) | Tampering | Strip CR/LF |
| Secrets in shown URLs | Information disclosure | `redactShownText`; `info` host only; path secrets remain (Open Question 7) |
| Response flood (huge body) | Denial of service | Body bound; timeout for the whole exchange |
| Hung server holds the turn | Denial of service | `AbortSignal.timeout` (600 s default, event defaults), Pi's `ctx.signal` |
| Proxy bypasses the guard | Elevation | Parity: a proxied request is not guard-checked upstream [UPSTREAM-PROBE]; the proxy is the user's own setting. Record in the decision row |
| Untrusted project widens the allowlist | Elevation | Open Question 8 |
| Network use from a command NFR-5 keeps offline | Policy | Pi runs extension commands before input handlers, so no `/claude:plugin` command runs a hook [VERIFIED] |

No high-severity gap found that the decisions leave open; Open Questions 3 and 8 are medium and need the maintainer's confirmation.

## Recommended plan split

1. **Wave 1, Plan 01 (docs only):** the D-RG11-01..06 decision rows in `.planning/PROJECT.md` Key Decisions; the NFR-5 amendment in PROJECT.md and the NFR-5 line of `AGENTS.md`; HTYP-04 and ROADMAP success criterion 4 wording (Open Question 1); `11-UPSTREAM-PROBE.md` plus this research's measured tables (guard, allowlist, credentials, dedupe, redaction, Node module) into `docs/research/claude-http-hooks.md`.
2. **Wave 2, Plan 02 (tracer slice):** rule-pack edit; `platform/http-hook-request.ts` (POST, own agent, plain lookup for now, signal, body bound, no redirect); shared abort helper; export `normalizeClaudeStdout`; `bridges/hooks/http-exec.ts` (input, answer table, context cap, failure kind, display identity, onFailure); router entry and `httpDedupeKey`; `RUNNABLE_HANDLER_TYPES` gains `"http"` with every pin of Q5 updated; `features/lib/http-hook-server.ts`; one scenario: a PreToolUse http hook on loopback denies a Bash call. Allowlist absent and guard not yet applied (no other path reaches non-loopback in tests).
3. **Wave 3, Plan 03 (parallel):** `domain/components/hooks/http-address.ts` (shared IPv6 expander moved out of `hosted-manifest-fetch.ts`), guarded lookup in the request module, literal check in the executor; unit tests; one scenario with a literal metadata URL.
4. **Wave 3, Plan 04 (parallel):** config schema keys; `loadHttpHookLists`; `domain/components/hooks/http-allowlist.ts` with `HTTP_HOOK_URLS_WHEN_UNSET`; unit tests only (no executor edit, so it can run beside Plan 03).
5. **Wave 4, Plan 05:** wire the allowlist and the unparsable-file block into the executor; header interpolation with the credential list and `httpHookAllowedEnvVars`; CR/LF strip; Content-Length drop; scenarios for an allowlist refusal, an unparsable file, and a header filled and a credential left empty.
6. **Wave 4, Plan 06 (after 05 or merged with it if files collide):** proxy agent and loopback bypass; TLS through the run certificate; refused connection; held-open timeout; `onFailure: "block"`; UserPromptSubmit, PostToolUse, Stop scenarios; redaction checks.
7. **Wave 5, Plan 07:** `info` hosts; install without `--partial` scenario; schema URL validity (Pitfall 4); `docs/hooks-compatibility.md` (handler-types row and lines 317, 405), README if it names hook types, CHANGELOG entry (with the Open Question 4 note).

Plans 03 and 04 touch disjoint files; 05 and 06 both touch `http-exec.ts`, so run them in sequence.

## Sources

### Primary (HIGH confidence)
- Source at `e75d5380`: `bridges/hooks/{handler-router,dispatch,dispatch-exec,wire-protocol,on-failure,hook-labels,exec-result,stream-text,timeout,event-router}.ts`, `domain/components/hooks/{handler-types,partition,schema}.ts`, `domain/hooks-resolution.ts`, `domain/claude-credential-denylist.ts`, `persistence/{config-io,config-merge,config-write-back}.ts`, `orchestrators/reconcile/convergence.ts`, `orchestrators/plugin/info.ts`, `shared/{redact-absolute-paths,redact-credentials}.ts`, `platform/hosted-manifest-fetch.ts`, `rule-packs/architecture.json`, the tests and features named above
- Claude Code 2.1.348 probes in `<SCRATCH>/11-research/` (cases dedupe, guard2-5, creds, creds2, creds3, allow2, redact) and `11-UPSTREAM-PROBE.md`
- Node 22.22.2 and 26.15.0 probes (`<SCRATCH>/11-research/node/probe.mjs`, `proxy.mjs`, `proxy2.mjs`, `proxy3.mjs`)
- Pi 1.9.1 `dist/core/extensions/types.d.ts:265-266`, `dist/core/agent-session.js:1737-1746`

### Secondary (MEDIUM confidence)
- nodejs.org `http.html` (request options `lookup`, `signal`, `agent`; Built-in Proxy Support, Added in v24.5.0, v22.21.0, Stability 1.1)
- Claude Code hooks reference as saved in `<SCRATCH>/11-probe/docs/hooks.md` (lines 292-297, 425-451, 527-565, 930-1040, 1113-1124)

### Tertiary (LOW confidence)
- None beyond the Assumptions Log.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, measured on two Node lines; Node 24 from documents.
- Architecture: HIGH, read from the source at `e75d5380`.
- Guard, allowlist, credentials: HIGH, measured upstream.
- Pitfalls: MEDIUM to HIGH.
- Event rows marked ASSUMED: LOW (upstream "Not verified" list).

**Research date:** 2026-12-16
**Valid until:** 2027-01-15 (Claude Code moves fast; recheck the guard and credential lists against the version current at execution)
