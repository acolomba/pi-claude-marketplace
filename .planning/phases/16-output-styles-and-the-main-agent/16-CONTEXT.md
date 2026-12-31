# Output Styles and the Main Agent

<domain>
PKND-01, PKND-02, PAGT-07 and PSKL-07. Phases 5 and 14 have shipped. Keep the shared queue at phase 6. Themes stay declined under D-CPL-02.
</domain>

<decisions>
- D-CPL16-01. The maintainer declined both the CLI option and plugin control of the main agent. Ignore the deprecated agent key and preserve ordinary subagents.
- D-CPL16-02. Pi exposes plugin commands through `/claude:plugin`. Use `style` to list styles and show the active one, `style <name>` to choose, and `style off` to clear the choice. Store the preference in the user config under its existing lock. The first forced style wins while enabled.
- D-CPL16-03. Preserve marketplace skill names and apply the description cap and total budget. Claude Code excludes marketplace skills from individual overrides. Test this exception explicitly.
</decisions>

D-CPL16-02 and D-CPL16-03 await review. See [evidence](16-RESEARCH.md) for confidence and unresolved cases.
