# Autonomous discussion

The roadmap asks for decisions about terminal writes and non-plugin MCP origins. Presented the TUI writer and title-only alternatives, and verified origins versus retaining plugin-only attribution. Do independent work while review is open.

## Maintainer review on 2027-01-01

Approved D-CPL8-04. Use pi-tui directly through a temporary widget. The title helper loses the distinction between window and icon titles. A separate notification extension is unnecessary. Only validated interactive output reaches the terminal.

Approved D-CPL8-05. Include user and trusted project settings when the origin is unique. Restricting attribution to plugin servers would hide useful information that Claude Code supplies. Omit ambiguous and imported origins and keep authorization unchanged.

The maintainer chose to keep unsaved sessions off disk under D-CPL8-01. An unsaved session or launching parent receives no scratchpad or child transcript and an empty transcript_path. A temporary file would support more hook readers but could outlive a crash. The regression test failed on the former behavior.

The maintainer chose Claude Code startup behavior after both trials. Explicit print mode can run the hook even without a prompt. Interactive mode ignores it. Pi prints the final answer, so the hook's own response is visible in print mode only when there is no subsequent prompt. Printing both would require bypassing Pi's output channel.

The maintainer accepted the Bash limits after distinguishing the documented 200 paths and five diffs from the local caps of 2,000 entries and 8 KiB per preview. A larger snapshot would scan more file contents on each Bash call. A paths-only response would lose the preview. The local limits exclude this repository, with 10,633 tracked files at review time.
