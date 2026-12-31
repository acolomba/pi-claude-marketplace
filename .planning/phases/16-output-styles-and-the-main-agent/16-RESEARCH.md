# Compatibility evidence

Read 2026-12-30. The installed Claude Code 2.1.358 binary contains the plugin settings messages for root and manifest, the agent flag help, both output style fields and the skill budget key.

- [Output styles](https://code.claude.com/docs/en/output-styles#frontmatter-reference) describes the name fallback, description, coding instructions and first forced style. High confidence in precedence. Pi builds its own prompt, so identify its coding section and retain project context.
- [Subagents](https://code.claude.com/docs/en/sub-agents) and the pinned parity rows for settings and agent types describe the main agent and child allowlist. High confidence in the flag and type rule. The lifetime of deprecated settings is unknown. Pi tools need runtime enforcement as well as filtering.
- [Settings](https://code.claude.com/docs/en/settings-reference#skilloverrides) expressly excludes marketplace skills from overrides. High confidence in that exception. The budget applies to descriptions before names. Pi uses its own skill prompt format, so measure what reaches the model.
- The Pi command spelling has no direct upstream counterpart. The existing router and locked config writer keep usage, scope isolation and delivery consistent. No new network or write roots.

## Validation Architecture

Use owner tests with direct coverage and real Pi commands against local plugin fixtures. Exercise command rejection, forced precedence, disabling, agent tool limits and budget pressure. Run the full check under the shared lock after integration.
