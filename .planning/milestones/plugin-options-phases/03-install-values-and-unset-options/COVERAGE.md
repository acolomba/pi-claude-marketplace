No external API integration: the phase saves, shows, and checks plugin options in files on this machine; it calls no new outside service.

The detector does not fire on the seven plans and the roadmap entry. If it fires after a later change, it fires on words such as "mcp". In the plans this word names pi-mcp-adapter and Pi's built-in MCP, which this extension already works with, and stub servers of the behavioral tests.

## Edge coverage (spec-less probe fallback)

Source: the deterministic edge probe over OPTCMD-01, OPTCMD-02, OPTCMD-04, OPTCMD-05, OPTREQ-01, OPTREQ-02, and OPTREQ-03. The phase has no SPEC, so `EDGE_ABSENT=1` and `PROHIB_ABSENT=1`. The probe reported 16 applicable items, 0 resolved, 16 unresolved. Each item has a truth in a plan's `must_haves.truths` or a flagged assumption in the part "Assumptions of this plan" of a plan. None is dropped.

| requirement | probe category | resolution | where |
| --- | --- | --- | --- |
| OPTCMD-01 | adjacency | truth: the value of a pair begins after its first `=`, the last pair of a key wins, and each pair is judged on its own (D-PO3-03) | 03-02 |
| OPTCMD-01 | empty | truth: `--config` with nothing after it is a usage error before any change, and a pair with an empty value is refused while the plugin installs (D-PO3-03) | 03-02 |
| OPTCMD-01 | ordering | truth: `--config` stands anywhere after `install`, and a result names the refused pairs in one fixed order (D-PO3-03); flagged assumption: `--config` directly before another flag is a usage error | 03-02 |
| OPTCMD-02 | unclassified | truth: an undeclared key or a refused value saves no value at all, the plugin is installed, and the result names each refused key with its reason (D-PO3-03) | 03-02 |
| OPTCMD-04 | adjacency | truth: a plugin in both scopes gives one list when both records declare the same options, and one list for each scope when they differ (D-PO3-05) | 03-04 |
| OPTCMD-04 | empty | truths: a plugin with no options gives the sentence that it has none, and a saved empty text shows as not set (D-PO3-05) | 03-04 |
| OPTCMD-04 | ordering | truth: the list has the order of the declaration (D-PO3-05) | 03-04 |
| OPTCMD-05 | adjacency | truth: completion leaves out each key that stands on the line already, compared letter for letter (D-PO3-07) | 03-06 |
| OPTCMD-05 | empty | truths: a plugin without options has no `options:` line, and completion offers only the plugins that declare options (D-PO3-06, D-PO3-07) | 03-05, 03-06 |
| OPTCMD-05 | ordering | truths: `info` and completion name the options in the order of the declaration (D-PO3-06, D-PO3-07) | 03-05, 03-06 |
| OPTREQ-01 | unclassified | truths: a plugin with a required option that has no value installs without `--partial`, and a plugin that is partial for another reason stays partial for that reason alone (D-PO3-01) | 03-01 |
| OPTREQ-02 | adjacency | truth: one option gives the singular and two give the plural, and the part in brackets stands there only when at least one of them is required (D-PO3-02) | 03-01 |
| OPTREQ-02 | empty | truth: a plugin without options, and one whose options all have a saved value that fits, get no line and no numbers; a saved empty text counts as not set (D-PO3-02) | 03-01 |
| OPTREQ-02 | ordering | truth: the two numbers do not depend on the order of the options, and the line stands after the rows and before the reload hint (D-PO3-02) | 03-01 |
| OPTREQ-03 | empty | truth: a saved empty text refuses no part, and each part gets the empty text (D-PO3-04) | 03-03 |
| OPTREQ-03 | encoding | truth: a key counts exactly as it is written, and a hook that names only the variable is refused by the name that the key gives in upper case (D-PO3-04) | 03-03 |

**Tally:** 16 applicable = 16 with truths, 1 of them with a flagged assumption beside the truth. 16 surfaced, 16 authored or flagged.

## Prohibitions (spec-less recall)

The kept prohibitions stand in each plan's `must_haves.prohibitions`, with no `check_*` field, so each is flagged as unverified until a person or the verifier judges it.

| requirement | prohibition | plan |
| --- | --- | --- |
| OPTREQ-01 | No command may write a plugin's record only because the read left the old kind out, and the generation of state.json must never change for it | 03-01 |
| OPTREQ-02 | The line about unset options must never raise the severity of a result or count as a failure | 03-01 |
| OPTREQ-02 | The line and its two numbers must never cover a dependency that the install brought in | 03-01 |
| OPTREQ-02 | The line must never show the value of an option, saved or declared | 03-01 |
| OPTCMD-01 | No text, JSON field, or debug line of an install may show the value of a typed pair or a saved value | 03-02 |
| OPTCMD-01 | An install that failed must never save an option value, except when it failed because the plugin is already installed | 03-02 |
| OPTCMD-01 | The lock of the install and the lock of the user scope must never be held at the same time | 03-02 |
| OPTCMD-02 | A refused pair must never leave another pair of the same command saved | 03-02 |
| OPTCMD-01 | No command but install may show, in a result or in a debug line, what the user typed after --config | 03-02 |
| OPTCMD-01 | update, reinstall, import, and the LLM tools must never take --config | 03-02 |
| OPTREQ-03 | A saved empty text must never refuse a hook, a server, a skill, or a command | 03-03 |
| OPTREQ-03 | No text may say that /claude:plugin configure saves a sensitive option or a key that the plugin does not declare | 03-03 |
| OPTREQ-03 | The text of a refusal must never hold the value of an option | 03-03 |
| OPTREQ-03 | A start of a skill or a command must never be refused for a sensitive option, because content never gets its value | 03-03 |
| OPTCMD-04 | The list and its JSON form must never hold a saved value or a default | 03-04 |
| OPTCMD-04 | The list must never take the state lock, write a file, or use the network | 03-04 |
| OPTCMD-04 | configure with a pair must never pass the scope roots check as a read | 03-04 |
| OPTCMD-05 | info and its JSON form must never hold a saved value or a default | 03-05 |
| OPTCMD-05 | Completion must never offer the key of a sensitive option, because configure refuses its value | 03-06 |
| OPTCMD-05 | A completion must never change the text that the user typed before the word under the cursor | 03-06 |

Plan 03-07 adds two prohibitions about its documents: they promise no behavior that no scenario, test, or line of code shows, and they present no unverified point of the evidence as Claude Code's behavior.
