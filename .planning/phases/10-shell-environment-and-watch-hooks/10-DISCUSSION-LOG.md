# Phase 10 · Discussion log

2027-01-01. Audit trail for maintainers. See 10-CONTEXT.md for implementation guidance.

## Setup

| Option | Consequence | Selected |
| --- | --- | --- |
| Exact or namespaced flags | Extends Pi’s command line and depends on flag order | |
| Decline Setup | Keeps the existing Pi launch contract | Yes |

The maintainer declined adding the feature to Pi (D-CPL10-01).

## Shell environment

| Option | Consequence | Selected |
| --- | --- | --- |
| Replacement | Competes with registered Bash and disables child command controls | |
| Prefix | Changes the command seen by permission handlers | |
| Preserve native tools | Document the missing per-call environment API | Yes |

The maintainer chose the native tools (D-CPL10-02). The gap applies to shell calls. PowerShell hook behavior remains in scope.

## Instruction timing

| Option | Consequence | Selected |
| --- | --- | --- |
| First agent run | Uses the actual loaded file list but misses sessions without a run | Yes |
| Delay support | Wait for a new Pi API | |

The maintainer approved the first run and requested a documented timing limit. No direct reads of excluded files.

## Group 4 resolved · ConfigChange

The maintainer declined the event entirely (D-CPL10-04). Pi cannot veto an explicit reload. Observing settings alone or also observing Markdown resources would leave plugins unable to block reload. No ConfigChange dispatch, reload interception or change to autoapply or MCP approval.

## Group 5 resolved · FileChanged

The maintainer chose to keep the behavior observed in Claude Code 2.1.332 (D-CPL10-05). Clearing dynamic watches on an empty list would contradict that observation. An empty list retains them, a nonempty valid list replaces them and matcher files stay active. Claude Code 2.1.358 remains unconfirmed. The compatibility guide documents the uncertainty. Explicit asyncRewake hooks retain D-BG-201 and D-BG-202.
