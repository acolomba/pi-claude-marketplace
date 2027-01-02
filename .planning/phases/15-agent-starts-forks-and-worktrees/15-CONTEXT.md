# Agent starts, forks and worktrees

<domain>
Phase 15 covers PAGT-06, PAGT-08, PSKL-02, PSKL-10 and PHRN-09. Phases 13 and 14 passed. Phase 13 landed through PR #429 at e264e2ab6. Keep the shared roadmap pointer intact.
</domain>

<decisions>
- Run independent slices on features/gaps18. Preserve Pi and use existing pi-subagents paths. No additional isolation, agent machinery or recursive forks without review. Use the merged Phase 13 hooks for worktree integration.
- FK-05 uses the existing waiting path for skills and commands. Keep the ordinary lane rules when the variable is off.
- Keep requirements open until all their rows have evidence. Review questions one group at a time.
</decisions>

<follow_up>
The maintainer approved prompt discovery, explicit user mentions and per-session labels through the existing peer. Leave ordinary built-in names open until fallback lookup is safe. Child limits require a proven parent link through existing registration. Nested forks require depth, limits and cycle detection together. Keep the current launch for waiting MCP, effort inheritance and background completion. Preserve search output pending structured paths. Keep the observed skill Stop default. Drop unrelated normalized Bash candidates only after checking parent identity. Narrow adapter denials only for proven identities and preserve D-CPL16-04.
</follow_up>

The maintainer approved worktree defaults on verified direct local calls (D-CPL15-02). Existing worktree hooks and pi-subagents own placement. No additional runner or worktree manager.

IN-12 is a skill permission contract. On Claude Code 2.1.332, Agent and Task parameter denials matched explicit input, with case-sensitive stars. A named agent's defaults alone did not trigger the rules. See 15-RESEARCH.md for the local controls. Pi exposes explicit model and worktree inputs through the existing companion calls. Preserve the tool ownership checks and the existing agent-name guard. The trial did not establish a mapping from Pi provider IDs to Claude tiers.

Group 10. Claude Code 2.1.332 denied later calls after successful Skill activation within a message. The same trial left earlier calls and failed starts unaffected. Pi 1.11.0 can order the extension's command through executionMode. Built-in reads have no per-request setting. Keep FM-02 open and preserve Pi's reader and scheduling. See D-CPL15-03 and docs/research/claude-skill-run-settings.md.
