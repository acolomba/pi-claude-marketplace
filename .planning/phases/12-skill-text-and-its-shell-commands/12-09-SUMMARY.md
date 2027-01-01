---
phase: 12-skill-text-and-its-shell-commands
plan: "09"
subsystem: skills
requirements-completed: []
---

# Explicit plugin commands and repeated results

D-CPL12-01 approves the existing tool only. Each explicit call expands the command before comparing successful inline results in the current Pi branch since compaction. Changed content reaches the model in full. The dedicated Skill tool remains deferred under D-CPL-03. The PreSkillShellCommand integration remains on hold until Phase 10 and plans 05 and 06 land.

## Verification

bc2fd73d passed the commit hook, npm run check:merge and 130 focused scenarios. See 12-VERIFICATION.md for the commands, environment and remaining gaps.

## Threat Flags

Model calls can now execute plugin shell code. Check trust and model invocation eligibility first. Reuse the typed disable setting, option handling and output limits. Reading a skill file still runs no shell command.
