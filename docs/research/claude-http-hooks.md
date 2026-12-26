# Claude Code HTTP hooks

This report is from 2026-12-16, with an update of 2026-12-23. The parity ledger under `docs/parity/` holds the current state.

Claude Code 2.1.348 sent the event input once as JSON. It never followed a redirect. An absent URL list allowed any URL past that filter. An empty list blocked every request. The address checks for a literal IP and a host name differed.

## Evidence and method

The measurements date to 2026-12-16. The installed packages were Pi `@earendil-works/pi-coding-agent` 1.9.1 and pi-subagents 0.89.2. The probe followed `.agents/skills/claude-code-compat-research`.

- `[probe]` marks a Claude Code 2.1.348 run. The first series covered `wire`, `redir`, `ans`, `ansb`, `events`, `allow1`, `allow0`, `proxy`, `proxy2`, `tlsca` and `opts`. Follow-up cases covered `guard2` through `guard5`, `allow2`, `creds` through `creds3`, `dedupe` and `redact`.
- `[Node]` marks separate measurements with Node 22.22.2 and 26.15.0. Confidence is high for cases measured on the named versions.
- `[binary-read]` marks strings in the 2.1.348 executable. Strings alone do not establish runtime behavior.
- `[docs]` marks the 2.1.351 documents downloaded that day from `code.claude.com/docs/en/`. The copies were `hooks.md`, `settings.md`, `settings-reference.md`, `env-vars.md` and `changelog.md`. Line numbers refer to those copies. Confidence is medium for documentation alone.
- `[repo]` identifies extension source at `986b0e6c` and the follow-up at `e75d5380`. `[assumed]` identifies low-confidence extrapolations.

The driver used `unshare -rnm` with only loopback, a temporary filesystem over the operator's home and a private hosts file. `env -i` supplied a temporary `HOME`, `CLAUDE_CONFIG_DIR`, a dummy key and `ANTHROPIC_BASE_URL` pointing to a stub. The stub requested one Bash call (`echo ran-tool`) and then replied `Done.` The driver ran this command with `<tmp>` standing for the temporary directory.

```text
claude -p --input-format stream-json --output-format stream-json --verbose --include-hook-events --model claude-opus-4-6 --settings <tmp>/settings.json --debug-file <tmp>/debug.log
```

The namespace assigned test addresses to loopback, including the public and metadata addresses below. Servers logged method, path, Host, local address, headers and body. They served scripted replies over HTTP on port 18080 and self-signed HTTPS on 18443. A logging proxy listened on 18888. No request left the namespace or reached a model account.

## Request and timing

`[probe]` In `wire`, each hook sent one `POST` with the JSON object that a command hook reads on standard input. It contained `session_id`, `transcript_path`, `cwd`, `prompt_id`, `permission_mode`, `effort`, `model`, `context_window`, `hook_event_name` and event fields. See `[docs]` hooks.md lines 527-565.

| Default header  | Wire value                          |
| --------------- | ----------------------------------- |
| Accept          | `application/json, text/plain, */*` |
| Content-Type    | `application/json`                  |
| User-Agent      | `axios/1.15.2`                      |
| Content-Length  | Body length in bytes                |
| Accept-Encoding | `gzip, compress, deflate, br`       |
| Connection      | `keep-alive`                        |

`[probe]` No automatic Claude header, cookie or Authorization appeared on a plain URL. Explicit URL credentials produced Basic authentication in both clients. Hook headers overrode Content-Type, User-Agent and Host. Claude Code removed carriage returns and line feeds from values. Node rejected them with `ERR_INVALID_CHAR`. Claude Code warned and ignored a supplied Content-Length. `[docs]` changelog.md line 3024 also lists Transfer-Encoding as ignored since 2.1.326.

`[probe]` In `redir`, 301, 302, 303, 307 and 308 all produced errors. No server saw a second request. Targets included relative, same-host, public, private, metadata and HTTPS destinations, a loop and a five-hop chain.

`[docs]` hooks.md lines 935-949 give a 600-second HTTP default. `[probe]` In `opts`, a timeout of 0.2 seconds cancelled the request at 200 ms. The log accepted 99999999 without a visible clamp. This does not establish an upper bound.

`[probe]` A matching `if: "Bash(echo *)"` ran. `Bash(git *)` and a conditional Stop hook did not. With `async: true`, denial still applied before the tool on both turns. A settings hook with `once: true` ran twice. `[docs]` hooks.md lines 443-451 restrict `once` to skill frontmatter.

`[probe]` In `dedupe`, the exact URL and `if` determined duplicates. A query distinguished two URLs. Headers and timeout did not distinguish copies. The last copy supplied the fields, including `x-b: two`.

## Direct destinations

`[probe]` The 27-hook `wire` run and `guard2` through `guard5` distinguished literals from DNS results. The literal check preceded the POST log. For names, a single refused answer stopped the request. The ranges below summarize samples, without claiming a probe of every address.

### Literals

`[Node]` WHATWG URL parsing reduced `0251.0376.0251.0376`, `0xa9fea9fe`, `169.254.43518` and `169.254.169.254.` to `169.254.169.254`. IPv6 hostnames kept their brackets. `[probe]` The refusal used the normalized address.

`HTTP hook blocked: <addr> is a link-local, cloud metadata or reserved address. Use 127.0.0.1 or ::1 for a local server.`

| Range or address                | Note                                        |
| ------------------------------- | ------------------------------------------- |
| `169.254.0.0/16`                | IPv4 link-local, includes `169.254.169.254` |
| `fe80::/10`                     | `febf::1` refused too                       |
| `100.100.100.200`               | Alibaba metadata                            |
| `168.63.129.16`                 | Azure wire server                           |
| `192.0.0.192`                   | Oracle metadata                             |
| `fd00:ec2::254`, `fd00:ec2::23` | AWS IPv6 metadata, EKS pod identity         |
| `fd20:ce::254`                  | GCP IPv6 metadata                           |
| `fd00:a9fe:a9fe::1`             | (measured refused)                          |

The guard allowed literals from these groups. Passing the guard does not prove that a server answered.

| Group                        | Allowed examples or ranges                                                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Local and private            | `0.0.0.0`, `0.0.0.1`, `127.0.0.0/8`, `2130706433`, `10.0.0.0/8`, `167772165`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10` except the metadata address above |
| Other IPv4                   | `93.184.216.34`, `198.18.0.0/15`, `240.0.0.1`, `255.255.255.255`, `224.0.0.1`, `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`                                 |
| IPv6                         | `::`, `::1`, `ff02::1`, `fec0::5`, `fd00::5`, `fd00:c1::a9fe`, `fd00:ec2::5`, `2001:db8::5`, `100::1`, `2606:4700:4700::1111`                                      |
| Embedded private or loopback | `64:ff9b::a00:5`, `::ffff:10.0.0.5`, `::ffff:127.0.0.1`                                                                                                            |

### IPv4 inside IPv6

`[probe]` These cases embed the link-local address `169.254.169.254`. The translated form passed both checks. A private IPv4 address inside NAT64 or 6to4 also passed the name check.

| Form                                   | Unwrapped? | Evidence                                                                             |
| -------------------------------------- | ---------- | ------------------------------------------------------------------------------------ |
| `::ffff:0:0/96` (IPv4-mapped)          | yes        | `::ffff:169.254.169.254` refused                                                     |
| `::/96` (IPv4-compatible, deprecated)  | yes        | `::a9fe:a9fe` refused, printed `::a9fe:a9fe` (literal) or `::169.254.169.254` (name) |
| `64:ff9b::/96` (NAT64)                 | yes        | `64:ff9b::a9fe:a9fe` refused                                                         |
| `2002::/16` (6to4, IPv4 in bits 16-47) | yes        | `2002:a9fe:a9fe::1` refused                                                          |
| `::ffff:0:0:0/96` (IPv4-translated)    | no         | `::ffff:0:a9fe:a9fe` sent                                                            |

### Names

`[probe]` The resolved address determined the outcome. `metadata.google.internal` and `localhost.localdomain` passed when the private hosts file gave them public addresses. `priv.test` resolved to `10.0.0.5` and failed even though the literal passed.

| Result    | DNS answers                                                                                                                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Refusal A | `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, their IPv4-mapped forms, `fc00::/7`, `fe80::/10`, `::`                                                                            |
| Refusal B | `168.63.129.16`, `192.0.0.192`, NAT64, 6to4 and IPv4-compatible forms of link-local or metadata addresses                                                                                                                          |
| Allowed   | `127.0.0.0/8`, `::1`, `::ffff:127.0.0.1`, public, broadcast, multicast, `192.0.0.8`, documentation networks, `198.18.0.0/15`, `240.0.0.0/4`, `2001:db8::/32`, `fec0::/10`, `64:ff9b::a00:5`, `2002:a00:5::1`, `::ffff:0:a9fe:a9fe` |

A. `HTTP hook blocked: <name> resolves to <addr> (private/link-local address). Loopback (127.0.0.1, ::1) is allowed for local dev.`

B. `HTTP hook blocked: <name> resolves to <addr>, which HTTP hooks may not reach. Loopback (127.0.0.1, ::1) is allowed for local dev.`

`two.test` and `twor.test` returned public and private addresses in opposite orders. Both failed and named the private result. `mixl.test` returned public and loopback addresses and connected to `127.0.0.1`. A missing name produced `getaddrinfo ENOTFOUND nx.test`. `[binary-read]` The executable contains `ERR_HTTP_HOOK_BLOCKED_ADDRESS`.

## TLS and proxies

`[probe]` A self-signed certificate caused a non-blocking error. With `NODE_EXTRA_CA_CERTS` naming the certificate, both `127.0.0.1` and `localhost` succeeded. `[Node]` Node read the certificate at startup. With a pinned lookup, `localhost` passed and `pin.invalid` failed with `ERR_TLS_CERT_ALTNAME_INVALID`. The connection used the returned address and retained the original Host and TLS name.

`[probe]` With `HTTP_PROXY` and `HTTPS_PROXY` set, the proxy saw CONNECT for `93.184.216.34`, `pub.test` and `10.0.0.5`. Claude Code sent `127.0.0.1` and `localhost` directly. With `NO_PROXY=pub.test,93.184.216.34`, only the private literal still used the proxy among those targets. That literal also passed directly. This experiment cannot establish whether the proxy can reach a blocked destination.

`[Node]` On both measured versions, agents with `proxyEnv` honored lowercase variables and `NO_PROXY`. The HTTP test used an absolute-form GET and HTTPS used CONNECT. Node bypassed the request's target lookup only when it proxied the request. A direct name under `NO_PROXY` called that lookup. Node can proxy localhost without an explicit exception. With `NODE_USE_ENV_PROXY=1`, even the global agent used a proxy despite a custom lookup.

`[Node]` A request with `all: true` needed an array of addresses and families. A custom lookup error reached the caller unchanged. A 302 returned directly. An abort produced `ABORT_ERR` with its cause. Destroying the response stopped a 40 MiB test stream within about 100 ms. That experiment measured Node's stream handling only.

## URL and header permissions

`[probe]` In `wire`, an absent `allowedHttpHookUrls` admitted all URLs to the address check. In `allow0`, `[]` blocked all. In `allow1`, the list was `["http://127.0.0.1:18080/ok*", "http://localhost:*"]`. A refusal produced a warning and a hook error.

`HTTP hook blocked: <url> does not match any pattern in allowedHttpHookUrls`

| Case            | Result in `allow1` and `allow2`                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Host and scheme | Case-insensitive. A trailing dot did not matter. `[::1]` did not match the listed IPv4 host.                                                |
| Port            | `http://loop.test:80/` matched `http://loop.test/*`.                                                                                        |
| Path and query  | `/ok1` and `/ok1?q=1` passed. `/OK3` and `/no1` failed. The query participates.                                                             |
| Dot segments    | `/ok/../no2` became `/no2` before matching and failed. The follow-up corrected the first report's inference that the path stayed unchanged. |
| Encoding        | `o%6B*` matched `o%6Bx` and missed `ok1`. A space in the pattern matched `%20`.                                                             |
| Wildcards       | Only `*` matched arbitrary text, including `/` and `:`. The characters in `?`, `.` and `[ab]` were literal.                                 |

`[docs]` settings-reference.md lines 3723-3745 and 3887-3903 describe additive lists across files and the header intersection. `[binary-read]` The schema describes separate managed settings rules and refuses all URLs and header substitutions when managed settings are unreadable.

`[probe]` In `wire`, `$A`, `${B}` and `pre-$A-${B}-post` expanded. A backslash survived but did not prevent expansion. Unlisted or unset names became empty. In `allow1`, `httpHookAllowedEnvVars: ["A"]` allowed only A from the hook's `allowedEnvVars: ["A", "B"]`.

`[probe]` Even when listed, `ANTHROPIC_API_KEY` and `AWS_SECRET_ACCESS_KEY` became empty. `GITHUB_TOKEN` and `MY_SECRET` expanded. `[repo]` The 275 entries in `REMOTE_SINK_DENIED_NAMES` included all 32 refused names and none of the 22 expanded names from `creds` and `creds2`. The `creds3` probe also refused six names that only `matchesRemoteSinkNamePattern` covered.

- `OTEL_EXPORTER_OTLP_HEADERS`
- `BUNDLE_GEMS__EXAMPLE__COM`
- `GIT_CONFIG_PARAMETERS`
- `CARGO_REGISTRIES_FOO_TOKEN`
- `INPUT_ANTHROPIC_API_KEY`
- `CLAUDE_CODE_ARTIFACT_X_BASE_URL`

## Responses

`[probe]` In `ans` and `ansb`, one PreToolUse hook answered per turn with a three-second timeout. The second run used `onFailure: "block"`. Successful decisions had the same effects in both runs.

| Reply                                                        | Observed effect                                                                  |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Empty or whitespace 200, `{}`, 204                           | The tool ran.                                                                    |
| 200 with `permissionDecision: "deny"` or `decision: "block"` | A tool error gave the reason. The turn continued. A text/plain deny also worked. |
| 200 or 201 with `additionalContext`                          | The next model request contained a reminder.                                     |
| 200 with `updatedInput` and `permissionDecision: "allow"`    | The replacement command ran.                                                     |
| 200 with `continue: false`                                   | The tool ran and the turn ended without another model call.                      |
| 200 with `systemMessage`                                     | A user notice appeared outside model context.                                    |
| 12 MiB of `additionalContext`                                | Claude Code saved the full output to a file and gave a 2 KB preview.             |

For these failures the tool ran by default. With `onFailure: "block"`, the failure blocked the tool. The error identified the URL and distinguished failure from timeout.

| Failure                                         | Result                                                                  |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| 200 with `[1,2]`, `"str"`, `null` or plain text | `HTTP hook must return JSON, but got non-JSON response body: <body>`    |
| 200 with `{"continue":"yes"}`                   | Validation failed with `continue: expected boolean, received string`.   |
| 500 with a deny body, 404                       | `HTTP <status> from <url>`. The deny had no effect.                     |
| Delay past timeout                              | `Hook cancelled`. The notice said that the hook did not answer in time. |
| Dropped socket                                  | `socket hang up`                                                        |

A refused connection in `wire` gave `ECONNREFUSED`. The `ans` run showed at most one `hook_no_verdict` notice despite several failures. `[docs]` hooks.md lines 977-1036 and 1113-1124 describe failure handling and responses.

`[probe]` The `events` and `wire` cases covered five other events.

| Event            | Observed effect                                                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| UserPromptSubmit | A block stopped the prompt before any model call. Context reached the model.                                                                  |
| PostToolUse      | A block put its reason in the tool result. The turn continued.                                                                                |
| Stop             | A block fed the reason back as a user message. A 500 with blocking failure policy did not block. A two-second timeout cancelled a slow reply. |
| SessionEnd       | Exit ran the hook. A 500 logged an error despite the blocking policy. The shared 1.5-second deadline cancelled a three-second delay.          |
| SessionStart     | The debug log reported that HTTP hooks are unsupported. No request ran.                                                                       |

## Once in a skill and PostCompact

A later run, `once`, measured Claude Code 2.1.357 on 2026-12-23. It ran in its own network namespace with a temporary home, a stub model and a loopback HTTP server.

`[probe]` The stub model requested two Bash calls in one turn. A skill's HTTP hook with `once: true` sent one POST, and the same hook without `once` sent two. A plugin's own HTTP hook with `once: true` ran every time.

`[probe]` After `/compact`, one notice listed each `PostCompact` HTTP hook. Its lines are below, with `<url>` for the address of the hook.

| Reply                                              | Line                                                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 200 with `{"systemMessage":"SM"}`                  | `PostCompact [<url>] completed successfully: {"systemMessage":"SM"}`                                                     |
| 200 with an empty body                             | `PostCompact [<url>] completed successfully`                                                                             |
| 200 with `{"decision":"block","reason":"BLOCKED"}` | `PostCompact [<url>] completed successfully: BLOCKED`                                                                    |
| 500                                                | `PostCompact [<url>] failed: HTTP 500 from <url>`                                                                        |
| 500 with `onFailure: "block"`                      | `PostCompact [<url>] failed: failed; blocking because onFailure is "block"`, then `HTTP 500 from <url>` on the next line |
| 200 with plain text                                | `PostCompact [<url>] failed: HTTP hook must return JSON, but got non-JSON response body: plain text`                     |

`[repo]` For plain text, the extension shows `Invalid HTTP hook response` instead, because the body can hold a secret (D-RG11-04).

## Installation and diagnostics

`[probe]` In `dedupe` and `guard3`, an invalid URL made Claude Code skip the containing settings file. A parseable FTP URL produced `Unsupported protocol ftp:` at run time. In `redact`, the streamed failure included URL credentials and query values. The debug line masked credentials and selected query values but retained the path.

`[repo]` The earlier extension dropped HTTP hooks except for the SessionStart mismatch. A partial install omitted those handlers from the staged copy. Reconciliation detected a new component kind, but a plugin with command hooks already had the hooks kind. The older configuration writers preserved unknown keys. The safe URL formatter removed userinfo, query and fragment but kept paths. A secret in a path can still appear in a failure.

## Project decisions pending maintainer review

These are extension rules from [Key Decisions](../../.planning/PROJECT.md#key-decisions). All six decisions and rulings R1 through R9 await review. They describe intended behavior separately from the measurements.

| Decision               | Extension rule                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-RG11-01 (R4)         | After policy checks, allow one POST per matching installed hook in each mode and on permitted child events. Allow explicit URL Basic credentials and permitted headers. Never add ambient credentials, retry or follow redirects. Keep protected commands, loads without `autoapply`, synthetic resume and command-only shutdown offline.                                                                              |
| D-RG11-02 (R5, R6, R7) | Add lists from `claude-plugins.json` and `claude-plugins.local.json` for the user and trusted project. A wrong type invalidates the file. Invalid or unreadable participating files block all HTTP hooks. Only absent URL lists use the single allow-all default. An empty effective list denies all. Intersect header permissions. Pi has no managed settings layer (D-RG-02).                                        |
| D-RG11-03 (R1, R2)     | Only `platform/http-hook-request.ts` gains a `no-network-modules` exemption for HTTP, HTTPS and DNS. Keep `fetch-chokepoint` unchanged. Share IPv6 decoding, check literals and every direct DNS answer, then connect only to checked addresses.                                                                                                                                                                       |
| D-RG11-04 (R4, R8)     | Apply the response tables and shared JSON reader. Save large context. Honor `if` and ignore `async`. A plugin's own hook ignores `once` (D-CF5-17), and a skill's hook honors it (D-RG10-03). Deny credential names and patterns. Send no borrowed User-Agent. Show failures each time the event permits. Use `redactShownText` with the URL and show only hosts with ports in `info`. Paths can still reveal secrets. |
| D-RG11-05 (R3)         | Use Node trust and `proxyEnv`. Keep localhost and loopback direct. Only actual proxy routes skip local address checks. The proxy can resolve a destination that a direct request cannot reach.                                                                                                                                                                                                                         |
| D-RG11-06 (R6, R9)     | No installation prompt or partial consent for supported hooks alone. Reject invalid URLs at install. Keep SessionStart a mismatch. Use `update` or `reinstall` after a partial installation omitted HTTP hooks.                                                                                                                                                                                                        |

The current Pi inventory counts 15 events. The six events in the response tables include SessionStart, the one HTTP mismatch. A later run measured PostCompact, and the other eight appear below. Notification is an observation only for a plugin in an idle main TUI session. Skill hooks exclude Notification, SessionStart, SubagentStart and SubagentStop.

The HTTP default is 600 seconds. UserPromptSubmit and PostModelSwitch default to 30 seconds. SessionEnd shares 1.5 seconds and requires a real turn.

## Not verified

- `[assumed]` The probe did not measure HTTP on PostToolUseFailure, UserPromptExpansion, PreCompact, StopFailure, PostModelSwitch, SubagentStart, SubagentStop or Notification. The earlier probe also listed PermissionRequest, outside this Pi inventory. Command hook behavior on these events supplies no HTTP wire evidence.
- `[assumed]` Upstream behavior above 12 MiB and with gzip or other compressed replies remains unknown. The Node stream experiment establishes no upstream limit.
- The probe did not test a private DNS answer or a link-local literal through a proxy. It did not trigger the warning about a process with different proxy, TLS trust or resolver settings.
- Managed settings, the TUI effect of `statusMessage`, and interactive parity with `-p` lack direct measurements.
- The credential probes did not establish whether upstream inspects values of `*_BASE_URL` for embedded credentials.
- `[assumed]` Node 24.15 behavior rests on documentation alone. The probe did not establish default proxy handling by Node 22 or 24 `fetch` without `NODE_USE_ENV_PROXY`.
