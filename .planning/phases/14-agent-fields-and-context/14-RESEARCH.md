# Phase 14 trial record, 2026-12-30

## Claude Code 2.1.358

Each case ran in a new temporary home and project, with a scrubbed environment, dummy key and local Messages endpoint in a loopback-only Linux network namespace. The host remote credential directory was absent. The CLI printed its version first. Run `claude -p TESTPARENTCANARY --plugin-dir <fixture>/plugin --model claude-opus-4-8 --permission-mode dontAsk --allowedTools Agent --max-turns 3 --no-session-persistence` with a scripted Agent invocation for demo:trial. For a fork replace the prompt with `/demo:run`, a skill with context fork and agent demo:trial. The successful CLI cases exited 0. Confidence is high for observed requests and outputs.

- Foreground, background and fork. Ordinary requests included both instruction markers and the untracked Git filename. omitClaudeMd removed both instruction markers only. Explore and Plan had none. This supersedes the original wording of PAGT-02.
- At maxTurns 2, two Read turns yielded a partial note. A text response on turn two completed normally. Each made two requests.
- Forks picked the matching demo-trial/MEMORY.md canary for each of user, project and local. The maintained Pi scopes are user and project. D-CPL14-01 defers local.
- Empty tools and Read cancelled by disallowedTools produced zero tools. An unknown-only list failed at invocation with the name. Explicit integer effort 0, 42 or 100 left adaptive thinking on and omitted output_config.effort. The high control sent high. No evidence establishes a numeric scale or the provider default. The 1h cache setting added ttl to existing child markers. 5m used ordinary ephemeral markers.
- [Plugin fields](https://code.claude.com/docs/en/plugins/components) and [subagents](https://code.claude.com/docs/en/sub-agents) read with the 2.1.358 ledger and .planning/research/FEATURES-SKILLS-AGENTS.md for the length fallback, 32 skills, qualified references, PowerShell, MCP denial and window minimum. Confidence medium for cases without a probe.

## Pi 1.11.0 and pi-subagents 0.91.0

Run `node --import "$PWD/scripts/isolated-pi-home.mjs" node_modules/.cache/trial14.mjs` with realStarts from features/lib/real-subagent-child.ts, async false and true, three scripted echo calls, an extension injecting a synthetic note at before_agent_start and aborting at the second turn_end with tool results. Both sent two requests with the note and reported failure on abort. The tool_result terminate trial (trial14b) sent four requests. A separate per-launch signal must identify a partial fork. With pi.setModel lowering the child window from 200000 to 100000, two long tool results and 90001 simulated tokens, trial14e observed session_compact then another request retaining the note. The window includes Pi's reserve. These local disposable scripts exited 0. Confidence high for the fixture, pending production scenarios. No live provider was contacted.
