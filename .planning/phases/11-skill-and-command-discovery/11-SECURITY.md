---
phase: "11"
slug: skill-and-command-discovery
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-31"
---

# Phase 11 security

The plan identified source traversal, staging writes and unintended activation through YAML. This review checked the corresponding implementation and tests.

| Risk | Implementation and evidence | Result |
| --- | --- | --- |
| A path or link reads outside its owner or loops | checkedComponentTarget checks the declared path, then locateManifestCandidate checks linked targets against the resolver's roots. component-target, component-paths, info, hook staging and discovery tests cover escapes and loops. | Mitigated |
| A copied SKILL.md link redirects a write | bridges/skills/stage.ts copies without dereferencing, removes the copied entry and creates the rewritten file exclusively. The stage test places a link just before creation and checks the outside file. | Mitigated |
| Oversized or rewritten YAML activates a different run field | frontmatter-size checks header bytes. commandSizeWarning checks promoted headers. Staging checks again and uses parsed values for aliases. Direct tests cover nested metadata and hooks, and the fork scenario checks the Plan tool set. | Mitigated |
| Menu filtering accidentally grants direct use | The provider changes only suggestions. Invocation still checks the staged fields. The typed refusal features verify skills and commands. | Mitigated |

The checks use the existing manifest trust model. They do not claim filesystem isolation against a process concurrently replacing arbitrary ancestor directories.
