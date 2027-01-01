# Upstream evidence

Observed on 2026-12-16 with Claude Code 2.1.346 in an interactive PTY.
The fixture was a local marketplace named tui-study with one lint plugin and
one skill. The probe used a scrubbed environment and dummy API key. The macOS
sandbox blocked network access and reads of the real Claude configuration and
keychain. Writes were confined to the temporary fixture tree and devices.
The fixture was removed after the session exited with status 0.

| Question | Observed behavior | Confidence | Pi consequence |
| --- | --- | --- | --- |
| Top-level navigation | Discover, Installed, Built-in, Marketplaces, Errors | High, observed directly | Search replaces Discover by user request. Pi adds Changes and Settings for existing Pi operations. |
| List navigation | Searchable lists, Enter details, left/right tabs, Escape back | High for the fixture | Keep these navigation conventions. |
| Install | Details offer User, Project, and Local install choices. A successful install closes the panel. | High, fixture install completed | Pi has User and Project scopes. Its local flag chooses a layer. The user explicitly chose a persistent browser after operations. |
| Installed actions | Disable, favorite, mark for update, update now, uninstall, back | High, inspected directly | Reuse existing Pi actions. Favorites are outside this rewrite's agreed scope. |
| Marketplace details | Source, counts, installed names, browse plugins, update, remove | High, inspected directly | Keep details as the management and browsing entry. Add Pi scope and configuration-layer controls. |
| Offline catalog failure | Anthropic Directory failed to load, while the local fixture remained usable | High for this fixture | Do not let one failed source hide usable local data. |
| Activation | The fixture install reported that the plugin was active | High for this fixture only | Pi needs its existing reload behavior. Do not infer automatic activation or automatic browser reopening. |

Supporting documentation, retrieved 2026-12-16:
[Install and manage plugins](https://code.claude.com/docs/en/plugins/install.md).
The docs corroborate the list/detail/install structure. The installed binary
was the source for the exact observed tab and action labels.

Unresolved: network-backed catalog behavior, all bulk operations, custom
providers, detailed Errors navigation, actual update and uninstall outcomes,
and the current Pi host's behavior when reload is invoked from a custom UI.
These need focused observation or harness probes before their design is final.

Raw terminal captures from the study remain in
`/private/tmp/claude-tui-navigation-evidence.md` for this session. The table above
is the durable evidence record. A failed first probe denied writes even inside
the fixture because its sandbox predicate was too broad. Correcting that
predicate allowed the local marketplace add and install to complete. It did
not relax network or credential restrictions.
