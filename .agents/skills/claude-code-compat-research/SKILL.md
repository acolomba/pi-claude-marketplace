---
name: claude-code-compat-research
description: Research Claude Code plugin-system behavior before discussing pi-claude-marketplace choices, then anchor recommendations and CONTEXT.md decisions to verified upstream evidence.
---

# Claude Code compatibility research

pi-claude-marketplace gives Pi users the Claude plugin ecosystem: it installs real plugins from real Claude marketplaces and translates their components into Pi-native artifacts. Every behavior it gets wrong is a behavior a user already learned in Claude Code and now has to unlearn. Upstream parity is the product, not a courtesy.

So the default is to match Claude Code. Exactly two things license a divergence:

- **A recorded project decision.** AGENTS.md carries these with IDs -- SC-1, for instance, declines Claude Code's `local` scope and keeps exactly `user` and `project`.
- **A capability gap in Pi.** Pi has no equivalent for the upstream behavior, so parity is not available at any price.

"Upstream looks wrong to me" and "our way is simpler" are not licenses. A divergence that fits neither category is a question for the user, not a decision to settle inside the discussion.

Establish Claude Code's behavior before `analyze_phase` generates gray areas.

## First decide whether the phase touches the upstream contract

Not every phase does. Internal error plumbing, test structure, and Pi-only surfaces have no upstream analogue, and inventing one wastes the discussion.

Answer this in one line before researching anything. Research the phase if it touches component translation, install lifecycle, the command surface, scope, or enablement state -- anything a Claude Code user would recognize. Otherwise record that no upstream position applies and recommend from Pi and project constraints.

## Component reference

pi-claude-marketplace bridges six component kinds. Parity is the goal for each:

- [Skills](https://code.claude.com/docs/en/skills)
- [Commands](https://code.claude.com/docs/en/commands)
- [Agents](https://code.claude.com/docs/en/agents)
- [Hooks](https://code.claude.com/docs/en/hooks)
- [MCP servers](https://code.claude.com/docs/en/mcp)
- [Workflows](https://code.claude.com/docs/en/workflows)

The container and lifecycle surface around them:

- [Plugin manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference) -- the fields of `plugin.json`, the paths, and the variables. The old address `plugins-reference` answers with a redirect, which `curl -f` without `-L` takes for an empty success.
- [Plugin components](https://code.claude.com/docs/en/plugins/components) and the [plugin CLI reference](https://code.claude.com/docs/en/plugins/cli-reference) -- what each kind does, and the `claude plugin` commands
- [Plugin marketplaces](https://code.claude.com/docs/en/plugin-marketplaces) -- marketplace format, hosting, distribution
- [Settings](https://code.claude.com/docs/en/settings) and [the .claude directory](https://code.claude.com/docs/en/claude-directory) -- where enablement and scope state live
- [Environment variables](https://code.claude.com/docs/en/env-vars)

Three kinds are in scope and not built yet: `outputStyles`, `monitors`, and `channels` (D-CPL-02). The maintainer declined `lspServers`, `themes`, and `mod` (a hooks module that a hooks file declares in `modules`) in the same decision. The rows of the [parity ledger](../../../docs/parity/README.md) say what holds for `settings`, `syntaxHighlighting`, and `binaries` (counted only for Claude Code's official marketplaces). Research a kind when a phase proposes adopting it or when you need to confirm the classification still holds. `domain/unsupported-components.ts` keeps both sets closed, and a kind in neither set is silently ignored, so a new upstream component kind is a compatibility bug waiting to happen.

The [documentation index](https://code.claude.com/docs/llms.txt) routes anything not listed here. Read only the pages the phase needs.

## Evidence, strongest first

1. **The installed binary.** Documentation states the contract; the binary holds the exact tables, defaults, and closed sets. `grep -oa '<pattern>' ~/.local/share/claude/versions/<version>/claude` settles what the prose leaves open -- which variables are read, how a name is parsed, what a closed set contains. Record the version you grepped.
2. **Official documentation**, discovered through the index rather than from a remembered URL.
3. **The [CHANGELOG](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md)**, when the question is *when* a behavior changed or whether installed plugins predate it.
4. **The types of the [Agent SDK](https://code.claude.com/docs/en/agent-sdk/typescript)** (`@anthropic-ai/claude-agent-sdk`), the best source for the input and output fields of hooks. They are generated with a release of Claude Code, so record the package version.
5. **Upstream-produced artifacts** -- official marketplace examples, installed plugins, generated manifests. An artifact proves what that artifact does, not what Claude Code guarantees; keep the distinction in the record.
6. **A sandboxed probe**, only once the five above leave the question open.

`claude plugin validate <path>`, `claude plugin details <name>`, and `claude plugin eval` answer many questions outright and need no sandbox.

Never turn missing evidence into an upstream position. State that the behavior is unknown or ambiguous, lower the confidence, and carry the uncertainty into both the discussion and the final context.

## The evidence record

Build one record per material compatibility question, then carry it forward unchanged into the option presentation and into CONTEXT.md -- the same fields serve all three:

- the question, and Claude Code's behavior, or an explicit "no upstream position known";
- evidence: URLs, artifact paths, or the grepped binary version, each with the retrieval or observation date;
- confidence as high, medium, or low, and the reason for that level;
- unresolved questions or conflicting evidence;
- the Pi or pi-claude-marketplace constraints that materially affect the choice;
- the proposed divergence, if any, and which of the two licenses covers it.

## Sandboxed probes

Run the smallest experiment that distinguishes the options, and record the exact command, fixture, exit status, and the output that decided it.

Record `claude --version` first. Create a fresh tree with `mktemp -d` and keep the config directory, plugin cache, working project, marketplace and plugin fixtures, and captured output inside it.

Scrub the ambient environment rather than overriding variables one at a time. `CLAUDE_CONFIG_DIR`, `CLAUDE_CODE_PLUGIN_CACHE_DIR`, and `CLAUDE_CODE_PLUGIN_SEED_DIR` all redirect state and the list grows with each release, so pass only the variables the probe needs, each pointed inside the temporary tree. A probe that inherits the operator's environment is not isolated even when every documented variable is set.

On Linux, run every probe inside a network namespace that has only loopback, for example `unshare -rn`. On macOS, which has no network namespaces, run it under Anthropic's sandbox-runtime (`npx @anthropic-ai/sandbox-runtime --settings <file> -c '<command>'`) with an empty `allowedDomains` list. `scripts/study.sh` in the sibling TUI alignment skill writes such a settings file and checks that it holds. Deny external network access before launching the binary, and use a dummy key with a local stub or unreachable loopback endpoint. A scrubbed environment and a throwaway `HOME` do not stop the binary from calling its built-in API address: Claude Code 2.1.316 fetched `https://api.anthropic.com/api/claude_code/policy_limits` under `env -i` and ignored `ANTHROPIC_BASE_URL` for that call. Establish OS-level isolation before the first process launch, not after a networked run.

Run the probe where the host's Claude Code credential directory is absent or unreadable to the probe, such as `/home/claude/.claude/remote` in a Claude Code cloud session. Under `env -i` with a fresh `HOME`, Claude Code 2.1.316 still read `.oauth_token` and `.session_ingress_token` from that directory. Check this before the first run, and do not run the probe if you cannot hide the directory.

Prefer local-path fixtures and non-interactive `claude plugin` commands, run from the temporary project. Never read, write, add, remove, enable, disable, or update anything in the real user configuration or plugin cache, and never reuse `~/.claude`, the real project `.claude/`, or an existing marketplace clone. Put a timeout on anything that could block. Remove the tree when the probe finishes, keeping the evidence record.

If isolation cannot be established, or the probe would need credentials, destructive behavior, or unrelated network access, do not run it. Record the unresolved question instead.

## Interactive terminal research

Documentation and command output cannot establish navigation, focus, selection, resizing, or mouse behavior. For those questions, operate the installed Claude Code in a real terminal. The sibling [TUI alignment skill](../claude-tui-alignment/SKILL.md) starts it in a sandboxed tmux session, and its [study procedure](../claude-tui-alignment/references/study-procedure.md) has the input, capture, and cleanup commands. Use that skill for a full comparison of the Pi and Claude interfaces.

Record the binary version and the renderer that `/tui` reports, and add what you saw to that skill's [observation log](../claude-tui-alignment/references/upstream-observations.md). Test the pointer before you conclude that a control is absent, because Claude Code can show a control only while the pointer is over it.

## Present the choice

Show the context compactly before asking the user:

> **Claude Code:** installs are scoped `user`, `project`, or `local`, and `enabledPlugins` resolves across those three tiers in that order. Verified by grep against the 2.1.278 binary -- high confidence. **Matching option:** Option A, labeled `Claude Code` in the option list. **Compatibility:** a plugin enabled at one tier behaves as a Claude Code user expects. Option B re-resolves per command and would surprise anyone arriving from upstream. **Pi constraints:** Pi has no `local` scope (SC-1), so tier three has no target either way. **Recommendation:** Option A.

Every option must be a genuine implementation choice. Do not invent an upstream-compatible option the evidence does not support, and do not manufacture an upstream analogue for a project-internal decision -- mark that as having no known Claude Code position and recommend from Pi and project constraints. If evidence changes mid-discussion, correct the record before continuing.

## Preserve it in CONTEXT.md

Carry each record into the final `CONTEXT.md` alongside the option selected and the rationale for every divergence. Keep upstream facts, observed artifact behavior, and project decisions distinguishable: a future researcher must be able to re-check the source and understand why the project matched or diverged without reconstructing the discussion transcript.
