No external API integration: the phase reads and writes one local JSON file and changes texts; it calls no network service and adds no SDK.

The detector does not fire on the nine plans and the roadmap entry. If it fires after a later change, it fires on words such as "mcp". In the plans this word names pi-mcp-adapter and Pi's built-in MCP, which this extension already works with, and stub servers of the behavioral tests.

## Edge coverage (spec-less probe fallback)

Source: the deterministic edge probe over OPTST-02, OPTST-04, OPTCMD-06, OPTLIFE-01, and OPTLIFE-02. The phase has no SPEC, so `EDGE_ABSENT=1` and `PROHIB_ABSENT=1`. The probe reported 6 applicable items, 0 resolved, 6 unresolved. Three of them are unclassified, so the planner judged them by hand. Each item has a truth in a plan's `must_haves.truths`. None is dropped.

| requirement | probe category | resolution | where |
| --- | --- | --- | --- |
| OPTST-02 | concurrency | truths: a save holds the lock of the user scope from the read of both files to its last write, and a second save at the same time is refused and writes nothing; a reader sees the old file or the new one whole; a save that stopped between its two writes says which values are saved, and the same command completes it (D-PO4-01, D-PO4-03) | 04-06, 04-07 |
| OPTST-04 | unclassified | truths: a secret reaches hooks only. Skills, commands, and agents show the fixed text, a server that names one is held back, and no process variable, reason, row, list, note, debug line, session entry, or other file holds one (D-PO4-04, D-PO4-05) | 04-01, 04-03, 04-05, 04-07, 04-08 |
| OPTCMD-06 | unclassified | truths: `configure` and `install --config` save a sensitive option in the secrets file, no result repeats it, and Tab offers its key and nothing after the equals sign (D-PO4-03, D-PO4-05). Spike 029 measured the condition of the requirement: Pi keeps a typed command line in memory only | 04-07, 04-08 |
| OPTLIFE-01 | unclassified | truths: the last uninstall, a prune, and `marketplace remove` delete the plugin's entry in both files. The entries stay while the other scope records or declares the plugin, and while a file of the other scope cannot be read (D-PO4-06) | 04-02, 04-04, 04-06 |
| OPTLIFE-02 | idempotency | truth: a command that keeps the values can run twice, and the secrets file has the same bytes afterwards (D-PO4-07) | 04-06 |
| OPTLIFE-02 | concurrency | truth: only a save and a deletion of options write the secrets file, so a command that keeps the secrets cannot lose one that another Pi saves at the same time (D-PO4-07) | 04-06 |

**Tally:** 6 applicable = 6 with truths. 6 surfaced, 6 authored.

## Prohibitions (spec-less recall)

The kept prohibitions stand in each plan's `must_haves.prohibitions`, with no `check_*` field, so each is flagged as unverified until a person or the verifier judges it.

| requirement | prohibition | plan |
| --- | --- | --- |
| OPTST-04 | No process variable of this extension and no entry of mcp-adapter.json may ever hold a saved value of a sensitive option | 04-01 |
| OPTLIFE-01 | The deletion must never take away saved options that another installation, recorded or declared, can still use, nor options of a plugin that the command did not remove | 04-02 |
| OPTLIFE-01 | No text about a deletion may hold an option value or an option key | 04-02 |
| OPTST-04 | No reason, error, cause, or debug line about the secrets file may hold any of its text or the message of the JSON parser | 04-03 |
| OPTST-02 | No file of a project may ever give, change, or hide a secret | 04-03 |
| OPTLIFE-01 | A removal must never delete the saved options of a plugin that it neither uninstalled nor took out of the scope's config | 04-04 |
| OPTST-04 | No text about a fault of the secrets file may hold a value from it, a piece of its text, or the message of the JSON parser | 04-05 |
| OPTST-02 | A secrets file that cannot be read must never be replaced, and no write may change or drop a secret of another plugin or another member of the file | 04-06 |
| OPTLIFE-02 | No command but a save, an uninstall, a prune, and marketplace remove may change the secrets file | 04-06 |
| OPTCMD-06 | A typed secret must never reach claude-plugins.json, a result, a notice, an error, a debug line, or any file but the user's claude-plugins.secrets.json | 04-07 |
| OPTCMD-06 | No text of the extension may tell a user to write a secret into claude-plugins.json | 04-08 |

Plan 04-09 adds four prohibitions about its texts. No document shows a secret on a command line without saying where that line can stay, and none promises a behavior that no scenario, test, or line of code shows. No document presents an unverified point of the evidence as Claude Code's behavior, and the containment rule names no root that is wider than the one new file.

## Upstream evidence

This phase relies on the reading of Claude Code 2.1.358 from 2026-12-26 (`../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`, `docs/research/claude-plugin-options.md`). It was one day old when the plans were written, so no task reads the program again.
