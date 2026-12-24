# Phase 11: HTTP Hooks - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI, `claude --version`), Pi `@earendil-works/pi-coding-agent` 1.9.1 (the installed package), pi-subagents 0.89.2 (the copy in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, the declared floor).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/hooks.md`, `settings.md`, `settings-reference.md`, `env-vars.md`, and `changelog.md`, downloaded 2026-12-16 (they describe 2.1.351). Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.348 binary (`strings` over `<claude-binary>`). No code is quoted.
- `[probe]`: a sandboxed run of the 2.1.348 binary, the rig of the 09 and 10 probes: `unshare -rnm` (loopback only, a namespace-local tmpfs over the operator's home), `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a dummy API key, and `ANTHROPIC_BASE_URL` at a local stub that answers a user message with one `Bash` call (`echo ran-tool`), then `Done.`. Driver: `claude -p --input-format stream-json --output-format stream-json --verbose --include-hook-events --model claude-opus-4-6 --settings <tmp>/settings.json --debug-file <tmp>/debug.log`. The namespace's loopback device held extra addresses (`10.0.0.5`, `192.168.1.10`, `172.16.0.10`, `100.64.0.10`, `198.18.0.10`, `169.254.169.254`, `93.184.216.34`, `fd00::5`, `fe80::5`, `2001:db8::5`, `2606:4700:4700::1111`, `64:ff9b::a00:5`) and a bind-mounted `/etc/hosts` (`pub.test` to `93.184.216.34`, `priv.test` to `10.0.0.5`, `meta.test` to `169.254.169.254`, `loop.test` to `127.0.0.1`). A local server (`<rig>/hooksrv.mjs`) listened on port 18080 on every address (HTTP), on `127.0.0.1:18443` (HTTPS, a self-signed certificate for `127.0.0.1` and `localhost`), and ran a logging forward proxy on `127.0.0.1:18888`; it logged each request's method, path, `Host`, local address, headers, and body, and answered from a scripted list per path. Runs: `wire`, `redir`, `ans`, `ansb`, `events`, `allow1`, `allow0`, `proxy`, `proxy2`, `tlsca`, `opts`. No request left the namespace, and no model request reached any account.
- `[repo <file>:<lines>]`: read with `git show 986b0e6c:<path>` this session. `<file>` is relative to `extensions/pi-claude-marketplace/` unless it starts with `rule-packs/` or `.planning/`.

Paths: `<tmp>` is a probe tree, `<rig>` the probe rig, `<claude-binary>` the installed CLI, `<id>` a session id.

## 1. The request on the wire

- Method and body: a `POST` of the event's JSON input, the same object a command hook reads on stdin (`session_id`, `transcript_path`, `cwd`, `prompt_id`, `permission_mode`, `effort`, `model`, `context_window`, `hook_event_name`, and the event's own fields) `[probe]` wire. `[docs]` hooks.md:527-565 (the body is POSTed with `Content-Type: application/json`).
- Default headers `[probe]` wire: `accept: application/json, text/plain, */*`, `content-type: application/json`, `user-agent: axios/1.15.2`, `content-length`, `accept-encoding: gzip, compress, deflate, br`, `connection: keep-alive`. No `Authorization`, cookie, or Claude Code header is added.
- Hook `headers` override the defaults: `Content-Type: text/plain` replaced the JSON content type, and `User-Agent: custom-ua` replaced axios's `[probe]` wire. A `Content-Length` in `headers` is dropped with `[WARN] Hooks: HTTP hook header Content-Length ignored: Claude Code works out the request's length from its body` `[probe]` wire; `[docs]` changelog.md:3024 (2.1.326, `Content-Length` and `Transfer-Encoding` ignored).
- Timeouts: default 600 s for `http` `[docs]` hooks.md:935-949. A `timeout: 0.2` was honored (the hook was cancelled 200 ms after it started); `timeout: 99999999` was accepted with no clamp in the log `[probe]` opts. No upper limit was found in the docs or the binary.
- Redirects: never followed. A 301, 302, 303, 307, or 308 is a non-2xx answer: `Hook PreToolUse:Bash (PreToolUse) error: status code 302 ... HTTP 302 from <url>`, outcome `error`, and the server saw no request at the `Location` target, for a same-host target, a relative target, a public host, a private host, a metadata address, an HTTPS target, a self-loop, and a 5-hop chain `[probe]` redir.
- TLS: a self-signed certificate fails with `HTTP hook error: self signed certificate`, a non-blocking error; with `NODE_EXTRA_CA_CERTS` naming the certificate, `https://127.0.0.1:18443` and `https://localhost:18443` succeeded `[probe]` wire, tlsca.
- A refused connection: `connect ECONNREFUSED 127.0.0.1:18081`, outcome `error`, non-blocking `[probe]` wire. A connection the server destroys: `socket hang up`, the same outcome `[probe]` ans turn 18.

## 2. The address guard

Measured on one `PreToolUse` event with 27 `http` hooks `[probe]` wire:

| URL host | Resolves to | Result |
|---|---|---|
| `127.0.0.1`, `127.0.0.2`, `[::1]`, `localhost`, `loop.test`, `0.0.0.0`, `[::ffff:127.0.0.1]`, `2130706433` | loopback | sent |
| `10.0.0.5`, `192.168.1.10`, `172.16.0.10`, `100.64.0.10`, `198.18.0.10`, `[fd00::5]`, `[2001:db8::5]`, `[64:ff9b::a00:5]`, `[::ffff:10.0.0.5]`, `167772165` | the literal (private, CGNAT, benchmark, ULA, documentation, NAT64, mapped, decimal) | sent |
| `93.184.216.34`, `[2606:4700:4700::1111]`, `pub.test` | public | sent |
| `169.254.169.254` | literal, link-local and metadata | refused: `HTTP hook blocked: 169.254.169.254 is a link-local, cloud metadata or reserved address. Use 127.0.0.1 or ::1 for a local server.` |
| `[fe80::5]` | literal, IPv6 link-local | refused, the same sentence |
| `priv.test` | a name, resolves to `10.0.0.5` | refused: `HTTP hook blocked: priv.test resolves to 10.0.0.5 (private/link-local address). Loopback (127.0.0.1, ::1) is allowed for local dev.` |
| `meta.test` | a name, resolves to `169.254.169.254` | refused, the same sentence |

- So the guard has two rules. An IP literal is refused only when it is link-local, metadata, or reserved; a private literal is sent. A name is refused when it resolves to a private or link-local address; a name that resolves to loopback or to a public address is sent.
- A refusal is a hook error (outcome `error`, the sentence in `stderr`), non-blocking, and the session shows `A hook gave no usable answer, so it didn't check this action.` (`hook_no_verdict`, level `warning`) `[probe]` wire.
- `[binary-read]`: `ERR_HTTP_HOOK_BLOCKED_ADDRESS`, `not a public address (private/link-local address)`, `nat64_local_use`, and the sentence ending `Change HTTPS_PROXY or HTTP_PROXY (upper or lower case), or add the hook's host to NO_PROXY. Then restart Claude Code.`
- `[docs]` changelog.md:764 (2.1.340, "Fixed HTTP hooks at `localhost` being refused on some computers").
- A redirect to a guarded address is never followed (section 1), so a redirect cannot reach one.

## 3. Proxy variables

- With `HTTP_PROXY` and `HTTPS_PROXY` at the logging proxy `[probe]` proxy: hooks to `93.184.216.34`, `pub.test`, and `10.0.0.5` went through the proxy as `CONNECT` tunnels (debug: `Hooks: HTTP hook POST to http://10.0.0.5:18080/priv10 (via env-var proxy)`); hooks to `127.0.0.1` and `localhost` went direct with no `NO_PROXY`. The model requests to the loopback stub also went through the proxy.
- A private literal sent through the proxy was not checked by the guard (the proxy resolves the name) `[probe]` proxy. A name that resolves to a private address through the proxy was not measured.
- `NO_PROXY=pub.test,93.184.216.34` sent those two direct and kept `10.0.0.5` on the proxy `[probe]` proxy2.
- `[binary-read]`: `It was sent directly, not through your proxy, because its URL is on this machine. If its server is on the proxy's machine, name that host in the URL.`, `(via env-var proxy)`, `(via sandbox proxy`, and `HTTP hook not sent: this process's proxy, TLS trust or resolver settings differ from the person's own environment` (not reached in the probe).

## 4. Headers, `allowedEnvVars`, and the allowlists

- Interpolation `[probe]` wire, with `allowedEnvVars: [A, B, TOKEN, ANTHROPIC_API_KEY, AWS_SECRET_ACCESS_KEY, GITHUB_TOKEN, MY_SECRET, NOPE_UNSET]`:
  - `$A`, `${B}`, and `pre-$A-${B}-post` were filled in; `Bearer $TOKEN` became `Bearer tok123`.
  - `$C` (set, not listed) became an empty value with `[WARN] Hooks: env var $C not in allowedEnvVars, skipping interpolation`.
  - `$NOPE_UNSET` (listed, unset) became empty.
  - `$ANTHROPIC_API_KEY` and `$AWS_SECRET_ACCESS_KEY`, though listed, became empty with `[WARN] Hooks: env var $ANTHROPIC_API_KEY is a credential and is not interpolated into an HTTP hook header`; `$GITHUB_TOKEN` and `$MY_SECRET` were filled in.
  - A literal `\$A` arrived as `\alpha`: a backslash does not stop interpolation.
- `[docs]` hooks.md:527-565 (`headers` with `$VAR` and `${VAR}`; only `allowedEnvVars` names are filled in, others become empty).
- `httpHookAllowedEnvVars: ["A"]` in settings, with a hook listing `A` and `B`: `X-A: alpha`, `X-B` empty `[probe]` allow1. `[docs]` settings-reference.md:3887-3903 (the hook's list is intersected with this list; unset means no restriction).
- `allowedHttpHookUrls` `[probe]` allow1, allow0:
  - `["http://127.0.0.1:18080/ok*", "http://localhost:*"]`: sent `.../ok1`, `.../ok1?q=1`, `http://127.0.0.1.:18080/okdot` (a trailing dot equals the host), `http://localhost:18080/any`, and `http://LOCALHOST:18080/case` (the host is case-insensitive); refused `.../no1`, `.../OK3` (the path is case-sensitive), `.../ok/../no2` (no path normalization), and `http://[::1]:18080/ok6` (another host), each with `HTTP hook blocked: <url> does not match any pattern in allowedHttpHookUrls` as a `[WARN]` and a hook error.
  - `[]`: every `http` hook refused with the same sentence.
  - Absent: every URL allowed `[probe]` wire.
- `[docs]` settings-reference.md:3723-3745 (any settings file; arrays merge across sources; `*` wildcard; unset means any URL); hooks.md:292-297. `[binary-read]` the schema text: "If undefined, all URLs are allowed. If empty array, no HTTP hooks are allowed. Arrays merge across settings sources (same semantics as allowedMcpServers)", and "Where managed settings do not set this list, a list in any other settings file does not apply to hooks that managed settings define, or that come from a plugin they enable from a local folder they name." Unreadable managed settings: "no HTTP hooks may run" and "no environment variables may be interpolated into HTTP hook headers" `[binary-read]`; `[docs]` changelog.md:8152 (managed lists admit nothing when unreadable), changelog.md:3023 (2.1.326, how the lists apply to managed hooks).

## 5. The answer

`PreToolUse`, one `http` hook, one answer per turn, `timeout: 3` `[probe]` ans (no `onFailure`) and ansb (`onFailure: "block"`). "Proceeds" means the `Bash` call ran.

| Answer | Without `onFailure` | With `onFailure: "block"` |
|---|---|---|
| empty 200; whitespace-only 200; `{}`; 204 | success, proceeds | the same |
| 200 `{"hookSpecificOutput":{"permissionDecision":"deny",...}}` | tool error `PreToolUse:Bash hook error: http-deny-reason`, turn continues | the same |
| 200 `{"decision":"block","reason":...}` | tool error with the reason | the same |
| 200 `additionalContext`; 201 with `additionalContext` | proceeds; the model's next request holds a reminder `PreToolUse:Bash hook additional context: <text>` | the same |
| 200 `updatedInput` with `permissionDecision: "allow"` | the call ran with the new command | the same |
| 200 `{"continue":false,"stopReason":...}` | the tool ran, then the turn ended with no further model call | the same |
| 200 `{"systemMessage":...}` | a notice `PreToolUse:Bash says: http-sysmsg`, not in the model context | the same |
| 200 deny JSON with `content-type: text/plain` | deny applied (the content type is not read) | the same |
| 200 `[1,2]`, `"str"`, `null`, `hello plain` | error `HTTP hook must return JSON, but got non-JSON response body: <body>`, proceeds; `hook_no_verdict` notice | tool error `[<url>]: failed; blocking because onFailure is "block"` and the error text |
| 200 `{"continue":"yes"}` | error `Hook JSON output validation failed — continue: expected boolean, received string`, proceeds | blocked, the same form |
| 500 with a deny body; 404 | error `HTTP 500 from <url>` (the body is not read), proceeds | blocked |
| delay past `timeout` | outcome `cancelled`, `Hook cancelled`, proceeds; notice `A hook didn't answer in time, so it didn't check this action.` | tool error `[<url>]: timed out; blocking because onFailure is "block"` |
| connection destroyed | `socket hang up`, proceeds | blocked |
| 12 MiB 200 JSON with a 12 MiB `additionalContext` | accepted; the context became `<persisted-output> Output too large (12MB). Full output saved to: <config>/.../tool-results/hook-<id>-PreToolUse-<hash>-additionalContext.txt` and a 2 KB preview | the same |

- The session shows `hook_no_verdict` at most once in the `ans` run although several turns failed `[probe]` ans.
- `[docs]` hooks.md:1113-1124 (the response table), hooks.md:977-1036 (`onFailure`; it has no effect on `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle`), hooks.md:945 (a timed-out `http` hook on `PreToolUse` does not block unless `onFailure` blocks). `[binary-read]` `HTTP hook returned empty body, treating as empty JSON object`, `HTTP hook must return valid JSON, but parsing failed: `, `answered after its timeout, body length`.
- No body size limit was found up to 12 MiB `[probe]` ans; no limit text was found in the binary.

Other events `[probe]` events:

- `UserPromptSubmit`: `{"decision":"block","reason":"ups-block"}` stopped the prompt: the result text `UserPromptSubmit operation blocked by hook:\nups-block\n\nOriginal prompt: turn 2` and a warning notice, no model call. `additionalContext` reached the model as `UserPromptSubmit hook additional context: ups-ctx`.
- `PostToolUse`: `decision: block` put `PostToolUse:Bash hook blocking error from command: "<url>": post-block` into the tool result, and the turn continued.
- `Stop`: `decision: block` fed `Stop hook feedback:\nstop-block-1` back as a user message and the turn continued; a 500 with `onFailure: "block"` showed `stop hook problem · ctrl+o to see` and did not block; a delay past `timeout: 2` was cancelled.
- `SessionEnd` (observe-only): the hooks ran at exit; a 500 with `onFailure: "block"` logged `SessionEnd:other [<url>] failed: HTTP 500 from <url>`; a 3 s delay was cancelled 1.5 s after it started (the shared `SessionEnd` budget, `[docs]` hooks.md:941).
- `SessionStart`: an `http` hook does not run: `Skipping HTTP hook http://127.0.0.1:18080/full-start — HTTP hooks are not supported for SessionStart` (debug only) `[probe]` wire. This matches `[repo domain/components/hooks/handler-types.ts:28-43]` (SessionStart takes `command` and `mcp_tool`).

## 6. Common fields on `http`

`[probe]` opts, two turns:

- `async: true`: ignored. The hook ran before the tool and its deny applied (`PreToolUse:Bash hook error: async-deny`) on both turns. `[binary-read]` the `async` schema text belongs to command hooks.
- `once: true` in settings: ignored; the hook ran on both turns. `[docs]` hooks.md:443-451 (`once` is honored only in skill frontmatter).
- `if`: `Bash(echo *)` ran, `Bash(git *)` did not; on `Stop`, a hook with `if` did not run. `[docs]` hooks.md:443-451.
- `statusMessage`: nothing in the stream-json output or the debug log; the TUI spinner was not observed.
- `timeout`: section 1.

## 7. Pi 1.9.1 and this codebase (commit `986b0e6c`)

- `[repo rule-packs/architecture.json:131-136]`: `fetch-chokepoint` bans `fetch` and `globalThis.fetch` everywhere except `platform/hosted-manifest-fetch.ts`.
- `[repo platform/hosted-manifest-fetch.ts:17-19, 124-210]`: the one existing caller: 10 s timeout, 5 MiB cap, 5 redirects, `redirect: "manual"`, a cross-origin hop must be https and must not name a loopback, link-local, private, or metadata host.
- `[repo domain/components/hooks/handler-types.ts:20-46]`: `http` is a Claude type on every admitted event except `SessionStart`; `RUNNABLE_HANDLER_TYPES` is `["command"]`.
- Pi gives an extension no HTTP client; Node's global `fetch` is the one in reach. Whether Node's `fetch` reads `HTTP_PROXY` (it does not by default in Node 22 and 24 unless `NODE_USE_ENV_PROXY` is set) `[ASSUMED]`.

## Decision inputs

### (a) The NFR-5 decision row

- Claude Code: an `http` hook sends one `POST` per run during a session; it never runs at load (`SessionStart` refuses the type) and has no place in a command (section 5).
- Draft row text: "D-RG11-01 (NFR-5): During a session, an `http` hook of an installed plugin sends one `POST` of the hook's JSON input to the hook's `url`, from `platform/<module>.ts`, the only new `fetch-chokepoint` exemption. It sends only to a URL that passes `allowedHttpHookUrls`; it follows no redirect (a 3xx is a non-2xx failure, as in Claude Code 2.1.348); it refuses a link-local, metadata, or reserved IP literal and a host name that resolves to a private or link-local address, and allows loopback and other IP literals; it adds no credential except the header values that `allowedEnvVars` names. No command that NFR-5 keeps network-free runs a hook."
- Recommendation: record the row as drafted, with the measured address rules (section 2), not the stricter rule of `hosted-manifest-fetch.ts`.

### (b) The allowlist: home, and what its absence means

- Claude Code: `allowedHttpHookUrls` and `httpHookAllowedEnvVars` in any settings file, merged; absent means every URL and no env limit; `[]` means no `http` hook runs (section 4).
- Options: A. two keys in the layered `claude-plugins.json` and `claude-plugins.local.json` (user and project), merged as arrays, with Claude Code's semantics; B. read Claude Code's own settings files (outside the containment roots, and the extension never reads `~/.claude`); C. a Pi `settings.json` key.
- Recommendation: A, absent = allow all (parity). The match rules are the measured ones: `*` wildcard, host case-insensitive, a trailing dot ignored, path case-sensitive, no path normalization. The managed-settings rule has no Pi counterpart (a named gap: Pi has no managed settings layer).

### (c) Redirects

- Claude Code follows none (section 1).
- Recommendation: `redirect: "manual"` and treat every 3xx as a non-2xx failure with `HTTP <status> from <url>`, as Claude Code does. This is simpler and stricter than `hosted-manifest-fetch.ts`, and needs no host check on a redirect.

### (d) Private and loopback addresses

- Claude Code: the two-rule guard of section 2, checked after DNS resolution for a name; a proxied request is not checked.
- Options: A. port the guard as measured (literal: refuse link-local, metadata, reserved; name: refuse private or link-local resolution; loopback allowed); B. refuse every private address; C. no guard.
- Recommendation: A. It needs a DNS lookup before the request and a connect to the resolved address (to avoid a second resolution); the planner should check how to pin the address with Node's `fetch` (a custom `dispatcher` from undici is banned by `no-network-modules`), or resolve and connect with the resolved IP and a `Host` header. That design point is open (Open question 1).

### (e) A run with no user present

- Claude Code: every probe ran `-p` (no user); `http` hooks ran with the same rules as interactive. No `-p`-only rule was found in the docs or the binary.
- Recommendation: the same rules in every Pi mode and in a pi-subagents child, as the child lane of Phase 4 already runs command hooks. Keep the untrusted-project gate (ROADMAP note).

### (f) Proxy and TLS

- Claude Code: honors `HTTP_PROXY`, `HTTPS_PROXY`, and `NO_PROXY`, sends loopback direct, and trusts `NODE_EXTRA_CA_CERTS` (sections 1, 3).
- Recommendation: honor `NODE_EXTRA_CA_CERTS` (Node does) and record the proxy as a named gap unless Node's `fetch` reads the proxy variables in the supported Node versions (`[ASSUMED]`, to be checked in the plan).

### (g) User-visible text

- Recommendation: reuse Claude Code's sentences for a refused address, a refused URL, a non-JSON body, and `HTTP <status> from <url>`, with the URL redacted by `redactShownText`.

## Not verified

- Managed settings (`/etc/claude-code` does not exist on this machine): only docs and binary strings.
- `statusMessage` in the TUI.
- A name that resolves to a private address while a proxy is set; a link-local literal through a proxy.
- `http` on `PermissionRequest`, `PostToolUseFailure`, `UserPromptExpansion`, `PreCompact`, `PostCompact`, `StopFailure`, `PostModelSwitch`, `SubagentStart`, `SubagentStop`.
- A body larger than 12 MiB; gzip-encoded answers.
- The `HTTP hook not sent: this process's proxy, TLS trust or resolver settings differ ...` path.
- Whether Node 22 or 24 `fetch` honors `HTTP_PROXY` without `NODE_USE_ENV_PROXY`.
