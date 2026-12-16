---
milestone: plugin-search
status: passed
date: 2026-12-16
---

# plugin-search: runtime UAT

Run on commit `5b3652b0`, the final code of the six phases. No defect found. The later changes on PR #374 were not part of this run: the refusal of a catalog that repeats a plugin name (D-PS-16) and the review fixes. The unit tests and the cucumber scenarios cover them. This record replaces the one of 2026-12-15, which tested the design with the search index.

## Setup

- Pi 1.9.1 from `node_modules`, started with the arguments that the cucumber harness uses (`piArguments` of `features/lib/pi-rpc.ts`), plus `features/lib/scripted-model/extension.ts` and `--provider faux --model faux-1`. No model call was made.
- Each run used a new sandbox from `mkdtemp` under the system temp directory: `HOME`, `PI_CODING_AGENT_DIR`, and the working directory were inside it. The child environment of the json runs held only `PATH`, those two variables, `PI_OFFLINE=1`, and `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`; the TUI run also had `TERM` and `LANG`. The sandbox was removed after each run. The modification time of the real `~/.pi/agent/pi-claude-marketplace/state.json` did not change.
- Catalog: the public marketplace `anthropics/claude-plugins-official`, from GitHub over HTTPS. `marketplace add`, `marketplace update`, and `fetch` used the network.
- Commands ran in json mode, one Pi process for each command, and in the real TUI in a pseudoterminal (150x50), one Pi process for all commands.
- The scripts were scratch files outside the repository and are not committed. A first run in print mode showed nothing, because Pi prints no notification there. The json run repeated it.

## 1. JSON mode, 32 commands: PASS

Each command ran in a new process, so the facts of the status cache came from its file.

| Command | Result |
| --- | --- |
| `marketplace add anthropics/claude-plugins-official --scope user` | `added` |
| `install commit-commands@claude-plugins-official --scope user` | `installed` |
| `search git` | 9 matched: `github`, `gitkraken`, `gitlab`, then `commit-commands` (`installed`), then the other description matches |
| `search code review --limit 3` | 21 matched, 18 not shown, `code-review` first |
| `search "code review" --limit 3` | 9 matched, 6 not shown |
| `search claude-plugins-official --limit 2` | 316 matched: every plugin of the marketplace, by the marketplace name |
| `search e --limit 2` | 316 matched, 314 not shown |
| `search e --available --limit 2`, twice | 39 matched, 37 not shown, the same rows both times |
| `search commit --installed` | `commit-commands` |
| `search git --scope project` | no match (the project scope records no marketplace) |
| `search code-review --limit 1` | `available` |
| `install code-review@...`, then the search | `installed` |
| `disable code-review@...`, then the search | `disabled` |
| `enable code-review@...`, then the search | `installed` |
| `uninstall code-review@...`, then the search | `available` |
| `search activecampaign` | `remote` |
| `fetch activecampaign@...`, then the search | `available` |
| `marketplace update claude-plugins-official`, then the search | the update found nothing new (`skipped`), and the row stayed `available` |
| `search zzzzqqq` | no match |
| `search` with a term of 257 characters | usage error `Search term too long: at most 256 characters.` |
| `search` | usage error `search requires at least one <term>.` |
| `search git --limit 0` | usage error `Invalid --limit value: "0". Must be a whole number, 1 or more.` |
| `search git --bogus` | usage error `Unknown flag: "--bogus".` |
| `marketplace remove claude-plugins-official`, then `search git` | `removed`, then no match |

## 2. Real TUI, one process: PASS

| Step | Text on the screen |
| --- | --- |
| `search code-review --available` | `○ code-review@claude-plugins-official [user] v1.0.1 (available)`, 1 matched |
| `install code-review@...`, then the same search | `Plugin search: nothing matched.` |
| `search code-review --installed` | `● code-review@claude-plugins-official [user] v1.0.1 (installed)`, 1 matched |
| `disable code-review@...`, then `search code-review --limit 1` | `◍ code-review@claude-plugins-official [user] v1.0.1 (disabled)` |
| `uninstall code-review@...`, then `search code-review --available` | `○ code-review@claude-plugins-official [user] v1.0.1 (available)` |

- `search e --limit 3` ended with `Plugin search: 316 matched, 313 not shown`.
- `help search` printed the usage line and the five help lines, which name the four fields that a term can match.
- Completions: Tab after `sea` gave `search`, after `search --` gave `--scope`, after `search git --limit ` gave nothing, as designed, and after `search git --scope ` gave `user`. Pi was still running after every completion.
- The output of the first command, `search git`, was mixed with Pi's startup screen and could not be read. The json run covers that search.

## 3. Timing: PASS

`test/live-uat/search-timing.mjs` ran twice on commit `3abb1228`, whose `extensions/` folder is the same as on `5b3652b0`. Every budget of D-PS-06 was met both times. The closest row was `search e --available` on 5,000 plugins, with a median of 114.7 ms in one run and 139.5 ms in the other, on a busy machine, against a budget of 150 ms.

## Observations

- `search "code review"` still does not rank the plugin `code-review` first, because the phrase holds a space and the name holds a hyphen. The maintainer decided on 2026-12-15 to keep the phrase rule (MC-DC-05).
