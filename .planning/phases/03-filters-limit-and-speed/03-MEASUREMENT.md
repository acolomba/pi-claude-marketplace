# Search timing on a large catalog (SPD-02)

Date: 2026-12-14

Commit measured: `6254a7ca45779b55468a80079fb83703477b1432`

## Machine

- CPU: Intel(R) Xeon(R) CPU E5-2680 0 @ 2.70GHz x 28
- Memory: 62.8 GiB
- OS: linux 7.3.4-200.fc44.x86_64

## Node

v26.15.0

## Run command

From the repository root:

```sh
rm -rf tmp/pi-uat/search-timing && mkdir -p tmp/pi-uat/search-timing/agent && PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/search-timing/agent node test/live-uat/search-timing.mjs
```

The script exited 0.

## Results

The table as `test/live-uat/search-timing.mjs` printed it in this run. Each row is the median, the fastest, and the slowest of 20 runs.

| State | Query | Runs | Median ms | Min ms | Max ms | Budget ms | Result |
|---|---|---|---|---|---|---|---|
| later | `search quartz relay` | 20 | 38.9 | 32.4 | 137.9 | 150 | met |
| later | `search zzqxj` | 20 | 12.6 | 8.5 | 18.3 | 150 | met |
| later | `search e` | 20 | 151.2 | 130.8 | 266.4 | 300 | met |
| later | `search quartz relay --available` | 20 | 34.9 | 27.4 | 96.4 | 300 | met |
| later | `search e --available` | 20 | 14442.8 | 12635.7 | 16488.6 | - | no budget |
| first | `search quartz relay` | 20 | 285.7 | 254.3 | 583.3 | 500 | met |
| changed | `search quartz relay` | 20 | 677.3 | 647.4 | 797.2 | 1500 | met |

## Notes

- The catalog is one path-source marketplace of 5,000 plugins in the user scope. Each plugin is a real directory with a `plugin.json` and one skill. Ten plugins are installed. Names and descriptions come from a word list with a fixed seed. The words `quartz relay` are in the descriptions of 5 plugins, and one of them is installed.
- One run is timed from the call of the registered `/claude:plugin` handler to the search's notification, in one Node process. This span holds the state-generation gate and the router's dispatch.
- `later`: a later search in a session. The index is in memory. The script runs one warm-up search first.
- `first`: the first search in a session. Each of 20 new Node processes loads the extension, which is not timed, and times one search with the index file on disk.
- `changed`: the first search after the catalog changes. Before each run, the script writes the other of two `marketplace.json` variants of different sizes, so the search builds and saves the index again.
- `search e --available` has no budget. With a status filter that reads the plugin files, the search composes every match that is not installed, here about 4,990 rows (P3-DC-03).
- No check of `npm run check` runs the script, because the times depend on the machine (P3-DC-07).
- Cause and change: an earlier run of the same script, on commit `5f3f0b3f` before the change, gave `search e` a median of 664.0 ms (min 592.1, max 1108.2), which missed its 300 ms budget. A CPU profile put almost all of that time in the name step of `compareSearchHits`: to cut the list to the limit, the search sorted all 5,000 hits, about 60,000 comparisons. Commit `6254a7ca` changes the search to keep only the best hits up to the limit, in order. A hit that does not sort before the last one kept costs one comparison. The rows and the counts do not change.

## Later run on the reviewed code

Date: 2026-12-14

Commit measured: `497b6346d1d22782ef4c55d975142472f8b9e4d4`

Two commits changed the timed code after the first run. Commit `8ea22cb8` keeps the best hits with a binary search. Commit `1d2c8417` builds the name collator once. The same command on the same machine and Node version gave this table, and the script exited 0.

| State | Query | Runs | Median ms | Min ms | Max ms | Budget ms | Result |
|---|---|---|---|---|---|---|---|
| later | `search quartz relay` | 20 | 37.5 | 31.7 | 44.3 | 150 | met |
| later | `search zzqxj` | 20 | 11.9 | 8.8 | 15.4 | 150 | met |
| later | `search e` | 20 | 89.0 | 70.0 | 123.2 | 300 | met |
| later | `search quartz relay --available` | 20 | 30.8 | 22.3 | 51.7 | 300 | met |
| later | `search e --available` | 20 | 14547.5 | 12624.8 | 16271.9 | - | no budget |
| first | `search quartz relay` | 20 | 290.2 | 257.3 | 320.5 | 500 | met |
| changed | `search quartz relay` | 20 | 684.8 | 619.8 | 876.6 | 1500 | met |

One later commit, `391c8848`, changes how the first pass collects its hits (one push per hit). It was not measured again.
