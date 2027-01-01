---
phase: 11-skill-and-command-discovery
plan: "01"
subsystem: plugins
requires: ["05-plugin-names-manifest-and-catalog"]
provides: [contained component discovery, run field parity, filtered slash menu]
affects: [skills, commands, agents, hooks]
requirements-completed: [PSKL-01, PSKL-06, PSKL-09, PHRN-05]
key-decisions: [D-CPL11-01, D-CPL11-02, D-CPL11-03]
completed: 2026-12-31
---

# Skill and command discovery

The resolver passes the plugin's source roots to discovery, previews and staging. An in-place source can share files in its marketplace. A copy uses its own root. A root SKILL.md fills in when the plugin declares no skills and has no skills folder. Commands include dot names.

The reader accepts Claude Code's boolean spellings, keeps YAML aliases bound to the author's values and skips individual headers over 65,536 bytes. The menu removes hidden rows and aliases. A hidden name has no effect on other completions. Direct calls still go through the existing invocation checks.

## Changes and review

- e7d05c14b implemented all four requirements, closed 13 parity rows and included the fixes to CR-01 and CR-02. The corrected command discovery and staging tests cover promoted headers, valid siblings and nested aliases.
- 093c09db4, f52f4a1f8 and 9ebf5e778 updated assertions for install results, staging cleanup and resolver boundaries.
- 5e5d07cff returned command read failures to staging so reconciliation preserves the failed command and rollback details.
- 35cab0bb8 and ce0a4b659 exercise the aliased Plan agent and keep coverage of refused YAML mappings on reinstall and update.
- 460d83b88 implements the maintainer's menu decision. Four focused tests failed with the old exact-name check and passed after its removal.
- 912e4df14 applies the terminal test change from ae459adad. The same warning can appear at startup and after reload. The test now waits for reload to finish before comparing notices.

The maintainer reviewed the three decisions on 2026-12-31 and specified ordinary completion even at the full spelling of a hidden name. A duplicate native name relies on Pi's row order. A third-party wrapper that changes this order may affect which duplicate remains visible.

## Verification

Every implementation commit passed its pre-commit hooks. On Node v26.15.1 the serialized npm run check exited 0 on clean commit 912e4df142c19ef860be69e14b0513048c21ddc7. The check includes npm run check:merge, direct coverage (584 LCOV records) and both Cucumber profiles. Adapter passed 4,553 scenarios (seed 609765). Builtin passed 359 (seed 612065). The same combined inputs cover the single wave and regression gates. See tmp/full10.log in this checkout.

Focused adapter checks also passed for the alias and typed refusal features (63 scenarios), reload and state generation (22), fork and options (78), and frontmatter (32). Earlier runs exposed stale test fixtures, lost rollback details, a startup warning race and intermittent child timing failures. The final check passed without exclusions.

## Threat Flags

The source reader follows links within the existing manifest roots. Header size, YAML alias handling, activation of hidden items, and replacement of a linked skill file are covered in 11-SECURITY.md. No network use or write root was added.
