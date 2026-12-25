# Claude Code

@AGENTS.md

In a thread of a Claude project, the hooks in `.claude/settings.json` do not run. Before you run Node commands there, run `source scripts/init/cloud-env.sh && npm install` from the repository root, and source that file again in each new shell.
