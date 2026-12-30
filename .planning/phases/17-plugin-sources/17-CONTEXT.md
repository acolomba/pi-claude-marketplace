# Phase 17 — Plugin Sources

<domain>
PSRK-01 through PSRK-03. No marketplace-level settings, MCP bundles or lifecycle closeout.
</domain>

<decisions>
### Decision index

- **D-CPL17-01:** Fetch npm packages without scripts into private staging.
- **D-CPL17-02:** Bound HTTPS ZIP extraction and authorize entry headers.
- **D-CPL17-03:** Require exact command consent and contain copies.

| **D-CPL17-01 (parity-ledger, Phase 17, maintainer decision 2026-12-30, amends NFR-5 and NFR-10)** Only operations materializing plugins may fetch these sources. Run the user's `npm pack --ignore-scripts --json [--registry <URL>] -- <spec>` without a shell from private staging, with cache and logs in staging. Accept registry names with versions, ranges or tags and HTTPS tarballs subject to Claude's host restrictions. HTTP only for the user's own default registry. No git, aliases or local paths. Keep D-PL9-10 separate. Unpack into staging and promote inside plugin-clones, also for archives and command copies. | D-CPL-04. Read-only commands and ordinary loads stay offline. | -- Locked (maintainer decision 2026-12-30) |
| **D-CPL17-02 (parity-ledger, Phase 17, maintainer decision 2026-12-30, amends NFR-5)** Fetch ZIPs over HTTPS, checking hosts every hop. Allow five redirects, 120 seconds, 256 MiB compressed, 100000 entries, 512 MiB per file, 1 GiB total and 50x expansion. Check supplied SHA-256 before extraction. Refuse traversal and unsafe links. Filter routing and identity headers, retain Authorization and drop credentials across origins. An entry helper requires strict false and fresh approval per individual install or update. Run it from Pi's user agent directory with credential variables removed, CLAUDE_CODE_PLUGIN_NAME and CLAUDE_CODE_PLUGIN_ARCHIVE_URL set, 10 seconds and a JSON object of string headers. Never persist output. | Marketplace-level headers belong to Phase 18. | -- Locked (maintainer decision 2026-12-30) |
| **D-CPL17-03 (parity-ledger, Phase 17, maintainer decision 2026-12-30, amends NFR-5 and NFR-10)** Only a named install or update in an interactive terminal may run a producer or entry helper. When approval is needed, show “Run this command for <plugin>@<marketplace>?” with the exact text, helper URL with secrets masked when applicable, and “It runs with your permissions and can access files and the network.” Use sh -c or Windows cmd.exe. A producer runs from home for 1–600 seconds (default 60) and prints one absolute directory. Copy a contained snapshot up to 20000 entries and 256 MiB. Refuse link mode. No startup reruns. Reuse a producer approval without another prompt only when user-controlled state matches the scope, canonical root, plugin, marketplace identity and exact command. Check that the catalog entry is still current before each launch. Ask again on a mismatch and for every archive helper execution. No model, bulk, configuration or --yes approval. Accept a digest only from a verifiably user-controlled external channel bound to the plugin, catalog, command and full helper URL. Pi has no such external channel. | D-CPL-04 requires explicit consent. The maintainer chose persistent producer authorization and fresh helper consent on 2026-12-30. A direct terminal command can reuse a match even though Pi does not identify the author of a slash command. Foreign shell effects cannot be confined by file-copy rules. Live links break containment. | -- Locked (maintainer decision 2026-12-30) |
</decisions>

<specifics>
Evidence read 2026-12-30. High confidence in the documented behavior of [sources](https://code.claude.com/docs/en/plugins/marketplace-reference), [headers and limits](https://code.claude.com/docs/en/plugins/host-marketplace) and [command consent](https://code.claude.com/docs/en/plugins/cli-reference). Claude Code supports live links and session reruns. D-CPL17-03 keeps owning roots and offline loads. Upstream allows implicit acceptance in some cases and a shell digest outside sessions. Pi must refuse when provenance is unknown. Binary 2.1.358 confirms consent checks. Exact upstream npm argv and digest serialization unknown. npm 11.21.3 packed a local fixture with failing lifecycle scripts and a missing dependency offline with scripts disabled.
</specifics>

<deferred>
Phase 18 marketplace secrets, Phase 21 MCP bundles.
</deferred>
