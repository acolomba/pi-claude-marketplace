# Shipped behavior and remaining gaps

Both squash commits are ancestors of d238824b4. PR #399 (5b300912b) shipped typed values, configure pairs and overview, install --config, persistent source-keyed stores, 0600 secrets, redaction and component consumers. See features/plugin/{configure,install-options,secrets}.feature and features/mcp-server/saved-options.feature. PR #407 (2e14782b8) shipped configuration status in list and info, including the wire schema and features/plugin/options.feature. Neither opens an editor.

High confidence for interactive triggers, keys, fields, cancellation and the browser action from docs/research/claude-plugin-options-form.md A–I, Claude Code 2.1.358, 2026-12-27. POPT-02 requires hiding even the characters upstream briefly reveals. The shell reads JSON from stdin and prints JSON on request (docs/research/claude-plugin-options.md B, same release). Pi owns the input stream. D-PO1-07 supplies pairs and D8 supplies structured entries. Check every POPT limit, including the config alias, against these decisions.

## Script input trial, 2026-12-30

Claude Code 2.1.358 locally confirmed by `claude plugin configure --help` accepts --json and --values-stdin. The enable help lists only help, JSON and scope. The measured install flag remains install-only.

Pi 1.11.0, @earendil-works/pi-coding-agent. Piped a dummy JSON line into the installed dist/cli/initial-message.js buildInitialMessage with parsed.messages containing the slash command. The initialMessage was `{"mode":"slow"}\n/claude:plugin configure demo@fixtures --values-stdin`. The leading character is a brace. dist/core/agent-session.js checks for a leading slash before command dispatch. dist/main.js consumes the entire pipe before dispatch, and dist/modes/rpc/rpc-mode.js uses stdin for RPC frames. RegisteredCommand.handler takes args and context only. Do not pipe secret JSON into a prompt. No model call was made. Use pairs with Pi JSON mode, exercised through a real one-shot Pi in configure.feature.
