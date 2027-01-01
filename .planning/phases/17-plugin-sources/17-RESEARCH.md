# Phase 17 — Plugin Sources research

2026-12-30 · Pi plugin materialization, approval and lifecycle · MEDIUM overall

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

<!-- DATA_a8c743e6_START -->
| **D-CPL17-01 (parity-ledger, Phase 17, maintainer decision 2026-12-30, amends NFR-5 and NFR-10)** Only operations materializing plugins may fetch these sources. Run the user's `npm pack --ignore-scripts --json [--registry <URL>] -- <spec>` without a shell from private staging, with cache and logs in staging. Accept registry names with versions, ranges or tags and HTTPS tarballs subject to Claude's host restrictions. HTTP only for the user's own default registry. No git, aliases or local paths. Keep D-PL9-10 separate. Unpack into staging and promote inside plugin-clones, also for archives and command copies. | D-CPL-04. Read-only commands and ordinary loads stay offline. | Locked by maintainer |
| **D-CPL17-02 (parity-ledger, Phase 17, maintainer decision 2026-12-30, amends NFR-5)** Fetch ZIPs over HTTPS, checking hosts every hop. Allow five redirects, 120 seconds, 256 MiB compressed, 100000 entries, 512 MiB per file, 1 GiB total and 50x expansion. Check supplied SHA-256 before extraction. Refuse traversal and unsafe links. Filter routing and identity headers, retain Authorization and drop credentials across origins. An entry helper requires strict false and fresh approval per individual install or update. Run it from Pi's user agent directory with credential variables removed, CLAUDE_CODE_PLUGIN_NAME and CLAUDE_CODE_PLUGIN_ARCHIVE_URL set, 10 seconds and a JSON object of string headers. Never persist output. | Marketplace-level headers belong to Phase 18. | Locked by maintainer |
| **D-CPL17-03 (parity-ledger, Phase 17, maintainer decision 2026-12-30, amends NFR-5 and NFR-10)** For an individual install or update only, show “Run this command for <plugin>@<marketplace>?” with the exact text, helper URL with secrets masked when applicable, and “It runs with your permissions and can access files and the network.” Use sh -c or Windows cmd.exe. A producer runs from home for 1–600 seconds (default 60) and prints one absolute directory. Copy a contained snapshot up to 20000 entries and 256 MiB. Refuse link mode. No startup reruns. Remember producer approval only in user-controlled state bound to scope, canonical root, plugin, marketplace identity and exact command. No model, bulk, configuration or --yes approval. Accept a digest only from a verifiably user-controlled external channel bound to the plugin, catalog, command and full helper URL. Otherwise require interactive confirmation. | D-CPL-04 requires explicit consent. Foreign shell effects cannot be confined by file-copy rules. Live links break containment. | Locked by maintainer |
<!-- DATA_a8c743e6_END -->

### Agent discretion

Select library and integration details within the approved limits. [VERIFIED: 17-CONTEXT.md:7-11, 17-DISCUSSION-LOG.md:3]

### Deferred Ideas (OUT OF SCOPE)

<!-- DATA_d9510b37_START -->
Phase 18 marketplace secrets, Phase 21 MCP bundles.
<!-- DATA_d9510b37_END -->

[VERIFIED: 17-CONTEXT.md:3-18, .planning/PROJECT.md:3364-3366]
</user_constraints>

## Summary

Add one operation-scoped snapshot materializer for the three plugin entry kinds. Keep parsing and read-only resolution free of process and network authority. Feed verified copies through existing manifest, dependency, install and update paths. A single install can preview the candidate before the ledger resolves it again. Reuse that candidate and its approval only for the same bound target. [VERIFIED: orchestrators/plugin/install-flow-ledger.ts:318-356,931-967, orchestrators/plugin/install-outcome.ts:1086-1092,1443-1450]

**Plan ownership before download.** The existing Git result requires `readonly resolvedSha: string;`. Clone cleanup skips records with `record.resolvedSha === undefined`. Reusing a Git result by inventing a commit would interfere with pin and version logic. Add a distinct snapshot identity and owner check under D-CPL17-01/03, preserving Git and legacy path behavior. [VERIFIED: domain/resolver-types.ts:357-365, orchestrators/plugin/clone-gc.ts:51-70, orchestrators/plugin/shared.ts:1498-1516, .planning/PROJECT.md:2641,3364-3366]

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Basis |
|---|---|---|---|
| Validate entry, choose source and copy boundary | Domain | Resolver | `source: Type.Unknown()`, `parseEntrySource` [VERIFIED: domain/components/plugin.ts:77-102, domain/source.ts:616-624] |
| Bind permission to an individual request | Pi command edge | User persistence | `plugin: ref.plugin`, `target` [VERIFIED: edge/handlers/plugin/install.ts:111-130, edge/handlers/plugin/update.ts:52-67] |
| Coordinate preview, dependencies, swap, rollback and collection | Plugin orchestrators | Scope storage | `rememberedCloneProbe()`, `cloneCandidates` [VERIFIED: orchestrators/plugin/install-flow-ledger.ts:931-967, orchestrators/plugin/install-outcome.ts:919-941, orchestrators/plugin/update-preflight.ts:520-579] |
| Execute, download and read archives | Platform | Private staging | `timeoutMs`, `signal`, `truncated` [VERIFIED: platform/process-run.ts:105-147, persistence/locations.ts:371-389] |

<phase_requirements>
## Phase Requirements

| ID | Description | Research support |
|---|---|---|
| PSRK-01 | A plugin with an `npm` source installs, updates, and uninstalls, with install scripts off (D-CPL-04). Rows: S-05. | Spec validation and staged TAR |
| PSRK-02 | A plugin with an `archive` source installs from a zip file over HTTPS. The checksum is checked when the source gives one, and no entry of the file can leave the plugin's folder (D-CPL-04). Rows: S-06, E-12, E-13. | Checked ZIP and helper |
| PSRK-03 | A plugin with a `command` source installs after the user accepts the exact command, and a changed command asks again (D-CPL-04). Rows: S-07, X-06. | Caller eligibility and copy lifecycle |

[VERIFIED: .planning/REQUIREMENTS.md:139-141, .planning/ROADMAP.md:568-581] Test the offline invariant across all three.
</phase_requirements>

## Project Constraints (from AGENTS.md)

- Use GSD, CodeGraph first, trace callers, apply matching skills and Fallow before removal or consolidation. Keep changes surgical. [VERIFIED: AGENTS.md:5-9,104-119,140-161]
- Preserve upstream behavior except recorded decisions or a Pi gap. Read the named network decision rows before process changes. Preserve strict TypeScript, resolver discrimination, supported Node and Pi floors, atomic scoped writes, ownership, retry and reload recovery, independent scopes, single transport, English output, no telemetry or direct console. [VERIFIED: AGENTS.md:60-76]
- Keep feature branch commits hook-checked per committing skill. Never commit or push main, rebase or rewrite. Use milestone-prefixed window descriptions, decision IDs on amended constraints and Threat Flags in summaries. Keep phase planner effort. PR-only rules cover version and changelog, plain humanized text, Sonar, milestone audit and squash. No PR work in this phase. [VERIFIED: AGENTS.md:11-34,48-50]
- Require visible regression scenarios, mirrored 100% direct coverage, focused runs, combined-tree and full phase gates below. [VERIFIED: AGENTS.md:36-46]

## Standard Stack

Use the project's Node and strict TypeScript stack. Add runtime readers and their declarations in one dependency change. Versions and publication dates below are from npm metadata checked 2026-12-30. [VERIFIED: package.json:8-14,38-44, npm registry]

## Package Legitimacy Audit

| Package and official source | npm version | Published | Weekly downloads | Verdict and use |
|---|---|---|---:|---|
| [yauzl](https://github.com/thejoshwolfe/yauzl) | 3.4.0 | 2026-06-07 | 65,259,511 | OK · lazy ZIP |
| [@types/yauzl](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/yauzl) | 3.4.0 | 2026-06-13 | 26,385,046 | OK · dev |
| [tar-stream](https://github.com/mafintosh/tar-stream) | 3.3.0 | 2026-11-23 | 146,085,954 | OK · streaming TAR, bundled types |
| [npm-package-arg](https://github.com/npm/npm-package-arg) | 14.0.0 | 2026-05-15 | 43,915,488 | OK · classify exact final spec |
| [@types/npm-package-arg](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/npm-package-arg) | 6.1.4 | 2023-11-07 | 1,043,003 | OK · dev |

[VERIFIED: npm registry, GSD package-legitimacy check and classify-confidence, npm view version engines scripts.postinstall types time, linked maintainers] HIGH for those five. All returned null postinstall in the audit. Typecheck the actual selected APIs. Excluded candidate `tar` [WARNING: flagged as suspicious — verify before using.] was SUS for a very recent release. Do not install it. No SLOP results. [VERIFIED: GSD package-legitimacy check 2026-12-30] No installs performed.

## Architecture Patterns

### System Architecture Diagram

```text
catalog → parse entry → offline read? → contained recorded copy or cold metadata
                     → materializing operation → consent needed?
                       ├─ denied or ineligible → refuse before shell or download
                       └─ permitted → npm client / HTTPS ZIP / producer directory
                                  → isolated bounded staging → verified candidate
                                  → dependency walk → ledger and atomic swap
                                  → success → collect old unreferenced copies
                                  → failure → retain old record, discard new candidate
```

### Recommended sequence and component responsibilities

1. **Parse and classify.** Keep entry-specific forms out of marketplace add. Extend both object readers as appropriate, `ParsedSource`, display/identity switches, version pin handling and strict resolution. Existing `kind: "npm"` records package/version/registry, but `case "npm":` currently leads to rejection. Read `headers` and `headersHelper` beside the source, preserving per-entry faults. Distinguish invalid values from omissions. Mask query strings and command content outside private prompts. [VERIFIED: domain/source.ts:68-107,319-333,352-423,616-624,1039-1070, domain/plugin-resolver.ts:289-323, domain/version.ts:161-173, parity/marketplaces.json:252-266]
2. **Own snapshots.** Introduce a distinct validated snapshot key under `path.join(extensionRoot, "plugin-clones")` and private staging via `sourcesStagingDir`. Promote only the completed tree with a same-filesystem rename. Validate canonical containment of the staging base, owner and descendant. Keep each candidate separate from the old copy. Track new keys for failed preview, cancellation, same-version skip and rollback. Never overwrite a live tree. The existing Git key rule and mirror derivation are coupled. Extend the former without synthesizing a mirror. [VERIFIED: persistence/locations.ts:242-269,371-389, domain/clone-key.ts:78-104, orchestrators/plugin/clone-gc.ts:112-136]
3. **Share ownership checks.** Recognize a validated snapshot explicitly alongside D-PL2-23's Git condition. Apply to GC, installed dependency lookup, manifest boundary and MCP reload. Test a forged sibling path and old path records with stale Git identity. Ensure changing source kinds clears obsolete fields. Compare snapshot content/revision independently of the temporary path, since `candidate.pluginRoot === record.resolvedSource` would otherwise misclassify fresh identical copies. [VERIFIED: orchestrators/plugin/dependency-index.ts:402-429, orchestrators/plugin/dependency-declaration-read.ts:198-217, orchestrators/mcp/recorded-servers.ts:139-197, orchestrators/plugin/update-swap.ts:1089-1107, orchestrators/plugin/shared.ts:1587-1603]
4. **Inject once.** Add a separate optional snapshot root callback adjacent to `resolveGitPluginRoot`. Use `copyManifestBoundary` for a verified tree. Supply acquisition only in install and update. Extend `needsRootDeclarationPreview` and the dependency walk's local reader to see the same prepared root if the catalog omits dependencies. Memoize per operation and source identity, including the actual request fields. Revalidate after any prompt or changed catalog. Keep Git tag selection separate. [VERIFIED: domain/plugin-resolver.ts:568-639, orchestrators/plugin/install-flow-ledger.ts:318-356, orchestrators/plugin/own-manifest-read.ts:85-105, orchestrators/plugin/update-preflight.ts:520-579]
5. **Gate consent at the edge.** Pi's `hasUI` includes RPC. RPC emits `"extension_ui_request"` and accepts a client confirmation. The session passes `command.handler(args, ctx)` after parsing text. Neither a supplied flag nor the UI bit proves external human authorship. Offer a confirmation capability solely to individual TUI install/update targets. Reject unverified digests. Never pass capability through to dependencies, background jobs, bulk, import, apply, reinstall or model paths. Check eligibility before consulting any remembered approval. [VERIFIED: Pi dist/core/extensions/types.d.ts:238-245,1244-1250, Pi dist/core/agent-session.js:1876-1888, Pi dist/modes/rpc/rpc-mode.js:75-90, edge/register.ts:193-219,250-275, 17-CONTEXT.md:9-10]
6. **Persist producer consent separately.** Use atomic private user-extension storage keyed by a digest of a structured tuple of the approved fields. Use the actual marketplace source identity and canonical root, with exact untrimmed command bytes. Reject a missing, malformed, symlink-redirected or project-controlled store as authority. Replace the last approval on a change so reverting the text prompts again. Helpers always ask afresh, even after producer consent. [VERIFIED: 17-CONTEXT.md:9-10, domain/source-identity.ts:107-125, AGENTS.md:64-70]

## Don't Hand-Roll

- Use the package manager runner including its Windows Node launch. Reuse the staged `npm_config_cache`, `npm_config_logs_dir` and isolated `"config", "get", "registry", "--workspaces=false"` lookup. Use process-run with complete filtered environment, closed input, timeout, cancellation and bounded output. Treat truncated protocol output as failure. [VERIFIED: platform/package-manager.ts:45-59,131-163, orchestrators/plugin/package-install.ts:489-530, platform/process-run.ts:96-147]
- Use sequential archive readers with a shared contained writer. Check decoded names before normalization, reject absolute, drive, UNC, traversal, NUL, duplicate/conflicting paths, special files and unsafe links. Never follow an archive-created link while writing. Stream into exclusive files and enforce actual byte counts as well as declared sizes. [CITED: https://github.com/thejoshwolfe/yauzl] [CITED: https://github.com/mafintosh/tar-stream] [VERIFIED: 17-CONTEXT.md:8-10]

## Common Pitfalls

- **npm.** Validate the final combined spec including separate version. Allow registry tag/range/version or a direct permitted tarball only. Block GitHub, Gist, Bitbucket, git.sr.ht and GitLab except its documented API registry path. Compare HTTP against the user's default origin before any override. Require one regular packed artifact inside private staging. Strip the package wrapper safely. Bound decompressed TAR input as well as entries and discard cache/logs. Keep lockfile installation independent. [CITED: https://code.claude.com/docs/en/plugins/marketplace-reference#npm-plugin-source] [VERIFIED: 17-CONTEXT.md:8]
- **Archive.** Preserve the existing header-free catalog fetch. Its redirect check exempts the initial origin. Use a separate archive request that checks every target before sending, cancels intermediate bodies, shares one deadline, drops all supplied headers on origin change and never restores credentials on return. Reject userinfo, filter routing and identity names case-insensitively, and keep helper output out of errors. Verify the digest of downloaded ZIP bytes before extraction. Limit cumulative expansion against actual ZIP length. Recognize the root or one enclosing directory. [VERIFIED: platform/hosted-manifest-fetch.ts:158-190, test/architecture/no-credential-leak.test.ts:299-320, 17-CONTEXT.md:9] [CITED: https://code.claude.com/docs/en/plugins/host-marketplace]
- **Foreign shell.** Both command strings must fit 500 printable ASCII characters and exclude runs of four spaces. Reject nonzero, timeout, multiline producer output, relative/UNC paths, empty plugin content, canonical session directory or ancestors, recursive staging and escaping links. Hash the completed copy to identify identical updates. Do not log child streams. [CITED: https://code.claude.com/docs/en/plugins/marketplace-reference#command-plugin-source] [CITED: https://code.claude.com/docs/en/plugins/host-marketplace#write-the-headershelper-command] [VERIFIED: 17-CONTEXT.md:9-10]
- **Parity.** Update marketplace rows and aggregate limits, both `cli.plugin.install.accept-command` and `cli.plugin.update.accept-command`, plus obsolete explanations for `cli.plugin.install.yes` and `cli.plugin.update.yes`. Cite D-CPL17-03 for unavailable consent and link behavior. Render pages, then run the parity gate. [VERIFIED: parity/marketplaces.json:252-266,350-361,572-628,879-910, parity/commands.json:365-370,412-418,808-813,836-842, .agents/skills/local-verification/rules/commands.md:7]

## Code Examples

With a lazy ZIP opened using strict names and size validation, drain each stream before advancing. The writer below is a proposed integration point. [CITED: https://github.com/thejoshwolfe/yauzl#eachentry] [CITED: https://raw.githubusercontent.com/DefinitelyTyped/DefinitelyTyped/master/types/yauzl/index.d.ts]

```ts
for await (const entry of zip.eachEntry()) {
  await writeCheckedEntry(entry, () => zip.openReadStreamPromise(entry))
}
```

## Environment Availability

Node `v26.15.1` and npm `11.21.3` observed. Pi `"version": "1.11.0"` installed. Node floor `^22.22.2 || ^24.15.0 || >=26.0.0`. No external service required for fixtures. [VERIFIED: node --version, npm --version, node_modules/@earendil-works/pi-coding-agent/package.json:1-4, package.json:42-44, features/plugin/package-dependencies.feature:1-15]

## Validation Architecture

### Test Framework

Use Node's isolated test runner, paired direct coverage and Cucumber `"^13.3.0"`. Prefix owner-test commands below with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test`. [VERIFIED: package.json:18,113-123, .agents/skills/local-verification/rules/commands.md:13-19]

### Phase Requirements → Test Map

| ID | Automated owner test argument | Exists | New regression scenarios and faults |
|---|---|---|---|
| PSRK-01 | `test/domain/source.test.ts` | Yes, extend | Install, update, uninstall using the fixture registry. Check no scripts, no unintended dependencies, reject alternate spec forms and unsafe TAR. |
| PSRK-02 | `test/platform/hosted-manifest-fetch.test.ts` | Catalog regression only, add archive pair | HTTPS fixture through injected transport, same and cross-origin redirects, exact limits and one over, bad checksum, malicious entry, fresh helper consent, no secret output, unchanged prior tree. |
| PSRK-03 | `test/platform/process-run.test.ts` | Runner only, add producer and approval pairs | Real TUI approval and denial, changed command or catalog prompts again, replay scope isolation, no execution for ineligible callers, invalid directory and timeout. |
| NFR-5 | `test/domain/plugin-resolver.test.ts` | Yes, extend | Cold and installed reads, ordinary startup, removal and uninstall with zero acquisition calls. |

[VERIFIED: local test file inventory, .planning/ROADMAP.md:576-580, .agents/skills/typescript-unit-tests/rules/pairing-and-design.md:7-20]

### Wave 0 Gaps

Plan named scenarios under the plugin feature family and mirrored owner pairs for each new module. Use local stand-ins. Adapt existing npm-as-unsupported fixtures in list, list-filters, info, search and model-tools. Retain unsupported coverage via a genuinely unknown kind. Exercise failed install cleanup, prior-version rollback, live snapshot GC, MCP reload and dependencies declared only inside the copy. [VERIFIED: features/plugin/list.feature:90, features/plugin/list-filters.feature:45, features/plugin/info.feature:157-165, features/plugin/search.feature:630-674, features/plugin/model-tools.feature:48, .agents/skills/cucumber/rules/layout.md:5-19]

### Sampling Rate

Run the failing scenario first, then affected features via `npm run test:cucumber:profile -- --profile <adapter|builtin> <paths>` for each selecting profile. Run `npm run test:coverage:direct -- <path>` per pair. The commit hook cannot replace `npm run check:merge` after combined waves or `npm run check` at phase end. [VERIFIED: .agents/skills/local-verification/rules/commands.md:11-19, .agents/skills/local-verification/rules/focused-scenarios.md:5-19, AGENTS.md:36-46]

## Security Domain

Map ASVS 5 validation and file handling to strict source and archive checks, authorization to explicit caller capability, secure communication to HTTPS destination checks, data protection and error handling to credential redaction. Test spoofed approval, tampering, disclosure and resource exhaustion. No new login or session protocol. [CITED: https://github.com/OWASP/ASVS/tree/v5.0.0/5.0/en] [VERIFIED: 17-CONTEXT.md:8-10]

## Assumptions Log

No unapproved policy assumptions. Library choices and snapshot representation are recommendations. Exact upstream npm internals and digest encoding remain unverified and are unnecessary for the approved invocation and interactive fallback. [VERIFIED: 17-CONTEXT.md:8-14]

## Open Questions

No additional maintainer ruling identified. [VERIFIED: 17-DISCUSSION-LOG.md:3]

## Sources and Metadata

Source citations are relative to the extension directory unless qualified. Pi references use the installed peer. Primary evidence is the locked decisions and local code cited inline. Package metadata HIGH, external behavior MEDIUM per GSD classification, architecture and pitfalls MEDIUM pending implementation tests. Recheck dependency metadata before installation and refresh the external evidence within seven days. [VERIFIED: GSD classify-confidence --provider websearch --verified with and without audited package, 2026-12-30]
