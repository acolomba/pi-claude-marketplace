# Phase 11: HTTP Hooks - Context

**Gathered:** 2026-12-16
**Status:** Ready for research and planning

<domain>
## Phase Boundary

A hook of the type `http` sends its input to its URL and reads the answer as Claude Code does, through one sanctioned request module, under a recorded network rule and a URL allowlist.

Out of this phase: managed settings (Pi has no such layer, a named Pi limit); reading Claude Code's own settings files; any change to Pi (D-RG-02).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run, so the decisions that the roadmap leaves to the maintainer are settled here and wait for their review. This phase adds a use of the network, so the first plan writes the decision row and the NFR-5 amendment before any code.

### Upstream evidence

- `11-UPSTREAM-PROBE.md`, Claude Code 2.1.348, measured on the wire. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### The network rule (D-RG11-01, amends NFR-5; HTYP-03, HTYP-04)

- During a session, an `http` hook of an installed plugin sends one `POST` of the hook's JSON input to its `url`, from one new module in `platform/`. It sends only to a URL that the allowlist lets through, follows no redirect, and adds no credential except the header values that `allowedEnvVars` names. No command that NFR-5 keeps off the network runs a hook.
- The same rules hold in each mode and in a child. The gate for an untrusted project stays.

### The allowlist (D-RG11-02)

- Two keys, `allowedHttpHookUrls` and `httpHookAllowedEnvVars`, in the config files `claude-plugins.json` and `claude-plugins.local.json` of both scopes. The lists of all files add up, as in Claude Code.
- No list means that every URL is allowed. An empty list blocks every `http` hook. `*` is a wildcard, the host in any case, the path as written.
- A config file that does not parse blocks every `http` hook. It never reads as "no list".

### Addresses (D-RG11-03)

- The guard as measured: an IP address in the URL is refused only when it is link-local, metadata, or reserved. A host name is refused when it resolves to a private or a link-local address. Loopback is allowed.
- The connection goes to the address that the guard checked, so a second lookup cannot change it. Node's `fetch` gives no such control without a banned package. The research compares `node:http` and `node:https` with their own `lookup`, which needs the one new exemption in `no-network-modules` and not in `fetch-chokepoint`.

### Answers (D-RG11-04)

- The table of the probe, with `onFailure`, the timeout of 600 seconds, and the saved file for a large context. The result reader of Phase 1 reads the JSON.
- `SessionStart` skips the type. `async` and `once` have no effect. `if` acts as measured.
- The variables that Claude Code never fills in headers (its own API keys) are never filled here either.
- Every shown URL goes through `redactShownText`. `info` lists each host that a plugin's hooks call, with no query and no path.

### Proxy and certificates (D-RG11-05)

- `NODE_EXTRA_CA_CERTS` works with no code. A proxy variable is honored only if the chosen module can do it without a package. Else it is a named difference, and a request goes out directly.

### Install (D-RG11-06)

- The type leaves the list of unsupported hook types on the events that take it, and a plugin with only such hooks installs without `--partial`. Install does not ask a question, as in Claude Code. `info` shows the hosts before an install.

### Questions for the research

- The module question of D-RG11-03, with a test server, TLS, timeouts, a streamed body over the limit, and cancellation.
- Where each of the 14 admitted events maps a failure, as a table.
- What other code of ours parses the config files, and whether an older version drops or keeps the two new keys.

</decisions>

<canonical_refs>
## Canonical References

- `11-UPSTREAM-PROBE.md`; Phase 1 summaries and `.planning/PROJECT.md` D-RG1 rows; NFR-5 and the decisions that it names
- `platform/hosted-manifest-fetch.ts` (the one `fetch` caller today, with a stricter rule), `rule-packs/architecture.json`, `persistence/config-io.ts`, `bridges/hooks/dispatch-exec.ts`, `shared/redact-absolute-paths.ts`

</canonical_refs>
