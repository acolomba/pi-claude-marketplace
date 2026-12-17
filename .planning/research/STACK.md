# Stack Research

**Milestone:** scope-isolation
**Researched:** 2026-12-17
**Confidence:** MEDIUM. The Linux probes confirm the documented behavior on
this checkout. Windows, macOS and network filesystems remain untested.

## Recommended Stack

Keep the current dependencies and runtime floors in [package.json](../../package.json).

| Component | Version | Use |
| --- | --- | --- |
| Node.js | `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`, tested on 26.15.0 | Use `node:fs/promises` for directory identity and `node:path` for missing path components. |
| Pi coding agent | Floor and installed version 1.9.1 | Call `getAgentDir()` when resolving locations. Pi can set `PI_CODING_AGENT_DIR` via `--agent-dir` after modules load. |
| proper-lockfile | 4.1.2 installed | Keep the existing per-scope lock for writes. A lock serializes access but cannot identify which scope owns the data. |
| pi-dynamic-workflows | Optional peer floor 3.15.0 | Preserve the engine's discovery paths. Compare the saved directories separately from the scope roots. |

## Directory identity

1. Start with the paths from `locationsFor`. Compare equality, since the
   default user root sits *inside* the project root at home. A prefix test
   would treat those independent roots as identical.
2. For existing directories, `realpath()` resolves symlinks. Distinct canonical
   paths can still reach one directory through bind mounts. On filesystems
   with stable identifiers, compare both `dev` and `ino` from
   `stat(path, { bigint: true })` to detect these cases without rounding.
   Avoid assuming that every filesystem supplies meaningful identifiers.
3. For a missing leaf, walk up to the nearest existing directory and resolve
   it. Compare the ancestor and the still-missing components. This works
   before a first install and keeps read-only commands free of writes.
   Use `lstat()` to distinguish a dangling link from an absent component.
   Treat unresolved links, access errors and loops as uncertain. Discuss
   the response with the operator before choosing a policy.
4. A check is a snapshot. Recheck before destructive work and keep existing
   containment checks. Neither canonical paths nor a second check prevent
   another process from replacing a directory between check and use.

## Probe results and tradeoffs

In a temporary Linux directory, `q` linked to `p`. Before creation, both
`p/.pi` and `q/.pi` returned `ENOENT` from `realpath()`, as did a symlink
pointing at the missing leaf. Only the dangling link had an `lstat()` entry.
After creation all three paths shared the same canonical path, device and inode.

With the extension's explicit lock path and `realpath: false`, locking through
`q/.pi` while holding the lock through `p/.pi` returned `ELOCKED`. Changing
that flag alone would leave sequential cross-scope changes possible. At home
the separate locks also leave the common workflow path outside mutual exclusion.

## Sources

- [Node filesystem API](https://nodejs.org/docs/latest-v22.x/api/fs.html#fsrealpathpath-options-callback) and [file identifiers](https://nodejs.org/docs/latest-v22.x/api/fs.html#statsdev).
- [proper-lockfile options](https://github.com/moxystudio/node-proper-lockfile#lockfile-options) and [the extension's lock](../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts#L204).
- Pi 1.9.1 `dist/config.js:514-523`, [scope paths](../../extensions/pi-claude-marketplace/persistence/locations.ts#L228) and [workflow home](../../extensions/pi-claude-marketplace/platform/workflow-home.ts#L34).
