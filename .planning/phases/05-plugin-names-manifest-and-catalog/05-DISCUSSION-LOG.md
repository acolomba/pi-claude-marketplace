# Phase 5: Plugin Names, Manifest, and Catalog - Discussion Log

> For people only. Planning reads 05-CONTEXT.md.

**Date:** 2026-12-27
**Mode:** autonomous. The maintainer asked for no discussion, so each question got the recommended answer. The default is what Claude Code does.

| Question | Options | Taken |
| --- | --- | --- |
| Do the components carry the name of `plugin.json`? | Yes, as Claude Code; keep the name of the entry with a decision ID | Yes |
| How does an installed plugin get the new names? | `update`; only `reinstall`; at the first load | `update`, and every command that writes the files again |
| Do the old names keep working for a while? | No; an alias for one release | No |
| Which manifest names are refused? | Those that Claude Code refuses, and path separators; the documented rule in full | Those that Claude Code refuses, and path separators |
| Which plugin runs its hooks when two share a name? | User scope first, then the older install; the newest; both | User scope first, then the older install |
| Which version does the extension name for `engines`? | The release that the ledger was read against; none, with a note only | The release of the ledger, 2.1.358 |
| Is there a way to install a plugin that does not fit? | No, as Claude Code; `--partial` | No |
| What becomes of an installed plugin that does not fit any more? | It keeps running and `info` says so; it stops | It keeps running |
| How does the extension remember an optional dependency that the user removed? | `enabled: false` in the config; a list in `state.json`; not at all | `enabled: false` in the config |
| Is a catalog with no `owner` refused? | Yes, as Claude Code; accept it and say so | Yes |
| What becomes of a bad entry? | It stays in the list as unavailable; it is left out | It stays, as in Claude Code |
| Which command moves a renamed plugin? | `apply`; `marketplace update`; a load | `apply`, and a load lists the change |
| What becomes of the data of a renamed or dropped plugin? | It stays; it moves; it goes | It stays |
| What about `binaries`? | Not applicable; declined; build a download | Not applicable |
