No external API integration: the phase changes how saved option values reach skills, commands, and agent files; it calls no new outside service.

If the detector fires, it fires on words such as "subagents", "mcp", and "request". In the plans these words name pi-subagents and pi-mcp-adapter, which this extension already works with, and a drafted text for the maintainers of pi-subagents that nobody sends in this phase.

## Edge coverage (spec-less probe fallback)

Source: the deterministic edge probe over OPTUSE-02, OPTUSE-03, and OPTUSE-05. The phase has no SPEC, so `EDGE_ABSENT=1` and `PROHIB_ABSENT=1`. The probe reported 7 applicable items, 0 resolved, 7 unresolved. Each item has a truth in a plan's `must_haves.truths` or a flagged assumption in the part "Assumptions of this plan" of a plan. None is dropped.

| requirement | probe category | resolution | where |
| --- | --- | --- | --- |
| OPTUSE-02 | empty | truth: a saved empty text gives an empty text, also over a default; an option with no value and no default, and a plugin with no `userConfig`, keep the reference as written (D-PO2-01) | 02-01 |
| OPTUSE-02 | encoding | truth: the key in a reference is compared with the declared and the saved keys as they are written, with no change of letter case (D-PO2-01); flagged assumption: the size limit of a text counts UTF-16 code units | 02-01 |
| OPTUSE-03 | empty | truth: an empty value leaves no token, no blank, and no file mention in the text (D-PO2-02) | 02-01 |
| OPTUSE-03 | encoding | truth: the text that the model reads has the same UTF-16 code units as the resolved value (D-PO2-02); flagged assumption: an agent file is UTF-8, so a lone surrogate in a value becomes U+FFFD there | 02-01, 02-03 |
| OPTUSE-05 | adjacency | truth: when the filled body did not change, the step at the session start writes no agent file and takes no state lock; two references that touch are each filled (D-PO2-05) | 02-03 |
| OPTUSE-05 | empty | truth: a value that the user removed gives the default again at the next load, or the reference when there is no default (D-PO2-05) | 02-03 |
| OPTUSE-05 | ordering | truths: a typed start uses the values of the last load, and `configure` alone changes nothing before the next `/reload` (D-PO2-01); the agent files are written before pi-subagents reads them, the user scope before the project scope (D-PO2-05) | 02-01, 02-03 |

**Tally:** 7 applicable = 7 with truths, 2 of them with a flagged assumption beside the truth. 7 surfaced, 7 authored or flagged.

## Prohibitions (spec-less recall)

The kept prohibitions stand in each plan's `must_haves.prohibitions`, with no `check_*` field, so each is flagged as unverified until a person or the verifier judges it.

| requirement | prohibition | plan |
| --- | --- | --- |
| OPTUSE-03 | A command that only a saved value holds must never run at a typed start | 02-01 |
| OPTUSE-03 | No message, debug line, or test title may repeat a saved value, also not as a part of the output of a failed command | 02-01 |
| OPTUSE-02 | A text for the model must never hold the value of a sensitive option | 02-01 |
| OPTUSE-05 | A typed start must never use a value that `configure` saved after the last load, unless the plugin's record changed since then | 02-01 |
| OPTUSE-03 | A refused read must never start the run settings, the hooks, or the fork of the skill | 02-02 |
| OPTUSE-02 | A child of Pi's own process must never get the values of a project that Pi does not trust | 02-02 |
| OPTUSE-03 | A text that a hook wrote in place of a read result must never be filled | 02-02 |
| OPTUSE-05 | The step must never overwrite an agent body that the user edited, and never a file outside the scope's agents folder | 02-03 |
| OPTUSE-02 | An agent file must never hold the value of a sensitive option | 02-03 |
| OPTUSE-05 | In a project that Pi does not trust, and in a pi-subagents background child, the step must never rewrite a file | 02-03 |
| OPTUSE-05 | A load must never rewrite the file of a staged skill or command | 02-04 |
| OPTUSE-03 | A path value must never change the keys, the tool limits, or the agent of a staged skill or command without a refusal | 02-04 |
| OPTUSE-02 | A staged file must never hold a saved value | 02-04 |

Plan 02-05 adds two prohibitions about its documents: they promise no behavior that no scenario, test, or line of code shows, and they present no unverified point of the evidence as Claude Code's behavior.
