# Decisions on 2026-12-31

The maintainer approved both bundle forms with existing safeguards over declining remote bundles. For tool permissions the maintainer chose the observed plugin behavior and a warning over enforcing both syntaxes. Use the existing archive reader with an explicit bundle root and inject materialization only in install and update. This keeps archive safety in one place and preserves network-free reads.
