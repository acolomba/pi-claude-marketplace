---
status: investigating
trigger: Investigate Pi startup latency across project tests before the first command.
created: 2026-12-31
updated: 2026-12-31T15:02:35Z
audit_acknowledged:
  milestone: plugin-browser-tui
  at: 2026-12-31
  status: investigating
---

# Pi startup latency across project tests

The maintainer separated this investigation from [browser redraw readiness](resolved/pi-browser-readiness.md) on 2026-12-31. The source checkout loads the TypeScript extension. The published package uses a prebuilt bundle from `scripts/build-package.mjs`. These measurements cover the source checkout only.

## Current Focus

hypothesis: On this Linux host, a fresh Pi process can miss readiness either while compiling uncached modules or while waiting for CPU with a warm cache. The original macOS cause remains unconfirmed.
test: Measured 40 offline starts using PiTuiSession in isolated homes. Both timeout screens recurred before any browser or search command.
expecting: A slow child writes the required warning late. A delivery issue would show the warning written on time and received late.
next_action: On the next affected adapter run, capture per-child CPU and wall time, Jiti reads and writes, first screen and warning timestamps and host CPU pressure alongside worker order. Keep the session open.
known_pattern_candidate: adapter-profile-parallel-flakes was ruled out across all three workers.
bug_class: heisenbug-mandelbug
candidate_causes: [code - parent output handling or child module loading, environment - scheduling or I/O contention, config - cold caches]
and_gate: In the warm stress trial, normal Pi initialization and 11 s of scheduler delay together exceeded the deadline. A cold cache also triggered the timeout with little queuing.

## Symptoms

Ten original macOS terminal starts exceeded 15 seconds before the first command. Eight showed only the bridge marker and two showed an incomplete Pi screen. The original child CPU and scheduler timings are unavailable. Linux trials reproduced both symptoms. The original cause remains open.

## Eliminated

- hypothesis: The browser command itself delayed readiness in the warm sample.
  evidence: Both commands follow waitUntilReady and the mixed search controls also took up to 8859 ms.
  timestamp: 2026-12-31T14:51:06Z

- hypothesis: The PTY delayed delivery of the warning past the deadline in cache round 4.
  evidence: Pi first wrote the warning after 15.374 s. The parent observed it within 1 ms.
  timestamp: 2026-12-31T14:53:04Z

- hypothesis: The child instrumentation introduced the four-way warm timeout.
  evidence: Four of four uninstrumented Pi processes hit the same marker-only deadline with similar run-queue wait.
  timestamp: 2026-12-31T14:55:06Z

## Evidence

- timestamp: 2026-12-31T14:47:33Z
  checked: Resumed the separate startup investigation at 81f292d42 on Linux x86_64 with Node v26.15.1. The older run used macOS arm64.
  found: MemPalace and rr are unavailable. The local knowledge base still identifies a cached trust decision in a shared RPC process as a prior parallel failure. The fresh terminal children exclude that mechanism. No per-scenario coverage for SBFL.
  implication: Measure startup with a bounded number of isolated runs. Keep the session open and the 15 s deadline unchanged.

- timestamp: 2026-12-31T14:48:56Z
  checked: Compared 4b51f9eac and 81f292d42 and checked the old evidence locations.
  found: The bridge emits isatty=true after fork and before confirming exec. The driver checks raw terminal output for the no-model warning after a screen.write callback. Both revisions launch a new Pi before any command. Each uses /tmp/jiti, primed by the adapter RPC Pi. The original logs and archive are absent here under tmp/, /tmp and /var/tmp/pbt.
  implication: A marker alone does not locate a stall. Compare child and parent events and distinguish an empty Jiti cache from a warm one. Pi is now 1.11.0.

- timestamp: 2026-12-31T14:50:11Z
  checked: First two single-process probes, /tmp/pi-delay.kmfn53Dx/probe.ndjson.
  found: Search ready 6508 ms, browse 8052 ms with 590 Jiti reads and no Jiti writes in either child. Pi main threads spent 2650 and 4024 ms runnable but unscheduled. The warning reached the parent within 2 ms and readiness followed within 4 ms.
  implication: The warm cache still requires Pi to load source modules, and CPU pressure was high. Measure repeated parallel groups to see whether the timeout reproduces.

- timestamp: 2026-12-31T14:51:06Z
  checked: Three mixed parallel groups, /tmp/pi-delay.kmfn53Dx/mixed.ndjson.
  found: All seven warm starts with the extension took 5326–8859 ms. Pi reported 2699–5609 ms on the extension module import. The two parallel controls without the extension took 2430 and 2682 ms. Search and browse both received their warnings within 4 ms of the write, then reached readiness within 3 ms.
  implication: Slow starts span commands and precede input. Separate an empty cache from CPU scheduling in the next sample.

- timestamp: 2026-12-31T14:52:14Z
  checked: cache.ndjson, rounds 1 and 2.
  found: A single search session with an empty cache timed out showing only the bridge marker. At 15 s, 9257 ms of main-thread runtime and 5381 ms of scheduler wait had accrued. The next process started with 156 cached modules and also timed out, with 13642 ms of runtime and 1011 ms queued. It reported 243 new writes at source 400 during shutdown.
  implication: A retry with that cache is only partly warm. The receipt after the deadline follows the stop keys. Neither process logged a Pi UI write by the deadline. Compare to a fully populated warm cache.

- timestamp: 2026-12-31T14:53:04Z
  checked: cache.ndjson rounds 3–4 and normal.ndjson.
  found: A fresh browse process timed out after 14635 ms of runtime and 106 ms queued. It had written 199 modules by source 200. Its follow-up search read 375 cached modules and wrote 215 more. Pi timed the import at 13801 ms and wrote the warning at 15374 ms, 1 ms before parent receipt. Three fully warm clients under lower host CPU pressure were ready at 3601–4294 ms with 463–675 ms queued. Three uninstrumented controls took 3532–4421 ms.
  implication: Cold or partially warm caches can cost more than 15 s of CPU. They cannot be inferred from a PTY marker alone. The adapter normally primes the cache before a scenario.

- timestamp: 2026-12-31T14:53:31Z
  checked: affinity.ndjson with the same warm search, browse, search group as normal.ndjson.
  found: Restricting the group to CPU 4 increased readiness from 3601–4294 ms to 12214–12369 ms. Main-thread scheduler wait rose from 463–675 ms to 8493–8681 ms. Every client read 590 modules with zero writes. Warning-to-ready lag was 6–9 ms.
  implication: Scheduling alone made warm three-way starts much slower on this host. Try a fourth client as a stress control to see where the 15 s deadline falls.

- timestamp: 2026-12-31T14:54:02Z
  checked: affinity4.ndjson, two search and two browse clients on one CPU.
  found: All four timed out showing only the bridge marker. Main-thread scheduler waits at the deadline were 11502–11569 ms with 2991–3026 ms of runtime. Pi eventually wrote each warning at 17314–17420 ms during shutdown. Each arrived at the parent within 8 ms. All 590 cached modules were read, none rewritten.
  implication: Warm starts can miss readiness solely under sufficient CPU competition. Check a matched four-client control without affinity.

- timestamp: 2026-12-31T14:54:21Z
  checked: normal4.ndjson, same four clients with the normal CPU set restored.
  found: All four succeeded in 4591–5131 ms. Main thread queued for 987–1379 ms and all 590 cache entries hit. Warning delivery took 1 ms each.
  implication: The matched warm group recovered with more CPUs. Confirm an uninstrumented rerun still shows the scheduling effect.

- timestamp: 2026-12-31T14:55:06Z
  checked: control4.ndjson with no child preload or Pi timing flag.
  found: All four uninstrumented Pi clients under the same affinity restriction timed out with only the marker. Main-thread runtime was 3051–3084 ms and scheduler wait 11559–11653 ms.
  implication: The observer was unnecessary to trigger the timeouts. The original two incomplete screens warrant a separate boundary check.

- timestamp: 2026-12-31T14:55:48Z
  checked: overlap.ndjson, same warm single-CPU group with the fourth Pi launched 5 s later.
  found: All three earlier Pi children showed a header without a warning when the driver timed out. Their first bytes arrived at 14145–14362 ms. Their main threads had waited in the run queue for 11276–11338 ms. One child wrote the warning at 15519 ms, received 4 ms later. Two stopped without logging a warning. The fourth became ready at 12182 ms. In Pi 1.11.0, InteractiveMode.init starts the UI before session initialization finishes and run shows the warning after init.
  implication: Both historical screen shapes can occur from scheduling delay with a warm cache. This stress trial does not identify the cause of any particular macOS timeout.

- timestamp: 2026-12-31T14:55:58Z
  checked: Aggregated the nine ndjson logs in /tmp/pi-delay.kmfn53Dx. The temporary scripts are measure.mjs, probe.cjs and report.mjs. All disposable homes were removed.
  found: Of 40 fresh Pi processes, 15 hit the unchanged deadline in the cache or affinity experiments. All 28 paired warning writes and receipts were within 8 ms, rounded to milliseconds. The parent needed at most 5 ms from receipt to readiness on successful starts.
  implication: PTY and parent delays do not explain the measured timeouts. The original ten have no corresponding child or scheduler observations.

## Startup measurements (2026-12-31)

The temporary driver ran one group at a time, using the current production extension with Pi 1.11.0, Node v26.15.1 and TMPDIR=/var/tmp/pbt. It called PiTuiSession.start and waitUntilReady directly, with no shared RPC worker or fixture setup. Search and browse ran only after readiness. Each Pi had a fresh home. The warm trials used the normal /tmp/jiti cache. Cold trials used an empty temporary cache. The single-CPU restriction affected only the diagnostic group.

The logs in /tmp/pi-delay.kmfn53Dx are temporary. Reproduce the paired warm test there with fresh labels. The driver catches the expected deadline errors and logs each result, so inspect the records even if the diagnostic process exits successfully.

```bash
TMPDIR=/var/tmp/pbt node --import "$PWD/scripts/isolated-pi-home.mjs" /tmp/pi-delay.kmfn53Dx/measure.mjs repeat-normal d-bsbs
TMPDIR=/var/tmp/pbt taskset -c 4 node --import "$PWD/scripts/isolated-pi-home.mjs" /tmp/pi-delay.kmfn53Dx/measure.mjs repeat-constrained d-bsbs
node /tmp/pi-delay.kmfn53Dx/report.mjs
```
