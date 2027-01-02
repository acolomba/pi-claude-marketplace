# 13-01 MessageDisplay trial (PHEV-08)

**Result — partial support.** Pi can deliver the text and display a replacement in the interactive terminal while preserving the original for the model. Awaiting each hook delays the display and can still let the original appear first. The native transformer cannot reliably distinguish equal blocks. Print mode bypasses it. The trial does not establish full display parity.

## Observations

Marbles, 2027-01-01, `features/gaps17` at `9deb887c`, Node v26.13.1, installed Pi 1.11.0. Times are milliseconds from the first assistant `message_start`, measured at the pseudo-terminal. These are example runs, not latency thresholds. Each line ended in a newline. RAW means original text, UIX means the display answer.

| Method | First visible assistant text | Subsequent output |
| --- | --- | --- |
| Immediate answer, one block | UIX0001 at 55 | UIX0002 at 104 and UIX0003 at 155 |
| Await 180 ms per line, look up the processed text | All three RAW lines at 234 | All three UIX lines at 596 |
| Same lookup, provider emits all lines immediately | All three RAW lines at 25 | First hook ready at 181. All three UIX lines at 546 |
| Await 180 ms per line, draw only completed answers during streaming | UIX0001 at 235 | UIX0002 at 417 and UIX0003 at 599. No RAW in terminal output |
| Change only at message end after 180 ms | RAW0001 at 55 | RAW0002 at 103 and RAW0003 at 155. All three UIX lines at 339 |
| Print with one whole-message answer at 333 | All three RAW lines at 335 | No transformer call |

The saved assistant entry in the JSONL session contained `RAW0001\nRAW0002\nRAW0003\n`. In every interactive run the next provider request contained exactly that original content, even when the terminal showed only UIX. The print run ended after one request.

A separate run used two text blocks, each containing `RAW0001\n`. Their intended answers were UIX0001 and UIX0002. The first displayed at 54 ms. At 105 ms both final transformer calls received the same text and neither had an entry ID or timestamp. The text lookup returned UIX0002 twice and the terminal showed that twice at 106 ms. Both saved blocks and the next request retained RAW0001.

## Why it happens

- Pi awaits extension handlers before notifying session listeners (`pi-coding-agent/dist/core/agent-session.js`, lines 857–861). The provider can keep emitting. Pi's faux provider mutates the nested block while sending shallow copies (`pi-ai/dist/providers/faux.js`, lines 273–286). The first delayed handler entered at 50 ms with one line and returned at 230 ms with three lines in the same message. The delta still contained just the first line.
- Pi renders each trimmed assistant text block separately (`dist/modes/interactive/components/assistant-message.js`, lines 110–117). The synchronous transform receives no live message ID, block index or timestamp (`dist/core/extensions/types.d.ts`, lines 1220–1229). A completed prefix works in the single-block trial. Applying that prefix to every block could show one block's answer in another.
- Print writes the final assistant content directly (`dist/modes/print-mode.js`, lines 117–130). Replacing the stored message would change what the model sees and violate PHEV-08.

## Reproduction

The local scratch harness is ignored by Git. From the worktree root run each case with `python3 tmp/message-trial.py METHOD DELAY RATE`. The seven invocations used `lookup 0 40`, `lookup 180 40`, `lookup 180 0`, `buffer 180 40`, `final 180 40`, `print 180 40` and `repeat 0 40`. Each exited 0 and checked the saved content. Interactive cases also checked the next request.

To reproduce independently of the scratch files, use this procedure.

1. Start the installed `node_modules/.bin/pi` in an empty temporary directory with a fresh HOME, PI_CODING_AGENT_DIR and session file. Use a 120-column, 40-row pseudo-terminal, `--offline --no-approve --no-tools --no-mcp -ne -ns -np -nc -e <trial-extension> --model faux/faux-1 --session <file> start`. Add `-p` for print.
2. In that extension register `createFauxCore({tokenSize:{min:2,max:2},tokensPerSecond:40})` from Pi AI with `pi.registerProvider`, its own models, API and streamSimple, a dummy key and localhost port 0. Supply `fauxAssistantMessage("RAW0001\nRAW0002\nRAW0003\n")` followed by a response factory that records the assistant content from `context.messages` and returns `fauxAssistantMessage("DONE")`. Rate 0 removes pacing. For repeated blocks pass two copies of `fauxText("RAW0001\n")` as an array instead.
3. For each first-response `message_update` with `assistantMessageEvent.type === "text_delta"`, append its delta to a string. Simulate asynchronous display processing with the specified delay, then append the delta with RAW replaced by UIX to a second string. Cache the trimmed answer by trimmed original. For repeated blocks cache per block with the replacement numbered by `contentIndex + 1`. For final and print wait once in `message_end` and cache the whole answer there. Return no replacement message.
4. Register a Markdown transformer that passes other message types through and returns the cached answer or the supplied text for assistant Markdown. In the buffer case return only the accumulated answer while the first reply streams, including an empty string before any answer. Timestamp events separately from the terminal bytes. Submit a follow-up 300 ms after the first reply ends. Compare the first assistant render, JSONL session entry and next request.

## Options for review

Record the display gap in the ledger. The bridge can still deliver hook inputs, collect complete lines, and send the whole message in noninteractive mode. A narrower interactive replacement could show only completed answers for a single block, with an explicit limitation for ambiguous blocks and print. That scope needs a decision before implementation. This trial used a timer in place of a hook process and did not exercise JSON, RPC, reload, timeout or exit-code handling. No Pi or bridge behavior changed.

## Decision

The maintainer chose to skip this hook (D-CPL13-02). The ledger records the missing display API and defers the remaining protocol rows. No replacement is attempted. A future implementation needs a stable block identifier and an asynchronous display callback before rendering, including in print mode.
