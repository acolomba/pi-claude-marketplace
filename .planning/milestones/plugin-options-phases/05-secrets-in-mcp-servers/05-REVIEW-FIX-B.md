---
phase: 05-secrets-in-mcp-servers
review: 05-REVIEW.md
part: B
status: all_fixed
fixed: [B-WR-01, B-WR-02, IN-01, B-WR-03, B-IN-01, failed-replacement]
skipped: []
commits: 5
base: 0f428d782df9a960d9709663e2d86cf4a3637328
---

# Phase 5: Fixes of part B of the review

Every point is fixed. Each commit passed the commit hook (`check:commit`).

## What changed

| Point | Commit | Change |
| --- | --- | --- |
| B-WR-01 | `25191967` | `shared/redact-secrets.ts` looks for a secret in more encoded forms |
| Failed replacement | `87652728` | `edge/secret-results.ts` hides a result that it could not check |
| B-WR-02, IN-01 | `7f98985e` | `bridges/mcp/secret-command.ts` writes no path that a Windows shell can change |
| B-WR-03 | `916ce38c` | Each spelling of a GitHub repository gives one key, also for an owner with `_` or a `-` at the end |
| B-IN-01 | `c3ed3cea` | A `.git` counts in a `file:` key, and a hosted catalog has the mark `hosted:` |

### B-WR-01: the forms of a secret

The new forms are: JSON with `\/`, JSON with `&`, `<`, and `>` as `\uXXXX`, each of them also in ASCII only, `encodeURI`, the strict form of RFC 3986, the same form with `+` for a space, and the text that a URL parser gives for a path, a query, and a password. Each percent form also counts in lower-case hex. Every form keeps the limit of 8 characters, so no form is empty. Base64 stays a documented limit.

The work does not grow out of hand. A secret of 120 KB took 387 ms to spell, and 800 spellings over 20,000 texts took 873 ms.

### A failed replacement

When the replacement fails, the model gets one fixed sentence in the place of the content: `This result is hidden, because the check that keeps saved secrets out of it failed.` The structured content goes, the details are empty, and `isError` stays. The result stays as it is only when the user is known to have no secret that the module looks for. The details are `{}` and not absent, because Pi keeps the old details when a handler returns none. The handler never throws.

### B-WR-02 and IN-01: the command on Windows

The command stands in plain double quotes, with no backslash. When the path of the program holds a backquote, a `$NAME`, or two `%`, Node loads the program from an address in base64url with `-e`. In double quotes, no character of that text means something to Git Bash or to cmd.exe. When the path of Node itself holds such a text, the command names `node`, which must be on `PATH`. The documents say this.

### B-WR-03: one key for a GitHub repository

`gitHubRepositoryNameOf` in `shared/github-base-url.ts` has its own pattern for the key. `gitHubAddressOf`, which the comparison of D-SG-23 and every transport use, gives the same answers as before.

### B-IN-01: two sources with one key

A `file:` address keeps its `.git`. The key of a hosted catalog is now `<plugin>@hosted:https://...`. No git source can give this text, because an address in the form `host:path` may not hold `://`. The keys of plain GitHub sources, folders, and other git hosts did not change.

## Evidence

| Check | Result |
| --- | --- |
| Commit hook on each of the five commits | passed |
| `features/mcp-server/tool-results.feature`, both profiles | 6 of 6 scenarios each |
| `features/mcp-server/secrets.feature`, adapter profile | 46 of 46 |
| `features/plugin/options.feature`, adapter profile | 51 of 51 |
| `features/plugin/install-options.feature`, adapter profile | 40 of 40 |
| `features/plugin/submodules.feature`, adapter profile | 18 of 18 |
| `test/integration/mcp-adapter-entry-conformance.test.ts` | 15 of 15 |
| The packed `print-option.cjs`, started by its hidden path in `sh` and `bash` | printed the secret, and exit code 1 for a missing one |

Seen to fail with the old source:

- B-WR-01: 20 unit tests, and the new scenario in `tool-results.feature` under both profiles.
- Failed replacement: 4 unit tests.
- B-WR-02: 6 unit tests. The three tests that start the hidden path in a real shell do not fail with the old source, because the old function does not take the path of the program from the test. They prove that the new form works.
- B-WR-03: 14 unit tests, and the new scenario in `options.feature`.
- B-IN-01: 3 unit tests, and the two new scenarios in `options.feature`.

The whole `npm run check` and the whole behavioral suite did not run here.

## Deviations

1. **The Windows command uses neither a registration in memory nor a held-back server.** The registration is decided in `orchestrators/mcp/runtime-servers.ts` and `bridges/agents/grant-forms.ts` too, and the first file belongs to the other executor. A held-back server needs a new reason in the domain, the notices, the JSON schema, and two documents. The hidden path is a change of one file, and the server works.
2. **No scenario for the Windows command and for the failed replacement.** No Windows shell runs here, and I found no input of a user that makes the replacement fail. Unit tests cover both.
3. **Changes to the behavioral test support.** The config steps expand `{git host}`, one step publishes a marketplace of a named GitHub owner, and the step that adds `.mcp.json` to a git plugin takes any file name.

## Questionable decisions

1. **An unreadable secrets file is not a failure.** `secrets.known()` gives no secret for a scope that it cannot read (NFR-2), so a result then stays as it is. The secrets of every earlier read of the session still count, and the first read is at the start of the session. A file that was never readable gave no server a secret through a command. Alternative: hide every MCP result while the file is unreadable, which stops all MCP tools. Cost to change: small.
2. **A tool whose source cannot be read counts as an MCP tool.** Its result is then checked. Alternative: hide it. Cost: one line.
3. **The Windows command for a path with a special character shows Node code in base64url.** A user who reads the entry cannot see the path. Alternative: a server in memory. Cost: medium, and it changes the tool names.
4. **`ssh+git:` also folds for the key.** Claude Code's comparison leaves this protocol out, but git reads it as `ssh:`. Cost: one line.
5. **The mark is the word `hosted:` in front of the address.** Alternative: a digest or a `#` suffix, which a user cannot type. Changing it after a release needs a move of the users' files.
6. **`file://` in the key table of the documents.** The command `marketplace add` refuses such an address, and only a config can declare it.

## Threat Flags

| Flag | File | Description |
| --- | --- | --- |
| threat_flag: code in a command | `extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts` | On Windows only, and only for a path with a special character, the command starts Node with `-e`. The code is fixed. Its one variable part is the path of this extension in base64url, which has letters, digits, `-`, and `_` only. No text of a plugin reaches it. |

The other changes narrow what a secret can reach and add no surface.
