# Competitive analysis: zmarketplace

- **Analysis date:** 2026-12-13.
- **Subject:** repository `zico20047/zmarketplace`, commit `3e727e5eb2f6ec4db74c4243e23093950181d02c` (2026-07-18), npm package `zmarketplace` v0.7.8 (2026-07-17), MIT, one maintainer.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Depth:** the whole source was read: 2,459 lines in 19 TypeScript files. Nothing was run. The registry endpoints were probed on 2026-08-10 and not again.
- **Snapshot rule:** every claim describes that one commit. A later release can differ.
- **Market signals:** npm downloads API, 30 days to 2026-12-12. GitHub counts read 2026-12-13.

## Summary

- `zmarketplace` is a search tool for agent packages. It searches seven registries, shows a package's README, runs a security audit, and then gives an install command to another program.
- It installs no Claude plugin. It reads two Claude catalogs to list plugin names, and it never follows a plugin's source.
- It complements this project: it covers finding and judging a package, and we cover installing and running a plugin.
- Its install menu for a Claude plugin offers `claude plugin install` and no Pi option, so a Pi user can find Claude plugins there and install none of them into Pi.
- The repository has had no commit since 2026-07-18.

## What it does

| Topic        | Their handling                                                                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entry points | A `/zmarketplace` command for Pi and omp, a `bunx zmarketplace` command, and an OpenCode tool                                                                                                     |
| Search       | Seven registry adapters run together: npm, two Anthropic Claude catalogs, Gemini CLI extensions, the MCP registry, Smithery, and GitHub topics. A failed adapter gives fewer results and no error |
| Detail       | npm metadata and the README, shown in the terminal by page                                                                                                                                        |
| Audit        | Three layers: npm metadata, a scan of the package tarball with regular expressions, and a Socket.dev score when a key is set                                                                      |
| Install      | A menu of command strings for each ecosystem, run through a shell after the audit. The standalone command prints the string and exits                                                             |
| History      | The last 100 searches, in `~/.zmarketplace/history.json`                                                                                                                                          |
| Dependencies | None at run time. The standalone command needs Bun                                                                                                                                                |

## What it has that we do not

| Item                                           | Claude Code has it                 | Our tracker  |
| ---------------------------------------------- | ---------------------------------- | ------------ |
| A search by keyword                            | A filter in the Discover tab       | None         |
| Search of catalogs that the user has not added | The official marketplace is preset | None         |
| A plugin's README shown before an install      | No                                 | None         |
| A security audit before an install             | No                                 | None         |
| A search history                               | No                                 | None         |
| Packages of other ecosystems                   | No                                 | Out of scope |

"Out of scope" refers to the scope decisions in [README.md](README.md). Our `list` filters, `info`, `fetch`, and the `browse` picker cover the plugins of marketplaces that the user already added.

## What we have that it does not

- Everything after the search: a Claude plugin installed into Pi, with its skills, commands, agents, hooks, MCP servers, and workflows.
- Scopes, records, updates, and uninstall.
- A statement of what an install brings, read from the plugin itself: `info` and `fetch` list its components.

## Problems found in its source

- **The audit reports a scan that never ran.** A Claude plugin name is not an npm package name, so both scan layers are skipped. The result still says "safe" and "Deep scan: yes".
- **The audit rates ordinary packages critical.** One match of `rm -rf` or `fs.rm(` anywhere in a package reaches the critical level alone. Our own package rates critical, and their standalone command then refuses the install.
- **Three of seven registries returned nothing on 2026-08-10.** The Smithery address answered 404, the MCP registry changed its response shape, and the pi-dev adapter is an empty stub. The code is unchanged since then. Their behavior today is UNVERIFIED.
- **A remote field reaches a shell unchecked.** The package name is validated. The repository URL in the Gemini install command is not, and the command runs through a shell.
- **The Pi status call has the wrong arguments.** Pi's `setStatus` takes a key and a text, and they pass one argument. The effect in a live session is UNVERIFIED.
- **Ecosystem detection is a substring match.** Any package whose name contains `pi-` is tagged as a Pi package, so `api-client` is too.

## What we can learn from it

- **A way to start with no marketplace URL.** A user who knows no marketplace cannot start with us, except through `bootstrap`. Search of the two Anthropic catalogs would close that.
- **A README at the point of decision.** Our `info` says what an install does. Theirs helps a user decide whether to care.
- **Say what a plugin brings, from facts.** A list of the hooks and servers that a plugin registers answers the question their audit asks, and it rests on the plugin's own files and not on pattern matches.

## Signals

| Signal                     | Value             |
| -------------------------- | ----------------- |
| First publish              | 2026-07-14        |
| Latest publish             | 0.7.8, 2026-07-17 |
| npm downloads, 30 days     | 236               |
| npm downloads, last 7 days | 46                |
| GitHub stars               | 3                 |
| Last commit                | 2026-07-18        |

The whole history of the project is four days: 45 commits and 10 npm versions.

## Limits of this review

- Nothing was run. Whether the Pi command loads under Node in a live session is UNVERIFIED.
- The registry probes are from 2026-08-10.
