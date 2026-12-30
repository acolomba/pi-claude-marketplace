# Compatibility and implementation evidence

Reviewed 2026-12-30 against the installed Claude Code 2.1.358 and the versioned ledger.

- Menu visibility. The binary describes a non-user-invocable skill as unavailable as a slash command. High confidence, consistent with https://code.claude.com/docs/en/skills#frontmatter-reference. Pi exposes a provider wrapper. Filter its menu output without unregistering resources.
- Links. https://code.claude.com/docs/en/plugins/host-marketplace#share-files-within-a-marketplace-with-symlinks describes sharing within marketplaces. High confidence for shared marketplace files. Local copy behavior is less certain. D-PL2-17 distinguishes in-place paths from isolated copies. Reuse locateManifestCandidate and reject lexical escapes before target resolution.
- Root fallback and dot files. Medium confidence from the ledger and the recorded stream-json probe in bridges/commands/discover.ts. The components page does not specify dot names. Preserve the existing naming and collision order.
- Fields. The ledger records the boolean vocabulary and name-anchor case against 2.1.358. https://code.claude.com/docs/en/changelog#2-1-340 records the header limit. Test size separately from body length, and test the actual staged value. Medium confidence for exact boundary semantics.

## Plan review

The four requirements map to all thirteen open rows. The resolver already knows the source roots, and info has a separate preview reader that needs the same checks. Pi 1.11.0's editor confirms a selected slash completion before submitting. On an exact refused token, a longer suggestion must not become the submitted command. The autocomplete rows have no source IDs, so preserve same-name collisions using the native provider order. Independent third-party reorderings are outside the evidence.
