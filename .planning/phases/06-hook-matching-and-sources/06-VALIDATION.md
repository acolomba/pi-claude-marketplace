---
phase: 06
slug: hook-matching-and-sources
status: planned
nyquist_compliant: true
wave_0_complete: true
---
# Validation strategy

Use the existing isolated Pi harness, scripted model and recording hooks. Run a failing scenario before each behavior change and owner tests after each edit. Check the adapter and builtin profiles for MCP. Verify source exceptions with diagnostics and recorded runs. Require direct coverage for each pair, check:parity, check:merge and both complete Cucumber profiles before signoff.
