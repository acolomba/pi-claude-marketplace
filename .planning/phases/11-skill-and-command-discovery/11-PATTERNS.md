# Phase 11 implementation patterns

- Carry the manifest boundary from resolveStrict into the installable arms only. Declared paths pass through assertPathInside before link handling. Resolve discovery targets through locateManifestCandidate.
- Keep discovery names lexical and read the checked target. Use the current ancestor chain for directory loops so independent names remain eligible.
- Keep staging under the existing transaction. A staged SKILL.md must be a new file, including when the source was a link.
- Use Pi's autocomplete wrapper and the cached plugin claims. Preserve slash handling, command registration and the model's skill list.
- Verify each source with its paired test, then cite exact public scenario titles in the ledger.
