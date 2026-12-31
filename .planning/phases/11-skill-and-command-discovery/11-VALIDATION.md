---
phase: 11
slug: skill-and-command-discovery
status: pending
nyquist_compliant: true
wave_0_complete: true
---

# Phase 11 validation

| Requirement | Failure to detect | Direct owner tests | Live scenarios |
| --- | --- | --- | --- |
| PSKL-01 | Wrong boolean, alias changes, oversize header admitted or shadows a valid component | skill-source-frontmatter, frontmatter-size, skill-discovery, discover, stage, fork-plan | skill/frontmatter, fork, run-effort and slash-command/model-runs |
| PSKL-06 | Lost source name, missing root fallback, escaping or looping link, write through a link | component-target, component-paths, skill-discovery, commands/discover, agents/discover, skills/stage, info | skill/listing and sibling-links, slash-command/listing and manifest-forms, agent/listing, plugin/info |
| PSKL-09 | Hidden row stays, unrelated row disappears, hidden name blocks a longer match | skill-aliases, skill-alias-state | skill/aliases and slash-command/aliases |
| PHRN-05 | Named link refused, outside file read, link swapped after resolution | hooks-composition, hooks/stage, install-outcome | hook/sources and plugin/info |

Each owner runs through npm run test:coverage:direct. All changed feature files run under the adapter profile. The phase checkpoint covers all remaining areas and both profiles with npm run check. Only planning Markdown can change after the verified commit.
