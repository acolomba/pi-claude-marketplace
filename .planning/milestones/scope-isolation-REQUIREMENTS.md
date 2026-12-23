# Requirements Archive: scope-isolation Scope Isolation

**Archived:** 2026-12-19
**Status:** SHIPPED

For current requirements, see `.planning/REQUIREMENTS.md`.

---

# Requirements: Scope Isolation

**Milestone:** scope-isolation

**Defined:** 2026-12-17

A user can manage a plugin in one scope without changing another scope's
installation. Preserve existing files, recovery and workflow discovery.
[Research and reproduction](research/SUMMARY.md) document the failures.
Discuss the response to ambiguous ownership with the operator before
changing policy or paths.

## Milestone Requirements

### Identical scope roots

- [x] **ISO-01**: A user can recognize when the agent directory and project `.pi` refer to the same store. A single installation never appears as two independent installations.
- [x] **ISO-02**: Direct paths and symlink aliases receive the same protection, including a symlinked parent before the final directory exists.
- [x] **ISO-03**: A scoped plugin or marketplace operation cannot change or delete another scope's configuration, installation, artifacts or plugin data through an alias.
- [x] **ISO-04**: Loading Pi, applying configuration and running automatic updates cannot process one store twice or bypass scope protections under either project trust decision.
- [x] **ISO-05**: Scoped and unscoped reset protect existing records and files when ownership is ambiguous. The user receives actionable recovery guidance and can retry safely.
- [x] **ISO-06**: With distinct roots, users can list and manage two installations of the same plugin independently. This includes plugins without workflows at home.

### Shared workflow directories

- [x] **WISO-01**: A new project installation at home cannot silently publish a workflow to other projects, even when its generated name is unique.
- [x] **WISO-02**: Installing a workflow with an occupied name in either scope preserves the existing file and ownership, including with `--partial`.
- [x] **WISO-03**: Re-enabling a disabled plugin cannot replace or claim a workflow installed by the other scope during the disabled period.
- [x] **WISO-04**: Update, rollback, uninstall and reset preserve the other scope's workflow bytes and installation record, including when older records claim the same name.
- [x] **WISO-05**: Users can identify a shared workflow destination and recover safely without losing existing installations or silently changing the engine's search paths.
- [x] **WISO-06**: With distinct destinations, same-name user and project workflows retain independent lifecycles and the engine's usual discovery order.

## Verification

Both phases need Cucumber scenarios that fail on the original behavior.
Use disposable homes and a local marketplace. Check records and actual
files after each step. Exercise missing paths, locked stores and retries.
Verify discovery with the engine from home and a second project. Test
competing writers separately to check the race identified in research.

## Future Requirements

No additional features are proposed.

## Out of Scope

- The TUI prototype and its branch are separate work.
- A third scope, a new workflow engine or a general storage migration would
  change the project contract. No such change is authorized here.

## Traceability

| Requirement | Phase | Status |
| --- | --- | --- |
| ISO-01 | Phase 1 | Complete |
| ISO-02 | Phase 1 | Complete |
| ISO-03 | Phase 1 | Complete |
| ISO-04 | Phase 1 | Complete |
| ISO-05 | Phase 1 | Complete |
| ISO-06 | Phase 1 | Complete |
| WISO-01 | Phase 2 | Complete |
| WISO-02 | Phase 2 | Complete |
| WISO-03 | Phase 2 | Complete |
| WISO-04 | Phase 2 | Complete |
| WISO-05 | Phase 2 | Complete |
| WISO-06 | Phase 2 | Complete |

All 12 requirements map to exactly one phase each.
