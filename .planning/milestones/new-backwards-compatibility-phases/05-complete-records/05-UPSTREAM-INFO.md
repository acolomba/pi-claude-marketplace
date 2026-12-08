# Upstream: which copy does the installed-plugin detail view read?
Researched 2026-12-06, Claude Code 2.1.337 binary (/home/linuxbrew/.linuxbrew/Caskroom/claude-code@latest/2.1.337/claude) + code.claude.com docs.

Answer: the INSTALLED copy (loaded plugin object, = cache dir for non-in-place plugins). Not the marketplace's current files. Runtime loads the same installed copy. Confidence: high for runtime + CLI `plugin details`; medium-high for the /plugin UI pane (same inventory function assumed, not read directly).

Docs (https://code.claude.com/docs/en/plugins/loading.md):
- "Plugins load at session start from `installed_plugins.json` and the cache without using the network."
- "Every other marketplace plugin: Claude Code copies the plugin into `cache/<marketplace>/<plugin>/<version>/` at install and loads that copy."
- Exception: "Relative-path plugins in a marketplace you added from a local path: the plugin loads in place ... Your edits to the source directory take effect at the next session start or /reload-plugins" (local-path marketplaces only; `--plugin-dir` also in place).
- Versions: `claude plugin update` "compute[s] the version again and [doesn't] replace the cached copy when it matches `installed_plugins.json`"; manifest `version` pins users to the cached copy "however many commits they push".
- plugins/cli-reference.md `plugin details`: "The plugin must be loaded: installed, ... Component inventory: the plugin's skills, agents, hooks, MCP servers, and LSP servers".

Binary (2.1.337): `plugin details` handler finds the plugin among loaded enabled/disabled plugins (`w`), then `getPluginInventory(w, marketplace)` (fn mHs):
- commands/agents/skills: scanned from the loaded plugin's own paths (`n.commandsPath(s)`, `n.agentsPath(s)`, `n.skillsPath(s)`).
- hooks: `n.hooksConfig` keys (loaded plugin's hooks), else fallback `S(f?.hooks)` where f = marketplace CATALOG ENTRY (marketplace.json entry inline `hooks`), only when plugin has none.
- mcpServers: `n.mcpServers` keys, else keys from `A(n)` (the plugin's .mcp.json read via the loaded plugin), else fallback to catalog entry's inline `mcpServers`.
- lspServers: similar, fallback to entry `lspServers`.
So it never reads hooks.json/.mcp.json from the marketplace clone; only catalog-entry inline fields as a fallback when the installed copy yields none.

Scenario: marketplace hooks.json/.mcp.json edited or new version published, no update -> detail view and runtime both show/use installed (cached) components. Marketplace entry inline fields (hooks/mcpServers in marketplace.json) can leak into the view only if installed copy has none of that kind (and the catalog is refreshed on `marketplace update`/autoupdate/pre-install refresh).

Unresolved: /plugin Installed-tab pane not read directly (likely same getPluginInventory). In-place (local-path marketplace) plugins are the one case where edits show without update.
