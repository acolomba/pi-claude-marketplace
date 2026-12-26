No external API integration: the phase hands saved option values to the existing hooks and MCP bridges and tests them with local stubs; it adds no service, SDK, or network call.

The detector fired on the word "connects" beside "mcp" and "OAuth". In the plans these words name pi-mcp-adapter, which this extension already writes entries for, and the `auth` field that the bridge already writes (D-08-04).

## Edge coverage (spec-less probe fallback)

Source: the deterministic edge probe over OPTST-01, OPTST-03, OPTST-05, OPTUSE-01, OPTUSE-04, and OPTCMD-03. The phase has no SPEC, so `EDGE_ABSENT=1` and `PROHIB_ABSENT=1`. The probe reported 13 applicable items, 0 resolved, 13 unresolved, 2 of them unclassified. Each item has a truth in a plan's `must_haves.truths` or a flagged assumption in the part "Assumptions of this plan" of a plan. None is dropped.

| requirement | probe category | resolution | where |
| --- | --- | --- | --- |
| OPTST-01 | adjacency | truth: keys and plugin ids are compared as written, so `ab` and `AB` are two options; when both give one hook variable, the later saved key gives its value (D-PO1-02, D-PO1-04) | 01-01, 01-03 |
| OPTST-01 | empty | truth: with no file, no `pluginConfigs`, no entry, or no `options`, nothing is saved, each option keeps its default, and no message appears (D-PO1-01) | 01-01 |
| OPTST-01 | ordering | truth: the defaults come first, then the saved keys in the order of the file (D-PO1-02) | 01-01, 01-03 |
| OPTST-03 | concurrency | truth: the check and the write run under the user scope's lock, also for a project plugin; a held lock gives `{lock held}` and changes nothing (D-PO1-07) | 01-04 |
| OPTST-05 | empty | truth: a saved `null` never fits; an empty list fits a `multiple` option; an empty text fits a string, a directory, and a file only (D-PO1-02) | 01-01 |
| OPTST-05 | encoding | flagged assumption: the length limit counts UTF-16 code units, and texts are compared with no Unicode normalization | 01-01 |
| OPTST-05 | idempotency | truths: two resolutions give equal results; the same `configure` call twice gives the same file; a load that changes no held-back state writes no file; an entry after a load has the bytes of a fresh install (D-PO1-03, D-PO1-05, D-PO1-07) | 01-01, 01-05, 01-08, 01-10 |
| OPTST-05 | concurrency | truth: while another Pi process holds the lock of a scope, a start or an end of a session skips that scope, and the next load repairs it (D-PO1-06) | 01-09 |
| OPTUSE-01 | unclassified | flagged assumption: "a plugin's hooks" are its command hooks, the only hooks that get plugin options today | 01-01 |
| OPTUSE-04 | unclassified | flagged assumption: a server gets a changed value at the latest at the next `/reload`; a server that has not started yet can get it earlier | 01-06 |
| OPTCMD-03 | adjacency | truth: of two pairs with one key the last one counts and each is checked; the limits `min` and `max` belong to the range (D-PO1-02) | 01-04 |
| OPTCMD-03 | empty | truth: `KEY=` is refused with the way to remove a saved value, and a call with no pair is a usage error (D-PO1-02, D-PO1-07) | 01-04 |
| OPTCMD-03 | ordering | truth: undeclared keys come first, then each refused value in the order typed, each on its own cause line (D-PO1-07) | 01-04 |

**Tally:** 13 applicable = 10 with truths + 3 flagged assumptions, 2 of them the unclassified rows. 13 surfaced, 13 authored or flagged.

## Prohibitions (spec-less recall)

The kept prohibitions stand in each plan's `must_haves.prohibitions`, with no `check_*` field, so each is flagged as unverified until a person or the verifier judges it.

| requirement | prohibition | plan |
| --- | --- | --- |
| OPTST-05 | A refused saved value must never be replaced by the option's default without a word | 01-01 |
| OPTST-03 | The files of a project must never supply the value of an option | 01-01 |
| OPTST-05 | The row of an invalid config file must never quote a part of the file | 01-02 |
| OPTUSE-01 | A hook must never run with an empty value in place of a refused one, as long as its own command line names the option | 01-03 |
| OPTCMD-03 | `configure` must never save a part of the typed pairs | 01-04 |
| OPTCMD-03 | No text on the screen, in the session file, or in the debug log may hold an option value that the user typed or saved | 01-04 |
| OPTST-05 | `configure` must never replace or drop a text of the user's file that it cannot read | 01-05 |
| OPTUSE-04 | A saved value must never let a plugin's MCP server read a withheld credential or the option of another plugin | 01-06 |
| OPTST-05 | A plugin whose saved value is refused must never look healthy in the output of a load, `list`, or `info` | 01-07 |
| OPTUSE-04 | The start and the load must never enable a server that the user disabled, and they must never add an entry to `mcp-adapter.json` | 01-08 |
| OPTCMD-03 | A failure after the value is saved must never turn the result of `configure` into `failed` | 01-09 |
| OPTST-03 | An untrusted project must never set a variable of Pi's process or change its `mcp-adapter.json` at a session point | 01-09 |
| OPTUSE-04 | A sync must never change, remove, or put back a field of an entry that the user set or removed, unless an option value made the change due | 01-10 |
| OPTUSE-01 | No text about a hook that cannot start may hold an option value that the user saved | 01-12 |

Plan 01-11 adds two prohibitions about its documents: they promise no behavior that no scenario, test, or line of code shows, and they present no unverified point of the evidence as Claude Code's behavior.
