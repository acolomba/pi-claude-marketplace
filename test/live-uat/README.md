# Live runtime UAT

The harnesses in this directory verify runtime behavior that the offline suites cannot prove. Each harness is standalone, and `npm run check` does not run any of them. The canaries that start Pi run the version that `package-lock.json` pins, which `npm ci` installs. They find that version through `features/lib/pi-runtime.ts` and never use a `pi` on `PATH`, so run `npm ci` before you run a canary. Each harness needs a disposable `PI_CODING_AGENT_DIR` sandbox, and some also need a live Pi session with provider credentials. One harness needs a scratch install of the host workflow engine, and its provider credentials must be unreachable on purpose.

| Canary                              | Proves                                                                                                                               | Needs live `pi`                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `manifest-absence-canary.mjs`       | installed plugins survive their manifest entry disappearing; disabled partials read as disabled                                      | only for the optional host smoke                             |
| `workflow-agent-failure-canary.mjs` | the host engine's `agent()` failure observable -- a recoverable failure resolves to `null`, a non-recoverable one rejects (WEVID-01) | no -- it drives the engine, not a Pi session                 |
| `workflow-storage-canary.mjs`       | the envelopes the bridge writes are the envelopes the host engine lists, loads and parses, in both scopes (WSTOR-01)                 | no -- it drives the extension and the engine's storage layer |
| `search-timing.mjs`                 | `/claude:plugin search` meets its time budgets on a catalog of 5,000 plugins, and how long `list` takes there (SPD-02)               | no -- it loads the extension in a Node process               |

All four follow the same honesty contract: an unmet precondition or an unobserved assertion exits **non-zero** with a human-readable reason, so the verifier records `human_needed` rather than a silent pass.

## Manifest-absence canary -- `manifest-absence-canary.mjs`

Proves the manifest-independent installed-plugin surface end to end against a real on-disk sandbox. The offline suites pin each surface's byte form against fabricated state; this canary fabricates nothing -- it installs through the extension's own ledger, edits the marketplace manifest on disk, and reads back whatever the surfaces actually render. A record shape no install can produce cannot pass here.

### Run

```bash
mkdir -p tmp/pi-uat/agent
PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/agent node test/live-uat/manifest-absence-canary.mjs
```

The harness builds a disposable path-source marketplace with three plugins -- a five-kind plugin whose entry it later drops, a control plugin that stays declared, and a plugin carrying an unsupported component kind so it installs partially -- and **always** uninstalls all three and removes the marketplace afterward, even on failure.

### What it asserts (exit 0 conditions)

**Flow A -- manifest absence.** The manifest stays _valid_; only the entry goes away. That distinction is the point: an unreadable manifest must never be reported as a missing entry, so the canary never corrupts the file.

- **A1** (INV-01..04) -- `list` keeps the record and stamps `{not in manifest}`.
- **A2** (BOUND-03) -- the still-declared control plugin is **not** stamped, proving the reason tracks the entry rather than the read.
- **A3** (INFO-09..11) -- `info` renders from the installation record instead of `(failed)`, and reconstructs the component inventory across all six kinds.
- **A4** (INFO-12) -- `info --fetch` emits the skip note instead of reaching the network.
- **A5** (LIFE-05) -- `update` renders `(skipped) {not in manifest}`.
- **A6** (LIFE-04) -- `uninstall` succeeds, removes the staged artifacts from disk, and drops the record.

**Flow B -- disabled partial.** The fixture installs partially (`compatibility.installable: false`), which is the exact record shape the disabled-state repair was about.

- **B1** (ENBL-05/06) -- `disable` succeeds on a partially installed plugin.
- **B2** (ENBL-06) -- `list` and `info` both render it as `(disabled)`, not as installed.
- **B3** (ENBL-07) -- a second `disable` is idempotent.

### What it routes to `human_needed` (exit non-zero)

**Flow C -- live `pi` host smoke.** Flows A and B drive the extension in-process against real disk, which is where every surface above lives. Flow C adds the one thing in-process cannot establish: that a real host imports the extension and runs its session lifecycle with no extension error escaping the guards NFR-2 places around `resources_discover` and `session_start`. A completed turn is what makes that observable, so the sandbox needs a configured provider; without one `pi` prints `No API key found` and tears down first. The harness prints the proven halves and exits non-zero rather than reading that quiet exit as a pass.

Do **not** substitute an on-disk self-heal probe for the provider. `planReconcile` diffs the declared config against the installation records, not the records against staged artifacts, so an externally deleted artifact is not something reconcile is meant to restore -- a probe built on that assumption reports a false defect.

### Observed result (2026-08-11, pi 0.84.0)

```text
Flow A: A0 baseline, A1, A2, A3, A4, A5, A6 -- all PASS
Flow B: B0 partial-install shape, B1, B2 (list + info), B3 -- all PASS
Flow C: -> human_needed (no configured provider in the sandbox)
exit 1
```

Flows A and B are proven on the real extension against real disk. Flow C is the only residue.

## Engine `agent()` failure canary -- `workflow-agent-failure-canary.mjs`

Proves what the host workflow engine's `agent()` call actually does when the subagent fails (WEVID-01). The offline suites cannot establish this at all: the engine is deliberately in no dependency manifest (NFR-5, D-98-10), so nothing inside `npm run check` can import it, and driving the failure needs the real subagent runner the fixtures avoid. This is the first harness in the table above that drives the **engine** rather than a Pi session, which is why its "Needs live `pi`" answer is `no`.

### Prerequisites

| Requirement                                              | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A scratch install of `@quintinshaw/pi-dynamic-workflows` | `npm install --prefix /var/tmp/wf-engine @quintinshaw/pi-dynamic-workflows@3.13.1`, then point `PI_WORKFLOW_ENGINE_ROOT` at `/var/tmp/wf-engine/node_modules`. The version is pinned because `docs/workflows-compatibility.md` publishes this driver's result for engine 3.13.1; dropping the pin re-measures against whatever is current, which the PASS lines will then name. The prefix must live OUTSIDE this repository and the engine must never enter `package.json` or `package-lock.json` (NFR-5, D-98-10). Do not add `--ignore-scripts`: the engine's peer places a platform binary in a post-install step, so suppressing scripts breaks the import instead of hardening anything. |
| A disposable `PI_CODING_AGENT_DIR` sandbox               | Use `$(pwd)/tmp/pi-uat/wf-agent`. The harness refuses any directory outside `tmp/pi-uat` before it creates anything and before it imports the engine, because the engine writes into whatever agent-state directory it is handed. Both sides of that comparison are resolved first, so a `..` segment does not walk out of the sandbox and a sibling such as `tmp/pi-uat-backup` does not pass as a child.                                                                                                                                                                                                                                                                                     |
| Provider credentials **unreachable** from that sandbox   | This inverts the usual precondition, and saying so outright is the point. The failure inducer is an ABSENCE: with no API key reachable, the real subagent runner throws, and that throw is the thing being measured. A machine whose sandbox can reach a provider measures nothing at all.                                                                                                                                                                                                                                                                                                                                                                                                     |

The private prefix of `scripts/pi.sh` cannot replace this scratch install. The script installs the engine without its peer dependencies, because Pi supplies those to the extensions that it loads. This driver imports the engine outside Pi, so the peer dependencies must be installed.

### Run

```bash
mkdir -p /var/tmp/wf-engine tmp/pi-uat/wf-agent
npm install --prefix /var/tmp/wf-engine @quintinshaw/pi-dynamic-workflows@3.13.1
PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/wf-agent \
PI_WORKFLOW_ENGINE_ROOT=/var/tmp/wf-engine/node_modules \
  node test/live-uat/workflow-agent-failure-canary.mjs
rm -rf /var/tmp/wf-engine tmp/pi-uat/wf-agent
```

The harness reads the engine version out of the engine's own manifest and prints it in every PASS line, so a transcript dates itself. It creates its own empty child directory beneath the sandbox root and removes it in a `finally`, so a failed assertion still cleans up.

### What it asserts (exit 0 conditions)

- **A0 -- the measurement precondition.** The induced failure actually happened, read off the run's own logs, asserted BEFORE any verdict. Without it a machine with reachable credentials exits 0 having proved nothing (D-117-05).
- **A1 -- the measurement** (WEVID-01, D-117-04). A recoverable `agent()` failure resolves to `null`. It asserts the OBSERVABLE a script author experiences, never which internal branch ran; an assertion on the branch would only restate a source read.
- **A2 -- the differential control**, always on and never behind a flag. The same call one option apart, with a model specification that resolves to nothing, REJECTS with `MODEL_NOT_FOUND`. Two assertions in one run that disagree by design are what prove the harness discriminates rather than reporting whatever it sees. This is the only assertion here that names an error code.
- **A3 -- the upstream fan-out pattern, end to end.** Three failing calls through the engine's own pipeline helper return three rows, none of which survives `.filter(Boolean)`, and the run completes. That it completes at all is part of the observation.

### What it routes to `human_needed` (exit non-zero)

- **No engine.** `PI_WORKFLOW_ENGINE_ROOT` unset, or the engine's manifest unreadable beneath it. Prints `LIVE ENGINE REQUIRED` with the scratch-install route.
- **A non-sandbox agent directory.** Refused before anything is created and before the engine is imported. The check resolves the supplied path and requires it to be `tmp/pi-uat` itself or a child of it, so a traversal segment is refused rather than followed.
- **A call whose failure was not observed.** Prints `NOTHING WAS MEASURED`, which is what the missing marker actually supports: no log line named it. The message then branches on the logs, because they discriminate. No logs at all is the shape a _successful_ call produces, so the sandbox most likely reached a provider. Logs that name something else say the engine ran and used different words -- check its error vocabulary before concluding anything about the machine. Either way no verdict about the engine can be read from that run, and neither reading is an engine regression.

### The negative control

`--invert` flips A1's expectation and nothing else, so a green run means something:

```bash
PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/wf-agent \
PI_WORKFLOW_ENGINE_ROOT=/var/tmp/wf-engine/node_modules \
  node test/live-uat/workflow-agent-failure-canary.mjs --invert
```

Expect exit 1 naming A1. A0 still PASSES on that run, which is exactly the discrimination the control is for: the failure was induced, and only the verdict disagreed.

### Not here, deliberately

The storage assertions (`W0`-`W5`, the envelope listing and round trip) live in `workflow-storage-canary.mjs` below, not in this harness. This canary carries only the `agent()` assertions WEVID-01 names.

### Observed result (2026-10-02, engine 3.13.1, pi 1.0.0)

The scratch prefix held engine 3.13.1, and its `@earendil-works/pi-coding-agent` peer resolved to 1.0.0. The run used `TMPDIR=/var/tmp/mcp4-uat`. The canary's output, verbatim, with the exit status appended by the shell:

```text
[wf-agent-canary] engine 3.13.1
[wf-agent-canary] PASS: A0: the agent call failed as induced, so this run measured something (engine 3.13.1)
[wf-agent-canary] PASS: A1: a recoverable agent() failure resolves to null (engine 3.13.1)
[wf-agent-canary] PASS: A2: a non-recoverable agent() failure rejects MODEL_NOT_FOUND (engine 3.13.1)
[wf-agent-canary] PASS: A3: three fanned-out failures return 3 rows, 0 survive the truthiness filter, and the run completes (engine 3.13.1)
EXIT=0
```

All four assertions are proven against a real engine in a credential-free sandbox: at 3.10.1 on 2026-09-09, at 3.13.0 on 2026-09-21, and at 3.13.1 on 2026-10-02, with the same lines apart from the version. The `--invert` control ran at 3.13.1 on the same prefix. It failed at A1 and exited 1, after A0 passed:

```text
[wf-agent-canary] engine 3.13.1
[wf-agent-canary] PASS: A0: the agent call failed as induced, so this run measured something (engine 3.13.1)

[wf-agent-canary] FAILED:
AssertionError [ERR_ASSERTION]: A1: a recoverable agent() failure did not produce the expected observable at engine 3.13.1.
+ actual - expected

  {
+   isNull: true,
-   isNull: false,
    kind: 'resolved'
  }

    at main (file:///home/acolomba/src/pi-claude-marketplace-mcp-4/test/live-uat/workflow-agent-failure-canary.mjs:177:12)
    at async file:///home/acolomba/src/pi-claude-marketplace-mcp-4/test/live-uat/workflow-agent-failure-canary.mjs:240:3
EXIT=1
```

The planted A0 control (an empty log collection, the shape a successful call produces) ran at 3.10.1 and 3.13.0 and exited 1 with `NOTHING WAS MEASURED`. It was not repeated at 3.13.1.

## Engine storage canary -- `workflow-storage-canary.mjs`

Proves that the envelopes this extension writes are the envelopes the host workflow engine reads (WSTOR-01). The offline suites pin the bytes the bridge writes against a layout read out of the engine's source; this driver installs a workflow-bearing plugin through the extension's own `/claude:plugin` handler into a scratch sandbox, then reads it back through the **engine's** public entry -- `createWorkflowStorage`, `parseWorkflowScript`, `workflowUserSavedDir`, `workflowProjectPaths` -- resolved out of the same scratch install the agent-failure canary uses. A layout the engine moved shows up as a listing that comes back empty, which is exactly the failure nothing inside `npm run check` can see.

Nothing is run: no subagent starts, so no provider credentials are needed in either direction.

### Prerequisites

| Requirement                                              | Notes                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A scratch install of `@quintinshaw/pi-dynamic-workflows` | The same route as the agent-failure canary. Pin the version you mean to publish a grade for; the driver reads the version out of the engine's own manifest and prints it in every PASS line. Keep the prefix on a real filesystem -- a tmpfs `/tmp` that is out of inodes fails the install with `ENOSPC`.        |
| A disposable `PI_CODING_AGENT_DIR` sandbox               | Use `$(pwd)/tmp/pi-uat/wf-store`. The driver refuses any directory outside `tmp/pi-uat` before it creates anything. It then points `HOME` and `PI_CODING_AGENT_DIR` at fresh children of this directory before either side is imported, because both the bridge and the engine derive the storage root from them. |

### Run

```bash
mkdir -p /var/tmp/wf-engine tmp/pi-uat/wf-store
npm install --prefix /var/tmp/wf-engine @quintinshaw/pi-dynamic-workflows@3.15.0
PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/wf-store \
PI_WORKFLOW_ENGINE_ROOT=/var/tmp/wf-engine/node_modules \
  node test/live-uat/workflow-storage-canary.mjs
PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/wf-store \
PI_WORKFLOW_ENGINE_ROOT=/var/tmp/wf-engine/node_modules \
  node test/live-uat/workflow-storage-canary.mjs --home-default
rm -rf /var/tmp/wf-engine tmp/pi-uat/wf-store
```

The fixture is one plugin with four scripts: two the engine loads (one with a `meta.name` that repeats the plugin prefix, so the envelope name is the elided form while the script keeps the full one), and two it refuses at first run (no `meta.description`; a statement before the `meta` export). Both scopes are driven in turn, and the plugin is always uninstalled and the marketplace removed afterward.

The first run roots storage under `PI_CODING_AGENT_DIR`, which the driver points at a child of the sandbox. The second run, with `--home-default`, clears that variable after the sandbox check, so both sides root storage under `HOME`. Engine releases before 3.14.0 ignore `PI_CODING_AGENT_DIR`, so against them only the second run passes W0.

### What it asserts (exit 0 conditions)

- **W0 -- the precondition.** The bridge's `workflowsSavedDir` equals the engine's `workflowUserSavedDir()` and `workflowProjectPaths(cwd).savedDir` under the same `HOME` and `PI_CODING_AGENT_DIR`. Without it, an empty listing in W1 would be a root mismatch rather than the engine moving its storage.
- **W1** -- the engine's own `list()` reports every admitted script under its generated name, in the tier the scope maps to (`user` or `project`), read off the row's `source` field rather than inferred from a path.
- **W2** -- `load(name)` round-trips every envelope, and the script bytes are the plugin's source bytes, unchanged. This is the verbatim promise measured on the engine's side.
- **W3** -- the engine's `parseWorkflowScript` admits the two loadable scripts and refuses the other two with the messages its checks 9 and 3 raise.
- **W4** -- the install output named check 9 and check 3 for those same two files, so the admit-versus-run divergence is paired on both sides from one run.
- **W5** -- after `uninstall`, the engine's listing is empty.

### What it routes to `human_needed` (exit non-zero)

- **No engine.** `PI_WORKFLOW_ENGINE_ROOT` unset, or the engine's manifest unreadable beneath it. Prints `LIVE ENGINE REQUIRED`.
- **A non-sandbox agent directory.** Refused on the resolved path before anything is created, because `HOME` and `PI_CODING_AGENT_DIR` are about to be rewritten to children of it.

### The negative control

`--invert` flips W2's byte-identity expectation and nothing else:

```bash
PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/wf-store \
PI_WORKFLOW_ENGINE_ROOT=/var/tmp/wf-engine/node_modules \
  node test/live-uat/workflow-storage-canary.mjs --invert
```

Expect exit 1 naming `[user] W2`, after W0 and `[user] W1` have passed.

### Observed result (2026-10-06, engine 3.14.0)

```text
[wf-storage-canary] engine 3.14.0, storage root from PI_CODING_AGENT_DIR
[wf-storage-canary] PASS: W0: the bridge and the engine derive the same saved directories for both scopes from PI_CODING_AGENT_DIR (engine 3.14.0)
[wf-storage-canary] PASS: [user] W1: the engine lists all 4 envelopes in its user tier (engine 3.14.0)
[wf-storage-canary] PASS: [user] W2: load() returns every envelope with byte-identical script source (engine 3.14.0)
[wf-storage-canary] PASS: [user] W3: the engine's parser admits 2 scripts and refuses 2 at the checks the install warned about (engine 3.14.0)
[wf-storage-canary] PASS: [user] W4: the install named check 9 and check 3 for the scripts the engine refuses at them (engine 3.14.0)
[wf-storage-canary] PASS: [user] W5: uninstall leaves the engine's listing empty (engine 3.14.0)
[wf-storage-canary] PASS: [project] W1: the engine lists all 4 envelopes in its project tier (engine 3.14.0)
[wf-storage-canary] PASS: [project] W2: load() returns every envelope with byte-identical script source (engine 3.14.0)
[wf-storage-canary] PASS: [project] W3: the engine's parser admits 2 scripts and refuses 2 at the checks the install warned about (engine 3.14.0)
[wf-storage-canary] PASS: [project] W4: the install named check 9 and check 3 for the scripts the engine refuses at them (engine 3.14.0)
[wf-storage-canary] PASS: [project] W5: uninstall leaves the engine's listing empty (engine 3.14.0)
[wf-storage-canary] all assertions proven; exit 0
```

The `--home-default` run printed the same lines with `from HOME` in place of `from PI_CODING_AGENT_DIR`, and it exited 0. Three controls exited 1:

- `--invert` failed at `[user] W2`.
- Against engine 3.14.0, the bridge from before it followed `PI_CODING_AGENT_DIR` failed W0. It rooted storage under `HOME`, and the engine rooted it under the agent directory.
- Against engine 3.13.0, the run without `--home-default` failed W0, because that release ignores `PI_CODING_AGENT_DIR`. The `--home-default` run against 3.13.0 passed.

The sandbox was empty afterward.

### Observed result (2026-10-02, engine 3.13.1, pi 1.0.0)

The same scratch prefix as the agent-failure canary: engine 3.13.1, with its `@earendil-works/pi-coding-agent` peer at 1.0.0. The run used `TMPDIR=/var/tmp/mcp4-uat`. The canary's output, verbatim, with the exit status appended by the shell:

```text
[wf-storage-canary] engine 3.13.1
[wf-storage-canary] PASS: W0: the bridge and the engine derive the same saved directories for both scopes (engine 3.13.1)
[wf-storage-canary] PASS: [user] W1: the engine lists all 4 envelopes in its user tier (engine 3.13.1)
[wf-storage-canary] PASS: [user] W2: load() returns every envelope with byte-identical script source (engine 3.13.1)
[wf-storage-canary] PASS: [user] W3: the engine's parser admits 2 scripts and refuses 2 at the checks the install warned about (engine 3.13.1)
[wf-storage-canary] PASS: [user] W4: the install named check 9 and check 3 for the scripts the engine refuses at them (engine 3.13.1)
[wf-storage-canary] PASS: [user] W5: uninstall leaves the engine's listing empty (engine 3.13.1)
[wf-storage-canary] PASS: [project] W1: the engine lists all 4 envelopes in its project tier (engine 3.13.1)
[wf-storage-canary] PASS: [project] W2: load() returns every envelope with byte-identical script source (engine 3.13.1)
[wf-storage-canary] PASS: [project] W3: the engine's parser admits 2 scripts and refuses 2 at the checks the install warned about (engine 3.13.1)
[wf-storage-canary] PASS: [project] W4: the install named check 9 and check 3 for the scripts the engine refuses at them (engine 3.13.1)
[wf-storage-canary] PASS: [project] W5: uninstall leaves the engine's listing empty (engine 3.13.1)
[wf-storage-canary] all assertions proven; exit 0
EXIT=0
```

Two controls ran at 3.13.1 and exited 1. `--invert` failed at `[user] W2`, after W0 and `[user] W1` passed:

```text
[wf-storage-canary] engine 3.13.1
[wf-storage-canary] PASS: W0: the bridge and the engine derive the same saved directories for both scopes (engine 3.13.1)
[wf-storage-canary] PASS: [user] W1: the engine lists all 4 envelopes in its user tier (engine 3.13.1)

[wf-storage-canary] FAIL: [user] W2: the script bytes the engine loads for acme:audit are not the plugin's source bytes at engine 3.13.1.

true !== false

EXIT=1
```

With `PI_WORKFLOW_ENGINE_ROOT` unset, the canary routed to `LIVE ENGINE REQUIRED`:

```text

[wf-storage-canary] LIVE ENGINE REQUIRED: PI_WORKFLOW_ENGINE_ROOT is unset.
  It must name the node_modules of a scratch install of the engine.

See test/live-uat/README.md for the scratch-install route.
EXIT=1
```

The third control, a `PI_CODING_AGENT_DIR` outside the sandbox, ran at 3.13.0 and routed to `LIVE ENGINE REQUIRED`. It was not repeated at 3.13.1. The sandbox was empty after the 3.13.1 runs.

## Search timing -- `search-timing.mjs`

Times `/claude:plugin search` and `/claude:plugin list` on one marketplace of 5,000 plugins in the user scope (SPD-02). The script builds the catalog from a fixed word list with a fixed seed, so every run builds the same catalog. Each plugin is a real directory with a `plugin.json` and one skill. Only `plugin.json` has the display name, so the first search after a catalog change reads every plugin. The words `quartz relay` are in the descriptions of exactly 5 plugins, and 10 plugins are installed.

The script puts the catalog into a local git repository in its sandbox, and the marketplace is a clone of that repository. `search` and `list` do not use the status cache for a marketplace from a local folder (D-PS-15), so only a clone shows what the cache gives. `marketplace add` refuses a `file://` address, so the script declares the marketplace in `claude-plugins.json` and runs `apply`. `git` must be on the `PATH`. The script uses no network.

The script loads the extension in Node and calls the registered `/claude:plugin` handler, so it needs no live `pi` and no provider credentials. `npm run check` does not run it, because the times depend on the machine.

### Run

From the repository root:

```bash
rm -rf tmp/pi-uat/search-timing && mkdir -p tmp/pi-uat/search-timing/agent && PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/search-timing/agent node test/live-uat/search-timing.mjs
rm -rf tmp/pi-uat/search-timing
```

### The sandbox

The script refuses to start, and writes nothing, unless all of these are true:

- `PI_CODING_AGENT_DIR` is an absolute path that resolves to `<repo>/tmp/pi-uat/search-timing/agent`.
- That directory exists, is not a symbolic link, and is empty.
- `<repo>/tmp/pi-uat/search-timing/work` does not exist.

The check compares the paths as text and does not test `tmp`, `tmp/pi-uat`, or `tmp/pi-uat/search-timing` for a symbolic link. A link at one of them sends the writes of the script to its target, and the `rm -rf` of the run line follows a link at `tmp` or `tmp/pi-uat`. Do not run the script when one of the three is a link. Otherwise the script writes only under `<repo>/tmp/pi-uat/search-timing/`. It points `HOME` into its work directory, so it never touches the real `~/.pi/agent`.

### What it prints

The script times its commands in four states:

- `empty`: one search before anything is cached.
- `later`: the cache is current. The script runs one `list` to fill the cache, then runs each command 20 times.
- `first`: the first search of a session. Each of 20 child processes loads the extension and times one search.
- `changed`: the first search after the catalog changes, so no cached answer serves. Before each run, the catalog in the clone switches to the other of two variants.

One timed run starts just before the call of the handler and ends when the answer of the command arrives. For each state and command, the table shows the number of runs, the median, the fastest, and the slowest run, and the budget for the median of each row that has one:

| State     | Command                           | Budget |
| --------- | --------------------------------- | ------ |
| `empty`   | `search e --available`            | none   |
| `later`   | `search quartz relay`             | 150 ms |
| `later`   | `search zzqxj`                    | 150 ms |
| `later`   | `search e`                        | 300 ms |
| `later`   | `search quartz relay --available` | 300 ms |
| `later`   | `search e --available`            | 150 ms |
| `later`   | `list`                            | none   |
| `first`   | `search quartz relay`             | none   |
| `changed` | `search quartz relay`             | none   |
| `changed` | `search e`                        | none   |

Above the table, the script prints the commit, the CPU, the memory, the operating system, and the Node version. Keep the printed output with the date of the run.

### What it routes to `human_needed` (exit non-zero)

- A refused sandbox or a failed command exits non-zero with its reason. So does a search that matches an unexpected number of plugins, and a `list` that does not show all 5,000 with a version.
- The script prints a number only when it measured it.
- The exit code is 1 when the median of any row with a budget is above its budget.

## Stop contract checks

The scripted Stop canary is gone. It asserted one `agent_settled` for each block, and a blocked `Stop` now continues the same run (D-PG5-01). Three scenarios of `features/hook/prompt-and-stop.feature` replace its scripted half on a real Pi, on each run of `npm run check`:

- "A run that a stop hook blocks twice settles once after one run start"
- "Eight consecutive Stop blocks continue before the ninth is overridden"
- "Reload starts a fresh Stop continuation count"

The real-plugin record and the human verification checklist below stay.

### Real-plugin run -- `ralph-loop@claude-plugins-official`

Observed 2026-07-31, pi 0.80.10, openai-codex provider, sandbox `tmp/pi-uat/agent`, project dir `tmp/work`. This record predates D-PG5-01, when each block started a new turn. Unlike a synthetic always-block hook, this run exercised the **unmodified upstream plugin** -- `stop-hook.sh` and `setup-ralph-loop.sh` byte-for-byte from `claude-plugins-official` -- installed through `/claude:plugin bootstrap` + `install ralph-loop@claude-plugins-official` + `/reload`, with the command registering as `/ralph-loop:ralph-loop`.

Task given (interactive session):

```text
/ralph-loop:ralph-loop Append one line "iteration done" to ralph-canary.txt (create it if missing). If the file now has 3 or more lines, output <promise>COUNTER COMPLETE</promise> and stop adding lines. --max-iterations 5 --completion-promise "COUNTER COMPLETE"
```

Observed sequence (summary from the session JSONL, not a verbatim transcript): the setup script activated the loop (iteration 1, max 5); turns 1 and 2 each appended a line and settled into a Stop block, each re-entering via a `claude-hook-stop-block` injected turn; turn 3 appended the third line and ended with `<promise>COUNTER COMPLETE</promise>` as its final text; on that settle the hook matched the promise, removed `.claude/ralph-loop.local.md`, and allowed the stop. Final state: `ralph-canary.txt` with exactly 3 lines, empty `.claude/`, 2 block re-entries total, no cap warning.

What this run proved:

- The upstream block-to-continue contract holds against the real script, including its state-file iteration bookkeeping (the `session_id` guard falls through because `CLAUDE_CODE_SESSION_ID` is unset under Pi, preserving legacy behavior).
- `transcript_path` (Pi's live session JSONL) is **parseable by the upstream extractor**: the per-line `.message.content[]` shape with `"role":"assistant"` satisfies the script's `grep` + `jq` pipeline, so completion-promise detection terminates the loop exactly as on Claude Code -- the loop ended by promise, not by its `--max-iterations` fallback.
- Empty-text assistant lines (tool-call turns) are tolerated by the script's `last // ""` guard.

### Human verification checklist

A headless drive cannot show the cap-trip warning or the interrupt and queued-message timing below. These items require a **human at an interactive `pi` session**. Each item below is an explicit `human_needed` verification: record the observed result against the expected result; a mismatch is a STOP-01 / STOP-07 regression. The scenarios above prove items 3 and 4 on each run of the check.

**Interactive setup** (shared by all items):

```bash
export PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/agent
export PI_CLAUDE_MARKETPLACE_DEBUG=1   # emit [hooks] dispatch logs on stderr
pi_cli=$(node --input-type=module -e 'import { pathToFileURL } from "node:url"; const { resolvePiRuntime } = await import(pathToFileURL(process.argv[1]).href); process.stdout.write(resolvePiRuntime(process.cwd()).cliPath);' ./features/lib/pi-runtime.ts)
node "$pi_cli" --no-extensions \
   --extension "$(pwd)/extensions/pi-claude-marketplace/index.ts" \
   --offline
```

Do NOT pass `--mode json` here: it is a non-interactive output mode (it prints the session header and exits on a TTY), so it cannot host these checklist items. Read the runtime evidence from the session JSONL (under `PI_CODING_AGENT_SESSION_DIR`, which records each assistant message's `stopReason`) and from the observing hook's `stdin.log`.

For items that need an installed Stop hook, install a Stop-only plugin whose hook logs its received stdin and echoes a decision. A minimal observing hook:

```bash
#!/usr/bin/env bash
# stop-observe.sh -- log stdin (carries stop_hook_active) then decide.
cat >> /tmp/stop-uat/stdin.log
echo >> /tmp/stop-uat/stdin.log
# For the always-block hook, uncomment the next line:
# printf '%s' '{"decision":"block","reason":"keep going"}'
```

#### Item 1 -- abort mid-tool-call does NOT fire Stop (STOP-01)

- **Repro:** In an interactive session, start a turn that calls a slow tool (e.g. ask the model to run `bash -c 'sleep 30'`). While the tool is running, interrupt the turn (the Pi interrupt key). Watch the session JSONL and the `[hooks]` debug log.
- **Expected:** the final assistant message carries `stopReason: "aborted"`; the settle gate maps `aborted` → **neither** Stop nor StopFailure, so **no** Stop/StopFailure hook fires (no `stop-observe.sh` invocation, no marker). Pi's provider contract says every interrupt path surfaces a final assistant message with `stopReason: "aborted"`.
- **Failure signature:** a Stop (or StopFailure) hook fires after an abort, OR the final message's `stopReason` is not `"aborted"` on some interrupt path (e.g. interrupting exactly at the tool-result boundary). Record which interrupt paths, if any, do not carry `"aborted"`.

#### Item 2 -- settle timing with queued user messages (STOP-01)

- **Repro:** Start a turn, then while it is still running submit a **second** user message so it queues. Let both drain. Count `agent_settled` events and Stop hook firings in the session JSONL / `[hooks]` log.
- **Expected:** upstream Claude fires `Stop` once per response. Pi reads a queued message before its `agent_before_settle` event, so the Stop hooks run once, after the queue fully drains, and Pi raises exactly **one** `agent_settled` for the whole drained sequence.
- **Failure signature:** the Stop hooks run mid-queue before the drain, or `agent_settled` fires more than once for a single logical completion. Document any per-response vs per-settle divergence from the upstream cadence.

#### Item 3 -- a continuation does NOT self-clear `stop_hook_active` (STOP-07)

- **Repro:** Install the always-block hook (the `stop-observe.sh` above with the `block` line uncommented, logging stdin). Send one prompt and let the block continue the run at least twice. Inspect `stop-observe.sh`'s `stdin.log`: read the `stop_hook_active` field of each consecutive Stop payload. Then submit a **genuine** new user prompt.
- **Expected:** the bridge's continuation is a hidden message (`customType: "claude-hook-stop-block"`, `display: false`) that it returns at Pi's `agent_before_settle` event. It does **not** pass through the `input` event, so `stop_hook_active` stays `true` across every consecutive continuation (the 2nd+ Stop payloads show `"stop_hook_active": true`). Only a typed prompt fires `input`, which clears the flag (the next Stop payload after it shows `"stop_hook_active": false`).
- **Failure signature:** the 2nd consecutive Stop payload shows `"stop_hook_active": false` (the continuation self-cleared the flag via a stray `input`), or a genuine user prompt fails to clear it.

#### Item 4 -- the override cap of eight continuations (STOP-07)

- **Repro:** Install the always-block hook. In an **interactive** session (a real TTY -- only an interactive session shows the cap-trip warning), send one prompt and let the always-block hook drive the continuation loop with no further input.
- **Expected:** the hook blocks and the run continues 8 times in a row; the **9th** block is overridden (no continuation), the run ends, and the warning surfaces **exactly once**: `Stop hook override cap reached.` followed by the detail naming the plugin (`… blocked 8 times in a row; the turn ended despite its active block.`). The marker/`stdin.log` shows exactly 9 hook runs, then the run goes idle (no livelock).
- **Failure signature:** the marker shows more than 9 hook runs (the cap did not bound the livelock -- a T-88-02 regression), the warning is missing or fires more than once, or the run never terminates.
