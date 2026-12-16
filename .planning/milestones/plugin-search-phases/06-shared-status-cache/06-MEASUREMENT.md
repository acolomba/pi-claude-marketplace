# Search and list timing with the status cache (SPD-02)

Date: 2026-12-15

Commit measured: `5c10c21dd0eac117d06dea36275672a3885ad793`

## Machine

- CPU: Intel(R) Xeon(R) CPU E5-2680 0 @ 2.70GHz x 28
- Memory: 62.8 GiB
- OS: linux 7.3.4-200.fc44.x86_64
- Load average (1, 5, and 15 minutes) before the run: 1.93, 9.56, 10.00. A full check of the project and a static check had ended some minutes earlier. The run started when the one-minute value fell below 2.
- Load average after the run: 2.82, 7.43, 9.17. The script itself is part of this load. No other test, build, or check ran.

## Node

v26.15.0

## Run command

From the repository root. The sandbox did not exist, so the first removal of the guide's run line was left out:

```sh
mkdir -p tmp/pi-uat/search-timing/agent && PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/search-timing/agent node test/live-uat/search-timing.mjs
```

The script exited 0. It ran once, and every row with a budget met it, so there was no second run.

## Results

The table as `test/live-uat/search-timing.mjs` printed it.

| State | Command | Runs | Median ms | Min ms | Max ms | Budget ms | Result |
|---|---|---|---|---|---|---|---|
| empty | `search e --available` | 1 | 15601.7 | 15601.7 | 15601.7 | - | no budget |
| later | `search quartz relay` | 20 | 34.6 | 30.2 | 45.7 | 150 | met |
| later | `search zzqxj` | 20 | 23.9 | 21.2 | 34.6 | 150 | met |
| later | `search e` | 20 | 46.8 | 41.5 | 65.4 | 300 | met |
| later | `search quartz relay --available` | 20 | 34.5 | 29.7 | 69.1 | 300 | met |
| later | `search e --available` | 20 | 113.4 | 99.6 | 151.2 | 150 | met |
| later | `list` | 20 | 100.2 | 86.5 | 123.1 | - | no budget |
| first | `search quartz relay` | 20 | 119.4 | 106.0 | 161.5 | - | no budget |
| changed | `search quartz relay` | 20 | 88.4 | 73.4 | 257.1 | - | no budget |
| changed | `search e` | 20 | 142.0 | 127.3 | 182.2 | - | no budget |

## Notes

- The catalog is one marketplace of 5,000 plugins in the user scope, cloned from a local git repository that the script builds. `list` and `search` do not cache a marketplace from a local folder (D-PS-15). Each plugin is a real directory with a `plugin.json` and one skill. Ten plugins are installed. Names and descriptions come from a word list with a fixed seed. The words `quartz relay` are in the descriptions of 5 plugins, and one of them is installed.
- One run is timed from the call of the registered `/claude:plugin` handler to the answer of the command, in one Node process. The start of Pi is not part of it.
- `empty`: one search before anything is cached. It reads the files of every plugin that matches.
- `later`: the cache is current, because one `list` filled it. The six commands run in turn, 20 times.
- `first`: the first search of a session. Each of 20 new Node processes loads the extension, which is not timed, and times one search. The cache file is on the disk.
- `changed`: the first search after the catalog changed, so no cached fact serves. Before each run, the script writes the other of two `marketplace.json` variants of different sizes into the clone.
- The budgets of a plain search also hold when no cached fact serves. `search quartz relay` took 88.4 ms (150), and `search e` took 142.0 ms (300).
- The budget of `search e --available` holds for the median. The slowest of its 20 runs took 151.2 ms.
- The first measurement of this phase used a script that predicted this search from facts. Its medians were 90.9, 89.7, and 81.9 ms (`06-01-SUMMARY.md`). The real command takes 22 to 32 ms more.
- No check of `npm run check` runs the script, because the times depend on the machine.

## Compared with the run before the cache

The medians of the later run in `.planning/phases/03-filters-limit-and-speed/03-MEASUREMENT.md` (2026-12-14, commit `497b6346`), on the same machine and Node version. Two things differ besides the cache: that catalog was a local folder, and that search used the search index that D-PS-10 removed.

| Command | State | Before, ms | Now, ms |
|---|---|---|---|
| `search quartz relay` | later | 37.5 | 34.6 |
| `search zzqxj` | later | 11.9 | 23.9 |
| `search e` | later | 89.0 | 46.8 |
| `search quartz relay --available` | later | 30.8 | 34.5 |
| `search e --available` | later | 14547.5 | 113.4 |
| `search quartz relay` | first | 290.2 | 119.4 |
| `search quartz relay` | changed | 684.8 | 88.4 |

A search with no match takes 12 ms longer than in the earlier run. This record does not show which of the differences causes that.
