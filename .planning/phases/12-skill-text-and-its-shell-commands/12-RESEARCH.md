# Skill expansion evidence

## Invocation

The 2.1.358 ledger in parity/skills.json records six leading names, shared arguments and a note for a repeated model start. D-CPL-03 defers the tool that distinguishes such a start from inspection. No implicit shell execution on read. The Pi input transform carries images, and its public API exports image detection and resizing. It has no PDF content block. Use text extraction for PDFs. Keep references on the authored side of the substitution boundary.

## Shell

The [tools reference](https://code.claude.com/docs/en/tools-reference) lists grep, rg, egrep, fgrep, git grep and git diff for both shells. Bash also allows find, diff, test and [. PowerShell adds findstr. Only exit 1 qualifies. Compound failures must stay failures. Bash must share an output descriptor at the source because callbacks on two pipes cannot recover order. Successful long results have a preview of up to 2,000 characters and a file, with an approximate inline threshold of 30,000 characters. The [settings reference](https://code.claude.com/docs/en/settings-reference#disableskillshellexecution) specifies the replacement text for disabled commands.

The probes in docs/research/claude-hooks-vs-pi-events.md under PreSkillShellCommand establish that a rewrite blocks the command, a denial applies to one command and continue false stops all before launch. Evaluate all decisions before starting any process. Phase 10 owns the session environment.

Claude Code 2.1.332 scans fenced and inline forms independently. A unit test reproduced a separate launch for a quoted example inside a denied script. The maintainer approved excluding overlaps before dispatch in D-CPL12-06.

## Validation Architecture

The call chain is renderTypedContent → expandContextInjections → outputOf, then appendMentionedFiles → readMention. The runner goes through runPromptShell → launchArgv. Cover classification with injected results, actual interleaving with a process, and final text with scripted model calls. Cover directory contents through a real temporary directory. No live credentials or external network needed.

## Package Legitimacy Audit

| Package and official source | npm version | Published | Weekly downloads | Verdict and use |
| --- | --- | --- | ---: | --- |
| [unpdf](https://github.com/unjs/unpdf) | 3.1.1 | 2026-12-29 | 16,005,653 | OK for local PDF text extraction |

On 2027-01-01 npm metadata matched the UnJS repository, listed MIT licensing and a provenance attestation, and included no install scripts or required runtime dependencies. Downloads cover 2026-12-25 through 2026-12-31. Pin the checked release in the lockfile. Use local bytes and disable access to remote resources.
