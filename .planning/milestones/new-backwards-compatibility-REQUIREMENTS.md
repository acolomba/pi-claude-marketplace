# Requirements Archive: new-backwards-compatibility New Backwards Compatibility

**Archived:** 2026-12-07
**Status:** SHIPPED

For current requirements, see `.planning/REQUIREMENTS.md`.

---

# Requirements: pi-claude-marketplace, milestone new-backwards-compatibility (New Backwards Compatibility)

**Defined:** 2026-12-05
**Core Value:** A Pi user can run `/claude:plugin install <plugin>@<marketplace>` and, after `/reload`, have every supported Claude plugin component appear as a working Pi-native artifact -- atomically, recoverably, and with soft-dependency degradation that never blocks the install.

**Milestone goal:** make `claude-plugins.json` the only source of truth, so that the code reads only current formats, and a new `/claude:plugin reset` rebuilds every derived file after an upgrade.

**Evidence:** the 2026-12-05 inventory of compatibility code. The dedicated modules are `persistence/migrate.ts`, `persistence/migrate-config.ts`, `orchestrators/reconcile/mcp-migration.ts`, `bridges/mcp/legacy.ts`, `bridges/agents/legacy-grant-form.ts`, and the legacy reader of `orchestrators/mcp/recorded-servers.ts`. The branches threaded through other modules are named in RMV-01 to RMV-06. No domain research ran: the milestone adds one command and removes code.

**Open decisions:** a requirement that says "per discuss" depends on a question the owning phase answers in discuss and records as a decision. The three open questions are: where a user's typed option values live and whether `--keep-data` covers them (RST-04); whether a scope of another generation still gives its staged skills and commands to a load (GEN-02); and whether `agents-index.json` keeps its own `schemaVersion` (GEN-01).

**Rule for the config:** `claude-plugins.json` and `claude-plugins.local.json` keep compatibility across versions, because users write and commit them. Every other file the extension writes is derived, and `reset` rebuilds it.

## v1 Requirements

### Reset command (RST)

- [x] **RST-01**: User can run `/claude:plugin reset [--scope user|project] [--keep-data]`. With no `--scope`, it resets both scopes, project first, as `apply` does. The help text and the completions list the command and its flags.
- [x] **RST-02**: `reset` removes every artifact the extension created in the scope: the state, the clones, the staged resources, and the caches under the extension root; the generated agent files; the marked entries in `mcp-adapter.json`; the saved workflow files it wrote; and its registrations with Pi's built-in MCP. It leaves the user's own agents, MCP servers, and workflows as they are.
- [x] **RST-03**: After the removal, `reset` adds every marketplace and installs every plugin that the scope's effective configuration declares, through the code `apply` uses. A plugin installs at the catalog's current version unless its declaration pins it, stays disabled when declared `enabled: false`, and brings its dependencies.
- [x] **RST-04**: `reset` deletes each plugin's data by default, and `--keep-data` keeps it, as for `uninstall`. Whether the flag also covers a user's typed option values is per discuss.
- [x] **RST-05**: `reset` also removes what earlier releases left: the marked entries in `mcp.json`, the agent files that carry the pre-0.10 marker, and the workflow files in the former saved directory.
- [x] **RST-06**: In a scope that has a `state.json` and no `claude-plugins.json`, `reset` reads the marketplace names, the source text, the plugin names, and the disabled flag from the state, writes the config, and then rebuilds. When it cannot read that state, it refuses and changes nothing.
- [x] **RST-07**: `reset` never changes a config that exists. A failure partway leaves the config as it was, and a second `reset` or an `apply` converges. The command reports one cascade with a row for each marketplace and plugin, then the `/reload` hint.
- [x] **RST-08**: A `reset` that finds the scope's lock held by another Pi process fails and changes nothing.

### Generation stamp (GEN)

- [x] **GEN-01**: `schemaVersion` in `state.json` names the generation of every derived format, not only the schema of `state.json`. This build writes one value and reads only that value. Whether `agents-index.json` keeps its own `schemaVersion` is per discuss.
- [x] **GEN-02**: A load that finds another generation in a scope prints one warning that names `/claude:plugin reset`, changes nothing in that scope, and never throws, with or without `autoapply`. Whether that scope still gives its staged skills and commands to the load is per discuss.
- [x] **GEN-03**: In a scope of another generation, every command except `reset` and `help` refuses with the same remedy and changes nothing.
- [x] **GEN-04**: A scope with no `state.json` is of the current generation, so a fresh install prints no warning.
- [x] **GEN-05**: Every install writes every field that a current record can carry, so no reader treats a missing field as a record that predates the field.

### Removal (RMV)

- [x] **RMV-01**: No code converts an older `state.json`. The legacy fills, the background rewrite, its `console.warn`, and the rule-pack exemption for it are gone.
- [x] **RMV-02**: No code outside `reset` writes `claude-plugins.json` from state. The first-run migration leaves the load, `apply`, `pending`, and `autoapply`.
- [x] **RMV-03**: The load-time move from `mcp.json` to `mcp-adapter.json` and its notice are gone, and install, update, and uninstall no longer read `mcp.json`.
- [x] **RMV-04**: Every reader takes a record's MCP servers, hook entries, options, and skill names from the record alone, and re-resolves none of them from plugin files.
- [x] **RMV-05**: The legacy agent grant translation and the pre-0.10 agent marker exist only in `reset`.
- [x] **RMV-06**: The smaller legacy branches are gone: `sha-<12>` versions, string sources and pre-hosted url sources in state, the legacy clone-URL lookup, the numbers-only marker defaults, the guard for unescaped entries, the missing-baseline fallback in `marketplace update`, and the kill path for children that an earlier release spawned.
- [x] **RMV-07**: A lint rule keeps legacy names and paths inside the `reset` module, and the check fails when one appears anywhere else.
- [x] **RMV-08**: The tests and feature files of the removed behavior are deleted, and `npm run check` passes.

### Documentation (DOC)

- [x] **DOC-01**: `README.md` and its translations document `reset` and the upgrade step: run `reset` in the first session after an upgrade.
- [x] **DOC-02**: `CHANGELOG.md` records the command and the breaking change.
- [x] **DOC-03**: Recorded decisions cover `reset` as a divergence from Claude Code and the amended wording of NFR-2 and NFR-10, and `AGENTS.md` and `.planning/codebase/` describe the result.

## Future Requirements

None.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| A reset that a load runs without a command | Decided 2026-12-05: a rebuild that deletes files needs a typed command, with or without `autoapply`. |
| The notes-substring fallbacks in the update and reinstall messaging | They serve test fixtures, not an on-disk format. Backlog. |
| The flat marketplace shape that `import` reads | It needs a check against Claude Code first. Backlog. |
| Conversion of `claude-plugins.json` between versions | Only version 1 exists. |

## Traceability

| Requirement | Phase | Status |
| ----------- | ----- | ------ |
| RST-01 | Phase 1 | Complete |
| RST-02 | Phase 1 | Complete |
| RST-03 | Phase 1 | Complete |
| RST-04 | Phase 1 | Complete |
| RST-05 | Phase 2 | Complete |
| RST-06 | Phase 2 | Complete |
| RST-07 | Phase 1 | Complete |
| RST-08 | Phase 1 | Complete |
| GEN-01 | Phase 3 | Complete |
| GEN-02 | Phase 3 | Complete |
| GEN-03 | Phase 3 | Complete |
| GEN-04 | Phase 3 | Complete |
| GEN-05 | Phase 5 | Complete |
| RMV-01 | Phase 3 | Complete |
| RMV-02 | Phase 4 | Complete |
| RMV-03 | Phase 4 | Complete |
| RMV-04 | Phase 5 | Complete |
| RMV-05 | Phase 5 | Complete |
| RMV-06 | Phase 6 | Complete |
| RMV-07 | Phase 6 | Complete |
| RMV-08 | Phase 6 | Complete |
| DOC-01 | Phase 7 | Complete |
| DOC-02 | Phase 7 | Complete |
| DOC-03 | Phase 7 | Complete |

**Coverage:**

- v1 requirements: 24 total
- Mapped to phases: 24
- Unmapped: 0

---

*Requirements defined: 2026-12-05*
*Last updated: 2026-12-05 after the roadmap mapped every requirement to a phase*
