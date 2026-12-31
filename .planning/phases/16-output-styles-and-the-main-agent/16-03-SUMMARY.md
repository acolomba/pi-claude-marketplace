---
phase: 16-output-styles-and-the-main-agent
plan: "03"
requirements-completed: [PSKL-07]
---

# Skill listing

Budget the plugin part of Pi’s formatted skill list. Cap descriptions on each turn and drop those of the least used skills first. Keep names and locations even when the minimum list exceeds the requested size.

The scripted Pi smoke checked the cap, fraction, fixed budget and usage ordering. The listing-budget feature also checks the marketplace exception to skillOverrides.

The shared implementation commit `736a51827` passed the commit hook on Node v26.15.1. This includes static checks, unpaired tests and direct coverage. The phase verification records the combined gate separately.

## Threat Flags

None -- no security-relevant surface outside the plan’s threat model was introduced.
