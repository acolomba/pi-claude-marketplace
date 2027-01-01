---
phase: 11-skill-and-command-discovery
verified: 2026-12-31T19:18:48Z
status: passed
score: 4/4 must-haves verified
covered_files: [".planning/phases/11-skill-and-command-discovery/11-01-PLAN.md",".planning/phases/11-skill-and-command-discovery/11-01-SUMMARY.md","CHANGELOG.md","docs/hooks-compatibility.md","docs/parity/README.md","docs/parity/agents.md","docs/parity/hook-running.md","docs/parity/skill-and-command-fields.md","docs/parity/skills.md","docs/research/claude-user-invocable.md","docs/skills-commands-compatibility.md","extensions/pi-claude-marketplace/bridges/agents/discover.ts","extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts","extensions/pi-claude-marketplace/bridges/agents/stage.ts","extensions/pi-claude-marketplace/bridges/agents/types.ts","extensions/pi-claude-marketplace/bridges/commands/discover.ts","extensions/pi-claude-marketplace/bridges/commands/staged-command.ts","extensions/pi-claude-marketplace/bridges/hooks/stage.ts","extensions/pi-claude-marketplace/bridges/skills/stage.ts","extensions/pi-claude-marketplace/bridges/skills/types.ts","extensions/pi-claude-marketplace/domain/component-paths.ts","extensions/pi-claude-marketplace/domain/component-target.ts","extensions/pi-claude-marketplace/domain/fork-plan.ts","extensions/pi-claude-marketplace/domain/hooks-composition.ts","extensions/pi-claude-marketplace/domain/hooks-resolution.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/domain/resolver-types.ts","extensions/pi-claude-marketplace/domain/skill-discovery.ts","extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts","extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts","extensions/pi-claude-marketplace/domain/user-invocable.ts","extensions/pi-claude-marketplace/edge/skill-aliases.ts","extensions/pi-claude-marketplace/orchestrators/command-invocation.ts","extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts","extensions/pi-claude-marketplace/orchestrators/plugin/info.ts","extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts","extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts","extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts","extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts","extensions/pi-claude-marketplace/shared/frontmatter-size.ts","extensions/pi-claude-marketplace/shared/fs-utils.ts","features/agent/listing.feature","features/hook/sources.feature","features/plugin/info.feature","features/skill/aliases.feature","features/skill/fork.feature","features/skill/frontmatter.feature","features/skill/listing.feature","features/skill/options.feature","features/skill/run-effort.feature","features/slash-command/aliases.feature","features/slash-command/listing.feature","features/slash-command/manifest-forms.feature","features/slash-command/model-runs.feature","features/step_definitions/command.steps.ts","features/step_definitions/skill/listing.steps.ts","parity/agents.json","parity/hook-running.json","parity/skill-and-command-fields.json","parity/skills.json","test/architecture/hooks-foundation.test.ts","test/architecture/integration-materialization-gate.test.ts","test/bridges/agents/discover.test.ts","test/bridges/agents/skill-preload.test.ts","test/bridges/commands/discover.test.ts","test/bridges/commands/stage.test.ts","test/bridges/commands/staged-command.test.ts","test/bridges/hooks/stage.test.ts","test/bridges/skills/stage.test.ts","test/domain/component-paths.test.ts","test/domain/component-target.test.ts","test/domain/fork-plan.test.ts","test/domain/hooks-composition.test.ts","test/domain/plugin-resolver.test.ts","test/domain/skill-discovery.test.ts","test/domain/skill-hooks-resolution.test.ts","test/domain/skill-source-frontmatter.test.ts","test/edge/skill-aliases.test.ts","test/orchestrators/command-invocation.test.ts","test/orchestrators/plugin/info.test.ts","test/orchestrators/plugin/install-outcome.test.ts","test/orchestrators/plugin/list-candidate-version.test.ts","test/orchestrators/skill-alias-state.test.ts","test/orchestrators/skill-invocation.test.ts","test/shared/frontmatter-size.test.ts","test/shared/fs-utils.test.ts"]
covered_digest: "v5:sha256:b5d9d0a1e2b14665df780330cce7fc99306a5f815fb7d38efb16be5da36b2914"
behavior_unverified: 0
overrides_applied: 0
coincidental_reliance_items:
  - truth: "Every other menu row stays when a non-invocable item is hidden."
    reason: incidental-ordering
    harden: "Retain duplicate-row tests against Pi and use stable row source IDs if Pi exposes them."
---

# Phase 11 verification — Skill and Command Discovery

The goal is to discover the skills, commands, agents and hooks files that Claude Code finds and read their run fields in every supported spelling. Initial verification passed on features/gaps8 at `912e4df142c19ef860be69e14b0513048c21ddc7`, relative to `84f02bac5`. The plan adds no separate truths, prohibitions or human checks.

## Observable truths

| Roadmap criterion | Status | Evidence |
| --- | --- | --- |
| 1. Boolean words work, headers over 64 KiB are refused and YAML aliases preserve run values | VERIFIED | Skill frontmatter and command model-run scenarios verify model exclusion and refusal. The fork examples exercise waiting with off. Run-effort checks the actual model level. The byte counter excludes the fences and body. The recovery and alias checks below cover both review findings. |
| 2. A root-only SKILL.md installs and dot-prefixed commands appear | VERIFIED | The skill listing checks the manifest-derived name after reload. The slash-command listing checks both dot files and dot directories. The fallback requires absent declarations and no conventional skills directory. |
| 3. Linked skills, commands, agents and hooks work within the source boundary and escapes are explained | VERIFIED | Listing scenarios check link names, the hooks scenario checks one actual run, and info reports the escaping path. The named ownership test compares the same shared file under marketplace and copy boundaries. |
| 4. Non-invocable items disappear while other completions stay | VERIFIED (coincidental-reliance) | Terminal scenarios assert the offered rows for skills, templates and aliases, including demo:ship-builds-now at the full hidden prefix. The named /ship test preserves its longer match. D-CPL11-02 retains ordinary completion, typed refusal and model access. |

## Required artifacts, key links and data flow

Both plan queries returned 66 because the plan declares neither artifact nor link lists. The following checks trace the production paths directly. Paths are relative to `extensions/pi-claude-marketplace/`.

| Source | Consumer and observed output | Status |
| --- | --- | --- |
| domain/plugin-resolver.ts builds the in-place or copy manifest boundary | domain/component-paths.ts and domain/component-target.ts check real targets. domain/skill-discovery.ts and bridges/{commands,agents}/discover.ts preserve the author's name while reading the target. The info preview and installed lists expose those names. | VERIFIED, WIRED, FLOWING |
| domain/hooks-composition.ts and domain/hooks-resolution.ts collect hook files | bridges/hooks/stage.ts checks the named paths again against the supplied boundary. The fixture records one run from the shared file. | VERIFIED, WIRED, FLOWING |
| shared/frontmatter-size.ts, domain/skill-source-frontmatter.ts and domain/user-invocable.ts read source bytes and parsed fields | Skill staging resolves anchors before name rewriting. Command discovery and skill name reservation check recoverable headers. Invocation and domain/fork-plan.ts consume the flags. | VERIFIED, WIRED, FLOWING |
| orchestrators/skill-alias-state.ts combines Pi commands and scope claims into notUserInvocable | edge/skill-aliases.ts awaits the current provider, removes matching native rows and filters aliases before merging suggestions. Invocation still enforces refused names. | VERIFIED, WIRED, FLOWING |

## Requirements and decisions

Compared the base ledger's requirement assignments to current row IDs. All 13 rows are shipped and cite 14 scenarios. The generated pages passed `npm run check:parity` again with current planning inputs. All four Phase 11 requirements appear in plan 11-01. None are orphaned.

| Requirement | Rows | Scenario evidence under features/ | Status |
| --- | --- | --- | --- |
| PSKL-01 — boolean words, size and aliases | SK-07, CM-07, SK-21, SK-29, SK-30 | skill/frontmatter, skill/fork, skill/run-effort, slash-command/model-runs | SATISFIED |
| PSKL-06 — root, dot names and linked components | DN-03, DN-04, DN-05, DN-06, DN-09 | skill/listing, slash-command/listing, agent/listing, plugin/info | SATISFIED |
| PSKL-09 — menu visibility | SK-09, CM-09 | skill/aliases, slash-command/aliases | SATISFIED |
| PHRN-05 — contained hook links | SRC-14 | hook/sources, plugin/info | SATISFIED |

The context has no structured decisions block. The accepted PROJECT.md decisions D-CPL11-01 through 03 correspond to the source boundary and discovery rules, normal completion including longer matches, and header handling respectively. No override was needed.

## Behavioral spot-checks and review closure

Each named test ran separately with Node v26.15.1 using `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-isolation=none --test-name-pattern <title> <file>`. Each passed one test with zero skipped.

| Test under test/ | Result |
| --- | --- |
| bridges/commands/discover.test.ts — skips file and inline commands with more than 64 KB of frontmatter | PASS. CR-01 closed. The malformed first block exposes the oversized second header. Discovery warns on both forms and returns the good sibling alone. commandSizeWarning stops at a valid first header. |
| bridges/skills/stage.test.ts — keeps an explicit agent and nested metadata bound to the original skill name | PASS. CR-02 closed. Staging generates acme-explore and preserves Explore in both dependents. An additional in-memory parse, resolve, rename and reparse check preserved high in metadata, effort and a nested hook command. |
| domain/component-target.test.ts — reads a shared file only when the marketplace owns the plugin tree | PASS. The copy boundary rejects the shared target. |
| edge/skill-aliases.test.ts — a hidden /ship leaves a longer completion available | PASS. Only the longer suggestion remains with the original prefix. |

## Gates, probes and test quality

The recorded serialized `npm run check` exited 0 on the commit above under Node v26.15.1. I checked tmp/full10.log for the static checks, merged direct coverage (584 records), adapter (4,553/4,553 scenarios, seed 609765) and builtin (359/359, seed 612065). The run includes check:merge. The diff outside planning Markdown was empty and no untracked build inputs appeared. I reused that run for the wave and regression gates. No shell probes were declared or discovered.

No unresolved debt markers, disabled requirement tests, disconnected output or placeholder implementations surfaced. The focused tests assert independently specified results, including exact warnings, remaining rows and staged field values.

## Scope and remaining risk

Pi provides no source IDs for duplicate suggestions. The filter removes the first matching template row and last matching skill row in Pi's native order. A third-party provider that reorders identical names could change which row survives. This is advisory under D-CPL11-02. No human checks or blocking gaps remain.
