# Phase 12 — Skill text and shell commands

<domain>
Only installed skill and command expansion is in scope. Phase 11 shipped. Phase 10 owns the session environment including CLAUDE_ENV_FILE. Phase 10 landed in a69b29b5 and reached this branch in 8e5d261c.
</domain>

<decisions>
- The maintainer authorized independent text, reference and output work. Keep Pi unchanged. Prefer its native content types and established libraries. Work only on features/gaps16 in this checkout.
- D-CPL-03 defers the Skill tool. D-CPL12-01 limits BD-14 and IN-08 to explicit run_plugin_command calls. D-CPL12-02 limits ultrathink to an instruction in installed bodies, with opt-out and no effort change. D-CPL12-03 keeps Pi’s native single-skill invocation. D-CPL12-04 keeps Pi’s native compaction. Preserve read behavior and ordinary prompts.
- PSKL-04 extends D-PG11-06 for authored references. Keep D-PG11-02 and D-PO2-04. User arguments and shell output cannot introduce attachments.
- D-CPL12-05 preserves the native text-only fork interface. Limit PDF input and extracted text to 256 KiB each and read at most 100 pages. D-CPL12-06 treats a fenced script as one command.
- OH-36 blocks a command even when updatedInput accompanies allow. Never execute the replacement. See docs/research/claude-hooks-vs-pi-events.md lines 276–330.

### Decided autonomously

- Keep reference I/O behind MentionFileReader so tests can supply a reader. The boundary can change locally.
</decisions>

<canonical_refs>
Claude Code 2.1.358 behavior is recorded in parity/skills.json, parity/settings-and-variables.json and the hook ledgers. See .planning/research/FEATURES-SKILLS-AGENTS.md BD-11 through BD-22 and IN-03 through IN-09. The local binary is older. The ledger records directory listings and binary attachments. Pi has image content and no PDF content type, so extract PDF text as requested by the roadmap.
</canonical_refs>

<deferred>
Keep all five requirements open until each passes its gates. Do not introduce a Skill tool.
</deferred>

## Phase 10 coordination

On 2027-01-01 the maintainer locked D-CPL10-02 at 0726208d on features/gaps15. Shell calls do not import CLAUDE_ENV_FILE. The three extra variables apply only to hook processes. This supersedes the proposed shared shell environment provider. Keep the existing filtered environment, preserve Pi tools and pass the hook context through the existing dispatcher.
