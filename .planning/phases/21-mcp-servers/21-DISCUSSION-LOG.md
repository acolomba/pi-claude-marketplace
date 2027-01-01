# Decisions on 2026-12-31

The maintainer approved both bundle forms with existing safeguards over declining remote bundles. For tool permissions the maintainer chose the observed plugin behavior and a warning over enforcing both syntaxes. Use the existing archive reader with an explicit bundle root and inject materialization only in install and update. This keeps archive safety in one place and preserves network-free reads.

The maintainer chose `server.key` in the existing plugin records (D-CPL21-03). After the transport trial the maintainer left WebSocket support and elicitation interception to the clients (D-CPL21-04). The approved header helper runs when the extension registers an enabled server in memory, with a refresh on reload (D-CPL21-05). It can run before first use. The adapter's request command would receive the body and run on every request. Both clients can reuse the headers in memory.

D-CPL21-06 keeps the adapter hook path. The maintainer deferred the remaining MCP tool hook limitations to the clients.

The maintainer initially chose Pi user settings.json for the server lists, then reviewed the adapter controls and chose to use only native server controls (D-CPL21-07). The extension ignores the Claude lists. A user who relies on a Claude denial must also disable the server in Pi.

After reviewing individual tool controls the maintainer chose native enforcement and the existing warnings (D-CPL21-08). This supersedes D-CPL21-02. The adapter accepts patterns and can remember approvals for a session. The plugin cannot change the user's filters or approval settings.

The maintainer chose native calls and results (D-CPL21-09), native protocol features (D-CPL21-10) and native launch and connection limits (D-CPL21-11). Install-time --config works with either bundle form (D-CPL21-12). Keep cross-source deduplication open. The resolver now keeps the first matching launch within a plugin.
