# Phase 10 · Shell environment and watch hooks

2027-01-01 · parity-ledger

<domain>

## Phase Boundary

Add instruction and file events to the verified Phase 9 bridge. Preserve MCP approval, stop handling, generation checks, trust and Pi's native CLI and tools. See 10-RESEARCH.md for the contracts and trials.

</domain>
<decisions>

## Implementation Decisions

### Setup and shells

- D-CPL10-01 declines Setup and all three CLI options. No surrogate launch event.
- D-CPL10-02 preserves native Bash and PowerShell. No command prefixes, replacement tools or global environment mutation. Keep EN-19 and FileChanged delivery in scope. A PowerShell hook gets no environment file, including on implicit Windows fallback.

### Instructions

- The maintainer chose the first before_agent_start with structured contextFiles. Report each loaded file once and again after successful compaction. Document that no-prompt sessions miss the startup event. Never parse prompt text or read excluded files.

### File changes

- Keep static matcher names and dynamic absolute paths distinct. Combine nonempty watchPaths from a dispatch and replace only the dynamic list. An empty FileChanged result preserves the prior list in the available 2.1.332 binary. The maintainer approved that behavior under D-CPL10-05. Parity with 2.1.358 remains unconfirmed.
- Listen for external changes, additions and deletions. Ignore initial state and unrelated paths. Close resources on session change and guard late results. Avoid network paths and recursive expansion from file names.

### Config changes

- D-CPL10-04 declines ConfigChange entirely, including observation without a veto. Keep Pi's explicit reload and autoapply unchanged.

### Decided autonomously

- Use a session-owned watcher with a platform boundary. This permits replacing its implementation without changing the hook contract.

### Implementation discretion

- Internal helper names, fixture data and decomposition within repository conventions.

</decisions>
<code_context>

## Existing Code Insights

### Reusable Assets

Use collectBucketOutcomes, existing matcher rules, hook shell planning, contained environment paths and session generation guards.

### Established Patterns

Use paired direct coverage, public scenarios and generated ledger pages. Preserve D-CPL9-01 through D-CPL9-03.

### Integration Points

The event router owns startup, compaction and shutdown. SessionStart output includes late dispatches. The merged Phase 9 message_end handler prepares child stops and agent_before_settle consumes them.

</code_context>
<specifics>

## Specific Ideas

The 2027-01-01 local ExtensionRunner trial (tmp/phase10-instructions.mjs, exit 0) gave no getSystemPromptOptions on session_start, repeated one context path on two runs and excluded fabricated instruction tags in file text. See 10-RESEARCH.md for confidence, alternatives and sources.

</specifics>
<deferred>

## Deferred Ideas

CwdChanged and nested instruction discovery remain outside this phase. No upstream Pi requests under D-RG-02.

</deferred>
