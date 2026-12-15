---
milestone: plugin-search
status: passed
date: 2026-12-15
---

# plugin-search: runtime UAT

Run on commit `1f8c6d95` (the code of `ff950aa6`; the later commit changes planning records only). No defect found. Two observations for the maintainer are at the end.

## Setup

- Pi 1.9.1 from `node_modules`, started with the arguments that the cucumber harness uses (`piArguments` of `features/lib/pi-rpc.ts`), plus `features/lib/scripted-model/extension.ts` and `--provider faux --model faux-1`. No model call was made.
- Each run used a new sandbox from `mkdtemp` under the system temp directory: `HOME`, `PI_CODING_AGENT_DIR`, and the working directory were inside it, and the child environment held only `PATH`, those two variables, `PI_OFFLINE=1`, and `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`. The sandbox was removed after each run. The modification time of the real `~/.pi/agent/pi-claude-marketplace/state.json` did not change.
- Catalog: the public marketplace `anthropics/claude-plugins-official`, cloned from GitHub over HTTPS by `marketplace add` (the only network use, and `search` made none). `commit-commands` was installed from it in the user scope.
- Commands ran in two ways: json mode (`--mode json "<command>"`, stdin closed), which prints the structured notification, and the real TUI in a pseudoterminal (150x50) driven by a Python pty script.
- The scripts were scratch files outside the repository and are not committed.

## 1. JSON mode, 15 commands: PASS

| Command | Result |
| --- | --- |
| `marketplace add anthropics/claude-plugins-official --scope user` | `cascade`, `added`, clone note `via-https` |
| `install commit-commands@claude-plugins-official --scope user` | `installed`, version 1.0.1 |
| `search git` | 9 matched. `github`, `gitkraken`, `gitlab` (part of the name) come first, then `commit-commands` (a whole word of the description, `installed`), then the other description matches. Statuses: `available`, `remote`, `installed`, and `partially-available` with `unsupported hooks` and `unsupported component` |
| `search code review --limit 3` | 21 matched, `omitted` 18, 3 rows: `code-review`, `pr-review-toolkit`, `snowflake-cortex-code` |
| `search "code review"` | 9 matched, all on the description, in name order |
| `search COMMIT` | 7 matched, `commit-commands` first (case does not matter) |
| `search e --limit 5` | 316 matched, `omitted` 311, 5 rows in name order |
| `search zzzzqqq` | a `plugin-search` message with no row and no tally |
| `search git --available --limit 3` | 3 matched, all `available` |
| `search commit --installed` | 1 matched, `commit-commands` |
| `search git --scope project` | no match (the project scope records no marketplace) |
| `search` | usage error `search requires at least one <term>.` and the usage line |
| `search git --limit 0` | usage error `Invalid --limit value: "0". Must be a whole number, 1 or more.` |
| `search git --bogus` | usage error `Unknown flag: "--bogus".` |
| `help search` | the usage line and the five help lines |

## 2. Real TUI: PASS

Rendered text, as the terminal showed it:

```
● commit-commands@claude-plugins-official [user] v1.0.1 (installed)
    Commands for git commit workflows including commit, push, and P...
Plugin search: 1 matched
```

```
◌ 42crunch-api-security-testing@claude-plugins-official [user] (remote)
    Automate API security directly in Claude Code with 42Crunch - a...
◌ activecampaign@claude-plugins-official [user] (remote)
    Marketing automation, CRM, and email marketing powered by Activ...
◌ adobe-for-creativity@claude-plugins-official [user] (remote)
    Harness Adobe's creative AI-powered tools to edit images, autom...
Plugin search: 316 matched, 313 not shown
```

- `search zzzzqqq` printed `Plugin search: nothing matched.`
- `search` printed `Error: search requires at least one <term>.` and the usage line.
- `help search` printed the usage line and the five help lines, with `The default is 20.`
- Completions: Tab after `/claude:plugin sea` gave `search`. Tab after `search --` gave `--scope`, the first suggestion of the list, as for `list`. Tab after `search git --limit ` gave nothing, as designed. Tab after `search git --scope ` gave `user`. Pi was still running after every completion.

## 3. Timing on the final tree: PASS

`test/live-uat/search-timing.mjs`, run as its header says, exit 0, commit `1f8c6d95`, Node v26.15.0, same machine as the recorded measurement.

| State | Query | Runs | Median ms | Min ms | Max ms | Budget ms | Result |
|---|---|---|---|---|---|---|---|
| later | `search quartz relay` | 20 | 34.8 | 33.5 | 43.2 | 150 | met |
| later | `search zzqxj` | 20 | 12.1 | 8.7 | 24.3 | 150 | met |
| later | `search e` | 20 | 82.1 | 74.7 | 108.3 | 300 | met |
| later | `search quartz relay --available` | 20 | 29.0 | 24.9 | 48.2 | 300 | met |
| later | `search e --available` | 20 | 12942.1 | 11655.5 | 14813.9 | - | no budget |
| first | `search quartz relay` | 20 | 261.0 | 245.2 | 311.0 | 500 | met |
| changed | `search quartz relay` | 20 | 692.8 | 654.4 | 770.6 | 1500 | met |

## Observations

- **O1 (for review, not a defect):** `search "code review"` does not rank the plugin `code-review` first. The quoted phrase holds a space, the name holds a hyphen, so the phrase matches only the description, and the nine description matches print in name order. Two terms without quotes (`search code review`) rank `code-review` first. This is the exact-phrase rule as decided.
- **O2 (for review):** `search e --available` still takes about 13 s on 5,000 plugins (D-PS-05, SPD-01 in part).
- **A slip of the first two TUI runs:** the first pty script pressed Enter while Pi's command menu was open, and Pi opened its own sign-in prompt for its hosted model service. Later Enter presses of the script moved the prompt to the screen that shows a sign-in link. As far as the screen shows, nothing was signed in. The child had no display to open a browser, each process was killed, and each sandbox was removed. The corrected script closes the menu with Escape before Enter and stops if a sign-in screen shows.
